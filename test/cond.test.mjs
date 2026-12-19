// Conditions: time of day, enemy type and area. The options, the boss they come from, the bar, the Settings table and the
// boss page's day and night rows. Real data first; test/fixtures/cond_next.json adds the shapes that are still coming.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { open } from "./helpers/page.mjs";
const require = createRequire(import.meta.url), J = n => JSON.parse(readFileSync(new URL("../data/" + n + ".json", import.meta.url)));
const C = require("../js/cond.js"), VC = require("../js/view_cond.js"), F = require("../js/view_fights.js"), P = require("../js/plan_runs.js");
const sim = J("sim"), g = P.enemies(J("guide"), sim), items = J("items"), fx = JSON.parse(readFileSync(new URL("./fixtures/cond_next.json", import.meta.url)));
const next = () => { const x = P.enemies(J("guide"), sim); x.cond_meta = fx.cond_meta; Object.assign(x.cond_kits, fx.cond_kits); return x; }, g2 = next();
const all = g.fights.flatMap(r => r.bosses), text = h => h.replace(/<[^>]+>/g, " ").replace(/&#39;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ");
const row = (h, attr, key) => { const m = new RegExp("<div class='cr[^>]*data-" + attr + "='" + key.replace(/[^\w]/g, ".") + "'[\\s\\S]*?</div>").exec(h); assert.ok(m, "no row for " + key); return m[0]; };
const cellOf = (r, tod) => text(new RegExp("data-tod='" + tod + "'[^>]*>([\\s\\S]*?)</button>").exec(r)[1]).trim();

test("conditions: night, enemy type and area go into the address and come back the same", () => {
  for (const c of [{ night: false, mob: "Undead", area: "Haunted.Cavernous", boss: "" }, { night: true, mob: "", area: "", boss: "" }, { night: true, mob: "Orc", area: "Snowy", boss: "" }, C.ofBoss(g, "hyjal_bandalar", false)]) {
    const o = C.toOpt(c), h = new URLSearchParams(); for (const [k, v] of Object.entries(o)) if (v) h.set(k, v);     // as the page saves its options
    const back = {}; for (const k of Object.keys(o)) if (new URLSearchParams(String(h)).get(k)) back[k] = new URLSearchParams(String(h)).get(k);
    assert.deepEqual(C.fromOpt(g, back), c); assert.match(o.night, /^[01]$/);
  }
  assert.deepEqual(C.fromOpt(g, {}), { night: true, mob: "", area: "", boss: "" }, "Night is on unless the address says otherwise");
  for (const bad of ["__proto__", "constructor", "x.y", "Humanoid.", 7, null]) assert.deepEqual(C.fromOpt(g, { night: bad, mob: bad, area: bad, cb: bad }), { night: true, mob: "", area: "", boss: "" });
});
test("conditions: the page writes the three options into its address and opens the same way from it", async () => {
  const p = await open("night=0&mob=Undead&area=Haunted.Cavernous"), o = p.opts(); assert.equal(o.night, "0"); assert.equal(o.mob, "Undead"); assert.equal(o.area, "Haunted.Cavernous");
  assert.match(text(p.bar("gear")), /Undead, Haunted \+ Cavernous, Day/);
  p.fire("click", "night", "1"); p.fire("change", "cond", "mob", { value: "Humanoid" }); p.fire("change", "cond", "area", { value: "" }); assert.deepEqual([p.opts().night, p.opts().mob, p.opts().area], ["1", "Humanoid", undefined]);
  const q = await open(p.hash()); assert.match(text(q.bar("gear")), /Humanoid, any area, Night/); assert.equal(q.hash(), p.hash());
  const d = await open(""); assert.equal(d.opts().night, "1"); assert.match(text(d.bar("gear")), /Any enemy, any area, Night/);
});
test("conditions: the bar is on Gear, Settings and Boss guides only, with a day and night switch, two lists and one line", async () => {
  const h = VC.bar(g, C.ofBoss(g, "hyjal_bandalar", true)); assert.match(h, /data-night='0' aria-pressed='false'>Day/); assert.match(h, /data-night='1' aria-pressed='true'>Night/);
  assert.match(h, /<select data-cond='mob'[\s\S]*<option value='Humanoid' selected>Humanoid/); assert.match(h, /<select data-cond='area'[\s\S]*<option value='ForestGrassland.Mountainous' selected>/);
  assert.match(text(h), /Humanoid, Forest and Grassland \+ Mountainous, Night/); assert.match(text(h), /Bandalar/); assert.doesNotMatch(h, /hyjal_|MobType|AreaType|ForestGrassland</);
  const p = await open(""); for (const tab of p.PAGES.filter(t => t !== "arms")) { p.fire("click", "tab", tab); for (const b of ["gear", "settings", "fights"]) assert.equal(!!p.bar(b), b === tab, tab + " / " + b); }
});
test("conditions: picking a boss sets the enemy type and area from it and keeps the time; a change by hand is custom", () => {
  const b = C.ofBoss(g, "hyjal_bandalar", true); assert.deepEqual(b, { night: true, mob: "Humanoid", area: "ForestGrassland.Mountainous", boss: "hyjal_bandalar" }); assert.equal(C.custom(b), false);
  assert.deepEqual(C.ofBoss(g, "barrow_chillhowl", false), { night: false, mob: "Beast", area: "Haunted.Cavernous", boss: "barrow_chillhowl" });
  assert.deepEqual(C.ofBoss(g, "onyxia", true), { night: true, mob: "Dragonkin", area: "Cavernous.Volcanic", boss: "onyxia" });
  assert.deepEqual(C.ofBoss(g, "trash_hyjal", true), { night: true, mob: "", area: "ForestGrassland.Mountainous", boss: "trash_hyjal" }, "trash is mixed: no one enemy type");
  for (const x of all) { const c = C.ofBoss(g, x.key, true); assert.equal(c.mob, (x.types || [])[0] || "", x.key); assert.equal(c.area.split(".").length, 2, x.key); assert.deepEqual(C.fromOpt(g, C.toOpt(c)), c, x.key); }
  const day = C.change(g, b, "night", false); assert.equal(day.boss, "hyjal_bandalar", "the boss is fought by day too"); assert.equal(C.custom(day), false);
  for (const [k, v] of [["mob", "Undead"], ["area", "Snowy"], ["area", ""]]) { const c = C.change(g, b, k, v); assert.equal(c.boss, ""); assert.equal(C.custom(c), true, k); assert.match(VC.bar(g, c), /custom/); }
  const back = C.change(g, C.change(g, b, "mob", "Undead"), "mob", "Humanoid"); assert.equal(back.boss, "", "custom until a boss is picked again"); assert.equal(C.custom(back), true);
  assert.equal(C.custom(C.fromOpt(g, {})), false); assert.doesNotMatch(VC.bar(g, C.fromOpt(g, {})), /custom/); assert.equal(C.ofBoss(g, "__proto__", true), null);
  assert.equal(C.fromOpt(g, { mob: "Undead", area: "ForestGrassland.Mountainous", cb: "hyjal_bandalar" }).boss, "", "an address that names a boss its conditions do not fit is custom");
});
test("conditions: on the page, a boss pick fills the bar, a hand change says custom, and a new pick clears it", async () => {
  const p = await open("tab=fights"); p.fire("click", "boss", "barrow_chillhowl"); assert.match(text(p.bar("fights")), /Beast, Haunted \+ Cavernous, Night.*Chillhowl/); assert.equal(p.opts().cb, "barrow_chillhowl");
  p.fire("click", "night", "0"); assert.match(text(p.bar("fights")), /Beast, Haunted \+ Cavernous, Day.*Chillhowl/); assert.doesNotMatch(p.bar("fights"), /custom/);
  p.fire("change", "cond", "mob", { value: "Undead" }); assert.match(p.bar("fights"), /custom/); assert.equal(p.opts().cb, undefined); assert.match(p.html("side"), /<option value='MobTypeUndead' selected>/, "the sim fights the same enemy type");
  p.fire("click", "tab", "settings"); p.fire("click", "condboss", "hyjal_bandalar", { dataset: { tod: "Night" }, also: ["[data-tod]"] }); assert.match(text(p.bar("settings")), /Humanoid, Forest and Grassland \+ Mountainous, Night.*Bandalar/); assert.doesNotMatch(p.bar("settings"), /custom/);
  assert.equal(p.opts().boss, "hyjal_bandalar"); assert.match(p.html("side"), /<option value='MobTypeHumanoid' selected>/);
  p.fire("change", "simopt", "mob", { value: "MobTypeBeast" }); assert.match(text(p.bar("settings")), /Beast, Forest and Grassland \+ Mountainous, Night/); assert.match(p.bar("settings"), /custom/);
});
test("conditions: a boss's areas come from the sim's own fights; the small table in code says the same and stands in without them", () => {
  const bare = J("guide"); for (const r of g.fights) for (const b of r.bosses) { assert.deepEqual(b.areas, (sim.bosses[b.key].areaTypes || []).map(a => a.replace(/^AreaType/, "")), b.key); assert.equal(C.ofBoss(bare, b.key, true).area, C.ofBoss(g, b.key, true).area, b.key); }
});
test("conditions table: every boss and trash of every raid, with its enemy type, area, and a day and a night answer", () => {
  const h = VC.section(g, items, C.fromOpt(g, {}), "st"); assert.doesNotMatch(h, /<table/);
  for (const r of g.fights) { assert.ok(text(h).includes(r.raid), r.raid); for (const b of r.bosses) { const x = row(h, "condboss", b.key), want = t => { const e = (g.cond_kits["boss:" + b.key] || {})[t]; return e && !e.same ? "+" + e.gain.toFixed(1) : g.cond_kits["boss:" + b.key] ? "simmed, no change" : "not simmed yet"; };
    assert.equal(cellOf(x, "Day"), want("Day"), b.key + " day"); assert.equal(cellOf(x, "Night"), want("Night"), b.key + " night"); if ((b.types || [])[0]) assert.ok(text(x).includes(b.types[0]), b.key); } }
  assert.ok(g.fights.indexOf(g.fights.find(r => r.raid === "The Barrow Deeps")) >= 0 && h.indexOf("Hyjal Summit") < h.indexOf("data-condboss='hyjal_bandalar'") && h.indexOf("data-condboss='trash_hyjal'") < h.indexOf("The Barrow Deeps"));
  const b = row(h, "condboss", "hyjal_bandalar");
  for (const t of ["Day", "Night"]) {
    const steps = g.cond_kits["boss:hyjal_bandalar"][t].steps.map(([ids, gain]) => ids.map(id => items[id].n).join(" + ") + " (+" + gain.toFixed(1) + ")").join(", then ");
    assert.ok(text(b).includes(t + ": " + steps));
  }
  assert.match(text(b), /Day:.*Night:/);
  assert.equal(cellOf(row(h, "condboss", "hyjal_kathris"), "Night"), "+" + g.cond_kits["boss:hyjal_kathris"].Night.gain.toFixed(1)); assert.equal(cellOf(row(h, "condboss", "hyjal_nythus"), "Day"), "simmed, no change");
  for (const k of Object.keys(g.cond_kits).filter(k => !k.startsWith("boss:"))) row(h, "condkey", k);
  assert.match(text(row(h, "condkey", "st_hum")), /One boss.*Humanoid.*Forest and Grassland \+ Mountainous/); assert.match(text(row(h, "condkey", "zone:barrow:mt")), /Boss \+ adds.*The Barrow Deeps.*Haunted \+ Cavernous/); assert.equal(cellOf(row(h, "condkey", "zone:barrow:mt"), "Day"), "simmed, no change", "its 'kit' is the raid kit's own two trinkets in swapped slots"); assert.equal(cellOf(row(h, "condkey", "zone:barrow:st"), "Night"), "+" + g.cond_kits["zone:barrow:st"].Night.gain.toFixed(1));
  assert.doesNotMatch(text(h), /boss:|zone:|st_hum|mt_hum|hyjal_|MobType|undefined|NaN/); assert.match(text(h), /3 DPS/);
});
test("conditions table: with the coming data, every key the sim ran is a row; no change and not simmed yet are different words", () => {
  const h = VC.section(g2, items, C.fromOpt(g2, {}), "st");
  for (const k of fx.cond_meta.ran) k.startsWith("boss:") ? row(h, "condboss", k.slice(5)) : row(h, "condkey", k);
  for (const b of all) row(h, "condboss", b.key);
  const kath = row(h, "condboss", "hyjal_kathris"); assert.equal(cellOf(kath, "Day"), "simmed, no change"); assert.equal(cellOf(kath, "Night"), "simmed, no change"); assert.match(text(kath), /the raid kit as it is/);
  const ony = row(h, "condboss", "onyxia"); assert.equal(cellOf(ony, "Day"), "simmed, no change"); assert.equal(cellOf(ony, "Night"), "+6.1");
  assert.equal(cellOf(row(h, "condboss", "trash_onyxia"), "Day"), "+" + g2.cond_kits["boss:trash_onyxia"].Day.gain.toFixed(1)); assert.equal(cellOf(row(h, "condboss", "barrow_chillhowl"), "Day"), "+" + g2.cond_kits["boss:barrow_chillhowl"].Day.gain.toFixed(1));
  assert.match(text(row(h, "condkey", "st_und")), /One boss.*Undead/); assert.equal(cellOf(row(h, "condkey", "st_und"), "Night"), "+14.6");
  assert.equal(cellOf(row(h, "condkey", "zone:barrow:st"), "Night"), "simmed, no change"); assert.equal(cellOf(row(h, "condkey", "mt_und"), "Day"), "simmed, no change", "the sim ran it and kept no kit");
  assert.match(text(row(h, "condkey", "zone:onyxia:st_dra")), /One boss.*Onyxia's Lair.*Dragonkin.*Cavernous \+ Volcanic/);
  const g3 = next(); g3.cond_meta.ran = g3.cond_meta.ran.filter(k => k !== "mt_und"); delete g3.cond_kits["boss:hyjal_gharalis"];
  assert.equal(cellOf(row(VC.section(g3, items, C.fromOpt(g3, {}), "st"), "condboss", "hyjal_gharalis"), "Day"), "not simmed yet"); assert.doesNotMatch(VC.section(g3, items, C.fromOpt(g3, {}), "st"), /data-condkey='mt_und'/);
  assert.match(text(h), /wowsims\/forever as of 18 Dec 2026/); assert.match(text(h), /5,000 fights/);
  const odd = next(); odd.cond_kits["weird:thing_x"] = { Day: { same: true } }; odd.cond_kits.__proto__x = { Night: { same: true } }; assert.match(text(VC.section(odd, items, C.fromOpt(odd, {}), "st")), /Other: weird thing x/);
});
test("conditions table: the row and the time of day now in use are marked, and a press on a row loads it", async () => {
  const c = C.ofBoss(g, "hyjal_bandalar", false), h = VC.section(g, items, c, "st"), r = row(h, "condboss", "hyjal_bandalar"); assert.match(r, /aria-current='true'/); assert.match(r, /data-tod='Day' aria-pressed='true'/); assert.match(r, /data-tod='Night' aria-pressed='false'/);
  assert.equal((h.match(/aria-current='true'/g) || []).length, 1); assert.match(row(VC.section(g, items, C.fromOpt(g, { mob: "Humanoid" }), "mt"), "condkey", "mt_hum"), /aria-current='true'/);
  assert.equal((VC.section(g, items, C.fromOpt(g, { mob: "Humanoid", area: "Snowy" }), "st").match(/aria-current='true'/g) || []).length, 0);
  const p = await open("tab=settings"); assert.match(p.html("settings"), /data-condboss='onyxia'/); assert.ok(p.html("settings").indexOf("condsec") < p.html("settings").indexOf("Consumables"));
  p.fire("click", "condkey", "mt_hum", { dataset: { tod: "Day" }, also: ["[data-tod]"] }); assert.match(text(p.bar("settings")), /Humanoid, Forest and Grassland \+ Mountainous, Day/, "the row was simmed in Hyjal Summit, and loads that area"); assert.equal(p.opts().scene, "adds"); assert.match(row(p.html("settings"), "condkey", "mt_hum"), /aria-current='true'/);
  p.fire("click", "condboss", "barrow_amethrax"); assert.match(text(p.bar("settings")), /Giant, Haunted \+ Cavernous, Day.*Amethrax/); assert.match(row(p.html("settings"), "condboss", "barrow_amethrax"), /aria-current='true'/);
  p.fire("click", "tab", "fights"); assert.match(p.html("boss"), /data-wear='barrow_amethrax'/, "the boss guide opens on the same boss");
});
test("boss page: the day and night rows follow the switch, and a boss with no sim says so", async () => {
  const on = (h, lab) => new RegExp("<li class='on' aria-current='true'><b>" + lab).test(h), b = "hyjal_bandalar";
  assert.ok(on(F.guide(g, items, b, { night: true }), "At night")); assert.ok(!on(F.guide(g, items, b, { night: true }), "By day")); assert.ok(on(F.guide(g, items, b, { night: false }), "By day")); assert.ok(on(F.guide(g, items, b, {}), "At night"), "Night unless told");
  assert.match(text(F.guide(g, items, "hyjal_nythus", {})), /By day: simmed, the raid kit as it is\./); const g0 = Object.assign({}, g, { cond_kits: Object.fromEntries(Object.entries(g.cond_kits).filter(([k]) => k !== "boss:hyjal_kathris")), cond_meta: Object.assign({}, g.cond_meta, { ran: g.cond_meta.ran.filter(k => k !== "boss:hyjal_kathris") }) });
  assert.match(text(F.guide(g0, items, "hyjal_kathris", {})), /By day: not simmed yet\. At night: not simmed yet\./);
  assert.match(text(F.guide(g2, items, "hyjal_kathris", {})), /By day: simmed, the raid kit as it is\. At night: simmed, the raid kit as it is\./);
  const p = await open("tab=fights"); p.fire("click", "boss", b); assert.ok(on(p.html("boss"), "At night")); p.fire("click", "night", "0"); assert.ok(on(p.html("boss"), "By day")); assert.ok(!on(p.html("boss"), "At night"));
});
