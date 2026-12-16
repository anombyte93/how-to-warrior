import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const R = require("../js/render.js"), C = require("../js/custom.js"), W = require("../js/wowsims_link.js");
const g = JSON.parse(readFileSync(new URL("../data/guide.json", import.meta.url)));
const items = JSON.parse(readFileSync(new URL("../data/items.json", import.meta.url)));

test("render: overview names the Spearing Strike change", () => {
  assert.match(R.overview(g), /Spearing Strike/);
});

test("render: gear shows all 17 slots for Phase 1 BiS", () => {
  const h = R.gear(g, items, "phase1", "st");
  assert.equal((h.match(/<tr><td>/g) || []).length, 17);
  assert.match(h, /DPS in the sim/);
});

test("render: an item name is escaped", () => {
  const evil = Object.assign({}, items, { "1": { n: "<script>x</script>", t: 1, q: 4 } });
  const g2 = JSON.parse(JSON.stringify(g)); g2.gear.tiers.phase1.st.kit.head = [1, 0];
  const h = R.gear(g2, evil, "phase1", "st");
  assert.ok(!h.includes("<script>x"), "raw script tag rendered"); assert.match(h, /&lt;script&gt;/);
});

test("render: unknown item says it is not in this guide", () => {
  const g2 = JSON.parse(JSON.stringify(g)); g2.gear.tiers.phase1.st.kit.head = [999999, 0];
  assert.match(R.gear(g2, items, "phase1", "st"), /item 999999.*not in this guide/);
});

test("render: Spearing note on Dragonkin fights only", () => {
  const h = R.fights(g, items, "Hyjal Summit");
  const card = id => h.slice(h.indexOf("id='boss-" + id + "'"), h.indexOf("</article>", h.indexOf("id='boss-" + id + "'")));
  assert.match(card("hyjal_nythus"), /Spearing Strike hits this one/);
  assert.doesNotMatch(card("hyjal_bandalar"), /Spearing Strike hits this one/);
});

test("render: your gear from an imported link", async () => {
  const imp = await W.decodeLink(readFileSync(new URL("./fixtures/link_fury.txt", import.meta.url), "utf8").trim());
  const h = R.yourGear(imp, g, items, C, "phase1", "st");
  assert.match(h, /Hit from gear:/); assert.match(h, /Phase 1 BiS/);
  const bad = R.yourGear({ ok: false, why: "This does not look like a wowsims link." }, g, items, C, "phase1", "st");
  assert.match(bad, /class='err'/);
});

test("render: enchant runner-up shows a plain signed gap and never repeats the best's name", () => {
  const g2 = JSON.parse(JSON.stringify(g));
  g2.enchants = { "7": [{ id: 1, name: "A", gain: 3.7, source: "x", dmg: true }, { id: 2, name: "B", gain: 0.1, source: "y", dmg: true }, { id: 3, name: "A", gain: 3.0, source: "z", dmg: true }] };
  const h = R.enchants(g2);
  assert.match(h, /B \(-3\.6\)/); assert.doesNotMatch(h, /\+-/); assert.doesNotMatch(h, /A \(/);
});

test("render: a slot whose enchants add no DPS says so", () => {
  const g2 = JSON.parse(JSON.stringify(g));
  g2.enchants = { "3": [{ id: 1, name: "Flame Mantle", gain: 0, source: "x", dmg: false }, { id: 2, name: "Frost Mantle", gain: 0, source: "y", dmg: false }],
                  "1": [{ id: 5, name: "Libram", gain: 0, source: "q", dmg: true }] };   // already worn: gain 0, still the one to take
  const h = R.enchants(g2);
  assert.match(h, /No Phase 1 enchant here adds damage/); assert.match(h, /<b>Libram<\/b>/);
});

test("render: odd option values from the URL never break a section", () => {
  for (const [t, s] of [["__proto__", "constructor"], ["phase1", "toString"], ["nope", "valueOf"]]) {
    const h = R.gear(g, items, t, s);
    assert.equal((h.match(/<tr><td>/g) || []).length, 17, t + "/" + s);
  }
  assert.doesNotThrow(() => R.talents(g, "constructor")); assert.doesNotThrow(() => R.fights(g, items, "__proto__"));
});

test("render: tab values with quotes are escaped, so the Onyxia tab works", () => {
  const h = R.fights(g, items, "Onyxia's Lair");
  assert.match(h, /data-val='Onyxia&#39;s Lair'/);
  assert.match(h, /id='boss-onyxia'/);
});

test("render: your gear says when a tier has no kit for that fight, never 'you already wear it'", () => {
  const g2 = JSON.parse(JSON.stringify(g)); g2.gear.tiers.pre_raid = { st: g.gear.tiers.phase1.st };
  const imp = { ok: true, kit: { head: [1, 0] }, talents: "" };
  const h = R.yourGear(imp, g2, items, C, "pre_raid", "mt");
  assert.doesNotMatch(h, /already wear/); assert.match(h, /Not simmed for this choice/);
});

test("render: the Both kit's number is labelled as the average of the two fights", () => {
  assert.match(R.gear(g, items, "phase1", "blend"), /average of the single-target and multi-target fights/);
});

test("render: with nothing to gain the page says nothing in the tier beats your gear", () => {
  const kit = JSON.parse(JSON.stringify(g.gear.tiers.phase1.st.kit));
  const h = R.yourGear({ ok: true, kit, talents: "" }, g, items, C, "phase1", "st");
  assert.match(h, /Nothing in this tier beats what you wear/);
});
