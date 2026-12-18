// Boss guides: the order of the sections, the cooldown line, and the numbers from your own gear.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url), J = n => JSON.parse(readFileSync(new URL("../data/" + n + ".json", import.meta.url)));
const F = require("../js/view_fights.js"), P = require("../js/plan_runs.js"), R = require("../js/rotation_words.js"), M = require("../js/model.js"), g = P.enemies(J("guide"), J("sim")), items = J("items"), all = g.fights.flatMap(r => r.bosses);
test("bosses: a portrait for every boss in the raid, one of them open", () => { for (const r of g.fights) { const h = F.strip(g, r.raid, r.bosses[0].key); assert.equal((h.match(/data-boss=/g) || []).length, r.bosses.length); assert.equal((h.match(/class='face'[^>]*aria-pressed='true'/g) || []).length, 1); } });
test("bosses: sections come in the order raid guides use, and the side list matches them", () => {
  const order = ["intro", "quick", "mech", "gear", "video"];
  for (const b of all) { const h = F.guide(g, items, b.key, {}), got = [...h.matchAll(/id='g-(\w+)'/g)].map(m => m[1]), nav = [...h.matchAll(/data-gsec='(\w+)'/g)].map(m => m[1]); assert.deepEqual(got, order.filter(x => got.includes(x)), b.key); assert.deepEqual(nav, got); for (const k of ["intro", "quick", "gear"]) assert.ok(got.includes(k), b.key + " " + k); }
});
test("bosses: your own DPS and gains are shown when they exist, and never made up", () => {
  const b = all.find(x => x.swaps.length > 1), s = b.swaps[0], k = s.slot + ":" + s.to;
  assert.match(F.guide(g, items, b.key, {}), /not worked out yet/); const h = F.guide(g, items, b.key, { dps: 1234.5, who: "Best in slot", gains: { [k]: { d: 12.3, e: 1 }, all: { d: 20, e: 1 } } }); assert.match(h, /1234\.5/); assert.match(h, /\+12\.3 DPS/); assert.match(h, /\+20\.0 DPS/);
  assert.doesNotMatch(F.guide(g, items, b.key, { tank: true }), /data-simboss/);
});
test("bosses: every swap is simmed with that item in that slot, and a worn item changes nothing", () => { for (const b of all) for (const j of P.boss(b, b.kit, {})) { const [, slot, to] = j.id.split(":"); if (slot === "all") continue; const tw = M.TWIN[slot]; assert.ok(M.id(j.kit, slot) === Number(to) || tw && M.id(j.kit, tw) === Number(to), b.key + " " + j.id); } });
test("bosses: Death Wish goes in the pull only when a second one fits, else before Execute starts", () => {
  for (const b of all) { const f = R.forBoss(b), h = F.guide(g, items, b.key, {}); if (b.trash) { assert.ok(f.dwPull); assert.doesNotMatch(h, /class=.tl./); continue; } assert.equal(f.dwPull, b.kill_s >= 198, b.key); const m = marks(h).filter(x => /Death Wish/.test(x.t)); assert.equal(m.length, f.dwPull ? 2 : 1, b.key); if (!f.dwPull) assert.ok(m[0].x < 80, b.key); }
});
const marks = h => [...h.matchAll(/class='mk' style='left:([\d.]+)%;top:(-?\d+)px' title='([^']*)'/g)].map(m => ({ x: Number(m[1]), y: Number(m[2]), t: m[3] }));
test("bosses: timeline icons stay inside the line and never sit on top of each other", () => {
  for (const b of all.filter(x => !x.trash)) { const ms = marks(F.guide(g, items, b.key, {})); assert.ok(ms.length >= 3, b.key); for (const m of ms) assert.ok(m.x >= 0 && m.x <= 100); for (let i = 0; i < ms.length; i++) for (let j = i + 1; j < ms.length; j++) assert.ok(Math.abs(ms[i].x - ms[j].x) >= 6 || ms[i].y !== ms[j].y, b.key + ": " + ms[i].t + " / " + ms[j].t); }
});
test("bosses: potions are at least 2:00 apart", () => { for (const b of all.filter(x => !x.trash)) { const k = Math.max(30, b.kill_s), ts = marks(F.guide(g, items, b.key, {})).filter(m => /Mighty Rage/.test(m.t)).map(m => m.x / 100 * k).sort((x, y) => x - y); assert.ok(ts.length >= 1, b.key); for (let i = 1; i < ts.length; i++) assert.ok(ts[i] - ts[i - 1] >= 119, b.key + " " + ts); } });
test("bosses: a bad video id renders no video, and no iframe before a click", () => { const g2 = JSON.parse(JSON.stringify(g)), b = g2.fights[0].bosses[0]; b.video = { id: "x\"><script>", start: 0 }; const h = F.guide(g2, items, b.key, {}); assert.doesNotMatch(h, /data-yt=|<script/); const v = all.find(x => x.video); assert.doesNotMatch(F.guide(g, items, v.key, {}), /<iframe/); });
test("bosses: every guide can wear its kit and show its pull", () => { for (const b of all) { const h = F.guide(g, items, b.key, {}); assert.match(h, new RegExp("data-wear='" + b.key + "'")); assert.match(h, new RegExp("data-gorot='" + b.key + "'")); assert.equal(F.find(g, b.key), b); } });
test("bosses: no kit needs an Exalted reputation", () => { const bad = new Set(); for (const b of all) for (const [i] of Object.values(b.kit)) if ((items[String(i)] || {}).rep === "Exalted" && i !== 19325) bad.add(b.name + ": " + items[String(i)].n); assert.deepEqual([...bad], []); });
test("bosses: odd keys and raid names from the URL are harmless", () => { for (const k of ["__proto__", "constructor", "", undefined]) assert.match(F.guide(g, items, k, {}), /Pick a boss/); assert.match(F.strip(g, "constructor", ""), /data-boss=/); assert.match(F.strip(g, "Onyxia's Lair", ""), /data-val='Onyxia&#39;s Lair'/); });
test("enemy types: only types with a swap get a card, with the gain once it is known", () => {
  const kit = g.presets.find(p => p.key === "phase1").kits.st.kit, plan = P.types(g, kit, {}), h = F.typeChips(g, items, plan, {}, false); assert.equal((h.match(/class='chip'/g) || []).length, new Set(plan.map(p => p.label)).size); assert.doesNotMatch(h, /<b>[A-Z][a-z]+[A-Z]/);
  const p = plan.find(x => !x.same); assert.match(F.typeChips(g, items, plan, { [p.mob + ":" + p.swap.to]: { d: 7.7, e: 1 } }, false), /\+7\.7 DPS/);
});
test("bosses: a time after the usual kill is struck out and explained; an item that loses DPS says so and comes last", () => {
  const b = all.find(x => x.key === "hyjal_bandalar"), gains = {}; b.swaps.forEach((s, i) => { gains[s.slot + ":" + s.to] = { d: i ? -9 : 12, e: 1 }; }); const h = F.guide(g, items, b.key, { dps: 1000, gains, who: "x" });
  assert.match(h, /class='late'>~2:15/); assert.match(h, /Struck-out times/); assert.doesNotMatch(h, /class='late'>~1:15/); assert.ok((h.match(/worse on your gear|only with the whole set/g) || []).length === b.swaps.length - 1); assert.ok(h.indexOf("+12.0 DPS") < h.indexOf("&minus;9.0 DPS"));
  for (const x of all) assert.doesNotMatch(F.guide(g, items, x.key, {}), /<ul class='qs'><\/ul>/, x.key);
});
test("boss page: the raid kit's best changes here by day and at night, from the fight's own conditions", () => {
  const b = g.fights.flatMap(r => r.bosses).find(x => x.key === "hyjal_bandalar"); assert.ok(b);
  const c = (g.cond_kits || {})["boss:hyjal_bandalar"]; assert.ok(c && c.Day && c.Night);
  const h = F.guide(g, items, b.key, {});
  assert.match(h, /By day/); assert.match(h, /At night/); assert.match(h, /Eskhandar(&#39;|')s Collar/);
});
