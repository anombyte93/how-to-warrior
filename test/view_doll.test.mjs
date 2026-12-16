import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const D = require("../js/view_doll.js");
const g = JSON.parse(readFileSync(new URL("../data/guide.json", import.meta.url)));
const items = JSON.parse(readFileSync(new URL("../data/items.json", import.meta.url)));

test("doll: 17 slot buttons", () => {
  assert.equal((D.render(g, items, "phase1", "st", null).match(/<button[^>]*data-slot=/g) || []).length, 17);
});
test("doll: item without icon keeps the slot", () => {
  const it = Object.assign({}, items, { "1": { n: "No Icon", t: 1, q: 3 } });
  const g2 = JSON.parse(JSON.stringify(g)); g2.gear.tiers.phase1.st.kit.head = [1, 0];
  const h = D.render(g2, it, "phase1", "st", null);
  const head = h.slice(h.indexOf("data-slot='head'"), h.indexOf("</button>", h.indexOf("data-slot='head'")));
  assert.match(head, /class='ic'/);
});
test("doll: imported upgrade shows a +badge only where a gain > 0", () => {
  const kit = JSON.parse(JSON.stringify(g.gear.tiers.phase1.st.kit));
  const k = Object.keys(g.gear.gains.st).find(x => x.startsWith("hands|") && x !== "hands|" + kit.hands[0] && g.gear.gains.st[x] < g.gear.gains.st["hands|" + kit.hands[0]] - 1);
  kit.hands = [Number(k.split("|")[1]), 0];
  const h = D.render(g, items, "phase1", "st", { ok: true, kit, talents: "" });
  assert.equal((h.match(/class='up'/g) || []).length, 1);
});
test("doll: popover lists at most 6 alts with bars, best first", () => {
  const h = D.popover(g, items, "phase1", "st", null, "hands");
  const n = (h.match(/class='bar'/g) || []).length; assert.ok(n >= 1 && n <= 6, String(n));
  const w = [...h.matchAll(/style='width:(\d+)%'/g)].map(m => Number(m[1]));
  assert.deepEqual(w, [...w].sort((a, b) => b - a));
});
test("doll: hit gauge marks 8%", () => {
  assert.match(D.render(g, items, "phase1", "st", null), /class='gauge'[^>]*>.*class='cap' style='left:66\.7%'/s);
});
test("doll: each slot names its item", () => {
  const h = D.render(g, items, "phase1", "st", null), kit = g.gear.tiers.phase1.st.kit;
  const head = h.slice(h.indexOf("data-slot='head'"), h.indexOf("</button>", h.indexOf("data-slot='head'")));
  assert.match(head, new RegExp("class='nm'>" + items[String(kit.head[0])].n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
});
