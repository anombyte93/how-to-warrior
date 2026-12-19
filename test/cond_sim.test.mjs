// Conditions and the sim: the keys the sims made ahead of time use, the request Simulate sends for the bar, and when a number
// made ahead of time (data/bake.json, made with no time of day and in the fight's own area) still stands.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { createRequire } from "node:module";
import { open } from "./helpers/page.mjs";
const require = createRequire(import.meta.url), J = n => JSON.parse(readFileSync(new URL("../data/" + n + ".json", import.meta.url)));
const C = require("../js/cond.js"), VC = require("../js/view_cond.js"), SC = require("../js/sim_core.js"), M = require("../js/model.js"), P = require("../js/plan_runs.js");
const sim = J("sim"), g = P.enemies(J("guide"), sim), items = J("items"), raid = M.kitOf(M.preset(g, "phase1"), "st").kit, HYJAL = "ForestGrassland.Mountainous";
const text = h => h.replace(/<[^>]+>/g, " ").replace(/&#39;/g, "'").replace(/\s+/g, " ");

test("conditions keys: every key the sims ran is read, in all three shapes, and none is left as 'Other'", () => {
  assert.deepEqual(C.desc(g, "st_undead"), { key: "st_undead", kind: "generic", scen: "st", mob: "Undead", area: HYJAL, raid: "", home: true });
  assert.deepEqual(C.desc(g, "zone:barrow:beast:mt"), { key: "zone:barrow:beast:mt", kind: "generic", scen: "mt", mob: "Beast", area: "Haunted.Cavernous", raid: "The Barrow Deeps", home: false });
  assert.deepEqual(C.desc(g, "zone:onyxia:st"), { key: "zone:onyxia:st", kind: "generic", scen: "st", mob: "", area: "Cavernous.Volcanic", raid: "Onyxia's Lair", home: false });
  for (const k of ["st", "mt", "st_hum", "mt_hum"]) { const d = C.desc(g, k); assert.equal(d.area, HYJAL, k + " was simmed in Hyjal Summit"); assert.equal(d.home, true); }
  for (const k of C.keys(g)) assert.notEqual(C.desc(g, k).kind, "other", k); assert.deepEqual(g.cond_meta.ran.filter(k => !C.keys(g).includes(k)), []);
  const h = VC.section(g, items, C.fromOpt(g, {}), "st"); assert.doesNotMatch(text(h), /Other:/); for (const k of g.cond_meta.ran) assert.ok(h.includes(k.startsWith("boss:") ? "data-condboss='" + k.slice(5) + "'" : "data-condkey='" + k + "'"), k);
});
test("conditions keys: the bar finds the sim made for exactly its fight, enemy type and area", () => {
  const key = (o, sc) => C.find(g, C.fromOpt(g, o), sc);
  assert.equal(key({}, "st"), "st", "no area picked: the sims made in the sim's own zone"); assert.equal(key({ area: HYJAL }, "st"), "zone:hyjal:st", "explicit Hyjal now has both times");
  assert.equal(key({ mob: "Undead" }, "st"), "st_undead"); assert.equal(key({ mob: "Humanoid", area: HYJAL }, "mt"), "mt_hum"); assert.equal(key({ area: "Haunted.Cavernous" }, "st"), "zone:barrow:st"); assert.equal(key({ area: "Cavernous.Haunted", mob: "Beast" }, "mt"), "zone:barrow:beast:mt");
  assert.equal(key({ mob: "Undead" }, "mt"), ""); assert.equal(key({ mob: "Beast", area: "Snowy" }, "st"), ""); assert.equal(key({ area: "Haunted" }, "st"), "", "one area of a raid's two is not that raid");
  for (const t of ["Day", "Night"]) {
    const actual = C.now(g, C.fromOpt(g, { mob: "Undead", night: t === "Day" ? "0" : "1" }), "st");
    assert.equal(actual.key, "st_undead");
    if (t === "Day") { assert.equal(actual.state, "same", "by day its 'kit' is the raid kit's own two trinkets in swapped slots: no change"); continue; }
    assert.equal(actual.state, "kit");
    assert.deepEqual(actual.v, g.cond_kits.st_undead[t]);
  }
  const timed = C.now(g, C.fromOpt(g, { area: "Haunted.Cavernous" }), "st");
  assert.deepEqual(timed.v, g.cond_kits["zone:barrow:st"].Night); assert.equal(timed.any, undefined);
  const old = structuredClone(g);
  for (const t of ["Day","Night"]) delete old.cond_kits["zone:barrow:mt"][t];
  old.cond_kits["zone:barrow:mt"].any = structuredClone(g.cond_kits["zone:barrow:st"].Night);   // a real change with no time of day: the data's own "any" entries are all slot swaps of the same trinkets
  const any = C.now(old, C.fromOpt(old, { area: "Haunted.Cavernous" }), "mt"); assert.equal(any.any, true, "simmed with no time of day");
  assert.deepEqual(any.v, old.cond_kits["zone:barrow:mt"].any);
  const expected = any.v.steps.map(([ids, gain]) => ids.map(id => items[id].n).join(" + ") + " (+" + gain.toFixed(1) + ")").join(", then ");
  assert.ok(text(VC.section(old, items, C.fromOpt(old, {}), "st")).includes("Time of day not set: " + expected));
});
test("sim request: with nothing from the bar it is as it was, so the numbers made ahead of time still match it", () => {
  for (const scene of ["one", "adds", "boss:hyjal_bandalar"]) { const q = SC.request(sim, raid, { scene }), e = scene.startsWith("boss:") ? sim.bosses.hyjal_bandalar : sim.scenes[scene].encounter; assert.ok(!("timeOfDay" in q.encounter), scene); assert.deepEqual(q.encounter.areaTypes, e.areaTypes); assert.equal(q.encounter.zoneId, e.zoneId); }
});
test("sim request: Simulate carries the bar's time of day, area and enemy type, in the sim's own words", () => {
  const q = SC.request(sim, raid, { scene: "one", night: true, area: "Haunted.Cavernous", set: { cons: {}, buffs: {}, mob: C.mobKey("Undead") } });
  assert.equal(q.encounter.timeOfDay, "AreaTypeNight"); assert.deepEqual(q.encounter.areaTypes, ["AreaTypeHaunted", "AreaTypeCavernous"]); assert.equal(q.encounter.zoneId, sim.bosses.barrow_chillhowl.zoneId); assert.ok(q.encounter.targets.length && q.encounter.targets.every(t => t.mobType === "MobTypeUndead"));
  assert.equal(SC.request(sim, raid, { night: false }).encounter.timeOfDay, "AreaTypeDay");
  const snow = SC.request(sim, raid, { area: "Snowy", night: true }).encounter; assert.deepEqual(snow.areaTypes, ["AreaTypeSnowy"]); assert.ok(!("zoneId" in snow), "no raid is only Snowy: the zone is left out, not guessed");
  const boss = SC.request(sim, raid, { scene: "boss:barrow_chillhowl", night: true, area: "Snowy" }).encounter; assert.equal(boss.timeOfDay, "AreaTypeNight"); assert.deepEqual(boss.areaTypes, sim.bosses.barrow_chillhowl.areaTypes, "a boss is fought where it is"); assert.equal(boss.zoneId, sim.bosses.barrow_chillhowl.zoneId);
  for (const bad of ["__proto__", "Haunted.<x>", "x y", 7]) assert.deepEqual(SC.request(sim, raid, { area: bad }).encounter.areaTypes, sim.scenes.one.encounter.areaTypes);
});
test("sim request: every name sent is one the sim binary has", () => {
  const bin = gunzipSync(readFileSync(new URL("../sim/howto.wasm.gz", import.meta.url))).toString("latin1");
  for (const n of ["AreaTypeDay", "AreaTypeNight", "time_of_day", "area_types", "zone_id"].concat(C.AREAS.map(a => "AreaType" + a[0]))) assert.ok(bin.includes(n), n);
});
test("made-ahead numbers distinguish raid zones even when only a consumable reads them", () => {
  const esk = Object.assign(M.copy(raid), { neck: [18205, 856], oh: [18202, 1900] }), loop = Object.assign(M.copy(raid), { finger1: [278433, 0] }), night = C.fromOpt(g, {}), day = C.fromOpt(g, { night: "0" }), barrow = C.fromOpt(g, { area: "Haunted.Cavernous" });
  assert.deepEqual(C.reads(items, raid), { time: false, day: false, area: false }, "one Eskhandar piece of three reads nothing"); assert.deepEqual(C.reads(items, esk), { time: true, day: false, area: false }); assert.deepEqual(C.reads(items, loop), { time: false, day: false, area: true });
  assert.equal(C.sig(items, night, [raid], "one"), ""); assert.equal(C.sig(items, day, [raid], "one"), ""); assert.equal(C.sig(items, barrow, [raid], "one"), "@Cavernous.Haunted");
  assert.notEqual(C.sig(items, {area:"Cavernous.Volcanic"}, [raid], "one"), C.sig(items, barrow, [raid], "one"));
  assert.equal(C.sig(items, {area:"Cavernous.Volcanic"}, [raid], "boss:onyxia"), "");
  assert.notEqual(C.sig(items, night, [esk], "one"), ""); assert.equal(C.sig(items, day, [esk], "one"), "", "by day a bonus that only works at Night is off, as with no time of day set");
  const sun = { 1: { n: "x", sl: ["neck"], cond: [{ t: "time_of_day", c: "by Day", m: true }] } }, dk = { neck: [1, 0] }; assert.equal(C.sig(sun, day, [dk], "one"), "D"); assert.equal(C.sig(sun, night, [dk], "one"), "N", "an item that reads the day is its own run either way"); assert.notEqual(C.sig(items, night, [raid, esk], "one"), "", "one kit of the run is enough");
  assert.notEqual(C.sig(items, barrow, [loop], "one"), C.sig(items, night, [loop], "one")); assert.equal(C.sig(items, night, [loop], "one"), "", "no area picked: the fight's own, as the numbers were made"); assert.equal(C.sig(items, C.fromOpt(g, { area: "Haunted.Cavernous", night: "0" }), [loop], "boss:onyxia"), "", "a boss fight keeps its own area");
});
// Force the original missing-result path even after the new kits become available.
// Removing just this exact preset's result must leave the unchanged preset usable.
function missingNight() {
  const bake=J("bake"), v=C.at(g,"st","Night").v;
  const kit=C.apply(items,raid,v), i=bake.kits.indexOf(P.key(kit));
  assert.ok(i >= 0);
  const key=i+'|one|base|{"cd":"N"}';
  assert.ok(bake.runs[key]); delete bake.runs[key];
  for (const id of Object.keys(bake.runs)) if (id.startsWith(i+"|one|") && id.endsWith('|{"cd":"N"}')) delete bake.runs[id];
  return { data:{ bake } };
}
test("page: Simulate sends what the bar says, and a number made by day is not shown for a kit that night changes", async () => {
  const p = await open("mob=Undead&area=Haunted.Cavernous"), sent = []; p.ctx.SimRun = { stop() {}, run: async q => { sent.push(JSON.parse(JSON.stringify(q))); return { avg: 1234.5, se: 1, sd: 10, n: 1000, by: {} }; }, many: async qs => { sent.push(...qs); return qs.map(() => ({ avg: 1, se: 1, sd: 1, n: 1000 })); } };
  p.fire("click", "simrun"); await new Promise(r => setTimeout(r, 20)); assert.equal(sent.length, 1); const e = sent[0].encounter; assert.equal(e.timeOfDay, "AreaTypeNight"); assert.deepEqual(e.areaTypes, ["AreaTypeHaunted", "AreaTypeCavernous"]); assert.ok(e.targets.every(t => t.mobType === "MobTypeUndead")); assert.match(p.html("side"), /1234\.5/);
  p.fire("click", "night", "0"); p.fire("change", "cond", "area", { value: "" }); p.fire("change", "cond", "mob", { value: "" }); p.fire("click", "simrun"); await new Promise(r => setTimeout(r, 20)); assert.equal(sent[1].encounter.timeOfDay, "AreaTypeDay"); assert.deepEqual(sent[1].encounter.areaTypes, sim.scenes.one.encounter.areaTypes);
  p.fire("click", "tab", "settings"); assert.doesNotMatch(text(p.html("settings")), /not the area or the time of day/); assert.match(text(p.html("settings")), /Simulate fights under the conditions in the bar/);
  const q = await open("",missingNight()), gains = h => (h.match(/class='gn/g) || []).length; q.fire("click", "tab", "settings"); assert.equal(gains(q.html("settings")), 44, "the raid kit reads neither: its numbers stand at night");
  q.fire("click", "tab", "gear"); q.fire("click", "condwear"); q.fire("click", "tab", "settings"); assert.equal(gains(q.html("settings")), 0, "three Eskhandar pieces read the night: day's numbers are not theirs");
});
test("page: a boss page keeps its numbers made ahead of time at night; only a swap that night changes waits for its own run", async () => {
  const t = h => text(h).match(/Your gear here.*?Raid kit changes/)[0], known = h => (h.match(/class='swr[^>]*>[\s\S]*?<\/div>/g) || []).filter(r => !/not worked out yet/.test(r)).length;
  const d = await open("tab=fights&boss=hyjal_bandalar&night=0"), n = await open("tab=fights&boss=hyjal_bandalar",missingNight()); assert.match(t(d.html("boss")), /\d DPS on Best in slot/); assert.match(t(n.html("boss")), /\d DPS on Best in slot/, "the raid kit reads nothing: its number stands at night");
  assert.ok(known(d.html("boss")) >= 3); assert.equal(known(n.html("boss")), known(d.html("boss")), "each swap alone leaves the kit short of three Eskhandar pieces"); assert.match(text(d.html("boss")), /All of them together/); assert.doesNotMatch(text(n.html("boss")), /All of them together/, "all of them make three: that number was made with no night");
  const sent = []; n.ctx.SimRun = { stop() {}, run: async () => ({}), many: async qs => { sent.push(...qs.map(q => JSON.parse(JSON.stringify(q)))); return qs.map(() => ({ avg: 1000, se: 1, sd: 1, n: 2000 })); } };
  n.fire("click", "simboss"); await new Promise(r => setTimeout(r, 20)); assert.ok(sent.length >= 2); for (const q of sent) { assert.equal(q.encounter.timeOfDay, "AreaTypeNight"); assert.deepEqual(q.encounter.areaTypes, sim.bosses.hyjal_bandalar.areaTypes); } assert.match(text(n.html("boss")), /All of them together/);
});
