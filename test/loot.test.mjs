// Where items come from (data/loot.json, js/loot.js): every raid item names its boss or says it is not recorded, and a link only ever
// goes to a boss guide that exists. Hayden, 22 Dec 2026: "it should show what boss its from with a link to the boss guide".
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const need = createRequire(import.meta.url), J = n => JSON.parse(readFileSync(new URL("../data/" + n + ".json", import.meta.url), "utf8"));
const Lo = need("../js/loot.js"), L = J("loot"), I = J("items"), G = J("guide"), keys = new Set(G.fights.flatMap(r => r.bosses.map(b => b.key)));

test("loot: the items he named say their boss, the raid and the chance", () => {
  assert.deepEqual(Lo.of(L, I, 278478).map(x => [x.text, x.boss]), [["Drops from Valdrus Blackthorne, Hyjal Summit, 21%", "hyjal_wild_king"]]);
  const d = Lo.of(L, I, 647); assert.ok(d.length >= 2 && d.every(x => x.boss === "" && /^Drops from .+, .+/.test(x.text)), JSON.stringify(d));
  assert.equal(Lo.of(L, I, 278218)[0].boss, "hyjal_time_lost_battalion", "Vaelorian is one of the Time-Lost Battalion"); assert.equal(Lo.of(L, I, 278407)[0].boss, "hyjal_council_of_thorns");
});
test("loot: every raid item has a line, and every link goes to a guide that exists", () => {
  let linked = 0, raid = 0; for (const [id, it] of Object.entries(I)) { const rows = Lo.of(L, I, id); assert.ok(rows.length && rows.every(r => r.text && !/undefined|null|NaN/.test(r.text)), id + " " + JSON.stringify(rows));
    for (const r of rows) if (r.boss) assert.ok(keys.has(r.boss), id + ": " + r.boss); if (it.k !== "raid" && it.k !== "token") continue; raid++; if (rows.some(r => r.boss)) linked++; }
  assert.ok(raid > 200 && linked / raid > 0.8, linked + " of " + raid + " raid items link to a guide");
});
test("loot: nothing known is said plainly, and never becomes a link", () => {
  assert.deepEqual(Lo.of({ items: {} }, { 5: { k: "raid", src: "a loot list" } }, 5), [{ text: "Boss not recorded", boss: "", kind: "t" }]);
  assert.deepEqual(Lo.of(null, {}, 5), [{ text: "Source not recorded", boss: "", kind: "t" }]); assert.equal(Lo.of(L, I, "__proto__")[0].boss, "");
  const x = Lo.line({ npcs: { 9: ["Umbrinoth"] }, zones: { 1: "The Barrow Deeps" } }, ["d", 9, 1, ""]); assert.equal(x.text, "Drops from Umbrinoth, The Barrow Deeps"); assert.equal(x.boss, "", "a boss with no guide has no link");
});
test("loot: each boss guide lists its drops, once each", () => {
  for (const k of keys) { const l = Lo.byBoss(L, k); assert.equal(new Set(l.map(x => x.id)).size, l.length, k); for (const x of l) assert.ok(Lo.of(L, I, x.id).some(r => r.boss === k), k + " " + x.id); if (!k.startsWith("trash_")) assert.ok(l.length >= 5, k + " has " + l.length); }
  assert.ok(Lo.byBoss(L, "hyjal_wild_king").some(x => x.id === 278478 && Math.round(x.pct) === 21));
});
