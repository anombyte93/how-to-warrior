// Staying alive: every DPS swap shows its health and armour change (set bonuses count), and a hard-hitting boss can rank swaps with health weighted.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url), J = n => JSON.parse(readFileSync(new URL("../data/" + n + ".json", import.meta.url)));
const M = require("../js/model.js"), G = require("../js/view_gear.js"), F = require("../js/view_fights.js"), g = J("guide"), items = J("items"), danger = J("danger").bosses;
const NO = { raid: false, pvp: false, exalted: false, unseen: false }, kitOf = k => g.presets.find(p => p.key === k).kits.st.kit;
const byName = n => Number(Object.keys(items).find(k => items[k].n === n));
const STA = 1.1 * 15.75;   // Kings, then 15 health a Stamina with the Tauren 5%
test("armour: a level-63 boss, capped at 75%", () => { assert.equal(M.reduce(0), 0); assert.equal(Math.round(M.reduce(7285) * 10) / 10, 50); assert.equal(M.reduce(1e6), 75); });
test("a swap's health and armour come from its stamina and armour", () => {
  const kit = kitOf("pre_now"), from = items[String(M.id(kit, "legs"))], to = byName("Legplates of Glory"), t = M.tough(g, items, kit, "legs", to), it = items[String(to)];
  assert.equal(t.hp, Math.round(STA * ((it.s[2] || 0) - (from.s[2] || 0)))); assert.equal(t.armor, Math.round(it.s[27] - from.s[27] + 2 * 1.1 * ((it.s[1] || 0) - (from.s[1] || 0)))); assert.ok(t.dr > 0);
});
test("set bonuses count: the second Warlord's piece also gives the 2-set's 20 Stamina", () => {
  const kit = M.copy(kitOf("pre_now")), chest = byName("Premier Warlord's Mortarplate Armor"), head = byName("Premier Warlord's Mortarplate Headpiece"); kit.chest = [chest, 0];
  const t = M.tough(g, items, kit, "head", head), was = items[String(M.id(kit, "head"))];
  assert.equal(t.hp, Math.round(STA * (items[String(head)].s[2] - (was.s[2] || 0) + 20)));
});
test("every DPS swap carries health and armour; a tank swap does not", () => {
  for (const s of ["legs", "chest", "trinket1"]) for (const o of M.options(g, items, "st", s, kitOf("phase1"), NO, "", "phase1")) { assert.equal(typeof o.hp, "number"); assert.equal(typeof o.dr, "number"); }
  for (const o of M.options(g, items, "st", "legs", kitOf("tank_main"), NO, "", "tank_main")) assert.equal(o.hp, undefined);
});
test("Survive ranks by DPS plus the boss's rate for each 1,000 health", () => {
  const kit = kitOf("pre_now"), plain = M.options(g, items, "st", "legs", kit, NO, "", "pre_now"), surv = M.options(g, items, "st", "legs", kit, NO, "", "pre_now", 3.5);
  const w = surv.filter(o => o.d !== null).map(o => M.worth(o, 3.5)); assert.deepEqual(w, w.slice().sort((a, b) => b - a)); assert.notDeepEqual(plain.map(o => o.id), surv.map(o => o.id));
  assert.equal(M.worth({ d: 2.6, hp: -1000 }, 2.6), 0);
});
test("the picker shows health and armour, warns when the top DPS pick costs health, and offers Survive only on bosses that hit", () => {
  const kit = kitOf("phase1"), ui = { tab: "item", q: "", hide: NO, danger, surv: "" }, h = G.picker(g, items, "st", "waist", kit, ui, "phase1");
  assert.match(h, /health/); assert.match(h, /armour/); assert.match(h, /data-surv/); assert.match(h, /class='hpnote'/); assert.match(h, /less health/);
  for (const [k, d] of Object.entries(danger)) assert.equal(h.includes("value='" + k + "'"), d.rate > 0, k);
  const on = G.picker(g, items, "st", "waist", kit, Object.assign({}, ui, { surv: "onyxia" }), "phase1"); assert.match(on, /1,000 health counts as 3.5 DPS/); assert.match(on, /worth/); assert.doesNotMatch(on, /undefined|NaN/);
  assert.doesNotMatch(G.picker(g, items, "st", "legs", kitOf("tank_main"), ui, "tank_main"), /data-surv/);
});
test("danger data: every boss, aggregate numbers only", () => {
  const bosses = g.fights.flatMap(r => r.bosses).filter(b => !b.trash); assert.equal(Object.keys(danger).length, bosses.length); for (const b of bosses) assert.ok(danger[b.key], b.key);
  for (const d of Object.values(danger)) { assert.deepEqual(Object.keys(d).sort(), ["deaths", "kills", "low", "rate", "spike5", "tier"]); assert.ok(["low", "medium", "high"].includes(d.tier)); assert.equal(d.rate > 0, d.tier !== "low"); }
});
test("a boss guide says how dangerous it is, and a dangerous one links to keep-alive gear", () => {
  const h = F.guide(g, items, "onyxia", { danger: danger.onyxia }); assert.match(h, /Danger/); assert.match(h, /data-survgo='onyxia'/);
  const low = Object.keys(danger).find(k => danger[k].tier === "low"); assert.doesNotMatch(F.guide(g, items, low, { danger: danger[low] }), /data-survgo/);
});
