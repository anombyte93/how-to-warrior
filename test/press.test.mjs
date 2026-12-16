import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const P = require("../js/press.js"), V = require("../js/view_rotation.js");
const g = JSON.parse(readFileSync(new URL("../data/guide.json", import.meta.url)));
const base = { targets: 1, targetPct: 100, rage: 30, ready: {}, proc: {} };

test("press: execute under 20%", () => {
  assert.equal(P.nextPress(g.rotation.steps_st, { ...base, targetPct: 15 }).ability, "execute");
});
test("press: whirlwind first on packs", () => {
  assert.equal(P.nextPress(g.rotation.steps_mt, { ...base, targets: 3, ready: { whirlwind: true } }).ability, "whirlwind");
});
test("press: unconditional upkeep steps are skipped by the widget", () => {
  assert.notEqual(P.nextPress(g.rotation.steps_st, base).ability, "battle_shout");
});
test("press: always one answer", () => {
  const names = ["bloodthirst", "whirlwind", "spearing", "overpower"];
  for (let m = 0; m < 16; m++) for (const rage of [0, 100]) for (const targetPct of [0, 100]) for (const targets of [1, 5])
    for (const steps of [g.rotation.steps_st, g.rotation.steps_mt]) {
      const ready = {}, proc = {};
      names.forEach((n, i) => { if (m & (1 << i)) (n === "overpower" ? proc : ready)[n] = true; });
      const r = P.nextPress(steps, { targets, targetPct, rage, ready, proc });
      assert.ok(r && typeof r.ability === "string" && r.ability.length, JSON.stringify({ m, rage, targetPct, targets }));
    }
  assert.equal(P.nextPress(g.rotation.steps_st, { ...base, rage: 0, targetPct: 100 }).ability, "bloodrage");
  assert.equal(P.nextPress([], base).ability, "wait");
});
test("rotation view: steps render as icons, short labels", () => {
  const h = V.render(g, "st", base);
  const strip = h.slice(h.indexOf("class='strip'"), h.indexOf("</ol>"));
  assert.equal((strip.match(/<img/g) || []).length, g.rotation.steps_st.length);
  for (const m of strip.matchAll(/<span class='lbl'>([^<]*)<\/span>/g)) assert.ok(m[1].split(" ").length <= 8, m[1]);
  assert.match(h, /data-press='rage'/); assert.match(h, /class='answer'/);
});
test("press: a ready ability you cannot afford is skipped", () => {
  assert.equal(P.nextPress(g.rotation.steps_st, { ...base, rage: 10, ready: { bloodthirst: true } }).ability, "bloodrage");
  assert.equal(P.nextPress(g.rotation.steps_st, { ...base, rage: 30, ready: { bloodthirst: true } }).ability, "bloodthirst");
});
