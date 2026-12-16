import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const C = require("../js/custom.js");

// items: n name, t item type, s stats (sim indices: 0 Str, 1 Agi, 14 AP, 17 hit rating (10 = 1%), 18 crit rating (14 = 1%))
const items = {
  "15062": { n: "Devilsaur Leggings", t: 9, s: { "14": 46, "18": 14 }, set: 143, tier: "pre_raid" },
  "15063": { n: "Devilsaur Gauntlets", t: 7, s: { "14": 28, "18": 14 }, set: 143, tier: "pre_raid" },
  "12640": { n: "Lionheart Helm", t: 1, s: { "0": 18, "17": 20, "18": 28 }, tier: "pre_raid" },
  "100": { n: "Ring A", t: 11, s: { "17": 10 }, tier: "pre_raid" },
  "101": { n: "Ring B", t: 11, s: { "17": 10 }, tier: "pre_raid" },
  "102": { n: "Raid Ring", t: 11, s: { "17": 10, "18": 14 }, tier: "phase1" },
  "200": { n: "Raid Helm", t: 1, s: { "0": 30, "17": 10 }, tier: "phase1" },
};
const sets = { "143": { name: "Devilsaur Armor", bonuses: { "2": { hit: 2 } } } };
const guide = {
  talents: [{ key: "spear", string: "30303213102-050530035122100231", gain: { st: 9.5, mt: 11.0, giant: 27.5 } },
            { key: "ibr", string: "30303213002-050530045122100231" }],
  gear: { tiers: { phase1: { st: { kit: { head: [200, 1506], legs: [15062, 1506], hands: [15063, 2563], finger1: [102, 0], finger2: [100, 0] } } } },
          gains: { st: { "head|200": 20.0, "head|12640": 5.0, "finger1|102": 8.0, "finger1|101": 1.0, "finger1|100": 1.0 } } },
  enchants: { "7": [{ id: 2563, name: "Superior Strength", gain: 3.7 }, { id: 8206, name: "Greater Agility", gain: 0 }] },
};

test("custom: hit from items + Devilsaur 2pc set", () => {
  const st = C.kitStats({ head: [12640, 0], legs: [15062, 0], hands: [15063, 0], finger1: [100, 0], finger2: [101, 0] }, items, sets);
  assert.equal(st.hitPct, 2 + 1 + 1 + 2);   // helm 2%, two rings 1% each, Devilsaur 2pc 2%
  assert.equal(C.yellowCapped(st.hitPct), false);
  assert.equal(C.yellowCapped(8), true);
  assert.ok(st.setBonuses.some(b => b.includes("Devilsaur Armor")));
});

test("custom: unknown item kept and not ranked", () => {
  const kit = { head: [999999, 0], legs: [15062, 0] };
  const st = C.kitStats(kit, items, sets);
  assert.deepEqual(st.unknown, ["head"]);
  const up = C.upgrades(kit, guide, items, "phase1", "st");
  const h = up.find(u => u.slot === "head");
  assert.equal(h.gain, null);           // not measured against an item the guide does not know
  assert.equal(h.to, 200);
});

test("custom: upgrades skip the slot already holding the tier's item", () => {
  const kit = { head: [12640, 0], legs: [15062, 1506], hands: [15063, 2563], finger1: [100, 0], finger2: [102, 0] };
  const up = C.upgrades(kit, guide, items, "phase1", "st");
  assert.deepEqual(up.map(u => u.slot), ["head"]);   // rings compared as a pair: {100,102} == {102,100}
  assert.equal(up[0].gain, 15.0);
});

test("custom: enchant gaps name the better enchant", () => {
  const gaps = C.enchantGaps({ hands: [15063, 8206] }, guide, items);
  assert.equal(gaps.length, 1); assert.equal(gaps[0].best.id, 2563); assert.equal(gaps[0].gain, 3.7);
});

test("custom: IBR talents advised to Spearing with the sim's gain", () => {
  const a = C.talentAdvice("30303213002-050530045122100231", guide);
  assert.equal(a.length, 1); assert.match(a[0].text, /Spearing Strike/); assert.match(a[0].text, /9\.5/);
  assert.deepEqual(C.talentAdvice("30303213102-050530035122100231", guide), []);
});

test("custom: a ring upgrade replaces the ring that is not BiS", () => {
  const g2 = { gear: { tiers: { phase1: { st: { kit: { finger1: [102, 0], finger2: [101, 0] } } } }, gains: {} } };
  const up = C.upgrades({ finger1: [100, 0], finger2: [102, 0] }, g2, items, "phase1", "st");
  assert.equal(up.length, 1); assert.deepEqual([up[0].slot, up[0].from, up[0].to], ["finger1", 100, 101]);
});

test("custom: a lower tier never offers a swap that loses damage or replaces a higher-tier item", () => {
  const g2 = { gear: { tiers: { pre_raid: { st: { kit: { head: [12640, 0], finger1: [100, 0], finger2: [101, 0] } } } },
                       gains: { st: { "head|200": 20.0, "head|12640": 5.0 } } } };
  // wears the raid helm (known gain 20 > 5) and a raid ring (gain unknown, but phase1 is above pre_raid)
  const up = C.upgrades({ head: [200, 0], finger1: [102, 0], finger2: [100, 0] }, g2, items, "pre_raid", "st");
  assert.deepEqual(up.map(u => u.slot + ":" + u.to), []);
});
