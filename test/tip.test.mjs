import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const T = require("../js/tip.js"), U = require("../js/ui.js"), M = require("../js/model.js"), G = require("../js/view_gear.js"), K = require("../js/view_rank.js"), V = require("../js/view_rotation.js"), L = require("../js/view_talents.js"), F = require("../js/view_fights.js");
const load = n => JSON.parse(readFileSync(new URL("../data/" + n + ".json", import.meta.url))), g = load("guide"), items = load("items"), kit = g.presets.find(p => p.key === "phase1").kits.st.kit;
const tips = h => [...h.matchAll(/data-tip='([^']*)'/g)].map(m => m[1]);
test("tooltips: every slot, list row, ranking icon, talent, spell, set and consumable has one", () => {
  const n = M.SLOTS.filter(s => M.id(kit, s)).length; assert.equal(tips(G.columns(g, items, kit, kit)).length, n);
  const list = G.pickerList(g, items, "st", "hands", kit, { hide: {}, q: "" }, "phase1"); assert.equal(tips(list).length, (list.match(/data-item=/g) || []).length);
  const rank = K.render(g, items, "raid", "st", kit); assert.equal(tips(rank).length, (rank.match(/class='iw /g) || []).length + g.set_worth.filter(x => x.tip).length);
  assert.equal(tips(L.render(g, "spec")).length, g.talent_tree.reduce((a, t) => a + t.talents.length, 0));
  assert.ok(tips(V.render(g, "st", { ready: {}, proc: {} })).length > 18); assert.equal(tips(F.consumables(g)).length, g.consumables.length);
  for (const h of [rank, list, L.render(g, "spec"), V.render(g, "mt", {}), F.typeChips(g, items)]) for (const t of tips(h)) assert.ok(T.parse(t), t);
});
test("tooltips: a worn enchant travels with the item; bad values make no tooltip", () => {
  assert.ok(tips(G.columns(g, items, kit, kit)).some(t => /^item:\d+:\d+$/.test(t))); assert.equal(T.parse("item:12:34").ench, 34);
  for (const bad of ["", "item:0", "item:1'><script>", "npc:5", null, "item:"]) { assert.equal(T.parse(bad), null); if (bad !== "item:0") assert.equal(U.tip(bad), ""); }
  assert.equal(T.parse("set:261").page, "https://www.wowhead.com/forever/item-set=261");
});
test("enchant list: every row shows the worn item with that enchant; gains count from the worn one, signed once", () => {
  for (const slot of ["hands", "legs", "mh", "feet"]) {
    const h = G.pickerList(g, items, "st", slot, kit, { tab: "ench", hide: {}, q: "" }, "phase1"), n = (h.match(/data-ench=/g) || []).length;
    assert.ok(n > 1, slot); assert.equal(tips(h).length, n, slot); assert.ok(!/\+-|\+\u2212/.test(h), slot + " has a double sign");
    for (const t of tips(h)) { const p = T.parse(t); assert.equal(p.id, M.id(kit, slot)); assert.ok(p.ench > 0); }
    assert.equal((h.match(/>worn</g) || []).length, 1, slot + " marks the worn enchant");
  }
});
