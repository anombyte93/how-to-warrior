// Arms numbers made ahead of time with the page's own code, the way tools/bake.mjs makes the Fury ones.
//   node tools/bake_arms.mjs build DIR      one sim request per number: DIR/bake/*.json (5,000 fights) and DIR/swaps/*.json (3,000), plus DIR/jobs.json
//   (run each with the command line sim; collect "RES <file> <avg> <stdev> <fights>" lines into RES.txt)
//   node tools/bake_arms.mjs read DIR RES.txt   adds the Arms runs to data/bake.json (every number that was there before stays as it was, checked)
//                                               and writes the Arms per-item numbers to RES.txt.swaps.json, for data/guide.json gear.swaps.arms_raid
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { createHash } from "node:crypto";
const require = createRequire(import.meta.url), F = n => new URL("../data/" + n + ".json", import.meta.url), raw = n => readFileSync(F(n), "utf8"), J = n => JSON.parse(raw(n));
const C = require("../js/sim_core.js"), P = require("../js/plan_runs.js"), M = require("../js/model.js"), Cn = require("../js/cond.js"), Sp = require("../js/spec.js");
const g = Sp.attach(J("guide")), sim = J("sim"), items = J("items"), [, , mode, dir, resFile] = process.argv;
const SIG = JSON.stringify({ t: "arms" }), A = g.arms, KEY = Sp.ARMS, pool = new Set(A.pool2h || []);
const bake = [], swaps = [], seen = new Set();
const add = (kit, scene, list) => { for (const j of [{ id: "base", kit, opt: {} }, ...list]) { const key = P.key(kit) + "|" + scene + "|" + j.id + "|" + SIG; if (!seen.has(key)) { seen.add(key); bake.push({ key, kit: j.kit, opt: Object.assign({ scene, spec: "arms" }, j.opt) }); } } };
for (const [scene, sc] of [["one", "st"], ["pack", "mt"]]) {
  const kit = A.kits[sc].kit; if (Cn.reads(items, kit).length) throw new Error("an Arms kit reads the conditions bar: its runs need the bar's own key");
  add(kit, scene, []); add(kit, scene === "one" ? "two" : "adds", []); add(kit, scene, P.gains(kit, { spec: "arms" })); add(kit, scene, P.weights(kit, { spec: "arms" }));
  if (scene === "one") for (const r of g.fights) for (const b of r.bosses) if (sim.bosses[b.key]) add(kit, "boss:" + b.key, []);
}
// every item on the Arms kit, one at a time: the pieces the Fury raid kit's own list has (weapons aside), and every two-hander in the Arms pool
const fury = Object.keys(g.gear.swaps.phase1.st).map(k => k.split("|")).filter(([s]) => s !== "mh" && s !== "oh");
for (const [scene, sc] of [["one", "st"], ["adds", "mt"]]) {
  const kit = A.kits[sc].kit, list = fury.concat([...pool].map(i => ["mh", String(i)]));
  swaps.push({ sc, slot: "", id: 0, kit, scene });
  for (const [slot, n] of list) { const i = Number(n), it = items[n]; if (!it || M.id(kit, slot) === i) continue; const tw = M.TWIN[slot]; if (tw && M.id(kit, tw) === i) continue;
    const k = M.copy(kit); k[slot] = [i, (kit[slot] || [0, 0])[1]]; swaps.push({ sc, slot, id: i, kit: k, scene }); }
}
const text = (kit, opt, n, seed) => { const q = C.request(sim, kit, opt, sim.arms.talents); q.simOptions = { iterations: n, randomSeed: seed }; return JSON.stringify(q); };
const name = t => createHash("sha1").update(t).digest("hex").slice(0, 16);
const bt = j => text(j.kit, j.opt, 5000, "20261217"), st = j => text(j.kit, { scene: j.scene, spec: "arms" }, 3000, "20261218");
if (mode === "build") {
  mkdirSync(dir + "/bake", { recursive: true }); mkdirSync(dir + "/swaps", { recursive: true });
  for (const j of bake) { const t = bt(j); writeFileSync(dir + "/bake/" + name(t) + ".json", t); } for (const j of swaps) { const t = st(j); writeFileSync(dir + "/swaps/" + name(t) + ".json", t); }
  console.log(bake.length, "baked numbers,", swaps.length, "swap runs");
} else {
  const res = {}; for (const l of readFileSync(resFile, "utf8").split("\n")) { const m = /^RES (\w+) ([\d.]+) ([\d.]+) (\d+)$/.exec(l.trim()); if (m) res[m[1]] = { avg: Number(m[2]), sd: Number(m[3]), n: Number(m[4]) }; }
  // bake.json
  const b = J("bake"), was = JSON.stringify(b), runs0 = Object.keys(b.runs).length; let miss = 0; if (b.n !== 5000) throw new Error("bake.json is not 5,000 fights a run");
  const short = key => { const [k, ...rest] = key.split("|"); let i = b.kits.indexOf(k); if (i < 0) i = b.kits.push(k) - 1; return [i, ...rest].join("|"); };
  for (const j of bake) { const r = res[name(bt(j))]; if (!r || r.n !== 5000) { miss++; continue; } b.runs[short(j.key)] = [Math.round(r.avg * 10) / 10, Math.round(r.sd / Math.sqrt(r.n) * 100) / 100]; }
  const old = JSON.parse(was); for (const [k, v] of Object.entries(old.runs)) if (JSON.stringify(b.runs[k]) !== JSON.stringify(v)) throw new Error("a Fury number changed: " + k);
  if (JSON.stringify(b.kits.slice(0, old.kits.length)) !== JSON.stringify(old.kits)) throw new Error("the kit list changed");
  writeFileSync(F("bake"), JSON.stringify(b)); console.log("bake.json:", runs0, "->", Object.keys(b.runs).length, "numbers,", miss, "missing");
  // the Arms per-item numbers: each item's DPS against the kit's own run, the kit's own pieces 0. Written beside the answers (SWAPS.json);
  // data/guide.json takes them as gear.swaps.arms_raid from the tool that wrote the rest of that file, so its layout stays byte for byte
  const out = { st: {}, mt: {} }; let none = 0;
  for (const sc of ["st", "mt"]) { const base = res[name(st(swaps.find(x => x.sc === sc && !x.slot)))]; if (!base) throw new Error("no base run for " + sc);
    for (const s of M.SLOTS) { const i = M.id(A.kits[sc].kit, s); if (i) out[sc][s + "|" + i] = 0; }
    for (const j of swaps) { if (j.sc !== sc || !j.slot) continue; const r = res[name(st(j))]; if (!r || r.n !== 3000) { none++; continue; } out[sc][j.slot + "|" + j.id] = Math.round((r.avg - base.avg) * 10) / 10; } }
  writeFileSync(resFile + ".swaps.json", JSON.stringify({ key: KEY, base: Object.fromEntries(["st", "mt"].map(sc => [sc, res[name(st(swaps.find(x => x.sc === sc && !x.slot)))].avg])), swaps: out }));
  console.log("swaps:", Object.keys(out.st).length, "one boss,", Object.keys(out.mt).length, "boss + adds,", none, "missing ->", resFile + ".swaps.json");
}
