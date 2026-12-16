// Page-wide rules: every image/video host allowlisted, no media files in the repo, short paragraphs.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const G = require("../js/view_gear.js"), M = require("../js/model.js"), K = require("../js/view_rank.js"), T = require("../js/view_talents.js"),
  V = require("../js/view_rotation.js"), F = require("../js/view_fights.js");
const g = JSON.parse(readFileSync(new URL("../data/guide.json", import.meta.url)));
const items = JSON.parse(readFileSync(new URL("../data/items.json", import.meta.url)));
const ROOT = new URL("..", import.meta.url).pathname;
const st = { targets: 1, targetPct: 100, rage: 30, ready: {}, proc: {} };
const NOHIDE = { raid: false, pvp: false, exalted: false, unseen: false };
function everything() {
  const parts = [readFileSync(join(ROOT, "index.html"), "utf8"), F.consumables(g), F.about(g), T.render(g, "spec"), T.render(g, "ibr"), V.render(g, "st", st), V.render(g, "mt", st), F.typeChips(g, items)];
  for (const p of g.presets) parts.push(G.columns(g, items, p.kits.st.kit, p.kits.st.kit), G.side(g, items, p, "st", p.kits.st.kit), G.mid(g, items, p, "st", p.kits.st.kit, true, {}));
  const kit = g.presets[0].kits.st.kit; parts.push(G.presets(g, "phase1", true));
  for (const s of M.SLOTS) for (const tab of ["item", "ench"]) parts.push(G.picker(g, items, "st", s, kit, { tab, q: "", hide: NOHIDE }));
  for (const x of ["raid", "pre"]) for (const s of ["st", "mt"]) parts.push(K.render(g, items, x, s, kit));
  for (const r of g.fights) { parts.push(F.tiles(g, r.raid, "")); for (const b of r.bosses) parts.push(F.detail(g, items, b.key)); }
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
// The page is for looking and clicking, not reading. What a tab shows before any click stays this short (item and ability names aside).
test("page: no gear table, and few words on screen before a click", () => {
  const h = everything(); assert.doesNotMatch(h, /<table/);
  const words = t => t.replace(/<details[\s\S]*?<\/details>/g, " ").replace(/<span class='nm[^>]*>[^<]*<\/span>/g, " ").replace(/<[^>]+>/g, " ").split(/\s+/).filter(w => /[a-z]{3,}/i.test(w)).length;
  const p = g.presets.find(x => x.key === "phase1"), k = p.kits.st.kit;
  assert.ok(words(G.side(g, items, p, "st", k)) < 30, "sidebar"); assert.ok(words(G.mid(g, items, p, "st", k, false, {})) < 30, "panel " + words(G.mid(g, items, p, "st", k, false, {})));
  assert.ok(words(V.render(g, "st", st)) < 200, "rotation " + words(V.render(g, "st", st))); assert.ok(words(T.render(g, "spec")) < 60, "talents");
  for (const r of g.fights) for (const b of r.bosses) assert.ok(words(F.detail(g, items, b.key)) < 60, b.name + " " + words(F.detail(g, items, b.key)));
});
test("page: no pre-pull potion advice anywhere (Forever: potions every 2:00, no lockout)", () => {
  const h = everything() + JSON.stringify(g.rotation);
  assert.doesNotMatch(h, /before the pull|pre-pull potion|Never a third|one at 20%/i);
});
