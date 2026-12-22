// Arms two-handers by enemy type: every two-hander of the Arms pool on the Arms raid kit, against any enemy and each enemy type, one boss
// and boss + adds. Made ahead of time with the page's own requests, so the list and the kit can follow the enemy picked on the page.
//   node tools/bake_enemy.mjs screen DIR            one request per weapon, fight and enemy type (3,000 fights)
//   node tools/bake_enemy.mjs confirm DIR RES.txt   the best TOP of each cell again, 20,000 fights x 2 seeds
//   node tools/bake_enemy.mjs read SCREEN.txt CONFIRM.txt   writes guide.json "arms".enemy and nothing else (checked)
// Run each folder with the command line sim and collect "RES <file> <avg> <stdev> <fights>" lines.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url), F = n => new URL("../data/" + n + ".json", import.meta.url), J = n => JSON.parse(readFileSync(F(n), "utf8"));
const C = require("../js/sim_core.js"), M = require("../js/model.js"), S = require("../js/setup.js");
const g = J("guide"), sim = J("sim"), items = J("items"), A = g.arms, [, , mode, a1, a2] = process.argv;
const TYPES = ["", ...S.MOBS.map(m => m[0]).filter(m => m.startsWith("MobType"))], FIGHTS = [["st", "one"], ["mt", "adds"]], TOP = 8, SEEDS = ["20261215", "30261215"];
const allowed = i => { const it = items[String(i)]; return !!it && it.k !== "pvp" && it.k !== "unseen" && !(it.ah && !it.ah.seen); };
const own = sc => M.id(A.kits[sc].kit, "mh"), name = (sc, mob, id, seed) => [sc, mob || "any", id, seed].join("__");
function req(sc, scene, mob, id, n, seed) {
  const k = M.copy(A.kits[sc].kit); k.mh = [id, k.mh[1]]; delete k.oh;
  const q = C.request(sim, k, { scene, spec: "arms", set: mob ? { cons: {}, buffs: {}, mob } : null }, sim.arms.talents); q.simOptions = { iterations: n, randomSeed: seed }; return JSON.stringify(q);
}
function answers(file) {   // { "st|MobTypeHumanoid|278478": { avg, se, seeds } }
  const out = {}; for (const l of readFileSync(file, "utf8").split("\n")) { const m = /^RES (st|mt)__(\w+?)__(\d+)__(\d+) ([\d.]+) ([\d.]+) (\d+)/.exec(l); if (!m) continue; const k = m[1] + "|" + (m[2] === "any" ? "" : m[2]) + "|" + m[3]; (out[k] = out[k] || []).push([Number(m[5]), Number(m[6]) / Math.sqrt(Number(m[7]))]); }
  for (const k of Object.keys(out)) { const v = out[k]; out[k] = { avg: v.reduce((s, x) => s + x[0], 0) / v.length, se: Math.hypot(...v.map(x => x[1])) / v.length, seeds: v.length }; } return out;
}
const cells = f => { for (const [sc, scene] of FIGHTS) for (const mob of TYPES) f(sc, scene, mob); };
const ranked = (R, sc, mob) => A.pool2h.map(id => [id, (R[sc + "|" + mob + "|" + id] || {}).avg]).filter(x => x[1] !== undefined).sort((x, y) => y[1] - x[1]);
if (mode === "screen") { mkdirSync(a1, { recursive: true }); let n = 0; cells((sc, scene, mob) => { for (const id of A.pool2h) { writeFileSync(a1 + "/" + name(sc, mob, id, SEEDS[0]) + ".json", req(sc, scene, mob, id, 3000, SEEDS[0])); n++; } }); console.log(n, "requests"); }
else if (mode === "confirm") { mkdirSync(a1, { recursive: true }); const R = answers(a2); let n = 0;
  cells((sc, scene, mob) => { const r = ranked(R, sc, mob); if (r.length !== A.pool2h.length) throw new Error(sc + " " + mob + ": " + r.length + " of " + A.pool2h.length);
    const ids = new Set([own("st"), own("mt"), 647, ...r.slice(0, TOP).map(x => x[0]), ...r.filter(x => allowed(x[0])).slice(0, TOP).map(x => x[0])]);
    for (const id of ids) for (const seed of SEEDS) { writeFileSync(a1 + "/" + name(sc, mob, id, seed) + ".json", req(sc, scene, mob, id, 20000, seed)); n++; } }); console.log(n, "requests"); }
else if (mode === "read") {
  const R = answers(a1), K = answers(a2), out = { made: "23 Dec 2026", fights: 20000, seeds: SEEDS.length, screen: 3000, noise: {}, rows: {}, sure: {}, best: {} }, r1 = v => Math.round(v * 10) / 10;
  cells((sc, scene, mob) => { const at = o => ((out[o][sc] = out[o][sc] || {})), k = id => K[sc + "|" + mob + "|" + id], s = id => R[sc + "|" + mob + "|" + id], me = own(sc);
    if (!k(me) || !s(me)) throw new Error("no run of the kit's own weapon: " + sc + " " + mob); const off = k(me).avg - s(me).avg;   // the screen's numbers moved onto the long runs' level, so one list holds both
    at("rows")[mob] = Object.fromEntries(A.pool2h.map(id => [id, r1(k(id) ? k(id).avg : s(id).avg + off)])); const sure = A.pool2h.filter(id => k(id)).sort((x, y) => k(y).avg - k(x).avg); at("sure")[mob] = sure;
    out.noise[sc] = Math.max(out.noise[sc] || 0, r1(2 * Math.SQRT2 * Math.max(...sure.map(id => k(id).se)))); at("best")[mob] = sure.find(allowed); });
  const was = JSON.parse(readFileSync(F("guide"), "utf8")), now = JSON.parse(JSON.stringify(was)); now.arms.enemy = out; const back = JSON.parse(JSON.stringify(now)); delete back.arms.enemy; const old = JSON.parse(JSON.stringify(was)); delete old.arms.enemy;
  if (JSON.stringify(back) !== JSON.stringify(old)) throw new Error("another key changed"); writeFileSync(F("guide"), JSON.stringify(now));
  cells((sc, scene, mob) => { const nm = id => (items[String(id)] || {}).n, v = out.rows[sc][mob]; console.log(sc, (mob || "any").replace("MobType", "").padEnd(11), "best", nm(out.best[sc][mob]).slice(0, 24).padEnd(25), out.sure[sc][mob].slice(0, 6).map(id => nm(id).slice(0, 18) + (allowed(id) ? "" : "*") + " " + r1(v[id] - v[own(sc)])).join(" | ")); }); console.log("noise", out.noise);
} else throw new Error("screen | confirm | read");
