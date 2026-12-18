// Add independently simulated settings results to an existing standard bake.
// The job key is the same one used by guide.js for the selected time, area and enemy.
import {readFileSync, writeFileSync, renameSync, mkdirSync, existsSync} from "node:fs";
import {createRequire} from "node:module";
import {createHash} from "node:crypto";
import {join} from "node:path";
const require = createRequire(import.meta.url);
const SC = require("../js/sim_core.js"), P = require("../js/plan_runs.js"), C = require("../js/cond.js"), M = require("../js/model.js");
const items = require("../data/items.json"), sim = require("../data/sim.json"), g = P.enemies(require("../data/guide.json"), sim);
const [, , mode, dir, ...selected] = process.argv;
if (!["build","read"].includes(mode) || !dir || !selected.length) throw Error("build|read DIR boss-key [boss-key ...]");
const talents = g.talents.find(t => t.key === "spear").string, out = require("../data/bake.json");
if (out.n !== 5000) throw Error("Expected the 5000-fight standard bake");
const jobs = new Map();
for (const boss of selected) {
  for (const night of [true,false]) {
    const c = C.ofBoss(g, boss, night);
    if (!c) throw Error("Unknown boss " + boss);
    const mob = C.mobKey(c.mob), scene = "one", kit = M.kitOf(M.preset(g,"phase1"),"st").kit;
    const slot = out.kits.indexOf(P.key(kit));
    if (slot < 0) throw Error("No raid preset in bake");
    const sig = {}, cd = C.sig(items,c,[kit],scene);
    if (mob) sig.m = mob;
    if (cd) sig.cd = cd;
    if (!Object.keys(sig).length) continue;
    const opt = {scene, night, area:c.area, set:{mob,cons:{},buffs:{}}};
    for (const job of [{id:"base",kit,opt}, ...P.gains(kit,opt)]) {
      const key = [slot,scene,job.id,JSON.stringify(sig)].join("|");
      if (jobs.has(key)) continue;
      const request = SC.request(sim,job.kit,job.opt,talents);
      request.simOptions = {iterations:out.n, randomSeed:"20261217"};
      const body = JSON.stringify(request);
      const file = join(dir,createHash("sha256").update(body).digest("hex")+".json");
      jobs.set(key,{file,body});
    }
  }
}
if (!jobs.size) throw Error("No conditional gains requested");
if (mode === "build") {
  mkdirSync(dir,{recursive:true});
  for (const {file,body} of jobs.values()) writeFileSync(file,body);
} else {
  for (const [key,{file,body}] of jobs) {
    if (readFileSync(file,"utf8")!==body || !existsSync(file+".out")) throw Error("Unmatched result for "+key);
    const r = SC.reduce(JSON.parse(readFileSync(file+".out")),1);
    if (r.error || !Number.isFinite(r.avg) || r.avg<=0 || !Number.isFinite(r.sd)) throw Error("Invalid simulation "+key);
    out.runs[key]=[Math.round(r.avg*10)/10,Math.round(r.sd/Math.sqrt(out.n)*100)/100];
  }
  const target=new URL("../data/bake.json",import.meta.url), tmp=new URL("../data/bake.json.new",import.meta.url);
  writeFileSync(tmp,JSON.stringify(out)); renameSync(tmp,target);
}
console.log(mode,jobs.size,"condition entries");
