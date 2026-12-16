import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const T = require("../js/view_talents.js");
const g = JSON.parse(readFileSync(new URL("../data/guide.json", import.meta.url)));

test("talents: 3 trees, every talent placed", () => {
  const h = T.render(g, "spec");
  assert.equal((h.match(/class='tree'/g) || []).length, 3);
  const n = g.talent_tree.reduce((a, t) => a + t.talents.length, 0);
  assert.equal((h.match(/class='tal[ '"]/g) || []).length, n);
});
test("talents: Spearing Strike ringed in the spec view, Enrage shows 3/5", () => {
  const h = T.render(g, "spec");
  assert.match(h, /class='tal diff'[^>]*aria-label='Spearing Strike/);
  assert.match(h, /aria-label='Enrage[^']*'[^>]*>.*?<b>3\/5<\/b>/s);
  assert.doesNotMatch(T.render(g, "ibr"), /class='tal diff'[^>]*aria-label='Spearing Strike/);
});
test("talents: an odd value from the URL shows the recommended tree", () => {
  assert.match(T.render(g, "constructor"), /class='tal diff'/);
});
