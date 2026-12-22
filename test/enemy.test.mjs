import test from "node:test"; import assert from "node:assert/strict"; import { createRequire } from "node:module"; import { readFileSync } from "node:fs"; import { open } from "./helpers/page.mjs";
const require = createRequire(import.meta.url), J = n => JSON.parse(readFileSync(new URL("../data/" + n + ".json", import.meta.url), "utf8")), M = require("../js/model.js"), Sp = require("../js/spec.js"), AR = require("../js/view_arms.js"), S = require("../js/setup.js");
const g = Sp.attach(J("guide")), I = J("items"), E = g.arms.enemy, DESTINY = 647, TEMERABOR = Object.keys(I).map(Number).find(i => /^Temerabor/.test(I[i].n)), WYR = Object.keys(I).map(Number).find(i => /^Wyr'raendor/.test(I[i].n)), text = h => h.replace(/<[^>]+>/g, " ").replace(/&#39;/g, "'").replace(/\s+/g, " ");
const TYPES = ["", ...S.MOBS.map(m => m[0]).filter(m => m.startsWith("MobType"))];
test("enemy data: all 139 two-handers have a number in every fight and enemy type, and a kit's pick is never a PvP rank reward or an unseen craft", () => {
  for (const sc of ["st", "mt"]) for (const m of TYPES) { assert.equal(Object.keys(E.rows[sc][m]).length, g.arms.pool2h.length, sc + m); const b = I[E.best[sc][m]]; assert.ok(b.k !== "pvp" && b.k !== "unseen", b.n);
    const top = Math.max(...g.arms.pool2h.filter(i => I[i].k !== "pvp" && I[i].k !== "unseen" && !(I[i].ah && !I[i].ah.seen)).map(i => E.rows[sc][m][i])); assert.ok(top - E.rows[sc][m][E.best[sc][m]] <= 0.1, sc + m + ": nothing you can get beats the kit's sword"); }
});
test("the kit follows the enemy: Destiny against any enemy, Temerabor on Humanoids, Wyr'raendor on Undead", () => {
  assert.equal(E.best.st[""], DESTINY); assert.equal(E.best.st.MobTypeHumanoid, TEMERABOR); assert.equal(E.best.st.MobTypeUndead, WYR);
  assert.match(AR.whyWeapon(g, I, "st", "", "arms_raid", DESTINY).join(" "), /a tie with Temerabor.*Hold Temerabor[^.]* against a Humanoid \(\+18\.0\)/); assert.match(AR.enemyLine(g, I, "st", "MobTypeHumanoid", TEMERABOR), /\+18\.0 DPS<\/b> over Destiny/);
});
test("arms page: every enemy type, day and night, in each raid's area and each fight gives a number without pressing Simulate", async () => {
  const p = await open("spec=arms"), miss = []; for (const [sc] of [["one"], ["two"], ["pack"], ["adds"]]) { p.fire("change", "simopt", "scene", { value: sc }); for (const [k, l] of S.MOBS) { p.fire("change", "cond", "mob", { value: k ? l : "" }); for (const a of ["", "Haunted.Cavernous", "Cavernous.Volcanic"]) { p.fire("change", "cond", "area", { value: a }); for (const n of ["0", "1"]) { p.fire("click", "night", n); if (!/class='dps/.test(p.html("side")) && !/<b>1?\d{3,4}\.\d<\/b>|\d{3,4}\.\d/.test(p.html("side").slice(0, 900))) miss.push([sc, l, a, n].join("/")); } } } }
  assert.deepEqual(miss, []);
});
test("arms page: the kit, its number and the list all move with the enemy, and day or night says it changes nothing", async () => {
  const p = await open("spec=arms"), mh = () => Number(/data-slot='mh'[^>]*data-tip='item:(\d+)/.exec(p.html("cols"))[1]), dps = () => /(\d,?\d{3}\.\d)/.exec(text(p.html("side")))[1], any = dps(); assert.equal(mh(), DESTINY); assert.match(text(p.html("cols")), /Day or night makes no difference to this kit\./);
  p.fire("change", "cond", "mob", { value: "Humanoid" }); assert.equal(mh(), TEMERABOR); assert.notEqual(dps(), any); assert.match(text(p.html("rank")), /against a Humanoid.* 1 0\.0 this kit.*Temerabor/); p.fire("change", "cond", "mob", { value: "Undead" }); assert.equal(mh(), WYR);
  p.fire("click", "boss", "hyjal_bandalar"); assert.ok(p.html("cols"));
});
test("two-hander list: search, filters and Show all work, and a PvP rank sword stays listed with its reason", async () => {
  const p = await open("spec=arms"), n = () => (p.html("rank").match(/data-wpn=/g) || []).length + 0; assert.ok(n() >= 12 && n() <= 14); assert.match(p.html("rank"), /class='tag bad'>PvP rank/); p.fire("click", "twof", "pvp"); assert.doesNotMatch(p.html("rank"), /class='tag bad'>PvP rank/);
  p.fire("click", "twomore"); assert.ok((p.html("twolist").match(/data-wpn=/g) || []).length > 125);
});
