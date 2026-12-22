// Conditions on the Gear tab and in the item picker: the raid kit follows the conditions and says what changed and what it
// gains; a kit you edited or imported is never replaced; each "works only" line says whether it holds now.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { open } from "./helpers/page.mjs";
const require = createRequire(import.meta.url), J = n => JSON.parse(readFileSync(new URL("../data/" + n + ".json", import.meta.url)));
const C = require("../js/cond.js"), VC = require("../js/view_cond.js"), G = require("../js/view_gear.js"), F = require("../js/view_fights.js"), M = require("../js/model.js"), P = require("../js/plan_runs.js");
const sim = J("sim"), g = P.enemies(J("guide"), sim), items = J("items"), fx = JSON.parse(readFileSync(new URL("./fixtures/cond_next.json", import.meta.url)));
const g2 = P.enemies(J("guide"), sim); g2.cond_meta = fx.cond_meta; Object.assign(g2.cond_kits, fx.cond_kits); delete g2.cond_kits.st_undead; // The fixture supplies its own ambiguous st_und row.
 const items2 = Object.assign({}, items, fx.items);
const text = h => h.replace(/<[^>]+>/g, " ").replace(/&#39;/g, "'").replace(/&amp;/g, "&").replace(/&minus;/g, "-").replace(/\s+/g, " "), raid = sc => M.kitOf(M.preset(g, "phase1"), sc).kit;
const worn = (h, slot) => text(new RegExp("data-slot='" + slot + "'[^>]*aria-label='([^']*)'").exec(h)[1]);
// Rendering must follow the current measured condition kit, not a previous raid kit's DPS.
const gain = (key, t = "Night") => "+" + g.cond_kits[key][t].gain.toFixed(1) + " DPS";
const hasGain = (h, key, t = "Night") => assert.ok(text(h).includes(gain(key, t)), key + " " + t + ": " + text(h));
// the line over the gear, as the page asks for it: the raid kit is on, unchanged
const line = (gg, c, sc, more) => { const n = C.now(gg, c, sc), rec = n.state === "kit" ? C.apply(items, raid(sc), n.v) : null; return VC.gearLine(gg, items, c, Object.assign({ state: n.state, v: n.v, any: n.any, rec, plain: raid(sc), worn: rec || raid(sc), shown: !!rec }, more)); };

test("gear: a condition's kit is the raid kit with that sim's changes worn, the changed items named, and the gain", () => {
  const c = C.ofBoss(g, "hyjal_bandalar", true), n = C.now(g, c, "st"), k = C.apply(items, raid("st"), n.v); assert.equal(n.state, "kit");
  for (const s of M.SLOTS) assert.deepEqual(k[s], n.v.set[s] || raid("st")[s], s);
  assert.deepEqual(C.changes(items, raid("st"), k).map(x => x.name), ["Eskhandar's Collar", "Breastplate of Glory", "Gauntlets of Glory", "Eskhandar's Left Claw"], "the Pelt and the shoulders are in the raid kit already, so they are not changes");
  assert.match(text(line(g, c, "st")), /Changed for Bandalar \+ Night: Eskhandar's Collar, Breastplate of Glory, Gauntlets of Glory, Eskhandar's Left Claw/);
  for (const [condition, sc, key, t] of [[c, "st", "boss:hyjal_bandalar", "Night"], [C.ofBoss(g, "hyjal_bandalar", false), "st", "boss:hyjal_bandalar", "Day"], [C.fromOpt(g, { mob: "Humanoid" }), "st", "st_hum", "Night"], [C.fromOpt(g, { mob: "Humanoid", night: "0" }), "mt", "mt_hum", "Day"], [C.fromOpt(g, { area: "Haunted.Cavernous" }), "st", "zone:barrow:st", "Night"], [C.fromOpt(g, {}), "st", "st", "Night"]]) {
    assert.match(text(line(g, condition, sc)), /Changed for/);
    hasGain(line(g, condition, sc), key, t);
  }
  assert.doesNotMatch(line(g, c, "st"), /data-condwear|hyjal_|boss:/);
});
test("gear: every kit the sims recommend can be worn: each item in a slot it fits, no ring or trinket twice", () => {
  for (const gg of [g, g2]) for (const key of C.keys(gg)) for (const t of ["Day", "Night"]) { const x = C.at(gg, key, t); if (x.state !== "kit") continue; const k = C.apply(items, raid("st"), x.v); if (!k) { assert.ok(!x.v.set, key + ": only a kit with no slots given may be left unplaced"); continue; }
    // Steps are the search history: a later move may replace an earlier item.
    // Explicit final slots, not every historical item, must be worn.
    if (x.v.set) for (const [s, pair] of Object.entries(x.v.set)) assert.deepEqual(k[s], pair, key + " " + t + " " + s);
    else for (const i of x.v.steps.flatMap(s => s[0])) assert.ok(M.SLOTS.some(s => M.id(k, s) === i), key + " " + t + ": " + i + " is not worn");
    for (const s of M.SLOTS) { const it = items[String(M.id(k, s))]; assert.ok(it && it.sl.includes(s.replace(/[12]$/, "")), key + " " + s); }
    for (const [a, b] of [["finger1", "finger2"], ["trinket1", "trinket2"]]) assert.notEqual(M.id(k, a), M.id(k, b), key + " " + t + " " + a); }
  const twin = Object.assign(M.copy(raid("st")), { trinket2: [16022, 0] }), k = C.apply(items, twin, { set: { trinket1: [16022, 0] }, steps: [[[16022], 4]] }); assert.deepEqual([M.id(k, "trinket1"), M.id(k, "trinket2")], [16022, 11815], "a trinket the kit already wears moves over; it is not worn twice");
});
test("gear: simmed with no change, and not simmed yet, are two different sentences", () => {
  const same = "Simmed for these conditions: the kit stays as it is.", none = "Not simmed for these conditions yet.";
  const g0 = Object.assign({}, g, { cond_kits: Object.fromEntries(Object.entries(g.cond_kits).filter(([k]) => k !== "boss:hyjal_kathris")), cond_meta: Object.assign({}, g.cond_meta, { ran: g.cond_meta.ran.filter(k => k !== "boss:hyjal_kathris") }) });
  assert.ok(text(line(g2, C.ofBoss(g2, "hyjal_kathris", true), "st")).includes(same)); assert.ok(text(line(g2, C.ofBoss(g2, "onyxia", false), "st")).includes(same)); assert.ok(text(line(g, C.ofBoss(g, "hyjal_nythus", false), "st")).includes(same));
  // These conditions now have a measured change; the fixture still exercises no-change.
  for (const [c, sc] of [[C.ofBoss(g, "hyjal_kathris", true), "st"], [C.fromOpt(g, {}), "st"], [C.fromOpt(g, { mob: "Undead" }), "st"]]) assert.match(text(line(g, c, sc)), /Changed for/);
  for (const [c, sc] of [[C.fromOpt(g, { night: "0" }), "st"], [C.fromOpt(g, {}), "mt"], [C.fromOpt(g, { mob: "Undead", night: "0" }), "st"]]) assert.match(text(line(g, c, sc)), /Simmed for these conditions: the kit stays as it is/, "the raid kit's own two trinkets in swapped slots is no change");
  assert.ok(text(line(g0, C.ofBoss(g0, "hyjal_kathris", true), "st")).includes(none)); assert.ok(text(line(g, C.fromOpt(g, { mob: "Undead", area: "Snowy" }), "st")).includes(none)); assert.ok(text(line(g, C.fromOpt(g, { mob: "Orc" }), "st")).includes(none));
  for (const h of [line(g, C.ofBoss(g, "hyjal_kathris", true), "st"), line(g0, C.ofBoss(g0, "hyjal_kathris", true), "st")]) { assert.doesNotMatch(h, /data-condwear/); assert.ok(!text(h).includes(same) || !text(h).includes(none)); }
  assert.equal(line(g, C.fromOpt(g, {}), "st", { tank: true }), "", "tank kits are not Fury sims");
});
test("gear: a kit you edited or imported is not replaced; the recommendation is shown with a button to wear it", () => {
  const c = C.ofBoss(g, "hyjal_bandalar", true), mine = Object.assign(M.copy(raid("st")), { neck: [18404, 856] }), h = line(g, c, "st", { worn: mine, shown: false });
  assert.match(text(h), /Recommended for Bandalar \+ Night: Eskhandar's Collar, Breastplate of Glory, Gauntlets of Glory, Eskhandar's Left Claw/); hasGain(h, "boss:hyjal_bandalar"); assert.match(h, /<button type='button' class='ghost' data-condwear>Wear recommended kit<\/button>/); assert.doesNotMatch(text(h), /Changed for/);
  const rec = C.apply(items, raid("st"), C.now(g, c, "st").v); assert.match(text(line(g, c, "st", { worn: rec, shown: false })), /You wear the recommended kit for Bandalar \+ Night/);
  const und = C.fromOpt(g2, { mob: "Undead", night: "0" }), h2 = line(g2, und, "st"); assert.equal(C.apply(items, raid("st"), C.now(g2, und, "st").v), null, "a trinket with no slot given could go in either: it is not placed by guess");
  assert.match(text(h2), /Recommended for Undead \+ Day: Seal of the Dawn \(\+9\.2\) \+9\.2 DPS/); assert.doesNotMatch(h2, /data-condwear/);
});
// bake.json as it will be once the owner has made the numbers for the conditions' kits: every recommended kit has its base run,
// made under its own conditions. Such a run is named "kit|fight|run|<what differs from our defaults>", as the page names its own runs.
const baked = (() => { const b = J("bake"); for (const key of C.keys(g)) for (const t of ["Day", "Night"]) { const x = C.at(g, key, t), k = x.state === "kit" && C.apply(items, raid("st"), x.v), d = C.desc(g, key); if (!k) continue;
  let i = b.kits.indexOf(P.key(k)); if (i < 0) i = b.kits.push(P.key(k)) - 1;
  for (const area of d.home ? ["", d.area] : [d.area]) { const c = d.kind === "boss" ? C.ofBoss(g, d.boss, t === "Night") : C.clean(g, { night: t === "Night", mob: d.mob, area }), s = {}, cd = C.sig(items, c, [k], "one"); if (c.mob) s.m = C.mobKey(c.mob); if (cd) s.cd = cd;
    for (const sc of ["one", "two", "pack", "adds"]) { const n = i + "|" + sc + "|base" + (Object.keys(s).length ? "|" + JSON.stringify(s) : ""); b.runs[n] = b.runs[n] || [x.v.dps, 1]; } } } return b; })();
const count = p => { p.fire("click", "tab", "settings"); const gains = (p.html("settings").match(/class='gn/g) || []).length; p.fire("click", "tab", "gear"); return [gains, (p.html("types").match(/DPS<\/b>|tie/g) || []).length]; };
test("gear page: a conditions kit with no numbers made ahead of time is offered, not worn, so the page keeps its numbers", async () => {
  const missing = J("bake"), v = C.at(g, "st", "Night").v;
  const slot = missing.kits.indexOf(P.key(C.apply(items, raid("st"), v)));
  for (const k of Object.keys(missing.runs)) if (k.startsWith(slot+"|one|base")) delete missing.runs[k];
  const data = { bake: missing };
  const day = await open("night=0", {data}), p = await open("", {data}), was = count(day); assert.deepEqual(was, [44, 6], "the numbers made ahead of time for the raid kit"); assert.deepEqual(count(p), was, "Night is on, and nothing is lost");
  assert.equal(p.opts().night, "1"); assert.equal(worn(p.html("cols"), "neck"), "Neck: " + items[raid("st").neck[0]].n); assert.equal(p.opts().k, undefined); assert.doesNotMatch(p.html("cols"), /class='slot cond'/);
  assert.match(text(p.html("cols")), /Recommended for Night: Eskhandar's Collar, Eskhandar's Left Claw/); hasGain(p.html("cols"), "st"); assert.match(p.html("cols"), /data-condwear>Wear recommended kit</); assert.match(text(p.html("cols")), /Numbers for this kit are not made ahead of time: wear it, then work them out\./);
  const ix = missing.kits.indexOf(P.key(raid("st"))), base = missing.runs[ix + "|one|base"][0];
  assert.ok(text(p.html("side")).includes(base.toFixed(1) + " DPS, one boss Best in slot"));
  p.fire("click", "condwear"); assert.equal(worn(p.html("cols"), "neck"), "Neck: Eskhandar's Collar"); assert.ok(p.opts().k, "worn because you asked: it is in the address"); assert.match(text(p.html("cols")), /You wear the recommended kit for Night/); assert.ok(text(p.html("side")).includes(v.dps.toFixed(1) + " DPS, one boss, at night"));
  const q = await open(p.hash(), {data}); assert.equal(worn(q.html("cols"), "neck"), "Neck: Eskhandar's Collar"); p.fire("click", "night", "0"); assert.equal(worn(p.html("cols"), "neck"), "Neck: Eskhandar's Collar", "a kit you chose stays");
  const a = await open("", { data: { bake: baked } }); assert.equal(worn(a.html("cols"), "neck"), "Neck: Eskhandar's Collar", "with its numbers made, the kit is worn by itself"); assert.match(text(a.html("cols")), /Changed for Night/); assert.doesNotMatch(a.html("cols"), /data-condwear|not made ahead of time/); assert.equal(a.opts().k, undefined);
});
test("gear page: the raid kit follows the bar, and says what changed", async () => {
  const p = await open("", { data: { bake: baked } }); assert.match(text(p.html("cols")), /Changed for Night: Eskhandar's Collar, Eskhandar's Left Claw/); hasGain(p.html("cols"), "st"); assert.equal(worn(p.html("cols"), "neck"), "Neck: Eskhandar's Collar"); assert.equal(p.opts().k, undefined, "the kit is ours, not an edit");
  assert.match(p.html("cols"), /class='slot cond' data-slot='neck'/); assert.doesNotMatch(p.html("cols"), /class='slot cond' data-slot='head'/); assert.match(text(p.html("side")), /\d DPS, one boss Best in slot , already simmed/, "not an edit: the kit keeps its name and its number made ahead of time");
  const checkKit = (key, t, sc) => {
    const expected = C.apply(items, raid(sc), g.cond_kits[key][t]);
    assert.ok(expected); hasGain(p.html("cols"), key, t);
    for (const s of M.SLOTS) assert.equal(worn(p.html("cols"), s).split(": ").slice(1).join(": "), items[expected[s][0]].n, key + " " + t + " " + s);
  };
  const plainKit = sc => { assert.match(text(p.html("cols")), /Simmed for these conditions: the kit stays as it is/); assert.doesNotMatch(p.html("cols"), /class='slot cond'/); for (const s of M.SLOTS) assert.equal(worn(p.html("cols"), s).split(": ").slice(1).join(": "), items[raid(sc)[s][0]].n, "plain " + sc + " " + s); };   // a 'kit' that is the same two trinkets in swapped slots: the raid kit as it is
  p.fire("click", "night", "0"); plainKit("st"); assert.equal(p.opts().k, undefined);
  p.fire("click", "tab", "settings"); p.fire("click", "condboss", "hyjal_bandalar", { dataset: { tod: "Night" }, also: ["[data-tod]"] }); p.fire("click", "tab", "gear");
  assert.match(text(p.html("cols")), /Changed for Bandalar \+ Night: .*Gauntlets of Glory/); checkKit("boss:hyjal_bandalar", "Night", "st"); assert.equal(p.opts().k, undefined);
  p.fire("change", "cond", "mob", { value: "" }); p.fire("change", "cond", "area", { value: "" }); p.fire("change", "simopt", "scene", { value: "adds" }); plainKit("mt");
  p.fire("change", "cond", "mob", { value: "Orc" }); assert.match(text(p.html("cols")), /Not simmed for these conditions yet\./); p.fire("change", "cond", "mob", { value: "" });
  p.fire("change", "cond", "area", { value: "Haunted.Cavernous" }); plainKit("mt");   // with adds this zone's 'kit' is a slot swap too; on one boss it is a real change
  p.fire("change", "simopt", "scene", { value: "one" }); assert.match(text(p.html("cols")), /Changed for Haunted \+ Cavernous \+ Night/); checkKit("zone:barrow:st", "Night", "st");
  const q = await open(p.hash(), { data: { bake: baked } }); for (const s of M.SLOTS) assert.equal(worn(q.html("cols"), s), worn(p.html("cols"), s)); assert.equal(q.hash(), p.hash());
  p.fire("click", "preset", "pre_now"); assert.doesNotMatch(text(p.html("cols")), /Changed for/); assert.match(text(p.html("cols")), /For the raid best-in-slot kit, Haunted \+ Cavernous \+ Night/); hasGain(p.html("cols"), "zone:barrow:st"); assert.equal(p.opts().k, undefined);
  p.fire("click", "preset", "tank_main"); assert.doesNotMatch(text(p.html("cols")), /Changed for|Recommended|simmed/i);
});
test("gear page: your own swaps and an imported kit stay as they are when the conditions change", async () => {
  const p = await open("night=0", { data: { bake: baked } }); p.fire("click", "slot", "neck"); p.fire("click", "item", "18404"); assert.equal(worn(p.html("cols"), "neck"), "Neck: " + items["18404"].n); const k = p.opts().k; assert.ok(k);
  p.fire("click", "night", "1"); assert.equal(p.opts().k, k); assert.equal(worn(p.html("cols"), "neck"), "Neck: " + items["18404"].n); assert.match(text(p.html("cols")), /Recommended for Night: Eskhandar's Collar, Eskhandar's Left Claw/); hasGain(p.html("cols"), "st"); assert.match(p.html("cols"), /data-condwear>Wear recommended kit</);
  p.fire("click", "tab", "fights"); p.fire("click", "boss", "hyjal_bandalar"); p.fire("click", "tab", "gear"); assert.equal(p.opts().k, k, "a boss pick does not touch your swaps"); assert.match(text(p.html("cols")), /Recommended for Bandalar \+ Night/);
  p.fire("click", "condwear"); assert.equal(worn(p.html("cols"), "neck"), "Neck: Eskhandar's Collar"); assert.equal(p.opts().k, undefined); assert.match(text(p.html("cols")), /Changed for Bandalar \+ Night/);
  const mine = JSON.parse(readFileSync(new URL("./fixtures/kit_fury.json", import.meta.url))), imp = Object.assign(M.copy(mine), { neck: [279498, 856] }), store = { "htw-import": F.csSet("mine", imp) };
  const m = await open("p=mine&night=0", { store, data: { bake: baked } }), before = M.SLOTS.map(s => worn(m.html("cols"), s)); assert.equal(m.opts().p, "mine"); assert.equal(before[1], "Neck: " + items["279498"].n);
  m.fire("click", "night", "1"); m.fire("change", "cond", "mob", { value: "Humanoid" }); assert.deepEqual(M.SLOTS.map(s => worn(m.html("cols"), s)), before); assert.equal(m.opts().p, "mine"); assert.match(text(m.html("cols")), /Recommended for Humanoid \+ Night/); hasGain(m.html("cols"), "st_hum"); assert.match(m.html("cols"), /data-condwear/);
  m.fire("click", "condwear"); assert.equal(m.opts().p, "phase1"); assert.equal(worn(m.html("cols"), "neck"), "Neck: Eskhandar's Collar"); assert.match(text(m.html("cols")), /Changed for Humanoid \+ Night/);
});
test("picker: each condition on an item says whether it holds now, for every kind of condition", () => {
  const und = C.fromOpt(g, { mob: "Undead", area: "Haunted.Cavernous" }), hum = C.fromOpt(g, { mob: "Humanoid", area: "Snowy", night: "0" }), orc = C.fromOpt(g, { mob: "Orc" }), any = C.fromOpt(g, {});
  const say = (id, c) => C.lines(fx.items[id], c).map(l => [l.met, l.text]), one = (id, c) => say(id, c)[0];
  assert.deepEqual(one("990001", und), [true, "Works only: against Undead. Met: the enemy is Undead. Against the raid kit: +14.2 DPS when met, +1.1 DPS when not."]); assert.deepEqual(one("990001", hum).slice(0, 1), [false]); assert.match(one("990001", hum)[1], /Not met: the enemy is Humanoid\./);
  assert.match(one("990001", any)[1], /Not met: no enemy type is picked\./); assert.deepEqual(one("990001", orc)[0], null); assert.match(one("990001", orc)[1], /Not decided here: Orc is a family of enemy, and this asks for a type\./);
  assert.deepEqual(one("990002", orc), [true, "Works only: against Orcs. Met: the enemy is Orc."]); assert.deepEqual(one("990002", hum)[0], false); assert.match(one("990002", hum)[1], /Not met: the enemy is Humanoid, with no family picked\./); assert.match(one("990002", any)[1], /Not met: no enemy family is picked\./);
  assert.deepEqual(one("990003", und), [true, "Works only: in Wasteland and Haunted areas. Met: the area is Haunted + Cavernous."]); assert.deepEqual(one("990003", hum), [false, "Works only: in Wasteland and Haunted areas. Not met: the area is Snowy."]); assert.match(one("990003", any)[1], /Not met: no area is picked\./);
  assert.deepEqual(one("990004", und), [true, "Works only: Night (3-piece set bonus). Met: it is night."]); assert.deepEqual(one("990004", hum), [false, "Works only: Night (3-piece set bonus). Not met: it is day."]);
  assert.deepEqual(one("990005", und), [null, "Works only: targets below 25% health. Not decided here: it depends on health in the fight."]);
  assert.deepEqual(one("990006", und), [null, "Works only: When struck. Not decided here: it depends on being hit. The sim does not model it."]);
  assert.deepEqual(one("990007", und), [null, "Works only: form. Not decided here: it depends on your stance or form."]); assert.deepEqual(one("990008", und), [null, "Works only: while affected. Not decided here: it depends on the fight. The sim does not model it."]);
  assert.deepEqual(C.lines({ cond: [{ t: "new_kind", c: "on a Tuesday", m: true }] }, und), [{ met: null, text: "Works only: on a Tuesday. Not decided here: it depends on the fight." }]); assert.deepEqual(C.lines({}, und), []); assert.deepEqual(C.lines(fx.items["990009"], und), []);
  const kinds = new Set(Object.values(items).flatMap(it => (it.cond || []).map(c => c.t))); for (const k of ["mob_type", "creature_family", "area", "time_of_day", "health_threshold", "when_struck", "stance_form", "other_while"]) assert.ok(kinds.has(k), k + " is in the real items");
  for (const it of Object.values(items)) for (const l of C.lines(it, und)) { assert.match(l.text, /^Works only: .+\. (Met|Not met|Not decided here): .+\.$/); assert.ok(!/undefined|NaN/.test(l.text)); }
  assert.deepEqual(C.lines(items["18205"], C.ofBoss(g, "hyjal_bandalar", true)).map(l => l.met), [true, true]); assert.deepEqual(C.lines(items["18205"], C.ofBoss(g, "hyjal_gharalis", false)).map(l => l.met), [false, false]);
  assert.match(C.lines(fx.items["990001"], und, true)[0].text, /Met: the enemy is Undead\. Worn in the raid kit, so it has no number against it\.$/); const neg = C.lines(Object.values(items).find(it => (it.cond || []).some(x => x.gain && x.gain.on < 0)), und).find(l => /Against/.test(l.text)); assert.match(neg.text, /Against the raid kit: \u2212\d+\.\d DPS when met/);
  assert.ok(Object.values(items).filter(it => (it.cond || []).some(x => x.gain)).length > 100, "the real items carry the numbers now");
  assert.equal(C.lines(items["11815"], C.fromOpt(g, { mob: "Dwarf" }))[0].met, true, "against Dwarves"); assert.equal(C.lines(items["12930"], C.fromOpt(g, { area: "Swamp" }))[0].met, true, "Marsh and Swamp"); assert.equal(C.lines(items["8708"], C.fromOpt(g, { mob: "Elemental" }))[0].met, false, "an Elemental is not known to be an Earth Elemental");
});
test("picker: the list shows those lines on the item, and a proc the sim leaves out in its own words", async () => {
  const kit = raid("st"), ui = c => ({ tab: "item", q: "Test ", hide: {}, cond: c }), li = (h, id) => { const m = new RegExp("data-item='" + id + "'[\\s\\S]*?</li>").exec(h); assert.ok(m, "no row " + id); return m[0]; };
  const h = G.picker(g, items2, "st", "mh", kit, ui(C.fromOpt(g, { mob: "Undead" })), "phase1");
  const says = (h, id) => (/data-note='([^']*)'/.exec(li(h, id)) || ["", ""])[1];
  assert.match(says(h, 990001), /Works only: against Undead\. Met: the enemy is Undead\. Against the raid kit: \+14\.2 DPS when met, \+1\.1 DPS when not\./); assert.match(li(h, 990001), /class='tag cd ok'>works here</); assert.match(says(h, 990002), /Works only: against Orcs\. Not met/); assert.match(li(h, 990002), /class='tag cd bad'>not here</);
  assert.match(says(h, 990005), /Works only: targets below 25% health\. Not decided here/); assert.match(li(h, 990005), /class='tag cd'>depends on the fight</); assert.ok(!/Works only/.test(text(li(h, 990001).replace(/^[^>]*>/, ""))), "the sentence is mouseover words, not a line on the page");
  assert.match(li(h, 990006), /The sim does not model it\./); assert.match(says(h, 990009), /Its proc is not simmed: Blasts a target for 140 Fire damage\./); assert.match(li(h, 990009), /class='tag bad'>proc not simmed</); assert.doesNotMatch(li(h, 990009), /Works only/);
  assert.match(li(G.picker(g, items2, "st", "mh", kit, { tab: "item", q: "Test ", hide: {} }, "phase1"), 990004), /Met: it is night\./, "Night unless told");
  for (const s of M.SLOTS) for (const m of G.picker(g, items, "st", s, kit, { tab: "item", q: "", hide: {}, cond: C.fromOpt(g, {}) }, "phase1").matchAll(/data-item='(\d+)'[\s\S]*?<\/li>/g)) { const mine = M.id(kit, s) === Number(m[1]) || M.TWIN[s] && M.id(kit, M.TWIN[s]) === Number(m[1]);
    if ((items[m[1]].cond || []).some(x => x.gain)) assert.equal(/Worn in the raid kit/.test(m[0]), M.SLOTS.some(x => M.id(kit, x) === Number(m[1])), items[m[1]].n + ": an item the raid kit wears says so, and never shows a +0"); if (mine) assert.doesNotMatch(m[0], /Against the raid kit/); }
  const p = await open("night=0"); p.fire("click", "slot", "neck"); const row = c => li(p.html("#picker"), 18205); assert.match(row(), /Works only: against Humanoids\. Not met: no enemy type is picked\./); assert.match(row(), /class='tag cd bad'>not here</); assert.match(row(), /Not met: it is day\./);
  p.fire("click", "close"); p.fire("click", "night", "1"); p.fire("change", "cond", "mob", { value: "Humanoid" }); p.fire("click", "slot", "neck"); assert.match(row(), /Works only: against Humanoids\. Met: the enemy is Humanoid\./); assert.match(row(), /class='tag cd ok'>works here</); assert.match(row(), /Met: it is night\./);
});

test("a sim 'kit' that is the raid kit's own two trinkets in swapped slots is no change: the kit stays as it is and no gain is claimed", () => {
  const day = C.fromOpt(g, { night: "0" }), e = g.cond_kits.st.Day, base = raid("st");
  assert.deepEqual([e.set.trinket1[0], e.set.trinket2[0]], [base.trinket2[0], base.trinket1[0]], "control: the entry is the same two trinkets, swapped"); assert.deepEqual(Object.keys(e.set).sort(), ["trinket1", "trinket2"]); assert.ok(e.gain > 3, "control: and it claims a gain");
  const n = C.now(g, day, "st"); assert.equal(n.state, "same"); assert.equal(n.key, "st"); const t = text(line(g, day, "st")); assert.match(t, /Simmed for these conditions: the kit stays as it is/); assert.ok(!/\+\d/.test(t), "no gain for a slot swap: " + t);
  for (const [o, sc] of [[{ night: "0", mob: "Undead" }, "st"], [{ night: "1" }, "mt"], [{ night: "0" }, "mt"]]) assert.equal(C.now(g, C.fromOpt(g, o), sc).state, "same", JSON.stringify(o) + " " + sc);
  const night = C.now(g, C.fromOpt(g, { night: "1" }), "st"); assert.equal(night.state, "kit", "a real change (the night set) is still a kit"); assert.ok(night.v.set.neck);
  assert.equal(C.now(g, C.ofBoss(g, "hyjal_bandalar", true), "st").state, "kit", "and so is a boss's own kit");
  const g3 = JSON.parse(JSON.stringify(g)); g3.cond_kits.st.Day.set.trinket1 = [19120, 0]; assert.equal(C.now(g3, day, "st").state, "kit", "another trinket in the slot is a change");
  let swaps = 0; for (const [k, v] of Object.entries(g.cond_kits)) for (const tt of ["any", "Day", "Night"]) { const x = v[tt]; if (!x || !x.set || /^boss:/.test(k)) continue; const s = Object.keys(x.set); if (s.every(y => /^trinket/.test(y)) && s.length === 2 && x.set.trinket1[0] === base.trinket2[0] && x.set.trinket2[0] === base.trinket1[0]) swaps++; }
  console.log("slot-swap entries in the data:", swaps); assert.ok(swaps >= 10);
});
