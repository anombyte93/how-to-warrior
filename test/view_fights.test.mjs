import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const F = require("../js/view_fights.js");
const g = JSON.parse(readFileSync(new URL("../data/guide.json", import.meta.url)));
const items = JSON.parse(readFileSync(new URL("../data/items.json", import.meta.url)));
const all = g.fights.flatMap(r => r.bosses);

test("fights: tiles for every boss in the raid", () => {
  for (const r of g.fights) assert.equal((F.tiles(g, r.raid).match(/data-boss=/g) || []).length, r.bosses.length);
});
test("fights: timeline markers in range 0-100%", () => {
  for (const b of all) for (const m of F.detail(g, items, b.key).matchAll(/class='mk' style='left:([\d.]+)%'/g)) {
    const x = Number(m[1]); assert.ok(x >= 0 && x <= 100, b.key + " " + x);
  }
});
test("fights: bad video id renders no video", () => {
  const g2 = JSON.parse(JSON.stringify(g)); const b = g2.fights[0].bosses[0]; b.video = { id: "x\"><script>", start: 0 };
  const h = F.detail(g2, items, b.key);
  assert.doesNotMatch(h, /data-yt=/); assert.doesNotMatch(h, /<script/);
});
test("fights: no iframe before click; facade uses the thumbnail", () => {
  const b = all.find(x => x.video);
  const h = F.detail(g, items, b.key);
  assert.doesNotMatch(h, /<iframe/); assert.match(h, new RegExp("i\\.ytimg\\.com/vi/" + b.video.id + "/hqdefault\\.jpg"));
});
test("fights: don't-die shows at most 3 then details", () => {
  const b = all.find(x => x.dont_die.length > 3) || all[0];
  const h = F.detail(g, items, b.key);
  const top = h.slice(0, h.indexOf("<details") > 0 ? h.indexOf("<details") : h.length);
  assert.ok((top.match(/class='dd'/g) || []).length <= 3);
});
test("fights: unknown boss key renders nothing harmful", () => {
  assert.equal(F.detail(g, items, "__proto__"), ""); assert.equal(F.detail(g, items, "constructor"), "");
});
test("fights: Spearing badge on Dragonkin/Giant bosses only", () => {
  const h = F.tiles(g, "Hyjal Summit");
  const tile = k => h.slice(h.indexOf("data-boss='" + k + "'"), h.indexOf("</button>", h.indexOf("data-boss='" + k + "'")));
  assert.match(tile("hyjal_nythus"), /Spearing \+75%/); assert.doesNotMatch(tile("hyjal_bandalar"), /Spearing \+75%/);
});
test("fights: the Onyxia tab value is escaped, so the tab works", () => {
  const h = F.tiles(g, "Onyxia's Lair");
  assert.match(h, /data-val='Onyxia&#39;s Lair'/); assert.match(h, /data-boss='onyxia'/);
});
test("fights: odd raid values from the URL fall back to the first raid", () => {
  assert.doesNotThrow(() => F.tiles(g, "__proto__")); assert.match(F.tiles(g, "constructor"), /data-boss=/);
});
test("types: only types with a swap get a card; the rest are one line; labels are spaced", () => {
  const h = F.typeChips(g, items);
  const withSwap = g.types.filter(t => t.swaps.length).length;
  assert.equal((h.match(/class='chip'/g) || []).length, withSwap);
  assert.match(h, /No swap needed:/); assert.match(h, /Forest Grassland/); assert.doesNotMatch(h, /ForestGrassland/);
});
const marks = h => [...h.matchAll(/class='mk' style='left:([\d.]+)%;top:(-?\d+)px' title='([^']*)'/g)].map(m => ({ x: Number(m[1]), y: Number(m[2]), t: m[3] }));
test("fights: timeline icons never sit on top of each other", () => {
  for (const b of all.filter(x => !x.trash)) { const ms = marks(F.detail(g, items, b.key)); assert.ok(ms.length >= 3, b.key + " markers " + ms.length);
    for (let i = 0; i < ms.length; i++) for (let j = i + 1; j < ms.length; j++)
      assert.ok(Math.abs(ms[i].x - ms[j].x) >= 6 || ms[i].y !== ms[j].y, b.key + ": " + ms[i].t + " / " + ms[j].t); }
});
test("fights: potions are at least 2:00 apart (Forever potion cooldown), none before the pull", () => {
  for (const b of all.filter(x => !x.trash)) {
    const k = Math.max(30, b.kill_s), ts = marks(F.detail(g, items, b.key)).filter(m => /Mighty Rage/.test(m.t)).map(m => m.x / 100 * k).sort((x, y) => x - y);
    assert.ok(ts.length >= 1, b.key);
    for (let i = 1; i < ts.length; i++) assert.ok(ts[i] - ts[i - 1] >= 119, b.key + " " + ts);
  }
});
test("fights: trash shows no boss cooldown timeline", () => {
  for (const b of all.filter(x => x.trash)) assert.doesNotMatch(F.detail(g, items, b.key), /class=.tl./);
});
test("fights: potion markers come from the measured times, no pre-pull potion", () => {
  const g2 = JSON.parse(JSON.stringify(g)); const b = g2.fights[0].bosses.find(x => !x.trash);
  b.potions = [13.5, 133.7]; b.kill_s = 200;
  const ms = marks(F.detail(g2, items, b.key)).filter(m => /Mighty Rage/.test(m.t));
  assert.equal(ms.length, 2); assert.ok(ms.every(m => !/before the pull/.test(m.t)));
  assert.ok(Math.abs(ms[0].x - 13.5 / 200 * 100) < 0.2);
});
