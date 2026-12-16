// Where our pre-raid list differs from two other guides.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url), J = n => JSON.parse(readFileSync(new URL("../data/" + n + ".json", import.meta.url)));
const W = require("../js/why.js"), N = require("../js/view_why.js"), M = require("../js/model.js"), items = J("items"), refs = J("refs"), g = J("guide"), A = refs.lists.find(l => l.key === "ahlaundoh");
const full = l => Object.fromEntries(M.SLOTS.map(s => [s, [l.kit[s][0], 0]]));
test("why: a kit that is the guide's own list has no difference from it", () => { assert.deepEqual(W.diffs(full(A), { lists: [A] }, items), []); });
test("why: the same two rings in the other order are no difference", () => { const k = full(A); [k.finger1, k.finger2] = [k.finger2, k.finger1]; [k.trinket1, k.trinket2] = [k.trinket2, k.trinket1]; assert.deepEqual(W.diffs(k, { lists: [A] }, items), []); });
test("why: two pieces that belong together are one difference", () => { const k = full(A); k.shoulder = [22241, 0]; const d = W.diffs(k, { lists: [A] }, items); assert.equal(d.length, 1); assert.deepEqual(d[0].slots, ["shoulder", "feet"]); });
test("why: both guides asking for the same change is one entry with two names", () => { const d = { slots: ["neck"], ours: [1], theirs: [2] }, m = W.merged([{ ref: "a", ...d }, { ref: "b", ...d }]); assert.equal(m.length, 1); assert.deepEqual(m[0].refs, ["a", "b"]); });
test("why: every difference on our list can be worn, is not already worn, and renders with its sources", () => {
  for (const p of g.presets.filter(p => p.group === "Pre-raid")) for (const s of ["st", "mt"]) { const k = M.kitOf(p, s).kit, ds = W.merged(W.diffs(k, refs, items)); for (const d of ds) { const w = W.wear(k, d); assert.ok(!M.same(w, k), d.key); const ids = M.SLOTS.map(x => M.id(w, x)); assert.ok(d.theirs.every(i => ids.includes(i)), d.key); }
    const h = N.render(ds, refs, items, {}, { scene: "one" }); assert.equal((h.match(/class='whyd'/g) || []).length, ds.length); if (ds.length) assert.match(h, /mobalytics\.gg|wowhead\.com/); }
});
test("why: the verdict says who is better, and calls luck a tie", () => { assert.match(N.verdict({ d: -8, e: 2 }, "one").t, /Ours is 8\.0 DPS better on one boss/); assert.match(N.verdict({ d: 8, e: 2 }, "pack").t, /Theirs is 8\.0 DPS better/); assert.match(N.verdict({ d: 1.5, e: 2 }, "one").t, /tie/); assert.match(N.verdict(undefined, "one").t, /Not simmed/); });
