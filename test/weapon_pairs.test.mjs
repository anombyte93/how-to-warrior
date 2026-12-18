// Weapon pairs on the gear tab (18 Dec: "it should show weapon COMBOS as well ... be able to easily pick from the list"):
// every main hand + off hand pair simmed on a kit, the set pairs with where they rank, a search, and one press wears both.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { open } from "./helpers/page.mjs";
const require = createRequire(import.meta.url);
const M = require("../js/model.js"), K = require("../js/view_rank.js"), U = require("../js/ui.js");
const g = JSON.parse(readFileSync(new URL("../data/guide.json", import.meta.url)));
const items = JSON.parse(readFileSync(new URL("../data/items.json", import.meta.url)));
const pre = k => g.presets.find(p => p.key === k), fury = g.presets.filter(p => p.group !== "Tank");
const DAL = [12940, 12939], TEEBU = 1728;
const rows = h => [...h.matchAll(/<li><button type='button' class='rk[^']*' data-pair='(\d+):(\d+)' aria-pressed='(true|false)'>(.*?)<\/button><\/li>/g)].map(m => ({ mh: Number(m[1]), oh: Number(m[2]), on: m[3] === "true", html: m[4], no: Number(/<span class='no'>(\d+)<\/span>/.exec(m[4])[1]) }));
const clean = h => { for (const w of ["undefined", "NaN", "Infinity", "[object"]) assert.ok(!h.includes(w), w + " in ..." + h.slice(Math.max(0, h.indexOf(w) - 80), h.indexOf(w) + 30)); };

test("weapon pairs: the data holds every simmed pair of each Fury kit, best first, and each set pair is in every list", () => {
  for (const p of fury) for (const s of ["st", "mt"]) {
    const l = g.weapon_pairs[p.key][s]; assert.ok(l.length > 150, p.key + " " + s + ": " + l.length);
    for (let i = 0; i < l.length; i++) { const [a, o, d] = l[i]; assert.ok(items[String(a)] && items[String(o)] && typeof d === "number"); if (i) assert.ok(d <= l[i - 1][2], "best first"); }
    for (const x of Object.values(g.weapon_pair_sets)) assert.ok(l.some(([a, o]) => a === x.mh && o === x.oh), x.name + " in " + p.key + " " + s);
  }
});
test("weapon pairs: the list shows the best ten, then each set pair at its own rank with its bonus", () => {
  for (const p of fury) for (const s of ["st", "mt"]) {
    const l = g.weapon_pairs[p.key][s], h = K.weapons(g, items, p, s, M.kitOf(p, s).kit, {}), r = rows(h); clean(h);
    assert.match(h, /<h3>Weapon pairs<\/h3>/); assert.match(h, /data-wq/);
    assert.deepEqual(r.slice(0, 10).map(x => [x.mh, x.oh, x.no]), l.slice(0, 10).map(([a, o], i) => [a, o, i + 1]));
    for (const x of Object.values(g.weapon_pair_sets)) { const at = l.findIndex(([a, o]) => a === x.mh && o === x.oh), row = r.find(y => y.mh === x.mh && y.oh === x.oh);
      assert.ok(row, x.name + " is shown"); assert.equal(row.no, at + 1); assert.ok(row.html.includes(U.esc(x.name)), x.name); assert.match(row.html, /counted/); }
    const own = [M.id(M.kitOf(p, s).kit, "mh"), M.id(M.kitOf(p, s).kit, "oh")], mine = r.filter(x => x.mh === own[0] && x.oh === own[1]);   // two lists were simmed without the kit's own pair as a row
    if (l.some(([a, o]) => a === own[0] && o === own[1])) { assert.equal(mine.length, 1, "the kit's own pair is shown"); assert.match(mine[0].html, /this kit/); assert.ok(mine[0].on); }
    assert.match(h, new RegExp("data-wmore[^>]*>Show all " + l.length));
    assert.equal((h.match(/class='iw /g) || []).length, (h.match(/data-tip='item:\d+'/g) || []).length, "every icon has a tooltip");
  }
  const dal = rows(K.weapons(g, items, pre("pre_now"), "st", pre("pre_now").kits.st.kit, {})).find(x => x.mh === DAL[0] && x.oh === DAL[1]);
  assert.match(dal.html, /Dal&#39;Rend&#39;s Arms/); assert.match(dal.html, /\+50 Attack Power/); assert.ok(dal.no > 60, "Dal'Rend's pair sits below the old cut of 60");
});
test("weapon pairs: a search finds a weapon in either hand, at its true rank; all of them on request", () => {
  const p = pre("pre_now"), l = g.weapon_pairs.pre_now.st, kit = p.kits.st.kit;
  const r = rows(K.weapons(g, items, p, "st", kit, { q: "dal'REND" })), want = l.map((x, i) => [x[0], x[1], i + 1]).filter(([a, o]) => /dal'rend/i.test(items[String(a)].n) || /dal'rend/i.test(items[String(o)].n));
  assert.ok(want.length > 3); assert.deepEqual(r.map(x => [x.mh, x.oh, x.no]), want);
  assert.ok(r.some(x => x.mh === DAL[0] && x.oh !== DAL[1]), "the main hand alone, with another off hand");
  assert.match(K.weapons(g, items, p, "st", kit, { q: "zzzz" }), /No pair has/);
  assert.equal(rows(K.weapons(g, items, p, "st", kit, { more: true })).length, l.length);
  const bad = K.weapons(g, items, p, "st", kit, { q: "<img src=x onerror='1'>\"" }); assert.ok(!bad.includes("<img src=x"), "the search text is escaped");
});
test("weapon pairs: the pair the kit wears is marked, and a proc the sim leaves out is named", () => {
  const p = pre("phase1"), l = g.weapon_pairs.phase1.st, kit = M.copy(p.kits.st.kit);
  let r = rows(K.weapons(g, items, p, "st", kit, {})); assert.deepEqual(r.filter(x => x.on).map(x => [x.mh, x.oh]), [[M.id(kit, "mh"), M.id(kit, "oh")]]);
  kit.mh = [l[5][0], 0]; kit.oh = [l[5][1], 0]; r = rows(K.weapons(g, items, p, "st", kit, {})); assert.deepEqual(r.filter(x => x.on).map(x => x.no), [6]);
  const t = rows(K.weapons(g, items, pre("pre_now"), "mt", kit, { q: "teebu" })); assert.ok(t.length && t.every(x => x.mh === TEEBU || x.oh === TEEBU));
  for (const x of t) assert.match(x.html, /proc is not simmed/);
});
test("weapon pairs: nothing for a tank kit, imported gear or a kit with no list", () => {
  for (const p of g.presets.filter(x => x.group === "Tank")) assert.equal(K.weapons(g, items, p, "st", p.kits.st.kit, {}), "");
  assert.equal(K.weapons(g, items, { key: "mine", group: "Yours" }, "st", {}, {}), ""); assert.equal(K.weapons(g, items, undefined, "st", {}, {}), "");
  assert.equal(K.weapons({}, items, pre("phase1"), "st", {}, {}), ""); assert.equal(K.weapons(g, items, { key: "__proto__" }, "st", {}, {}), "");
});
test("page: the ranking column carries the pairs; a press wears both hands; search and show-all redraw the list only", async () => {
  const p = await open(""); p.fire("click", "preset", "pre_now");
  assert.match(p.html("rank"), /<h3>Weapon pairs<\/h3>/); assert.match(p.html("rank"), /data-sec='wpairs'/);
  const name = id => U.esc(items[String(id)].n);
  assert.ok(!p.html("cols").includes(name(DAL[0])));
  p.fire("click", "pair", DAL.join(":"));
  assert.ok(p.html("cols").includes(name(DAL[0])) && p.html("cols").includes(name(DAL[1])), "both hands are worn");
  assert.deepEqual(rows(p.html("rank")).filter(x => x.on).map(x => [x.mh, x.oh]), [DAL]);
  const ench = k => (k.match(/data-slot='(mh|oh)' data-tip='item:\d+(:\d+)?'/g) || []).map(x => /:\d+:(\d+)'$/.exec(x)).map(x => x && x[1]);
  assert.deepEqual(ench(p.html("cols")), ["1900", "1900"], "each hand keeps its enchant");
  p.fire("input", "wq", "", { value: "teebu" }); const t = rows(p.html("wpairs")); assert.ok(t.length && t.every(x => x.mh === TEEBU || x.oh === TEEBU));
  p.fire("input", "wq", "", { value: "" }); p.fire("click", "wmore"); assert.equal(rows(p.html("wpairs")).length, g.weapon_pairs.pre_now.st.length);
  p.fire("click", "pair", "1:2"); p.fire("click", "pair", "x"); assert.ok(p.html("cols").includes(name(DAL[0])), "a pair that is not in the list changes nothing");
  p.fire("click", "preset", "tank_main"); assert.ok(!p.html("rank").includes("Weapon pairs"));
});
