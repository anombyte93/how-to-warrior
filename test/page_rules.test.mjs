// Page-wide rules: every image/video host allowlisted, no media files in the repo, short paragraphs.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url), J = n => JSON.parse(readFileSync(new URL("../data/" + n + ".json", import.meta.url)));
const G = require("../js/view_gear.js"), M = require("../js/model.js"), K = require("../js/view_rank.js"), T = require("../js/view_talents.js"), V = require("../js/view_rotation.js"), F = require("../js/view_fights.js"), X = require("../js/view_sim.js"),
  D = require("../js/view_guide.js"), Y = require("../js/view_walk.js"), P = require("../js/plan_runs.js"), N = require("../js/view_why.js"), C = require("../js/sim_core.js"), Cn = require("../js/cond.js"), VC = require("../js/view_cond.js");
const g = J("guide"), items = J("items"), study = J("study"), walk = J("walk"), refs = J("refs"); P.enemies(g, J("sim"));
const ROOT = new URL("..", import.meta.url).pathname, NOHIDE = { raid: false, pvp: false, exalted: false, unseen: false };
const run = { avg: 1000, sd: 50, se: 1, n: 1000, secs: 180, scene: "one", label: "x", by: { "spell:1680": { dmg: 10, casts: 1 } } };
function everything() {
  const parts = [readFileSync(join(ROOT, "index.html"), "utf8"), F.about(g), T.render(g, "spec"), T.render(g, "ibr"), D.overview(g, study), D.worth(g, study), D.races(study), D.tips(g, study), D.rendBox(study), D.versus(study), D.credits, X.about];
  for (const m of ["st", "mt"]) { parts.push(V.render(g, m, "", "intercept"), V.render(g, m, "", "charge"), D.learn(g, study, m), D.mistakes(study, m)); for (const mode of ["fight", "play", "own"]) parts.push(Y.render(g, walk, m, { mode, guess: mode === "play", level: 4, i: 12 }, { stance: "zerk", rage: 30, ready: {}, proc: {} })); }
  for (const p of g.presets) for (const s of ["st", "mt"]) { const k = M.kitOf(p, s).kit; parts.push(G.columns(g, items, k, k, { head: "x" }), G.now(g, items, p, s, k, true), G.stats(g, items, p, s, k, {}), X.side(g, {}, {}, "", p.group === "Tank")); }
  const kit = g.presets[0].kits.st.kit, gains = {}; for (const r of P.gains(kit, {})) gains[r.id] = { d: 3, e: 1 };
  parts.push(G.presets(g, "phase1", true), X.settings(g, {}, {}, gains), X.settings(g, { scene: "pack" }, {}, {}), X.result(g, { res: run, base: run, log: [run] }), X.result(g, {}), F.typeChips(g, items, P.types(g, kit, {}), {}, false));
  const w = {}; for (const s of C.STATS) w[s[0]] = 1; parts.push(D.stats(g, { one: w, pack: w, who: "x" }, {}), D.stats(g, null, {}));
  const ds = P.why(kit, refs, items).map(d => d.diff), ans = {}; ds.forEach((d, i) => { ans[d.key] = { d: i % 2 ? 9 : -9, e: 1, n: 5000 }; }); parts.push(N.render(ds, refs, items, ans, { scene: "one" }), N.render(ds, refs, items, {}, { scene: "pack" }));
  for (const s of M.SLOTS) for (const tab of ["item", "ench"]) parts.push(G.picker(g, items, "st", s, kit, { tab, q: "", hide: NOHIDE }));
  for (const x of ["raid", "pre"]) for (const s of ["st", "mt"]) parts.push(K.render(g, items, x, s, kit));
  for (const r of g.fights) { parts.push(F.strip(g, r.raid, "")); for (const b of r.bosses) parts.push(F.guide(g, items, b.key, {}), F.guide(g, items, b.key, { dps: 1000, gains: {}, who: "x" }), V.fight(g, b.key, "intercept"), V.fight(g, b.key, "charge")); }
  for (const c of [Cn.fromOpt(g, {}), Cn.ofBoss(g, "hyjal_bandalar", false), Cn.fromOpt(g, { mob: "Orc", area: "Snowy", night: "0" })]) for (const sc of ["st", "mt"]) { const n = Cn.now(g, c, sc), base = M.kitOf(M.preset(g, "phase1"), sc).kit, rec = n.state === "kit" ? Cn.apply(items, base, n.v) : null, info = { state: n.state, v: n.v, rec, plain: base, worn: base };   // the Conditions bar, table and gear line
    parts.push(VC.bar(g, c), VC.section(g, items, c, sc, { cond: sc === "mt" }), VC.gearLine(g, items, c, info), VC.gearLine(g, items, c, Object.assign({ shown: true }, info)), VC.gearLine(g, items, c, Object.assign({ other: true }, info)), G.columns(g, items, rec || base, base, {}, {}, { neck: true }), G.picker(g, items, sc, "neck", base, { tab: "item", q: "", hide: NOHIDE, cond: c })); }
  return parts.join("\n");
}
test("page: every img src, background and iframe host is allowlisted", () => {
  const h = everything(), bad = [];
  for (const m of h.matchAll(/(?:src=|url\()['"]?(https?:\/\/[^'")\s]+)/g)) { const host = new URL(m[1]).host; if (!["wow.zamimg.com", "i.ytimg.com", "www.youtube-nocookie.com"].includes(host)) bad.push(m[1]); }
  assert.deepEqual(bad, []); assert.doesNotMatch(h, /fonts\.googleapis|fonts\.gstatic/);
});
test("page: nothing missing in any view, and no gear table", () => { const h = everything(); for (const w of ["undefined", "NaN", "Infinity", "[object"]) assert.ok(!h.includes(w), w + ": " + h.slice(Math.max(0, h.indexOf(w) - 120), h.indexOf(w) + 20)); assert.doesNotMatch(h, /<table/); });
test("page: no image or video files in the repo", () => {
  const walkDir = d => readdirSync(d).flatMap(n => { const p = join(d, n); if (n === ".git" || n === "node_modules") return []; return statSync(p).isDirectory() ? walkDir(p) : [p]; });
  assert.deepEqual(walkDir(ROOT).filter(f => /\.(png|jpe?g|webp|gif|mp4|webm|avif)$/i.test(f)), []);
});
test("page: no paragraph over 220 characters", () => {
  const long = [...everything().matchAll(/<p(?=[ >])[^>]*>([\s\S]*?)<\/p>/g)].map(m => m[1].replace(/<[^>]+>/g, "")).filter(t => t.length > 220); assert.deepEqual([...new Set(long)], []);
});
test("page: potions are for the fight, never before the pull (Forever: every 2:00, no lockout)", () => { assert.doesNotMatch(everything(), /pre-pull potion|potion before the pull|Never a third|one at 20%/i); });
test("page: the moves Fury does not have are never named", () => { assert.doesNotMatch(everything().replace(T.render(g, "spec"), "").replace(T.render(g, "ibr"), ""), /Sweeping Strikes/); });
