// Page-wide rules: every image/video host allowlisted, no media files in the repo, short paragraphs.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const R = require("../js/render.js"), D = require("../js/view_doll.js"), T = require("../js/view_talents.js"),
  V = require("../js/view_rotation.js"), F = require("../js/view_fights.js");
const g = JSON.parse(readFileSync(new URL("../data/guide.json", import.meta.url)));
const items = JSON.parse(readFileSync(new URL("../data/items.json", import.meta.url)));
const ROOT = new URL("..", import.meta.url).pathname;
const st = { targets: 1, targetPct: 100, rage: 30, ready: {}, proc: {} };
function everything() {
  const parts = [readFileSync(join(ROOT, "index.html"), "utf8"), R.overview(g), R.consumables(g), R.r14(g), R.method(g),
    D.render(g, items, "phase1", "st", null), T.render(g, "spec"), T.render(g, "ibr"), V.render(g, "st", st), V.render(g, "mt", st), F.typeChips(g, items)];
  for (const r of g.fights) { parts.push(F.tiles(g, r.raid)); for (const b of r.bosses) parts.push(F.detail(g, items, b.key)); }
  for (const s of D.LABEL ? Object.keys(D.LABEL) : []) parts.push(D.popover(g, items, "phase1", "st", null, s));
  return parts.join("\n");
}
test("page: every img src, background and iframe host is allowlisted", () => {
  const h = everything(), bad = [];
  for (const m of h.matchAll(/(?:src=|url\()['"]?(https?:\/\/[^'")\s]+)/g)) {
    const host = new URL(m[1]).host;
    if (!["wow.zamimg.com", "i.ytimg.com", "www.youtube-nocookie.com"].includes(host)) bad.push(m[1]);
  }
  assert.deepEqual(bad, []);
  assert.doesNotMatch(h, /fonts\.googleapis|fonts\.gstatic/);
});
test("page: no image or video files in the repo", () => {
  const walk = d => readdirSync(d).flatMap(n => { const p = join(d, n); if (n === ".git" || n === "node_modules") return [];
    return statSync(p).isDirectory() ? walk(p) : [p]; });
  assert.deepEqual(walk(ROOT).filter(f => /\.(png|jpe?g|webp|gif|mp4|webm|avif)$/i.test(f)), []);
});
test("page: no paragraph over 220 characters", () => {
  const long = [...everything().matchAll(/<p[^>]*>([\s\S]*?)<\/p>/g)].map(m => m[1].replace(/<[^>]+>/g, "")).filter(t => t.length > 220);
  assert.deepEqual(long, []);
});
test("page: overview is tiles with the three headline numbers", () => {
  const h = R.overview(g);
  assert.equal((h.match(/class='tile'/g) || []).length, 3);
  assert.match(h, new RegExp(Math.round(g.gear.tiers.phase1.st.dps).toString()));
});
test("page: no pre-pull potion advice anywhere (Forever: potions every 2:00, no lockout)", () => {
  const h = everything() + JSON.stringify(g.rotation);
  assert.doesNotMatch(h, /before the pull|pre-pull potion|Never a third|one at 20%/i);
});
