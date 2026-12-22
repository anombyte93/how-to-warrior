// Arms numbers made ahead of time with the page's own code, the way tools/bake.mjs makes the Fury ones. One pass per Arms ready-made
// kit (guide.json "arms": the raid kit, and the pre-raid ones in "more").
//   node tools/bake_arms.mjs build DIR [all]    one sim request per number still missing: DIR/bake/*.json (5,000 fights) and DIR/swaps/*.json
//                                               (3,000), for kits with no list in guide.json gear.swaps yet ("all": every Arms kit again)
//   (run each with the command line sim; collect "RES <file> <avg> <stdev> <fights>" lines into RES.txt)
//   node tools/bake_arms.mjs read DIR RES.txt   adds the Arms runs to data/bake.json (every number that was there before stays as it was, checked)
//                                               and writes the per-item numbers of each kit whose runs are in RES.txt to RES.txt.swaps.json,
//                                               for data/guide.json gear.swaps.<kit key>
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { createHash } from "node:crypto";
const require = createRequire(import.meta.url), F = n => new URL("../data/" + n + ".json", import.meta.url), raw = n => readFileSync(F(n), "utf8"), J = n => JSON.parse(raw(n));
const C = require("../js/sim_core.js"), P = require("../js/plan_runs.js"), M = require("../js/model.js"), Cn = require("../js/cond.js"), Sp = require("../js/spec.js"), S = require("../js/setup.js"), AR = require("../js/view_arms.js");
const g = Sp.attach(J("guide")), sim = J("sim"), items = J("items"), [, , mode, dir, resFile] = process.argv;
const SIG = JSON.stringify({ t: "arms" }), A = g.arms, pool = new Set(A.pool2h || []), PRESETS = Sp.presets(g, "arms");
const bake = [], swaps = [], seen = new Set();
const add = (kit, scene, list) => { for (const j of [{ id: "base", kit, opt: {} }, ...list]) { const key = P.key(kit) + "|" + scene + "|" + j.id + "|" + SIG; if (!seen.has(key)) { seen.add(key); bake.push({ key, kit: j.kit, opt: Object.assign({ scene, spec: "arms" }, j.opt) }); } } };
// the kit's own number under the conditions bar: each enemy type in each raid's areas, for the four fights, and each boss as its own page asks
// for it. The kit is the one the page wears there (view_arms.js forEnemy), and the key is the text guide.js sig() gives, so the page finds it.
const AREAS = ["", ...new Set(g.fights.flatMap(r => r.bosses.map(b => Cn.ofBoss(g, b.key, true).area)))];
function cond(kit, scene, c) {
  const set = c.mob ? { cons: {}, buffs: {}, mob: c.mob } : null, cd = Cn.sig(items, { night: true, area: c.area }, [kit], scene), d = {}; if (c.mob) d.m = c.mob; if (cd) d.cd = cd; d.t = "arms";
  const sg = JSON.stringify(d), key = P.key(kit) + "|" + scene + "|base|" + sg; if (seen.has(key)) return; seen.add(key); bake.push({ key, kit, opt: { scene, spec: "arms", set, night: true, area: c.area } });
}
// every item on an Arms kit, one at a time: the pieces the Fury raid kit's own list has (weapons aside), and every two-hander in the Arms pool
const fury = Object.keys(g.gear.swaps.phase1.st).map(k => k.split("|")).filter(([s]) => s !== "mh" && s !== "oh");
for (const p of PRESETS) {
  for (const [scene, sc] of [["one", "st"], ["pack", "mt"]]) {
    const kit = AR.forEnemy(g, items, p.kits[sc].kit, sc, "", p.key); if (Cn.reads(items, kit).time) throw new Error(p.key + ": an Arms kit reads the time of day: its runs need the bar's own key");
    add(kit, scene, []); add(kit, scene === "one" ? "two" : "adds", []); add(kit, scene, P.gains(kit, { spec: "arms" })); add(kit, scene, P.weights(kit, { spec: "arms" }));
    if (p.key !== Sp.ARMS) add(kit, scene === "one" ? "one" : "adds", P.hit(kit, { spec: "arms" }, M.gearStats(g, items, kit).hit));   // the hit curve (the raid kit's came from tools/bake_fit.mjs)
    if (scene === "one") for (const r of g.fights) for (const b of r.bosses) if (sim.bosses[b.key]) add(kit, "boss:" + b.key, []);
    for (const [m] of S.MOBS) { const k = AR.forEnemy(g, items, p.kits[sc].kit, sc, m, p.key); for (const area of AREAS) for (const sn of scene === "one" ? ["one", "two"] : ["pack", "adds"]) cond(k, sn, { mob: m, area }); }
    for (const r of g.fights) for (const b of r.bosses) if (sim.bosses[b.key]) { const c = Cn.ofBoss(g, b.key, true), m = Cn.mobKey(c.mob); cond(AR.forEnemy(g, items, p.kits[sc].kit, sc, m, p.key), "boss:" + b.key, { mob: m, area: c.area }); }
  }
  for (const [scene, sc] of [["one", "st"], ["adds", "mt"]]) {
    const kit = p.kits[sc].kit, list = fury.concat([...pool].map(i => ["mh", String(i)]));
    swaps.push({ key: p.key, sc, slot: "", id: 0, kit, scene });
    for (const [slot, n] of list) { const i = Number(n), it = items[n]; if (!it || M.id(kit, slot) === i) continue; const tw = M.TWIN[slot]; if (tw && M.id(kit, tw) === i) continue;
      const k = M.copy(kit); k[slot] = [i, (kit[slot] || [0, 0])[1]]; swaps.push({ key: p.key, sc, slot, id: i, kit: k, scene }); }
  }
}
const text = (kit, opt, n, seed) => { const q = C.request(sim, kit, opt, sim.arms.talents); q.simOptions = { iterations: n, randomSeed: seed }; return JSON.stringify(q); };
const name = t => createHash("sha1").update(t).digest("hex").slice(0, 16);
const bt = j => text(j.kit, j.opt, 5000, "20261217"), st = j => text(j.kit, { scene: j.scene, spec: "arms" }, 3000, "20261218");
const b = J("bake"), short0 = key => { const [k, ...rest] = key.split("|"), i = b.kits.indexOf(k); return i < 0 ? null : [i, ...rest].join("|"); };
if (mode === "build") {
  const all = resFile === "all" || process.argv[4] === "all", have = k => !all && !!(g.gear.swaps[k] && g.gear.swaps[k].st && g.gear.swaps[k].mt);
  mkdirSync(dir + "/bake", { recursive: true }); mkdirSync(dir + "/swaps", { recursive: true }); let nb = 0, ns = 0;
  for (const j of bake) { const s = short0(j.key); if (!all && s && b.runs[s]) continue; const t = bt(j); writeFileSync(dir + "/bake/" + name(t) + ".json", t); nb++; }
  for (const j of swaps) { if (have(j.key)) continue; const t = st(j); writeFileSync(dir + "/swaps/" + name(t) + ".json", t); ns++; }
  console.log(bake.length, "baked numbers,", nb, "to make;", swaps.length, "swap runs,", ns, "to make");
} else {
  const res = {}; for (const l of readFileSync(resFile, "utf8").split("\n")) { const m = /^RES (\w+) ([\d.]+) ([\d.]+) (\d+)$/.exec(l.trim()); if (m) res[m[1]] = { avg: Number(m[2]), sd: Number(m[3]), n: Number(m[4]) }; }
  // bake.json
  const was = JSON.stringify(b), runs0 = Object.keys(b.runs).length; let miss = 0; if (b.n !== 5000) throw new Error("bake.json is not 5,000 fights a run");
  const short = key => { const [k, ...rest] = key.split("|"); let i = b.kits.indexOf(k); if (i < 0) i = b.kits.push(k) - 1; return [i, ...rest].join("|"); };
  for (const j of bake) { const r = res[name(bt(j))]; if (!r || r.n !== 5000) { if (!(short0(j.key) && b.runs[short0(j.key)])) miss++; continue; } const k = short(j.key); if (!b.runs[k]) b.runs[k] = [Math.round(r.avg * 10) / 10, Math.round(r.sd / Math.sqrt(r.n) * 100) / 100]; }
  const old = JSON.parse(was); for (const [k, v] of Object.entries(old.runs)) if (JSON.stringify(b.runs[k]) !== JSON.stringify(v)) throw new Error("a number that was there changed: " + k);
  if (JSON.stringify(b.kits.slice(0, old.kits.length)) !== JSON.stringify(old.kits)) throw new Error("the kit list changed");
  writeFileSync(F("bake"), JSON.stringify(b)); console.log("bake.json:", runs0, "->", Object.keys(b.runs).length, "numbers,", miss, "missing");
  // the per-item numbers: each item's DPS against the kit's own run, the kit's own pieces 0. Written beside the answers (SWAPS.json);
  // data/guide.json takes them as gear.swaps.<key> from the tool that wrote the rest of that file, so its layout stays byte for byte
  const tables = {}, bases = {}; let none = 0;
  for (const p of PRESETS) { const out = { st: {}, mt: {} }, base = {}; let ok = true;
    for (const sc of ["st", "mt"]) { const b0 = res[name(st(swaps.find(x => x.key === p.key && x.sc === sc && !x.slot)))]; if (!b0) { ok = false; break; } base[sc] = b0.avg;
      for (const s of M.SLOTS) { const i = M.id(p.kits[sc].kit, s); if (i) out[sc][s + "|" + i] = 0; }
      for (const j of swaps) { if (j.key !== p.key || j.sc !== sc || !j.slot) continue; const r = res[name(st(j))]; if (!r || r.n !== 3000) { none++; continue; } out[sc][j.slot + "|" + j.id] = Math.round((r.avg - b0.avg) * 10) / 10; } }
    if (ok) { tables[p.key] = out; bases[p.key] = base; console.log("swaps", p.key + ":", Object.keys(out.st).length, "one boss,", Object.keys(out.mt).length, "boss + adds"); } else console.log("swaps", p.key + ": no runs in this file, left as it is"); }
  writeFileSync(resFile + ".swaps.json", JSON.stringify({ tables, bases })); console.log(none, "swap runs missing ->", resFile + ".swaps.json");
}
