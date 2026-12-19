// The hit curves (js/plan_runs.js "hit") for every ready-made kit the page sims, added to data/bake.json without a full bake.
//   node tools/bake_fit.mjs build DIR         one sim request per curve point still missing from data/bake.json: DIR/*.json (5,000 fights)
//   (run each with the command line sim; collect "RES <file> <avg> <stdev> <fights>" lines into RES.txt)
//   node tools/bake_fit.mjs read DIR RES.txt  adds them to data/bake.json; every number that was there before stays as it was (checked)
// tools/bake.mjs lists the same Fury runs, so a full bake makes them too. Fury kits run with the Fury talents, Arms kits with Arms.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { createHash } from "node:crypto";
const require = createRequire(import.meta.url), F = n => new URL("../data/" + n + ".json", import.meta.url), J = n => JSON.parse(readFileSync(F(n), "utf8"));
const C = require("../js/sim_core.js"), P = require("../js/plan_runs.js"), M = require("../js/model.js"), Sp = require("../js/spec.js");
const g = Sp.attach(J("guide")), sim = J("sim"), items = J("items"), b = J("bake"), [, , mode, dir, resFile] = process.argv, FURY = g.talents.find(t => t.key === "spear").string, ARMS = JSON.stringify({ t: "arms" });
const jobs = [], seen = new Set();
for (const p of g.presets) { if (p.group === "Tank" || p.same) continue; const arms = p.spec === "arms";
  for (const [sc, scene] of [["st", "one"], ["mt", "adds"]]) { const kit = M.kitOf(p, sc).kit, i = b.kits.indexOf(P.key(kit)); if (i < 0) throw new Error(p.key + " " + sc + ": the kit has no baked run of its own");
    for (const j of P.hit(kit, {}, M.gearStats(g, items, kit).hit)) { const key = i + "|" + scene + "|" + j.id + (arms ? "|" + ARMS : ""); if (seen.has(key)) continue; seen.add(key);
      const q = C.request(sim, kit, Object.assign({ scene }, j.opt, arms ? { spec: "arms" } : {}), arms ? sim.arms.talents : FURY); q.simOptions = { iterations: 5000, randomSeed: "20261217" };
      const text = JSON.stringify(q); jobs.push({ key, text, name: createHash("sha1").update(text).digest("hex").slice(0, 16) }); } } }
if (mode === "build") {
  mkdirSync(dir, { recursive: true }); const todo = jobs.filter(j => !b.runs[j.key]); todo.forEach(j => writeFileSync(dir + "/" + j.name + ".json", j.text));
  console.log(jobs.length, "curve points,", todo.length, "still to make");
} else {
  if (b.n !== 5000) throw new Error("bake.json is not 5,000 fights a run");
  const res = {}; for (const l of readFileSync(resFile, "utf8").split("\n")) { const m = /^RES (\w+) ([\d.]+) ([\d.]+) (\d+)$/.exec(l.trim()); if (m) res[m[1]] = { avg: Number(m[2]), sd: Number(m[3]), n: Number(m[4]) }; }
  const was = JSON.stringify(b.runs), old = JSON.parse(was), n0 = Object.keys(old).length; let miss = 0, put = 0;
  for (const j of jobs) { if (b.runs[j.key]) continue; const r = res[j.name]; if (!r || r.n !== 5000) { miss++; continue; } b.runs[j.key] = [Math.round(r.avg * 10) / 10, Math.round(r.sd / Math.sqrt(r.n) * 100) / 100]; put++; }
  for (const [k, v] of Object.entries(old)) if (JSON.stringify(b.runs[k]) !== JSON.stringify(v)) throw new Error("a number changed: " + k);
  writeFileSync(F("bake"), JSON.stringify(b)); console.log("bake.json:", n0, "->", Object.keys(b.runs).length, "numbers,", put, "added,", miss, "missing");
}
