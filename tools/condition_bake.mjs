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
if (!["build","read"].includes(mode) || !dir || !selected.length) throw Error("build|read DIR --matrix or boss-key [boss-key ...]");
const talents = g.talents.find(t => t.key === "spear").string, out = require("../data/bake.json");
if (out.n !== 5000) throw Error("Expected the 5000-fight standard bake");
const jobs = new Map();
const matrix = selected.length === 1 && selected[0] === "--matrix";
const seen = new Set(), inputs = new Set();
function keyFor(kit, scene, c, typeKits, overrides={}, compared=[kit]) {
  const sig = {...overrides}, mob = C.mobKey(c.mob);
  if (!typeKits && mob) sig.m = mob;
  const cd = C.sig(items, c, typeKits || compared, scene);
  if (cd) sig.cd = cd;
  const pk = P.key(kit);
  let slot = out.kits.indexOf(pk);
  if (slot === -1) slot = out.kits.push(pk) - 1;
  const suffix = Object.keys(sig).length ? "|" + JSON.stringify(sig) : "";
  return id => [slot, scene, id].join("|") + suffix;
}
function plan(key, job) {
  seen.add(key);

  const request = SC.request(sim,job.kit,job.opt,talents);
  request.simOptions = {iterations:out.n, randomSeed:"20261217"};
  const body = JSON.stringify(request);
  const file = join(dir,createHash("sha256").update(body).digest("hex")+".json");
  const previous = jobs.get(key);
  if (previous) {
    // A gear-only key used to combine different zones despite the zone-specific flask.
    if (previous.zone !== request.encounter.zoneId) throw Error("Zone collision for "+key);
    return;
  }
  inputs.add(file);
  jobs.set(key,{file,body,zone:request.encounter.zoneId});
}
function baseline(kit, scene) {
  const key = keyFor(kit,scene,{})("base");
  if (!out.runs[key] && !jobs.has(key)) plan(key,{kit,opt:{scene}});
}
function bossPage(kit, b, c) {
  const scene = "boss:"+b.key, mob = C.mobKey(c.mob);
  const opt = {scene,night:c.night,area:c.area,set:mob ? {mob,cons:{},buffs:{}} : null};
  const base = {kit,opt};
  plan(keyFor(kit,scene,c)("base"),base);
  for (const j of P.boss(b,kit,opt)) {
    const id = keyFor(kit,scene,c,null,{},[kit,j.kit]);
    plan(id("base"),base);
    plan(id(j.id),j);
  }
  baseline(kit,scene);
}
function add(kit, scene, c) {
  const mob = C.mobKey(c.mob);
  const opt = {scene,night:c.night,area:c.area,set:mob ? {mob,cons:{},buffs:{}} : null};
  const id = keyFor(kit,scene,c);
  for (const job of [{id:"base",kit,opt}, ...P.gains(kit,opt)]) {
    plan(id(job.id), job);
    // A single buff toggle is the exact request already simulated to compute its gain.
    // Keep the preset on reset without copying any default gains into custom settings.
    if (matrix && job.id.startsWith("b:"))
      plan(keyFor(kit,scene,c,null,{b:job.opt.set.buffs})("base"), job);
  }
  if (!matrix) return;
  baseline(kit,scene); baseline(kit,"one");
  const types = P.types(g,kit,{...opt,scene:"one"});
  const typeId = keyFor(kit,"one",c,[kit,...types.map(p=>p.job.kit)]);
  for (const t of types) for (const j of [t.base,t.job]) plan(typeId(j.id),j);
}
const all = matrix ? g.cond_meta.ran : selected.map(b => "boss:" + b);
for (const key of all) {
  const d = C.desc(g,key);
  if (d.kind === "other") throw Error("Unknown condition "+key);
  const sc = d.scen || "st", scene = sc === "mt" ? "adds" : "one";
  const plain = M.kitOf(M.preset(g,"phase1"),sc).kit;
  for (const night of [true,false]) {
    const c = d.kind === "boss" ? C.ofBoss(g,d.boss,night) : {...d,night};
    const tod = night ? "Night" : "Day";
    const variants = g.cond_kits[key];
    if (matrix && !(variants?.[tod] || (d.home && !variants?.Day && !variants?.Night && variants?.any))) throw Error("Missing variant "+key+" "+tod);
    const v = C.at(g,key,tod);
    if (matrix) {
      const record = variants[tod] || variants.any;
      if (!Number.isFinite(record.base) || record.base<=0 ||
          (!record.same && (v.state!=="kit" || !Number.isFinite(record.gain) || record.gain<3 || !record.set)))
        throw Error("Invalid variant "+key+" "+tod);
    }
    const kit = matrix && v.state==="kit" ? C.apply(items,plain,v.v) : plain;
    if (!kit || M.SLOTS.some(slot => M.id(kit,slot) && !items[M.id(kit,slot)])) throw Error("Unresolved kit "+key);
    add(kit,scene,c);
    if (matrix && d.kind==="boss") {
      const b=C.boss(g,d.boss).b;
      if (sim.bosses[b.key]) {
        // The same boss page opens directly with the default kit or through the bar.
        bossPage(kit,b,c);
        const home=C.at(g,"st",tod);
        bossPage(home.state==="kit" ? C.apply(items,plain,home.v) : plain,b,{night});
      }
    }
  }
}
console.log(all.length,"keys",out.kits.length,"kits",jobs.size,"lookups",inputs.size,"unique requests");
if (!jobs.size) throw Error("No conditional gains requested");
if (mode === "build") {
  mkdirSync(dir,{recursive:true});
  for (const {file,body} of jobs.values()) writeFileSync(file,body);
} else {
  for (const [key,{file,body}] of jobs) {
    if (readFileSync(file,"utf8")!==body || !existsSync(file+".out")) throw Error("Unmatched result for "+key);
    const raw = JSON.parse(readFileSync(file+".out"));
    if (raw.iterationsDone !== out.n || raw.error) throw Error("Incomplete simulation "+key);
    const r = SC.reduce(raw,1);
    if (r.error || !Number.isFinite(r.avg) || r.avg<=0 || !Number.isFinite(r.sd)) throw Error("Invalid simulation "+key);
    out.runs[key]=[Math.round(r.avg*10)/10,Math.round(r.sd/Math.sqrt(out.n)*100)/100];
  }
  if (Array.from(seen).some(key=>!out.runs[key])) throw Error("Missing result");
  const target=new URL("../data/bake.json",import.meta.url), tmp=new URL("../data/bake.json.new",import.meta.url);
  writeFileSync(tmp,JSON.stringify(out)); renameSync(tmp,target);
}
console.log(mode,jobs.size,"condition entries");
