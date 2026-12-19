// Item sources researched on 19 Dec ("there is a known source ... research any with no known source"): what the item file must say.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const M = require("../js/model.js"), G = require("../js/view_gear.js");
const g = JSON.parse(readFileSync(new URL("../data/guide.json", import.meta.url)));
const items = JSON.parse(readFileSync(new URL("../data/items.json", import.meta.url)));
const all = Object.values(items);
test("sources: no worn item is left with 'no source found', except the one that is still not confirmed", () => {
  const open = Object.keys(items).filter(i => items[i].k === "unknown");
  assert.deepEqual(open, ["278452"]); assert.match(items["278452"].src, /^not confirmed: /);
  for (const it of all) assert.doesNotMatch(it.src || "", /no source found yet|source not found anywhere|no source in the sim database/, it.n);
});
test("sources: a boss only one loot list names is labelled so; a class quest reward is not offered to a warrior", () => {
  assert.equal(items["280212"].k, "raid"); assert.equal(items["280212"].src, "The Wild King, Hyjal Summit");
  assert.equal(items["278670"].src, "Ravus and Darlissa, The Barrow Deeps");
  for (const i of ["278945", "278971", "278979", "278980"]) { assert.equal(items[i].k, "raid"); assert.match(items[i].src, /^The Barrow Deeps; one loot list names .+, not confirmed$/); }
  for (const [i, c] of [["219326", "Druid"], ["227935", "Paladin"]]) { assert.equal(items[i].k, "quest"); assert.match(items[i].x, new RegExp("^" + c + " only")); assert.equal(M.flags(items[i]).nosrc, false); }
  const kit = g.presets.find(p => p.key === "phase1").kits.st.kit, hide = { raid: false, pvp: true, exalted: true, unseen: false, gone: true, notsim: false };
  const shown = h => M.options(g, items, "st", "trinket1", kit, h, "seed of renewal", "phase1").some(o => o.id === 219326);
  assert.equal(shown(Object.assign({}, hide, { notsim: true })), false, "hidden as the page opens"); assert.equal(shown(hide), true, "still there for anyone who asks to see everything");
  assert.match(G.pickerList(g, items, "st", "trinket1", kit, { tab: "item", q: "seed of renewal", hide, why: new Set() }, "phase1"), /Druid only/);
});
test("sources: an item on a loot list that nobody has seen drop stays out of the lists by default", () => {
  for (const i of ["278613", "278985"]) { assert.equal(items[i].k, "unseen"); assert.match(items[i].src, /no drop has been seen/); }
  for (const it of all.filter(x => x.k === "unseen")) assert.ok(M.flags(it).gone);
});
test("sources: the rebuilt raid kit wears Band of Fallen Ambition and names its source", () => {
  for (const s of ["st", "mt"]) {
    const kit = g.presets.find(p => p.key === "phase1").kits[s].kit;
    const slot = ["finger1", "finger2"].find(sl => M.id(kit, sl) === 280212);
    assert.ok(slot, "the raid kit wears Band of Fallen Ambition");
    assert.match(g.kit_notes.phase1[s][slot], /The Wild King, Hyjal Summit/);
    assert.doesNotMatch(JSON.stringify(g.kit_notes.phase1[s]), /not rebuilt|Better, found/);
    const hide = { raid: false, pvp: true, exalted: true, unseen: false, gone: true, nosrc: true, notsim: true };
    const o = M.options(g, items, s, slot, kit, hide, "", "phase1").find(x => x.id === 280212);
    assert.ok(o); assert.equal(o.d, 0, "the worn ring is the zero reference");
    const h = G.pickerList(g, items, s, slot, kit, { tab: "item", q: "fallen ambition", hide, why: new Set() }, "phase1");
    assert.match(h, /The Wild King, Hyjal Summit/);
  }
});
test("sources: no ready-made or ranked kit wears an unconfirmed-source item", () => {
  const kits = g.presets.flatMap(p => Object.values(p.kits).map(k => k.kit));
  for (const scenes of Object.values(g.ladder)) for (const rows of Object.values(scenes)) for (const row of rows) kits.push(row.kit);
  for (const k of kits) for (const [id] of Object.values(k)) {
    if (!id) continue;
    assert.notEqual(id, 278452, "Warplate of Burden is not confirmed");
    assert.notEqual(items[id]?.k, "unknown", items[id]?.n);
  }
});
