// The simulator's requests, its arithmetic, and the written guide: short, linked to the numbers, no promises the data does not make.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url), J = n => JSON.parse(readFileSync(new URL("../data/" + n + ".json", import.meta.url)));
const C = require("../js/sim_core.js"), X = require("../js/view_sim.js"), D = require("../js/view_guide.js"), g = J("guide"), s = J("study"), sim = J("sim");
const kit = g.presets[0].kits.st.kit, groups = q => q.raid.parties[0].players[0].rotation.priorityList.map(x => (x.action.groupReference || {}).groupName).filter(Boolean), text = q => JSON.stringify(q);
test("request: the kit on screen goes in, the template is not changed", () => {
  const before = text(sim.scenes.one), q = C.request(sim, kit, {}, "x-y"), p = q.raid.parties[0].players[0];
  assert.equal(p.equipment.items.length, 17); assert.equal(p.equipment.items[0].id, kit.head[0]); assert.equal(p.talentsString, "x-y"); assert.equal(text(sim.scenes.one), before);
});
test("request: switching an ability off takes its group out, so the stance rules stop waiting for it", () => {
  for (const [k, n] of [["op", "Overpower Weaving"], ["rend", "Rend Weave ON/OFF"], ["ham", "Hamstring Weave ON/OFF"]]) { assert.ok(groups(C.request(sim, kit, {})).includes(n), n); assert.ok(!groups(C.request(sim, kit, { [k]: false })).includes(n), n); }
  assert.notEqual(text(C.request(sim, kit, { spear: false })), text(C.request(sim, kit, {})));
});
test("request: every rage choice, race, buff and fight length changes what is sent", () => {
  const base = text(C.request(sim, kit, {})); for (const o of [{ hs: 30 }, { hs: 60 }, { hs: 80 }, { race: "Orc" }, { buffs: "nowf" }, { buffs: "solo" }, { secs: 60 }, { scene: "two" }]) assert.notEqual(text(C.request(sim, kit, o)), base, text(o));
  for (const c of [30, 40, 50, 60]) assert.notEqual(text(C.request(sim, kit, { scene: "pack", cleave: c })), text(C.request(sim, kit, { scene: "pack" })), "cleave " + c);
});
test("arithmetic: batches add up, and a small gap is called a tie", () => {
  const r = C.combine([{ n: 100, avg: 1000, sd: 50, by: { a: { dmg: 100, casts: 100 } } }, { n: 100, avg: 1010, sd: 50, by: { a: { dmg: 300, casts: 100 } } }]);
  assert.equal(r.avg, 1005); assert.ok(Math.abs(r.sd - Math.sqrt(2525)) < 1e-9); assert.equal(r.by.a.dmg, 2);
  assert.ok(C.verdict({ avg: 1000, se: 2 }, { avg: 1003, se: 2 }).tie); assert.ok(!C.verdict({ avg: 1000, se: 2 }, { avg: 1020, se: 2 }).tie);
});
const pages = { overview: D.overview(g, s), st: D.learn(g, s, "st"), mt: D.learn(g, s, "mt"), cost: D.mistakes(s, "st") + D.mistakes(s, "mt"), versus: D.versus(s), stats: D.stats(g, s), worth: D.worth(g, s), races: D.races(s), tips: D.tips(g, s), sim: X.render(g, C.DEFAULTS, {}, "Best in slot", false) };
test("guide: no missing numbers, no long paragraphs, no tables", () => {
  for (const [k, h] of Object.entries(pages)) { assert.doesNotMatch(h, /undefined|NaN|null|Infinity/, k); assert.doesNotMatch(h, /<table/, k);
    for (const m of h.matchAll(/<(?:p|li)\b[^>]*>((?:(?!<li|<p\b)[\s\S])*?)<\/(?:p|li)>/g)) assert.ok(m[1].replace(/<[^>]+>/g, "").length < 230, k + ": " + m[1].slice(0, 60)); }
});
test("guide: each step adds damage, each listed mistake costs some, and the reference guide is credited and linked", () => {
  for (const v of Object.values(s.learn)) for (let i = 1; i < v.length; i++) assert.ok(v[i] > v[i - 1]);
  assert.doesNotMatch(pages.cost, /class='down'>(\+|0)/); assert.match(pages.tips, /Ahlaundoh/); assert.match(pages.tips, /mobalytics\.gg/); assert.match(pages.tips, /MIT/);
});
test("guide: a tank kit is not simulated as Fury", () => { assert.doesNotMatch(X.render(g, {}, {}, "Tank", true), /data-simrun/); });
