// Works out, ahead of time, the numbers the page shows before anybody presses a button, with the page's own code.
//   node tools/bake.mjs build DIR [fights]   writes one sim request per number
//   (run each with the command line sim: --infile X.json --outfile X.json.out)
//   node tools/bake.mjs read DIR             writes data/bake.json
import { readFileSync, writeFileSync, readdirSync, mkdirSync, rmSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import { createHash } from "node:crypto";
const require = createRequire(import.meta.url), J = n => JSON.parse(readFileSync(new URL("../data/" + n + ".json", import.meta.url)));
const C = require("../js/sim_core.js"), P = require("../js/plan_runs.js"), M = require("../js/model.js"), g = J("guide"), sim = J("sim"), items = J("items"), refs = J("refs");
const [, , mode, dir, n] = process.argv, talents = g.talents.find(t => t.key === "spear").string, jobs = [], seen = new Set();
const add = (kit, scene, list) => { const k = P.key(kit) + "|" + scene; for (const j of [{ id: "base", kit, opt: {} }, ...list]) { const key = k + "|" + j.id; if (!seen.has(key)) { seen.add(key); jobs.push({ key, kit: j.kit, opt: Object.assign({ scene }, j.opt) }); } } };
for (const p of g.presets.filter(p => p.group !== "Tank" && !p.same)) for (const [scene, sc] of [["one", "st"], ["pack", "mt"]]) {
  const kit = M.kitOf(p, sc).kit, full = p.key !== "pre_unseen"; add(kit, scene, []); add(kit, scene === "one" ? "two" : "adds", []);
  add(kit, scene === "one" ? "one" : "adds", P.hit(kit, {}, M.gearStats(g, items, kit).hit));   // the hit curve, on the fight the kit's item list is measured on
  if (full) { add(kit, scene, P.gains(kit, {})); add(kit, scene, P.weights(kit, {})); if (p.group === "Pre-raid") add(kit, scene, P.why(kit, refs, items)); }
  if (full && scene === "one") { for (const t of P.types(g, kit)) add(kit, "one", [t.base, t.job]); for (const r of g.fights) for (const b of r.bosses) if (sim.bosses[b.key]) add(kit, "boss:" + b.key, P.boss(b, kit)); }
}
const text = j => { const q = C.request(sim, j.kit, j.opt, talents); q.simOptions = { iterations: Number(n) || 5000, randomSeed: "20261217" }; return JSON.stringify(q); };
const name = j => createHash("sha1").update(text(j)).digest("hex").slice(0, 16) + ".json";                 // named by content, so a finished run is never made twice
if (mode === "build") {
  mkdirSync(dir, { recursive: true }); const want = new Set(jobs.map(name)); for (const f of readdirSync(dir)) if (!want.has(f.replace(/\.out$/, ""))) rmSync(dir + "/" + f);
  jobs.forEach(j => writeFileSync(dir + "/" + name(j), text(j))); console.log(jobs.length, "numbers,", want.size, "runs,", [...want].filter(f => !existsSync(dir + "/" + f + ".out")).length, "still to make");
} else {
  const out = { n: Number(n) || 5000, kits: [], runs: {} }; let miss = 0;
  const short = key => { const [k, ...rest] = key.split("|"); let i = out.kits.indexOf(k); if (i < 0) i = out.kits.push(k) - 1; return [i, ...rest].join("|"); };   // a kit is written once
  jobs.forEach(j => { const f = dir + "/" + name(j) + ".out"; if (!existsSync(f)) { miss++; return; } const r = C.reduce(JSON.parse(readFileSync(f)), 1); if (r.error) { console.log("ERROR", j.key.split("|").slice(1).join("|"), String(r.error).slice(0, 200)); return; } out.runs[short(j.key)] = [Math.round(r.avg * 10) / 10, Math.round(r.sd / Math.sqrt(out.n) * 100) / 100]; });
  writeFileSync(new URL("../data/bake.json", import.meta.url), JSON.stringify(out)); console.log(Object.keys(out.runs).length, "numbers,", miss, "missing");
}
