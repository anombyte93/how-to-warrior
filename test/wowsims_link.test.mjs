import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const W = require("../js/wowsims_link.js");
const fx = n => readFileSync(new URL("./fixtures/" + n, import.meta.url), "utf8").trim();
const SLOTS = W.SLOTS;
const kitFury = JSON.parse(fx("kit_fury.json"));

test("decode: Fury fixture gives the 17-slot kit encodelink was fed", async () => {
  const r = await W.decodeLink(fx("link_fury.txt"));
  assert.equal(r.ok, true, r.why);
  for (const s of SLOTS) assert.deepEqual(r.kit[s], kitFury[s] || [0, 0], s);
  assert.equal(r.talents, "30303213102-050530035122100231");
  assert.equal(r.className, "Warrior"); assert.equal(r.specField, "dpsWarrior");
});

test("decode: an empty slot reads as [0, 0]", async () => {
  const r = await W.decodeLink(fx("link_partial.txt"));
  assert.equal(r.ok, true); assert.deepEqual(r.kit.waist, [0, 0]); assert.deepEqual(r.kit.head, kitFury.head);
});

test("import: non-Fury link named, gear still read", async () => {
  const r = await W.decodeLink(fx("link_rogue.txt"));
  assert.equal(r.ok, true); assert.equal(r.className, "Rogue");
  assert.match(r.note, /Rogue/); assert.deepEqual(r.kit.head, kitFury.head);
});

test("import: garbage and truncated links give a reason", async () => {
  for (const bad of ["hello", "https://wowsims.com/forever/warrior/dps/#", "#!!!notbase64", fx("link_fury.txt").slice(0, 400)]) {
    const r = await W.decodeLink(bad);
    assert.equal(r.ok, false, bad.slice(0, 30)); assert.match(r.why, /wowsims/i);
  }
});

test("encode: round trip changes only the swapped slot", async () => {
  const a = await W.decodeLink(fx("link_fury.txt"));
  const kit = JSON.parse(JSON.stringify(a.kit)); kit.hands = [867, 8206];
  const link = await W.encodeWithKit(a, kit);
  assert.ok(link.startsWith("https://wowsims.com/forever/warrior/dps/#"));
  const b = await W.decodeLink(link);
  assert.equal(b.ok, true);
  for (const s of SLOTS) assert.deepEqual(b.kit[s], s === "hands" ? [867, 8206] : a.kit[s], s);
  assert.equal(b.talents, a.talents);
  assert.deepEqual(W.withoutEquipment(b.player), W.withoutEquipment(a.player));   // buffs, rotation, consumables untouched
});

test("json export: same kit as the link", async () => {
  const j = W.parseJsonExport(fx("settings_fury.json"));
  const l = await W.decodeLink(fx("link_fury.txt"));
  assert.equal(j.ok, true); assert.deepEqual(j.kit, l.kit); assert.equal(j.talents, l.talents);
});

test("json export: bad JSON gives a reason", () => {
  const r = W.parseJsonExport("{not json"); assert.equal(r.ok, false); assert.match(r.why, /wowsims/i);
});

test("import: a link whose + became spaces in a URL still reads", async () => {
  const link = fx("link_fury.txt");
  assert.ok(link.includes("+"), "fixture has a + to test with");
  const r = await W.decodeLink(link.replace(/\+/g, " "));
  assert.equal(r.ok, true, r.why);
});

test("import: a decompression bomb is refused quickly", async () => {
  const zlib = await import("node:zlib");
  const bomb = zlib.deflateSync(Buffer.alloc(48 * 1024 * 1024, 0x08)).toString("base64");
  const t0 = Date.now(); const r = await W.decodeLink("https://wowsims.com/forever/warrior/dps/#" + bomb);
  assert.equal(r.ok, false); assert.ok(Date.now() - t0 < 3000, "took " + (Date.now() - t0) + " ms");
});

test("import: only a wowsims address is kept for the Try-it link", async () => {
  const hash = fx("link_fury.txt").split("#")[1];
  const r = await W.decodeLink("javascript:alert(1)//#" + hash);
  assert.equal(r.ok, true);
  assert.ok((await W.encodeWithKit(r, r.kit)).startsWith("https://wowsims.com/forever/warrior/dps/#"));
});
