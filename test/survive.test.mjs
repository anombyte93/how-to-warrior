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
test("armour: a level-63 boss, capped at 75%", () => { assert.equal(M.reduce(0), 0); assert.equal(Math.round(M.reduce(5755) * 10) / 10, 50); assert.equal(M.reduce(1e6), 75); });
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
test("Staying alive ranks by DPS plus what the swap's health and armour are worth to you, counted in 2-set PvP Staminas", () => {
  const kit = kitOf("pre_now"), a = { n: 3, ref: M.twoSet(g, items, kit) }, plain = M.options(g, items, "st", "legs", kit, NO, "", "pre_now"), surv = M.options(g, items, "st", "legs", kit, NO, "", "pre_now", a);
  const w = surv.filter(o => o.d !== null).map(o => M.worth(o, a)); assert.deepEqual(w, w.slice().sort((x, y) => y - x)); assert.notDeepEqual(plain.map(o => o.id), surv.map(o => o.id));
  assert.equal(M.worth({ d: -3, eh: a.ref }, a), 0);                         // giving up 3 DPS for exactly the 2-set's Stamina is even at 3
  assert.deepEqual(M.options(g, items, "st", "legs", kit, NO, "", "pre_now", { n: 0, ref: a.ref }).map(o => o.id), plain.map(o => o.id));   // 0 is pure DPS
  const t = M.tough(g, items, kit, "legs", byName("Legplates of Glory")); assert.ok(t.eh > t.hp, "armour adds to health against physical hits");
});
test("the control says dead is 0 DPS, in the player's own terms, with a recommendation per boss", () => {
  const kit = kitOf("phase1"), ui = { tab: "item", q: "", hide: NO, danger, surv: "", alive: null }, h = G.aliveCtl(g, items, kit, ui, "phase1");
  assert.match(h, /Dead is 0 DPS/); assert.match(h, /give up 2 DPS for 20 Stamina/); assert.match(h, /no PvP set is in this kit/); assert.match(h, /Recommended when you do not know the boss: 2/); assert.match(h, /data-alive/);
  const on = G.aliveCtl(g, items, kit, Object.assign({}, ui, { surv: "onyxia" }), "phase1"); assert.match(on, /Recommended for Onyxia: 4\. 17% of Fury warriors died/);
  const low = Object.keys(danger).find(k => danger[k].tier === "low"), hi = Object.keys(danger).find(k => danger[k].tier === "high" && danger[k].rate < 3.5);
  assert.match(G.aliveCtl(g, items, kit, Object.assign({}, ui, { surv: low }), "phase1"), /: 1\./); assert.match(G.aliveCtl(g, items, kit, Object.assign({}, ui, { surv: hi }), "phase1"), /: 3\./);
  const off = G.aliveCtl(g, items, kit, Object.assign({}, ui, { alive: 0 }), "phase1"); assert.match(off, /ranked by DPS alone/); assert.match(off, /data-aliverec/);
  assert.equal(G.aliveCtl(g, items, kitOf("tank_main"), ui, "tank_main"), "");
});
test("the picker shows health and armour, warns when the top DPS pick costs health, and carries the Staying alive control", () => {
  const kit = kitOf("phase1"), ui = { tab: "item", q: "", hide: NO, danger, surv: "", alive: null }, h = G.picker(g, items, "st", "waist", kit, ui, "phase1");
  assert.match(h, /health/); assert.match(h, /armour/); assert.match(h, /data-surv/); const ids = Object.keys(items).filter(k => (items[k].sl || []).includes("waist")).slice(0, 2).map(Number), hn = G.costly(items, [{ id: ids[0], d: 5, hp: 0 }, { id: ids[1], d: 3, hp: 200 }]);
  assert.match(hn, /class='hpnote'/); assert.match(hn, /less health/); assert.match(h, /worth .* to you/); assert.doesNotMatch(h, /undefined|NaN/);
  assert.doesNotMatch(G.picker(g, items, "st", "waist", kit, Object.assign({}, ui, { alive: 0 }), "phase1"), /to you/);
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
test("survive: armour and resistances show as damage cut and effective health, and a boss's mix weighs them", () => {
  assert.equal(Math.round(M.resist(52.3) * 10) / 10, 9.1);                    // R / (R + 8 x 63 + 19), EV-0091
  assert.equal(M.resist(10000), 75);
  const v = { hp: 8000, dr: 40, res: [0, 0, 0, 0, 100] }, sh = { shadow: 1 }, ph = { physical: 1 };
  assert.equal(Math.round(M.fightEh(v, ph)), Math.round(8000 / 0.6));
  assert.equal(Math.round(M.fightEh(v, sh)), Math.round(8000 / (1 - M.resist(100) / 100)));
  const kit = kitOf("phase1"), o = M.options(g, items, "st", "chest", kit, NO, "", "phase1", { n: 2, ref: 300, mix: g.school_mix.hyjal_kathris }).find(x => x.id !== M.id(kit, "chest") && x.armor);
  assert.equal(typeof o.ehPct, "number"); assert.equal(typeof o.fight, "number");
  assert.match(G.pickerList(g, items, "st", "chest", kit, { tab: "item", hide: NO, q: "", danger: { hyjal_kathris: { tier: "high" } }, surv: "hyjal_kathris" }, "phase1"), /armour = .+physical eff\. health.+this fight: /);
});
