// The simulator's requests, its arithmetic, the planned runs, the Pawn line, and the written guide.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url), J = n => JSON.parse(readFileSync(new URL("../data/" + n + ".json", import.meta.url)));
const C = require("../js/sim_core.js"), S = require("../js/setup.js"), X = require("../js/view_sim.js"), D = require("../js/view_guide.js"), P = require("../js/plan_runs.js"), M = require("../js/model.js"), g = J("guide"), s = J("study"), sim = J("sim"), bake = J("bake");
const kit = g.presets[0].kits.st.kit, me = q => q.raid.parties[0].players[0], groups = q => me(q).rotation.priorityList.map(x => (x.action.groupReference || {}).groupName).filter(Boolean), text = q => JSON.stringify(q), base = text(C.request(sim, kit, {}));
test("request: the kit on screen goes in, the template is not changed", () => { const before = text(sim.scenes.one), p = me(C.request(sim, kit, {}, "x-y")); assert.equal(p.equipment.items.length, 17); assert.equal(p.equipment.items[0].id, kit.head[0]); assert.equal(p.talentsString, "x-y"); assert.equal(text(sim.scenes.one), before); });
test("request: switching an ability off takes its group out, so the stance rules stop waiting for it", () => {
  for (const [k, n] of [["op", "Overpower Weaving"], ["rend", "Rend Weave ON/OFF"], ["ham", "Hamstring Weave ON/OFF"]]) { assert.ok(groups(C.request(sim, kit, {})).includes(n), n); assert.ok(!groups(C.request(sim, kit, { [k]: false })).includes(n), n); } assert.notEqual(text(C.request(sim, kit, { spear: false })), base);
});
test("request: every rage choice, race, fight and length changes what is sent", () => { for (const o of [{ hs: "30" }, { hs: "40" }, { hs: "60" }, { hs: "80" }, { race: "Orc" }, { secs: 60 }, { scene: "two" }]) assert.notEqual(text(C.request(sim, kit, o)), base, text(o)); for (const c of [30, 40, 50, 60]) assert.notEqual(text(C.request(sim, kit, { scene: "pack", cleave: c })), text(C.request(sim, kit, { scene: "pack" }))); });
test("settings: every consumable, buff and enemy type changes the request, and only that", () => {
  for (const c of S.CONS) for (const id of [0, ...c.opts.map(x => x.id)]) { const q = text(C.request(sim, kit, { set: S.withCons(null, c.key, id) })); if (id === c.opts[0].id) assert.equal(q, base, c.key); else assert.notEqual(q, base, c.key + " " + id); }
  for (const b of S.BUFFS) assert.notEqual(text(C.request(sim, kit, { set: S.withBuff(null, b.key, false) })), base, b.key); for (const [m] of S.MOBS.slice(1)) assert.notEqual(text(C.request(sim, kit, { set: { mob: m } })), base, m);
});
test("settings: each debuff pair is one pick, never both, and every pick changes the request", () => {
  const deb = q => q.raid.debuffs, keys = x => x.opts.map(o => o.key);
  for (const x of S.DEBUFFS) { assert.equal(keys(x).filter(k => deb(C.request(sim, kit, {}))[k]).length, 1, x.key + " default is one");
    for (const v of ["", ...keys(x)]) { const q = C.request(sim, kit, { set: S.withDeb(null, x.key, v) }), on = keys(x).filter(k => deb(q)[k]); assert.deepEqual(on, v ? [v] : [], x.key + " " + v); if (v !== x.opts[0].key) assert.notEqual(text(q), base, x.key + " " + v); } }
  assert.deepEqual(S.DEBUFFS.map(x => keys(x)), [["sunderArmor", "exposeArmor"], ["curseOfRecklessness", "faerieFire"], ["demoralizingShout", "demoralizingRoar"]]);
  assert.ok(S.isDefault(S.withDeb(S.withDeb(null, "major", "exposeArmor"), "major", "sunderArmor")));
  assert.equal(deb(C.request(sim, kit, { buffs: "solo", set: S.withDeb(null, "major", "exposeArmor") })).exposeArmor, undefined, "solo has no debuffs");
  const o = X.fromLink(X.toLink({ set: S.withDeb(S.withCons(null, "flask", 0), "minor", "faerieFire") })); assert.equal(S.debOf(o.set, "minor"), "faerieFire"); assert.equal(S.cur(o.set, "flask"), 0);
  assert.equal(S.debOf(X.fromLink(JSON.stringify({ d: { major: "" } })).set, "major"), ""); assert.deepEqual(X.fromLink(JSON.stringify({ d: { major: "windfuryTotem" } })), {});
  assert.ok(P.gains(kit, {}).some(r => r.id === "d:major:exposeArmor") && !P.gains(kit, {}).some(r => r.id.startsWith("d:demo")));
});
test("settings page: every debuff pick is a button, and the one on is pressed", () => { const h = X.settings(g, { set: S.withDeb(null, "minor", "faerieFire") }, {}, {});
  for (const x of S.DEBUFFS) for (const o of x.opts) assert.ok(h.includes("data-deb='" + x.key + ":" + o.key + "'"), o.key);
  assert.ok(h.includes("data-deb='minor:faerieFire' aria-pressed='true'") && h.includes("data-deb='minor:curseOfRecklessness' aria-pressed='false'") && h.includes("data-deb='major:sunderArmor' aria-pressed='true'"));
});
test("settings: turning something off and on again is the default again", () => { assert.ok(S.isDefault(S.withCons(S.withCons(null, "flask", 0), "flask", S.CONS[0].opts[0].id))); assert.ok(S.isDefault(S.withBuff(S.withBuff(null, "windfuryTotem", false), "windfuryTotem", true))); });
test("settings: an empty or two-handed kit still builds a request, with no stone on a hand that holds nothing", () => { const k = M.copy(kit); k.oh = [0, 0]; k.head = [0, 0]; const q = C.request(sim, k, {}); assert.equal(me(q).consumables.ohImbueId, 0); assert.deepEqual(me(q).equipment.items[0], {}); assert.doesNotThrow(() => C.request(sim, {}, {})); });
test("request: a boss brings its own enemies and length, and a weapon stat is a full-length list", () => { for (const [k, e] of Object.entries(sim.bosses)) { const q = C.request(sim, kit, { scene: "boss:" + k }); assert.equal(q.encounter.targets.length, e.targets.length); assert.equal(q.encounter.duration, e.duration); } assert.equal(me(C.request(sim, kit, { bonus: C.STATS.find(x => x[0] === "mh")[2] })).bonusStats.pseudoStats.length, 40); });
test("planned runs: ids are unique, and each differs from the run it is compared with", () => {
  for (const l of [P.gains(kit, {}), P.weights(kit, {})]) { assert.equal(new Set(l.map(x => x.id)).size, l.length); for (const r of l) assert.notEqual(text(C.request(sim, r.kit, r.opt)), base, r.id); }
  for (const t of P.types(g, kit, {})) if (!t.same) assert.notEqual(text(C.request(sim, t.job.kit, t.job.opt)), text(C.request(sim, t.base.kit, t.base.opt)), t.job.id);
});
// an Arms kit's base is filed under the Arms talents, so its key carries them
test("ready-made numbers: every one has a base to compare with, and a plausible size", () => { const ks = Object.keys(bake.runs); assert.ok(ks.length > 300, ks.length); for (const k of ks) { const [i, sc, , ...sg] = k.split("|"); assert.ok(bake.kits[Number(i)]); assert.ok(bake.runs[i + "|" + sc + "|base"] || bake.runs[i + "|" + sc + "|base|" + sg.join("|")], k); const [d, se] = bake.runs[k]; assert.ok(d > 400 && d < 4000 && se > 0 && se < 20, k + " " + d); } });
test("arithmetic: batches add up, and a small gap is called a tie", () => {
  const r = C.combine([{ n: 100, avg: 1000, sd: 50, by: { a: { dmg: 100, casts: 100 } } }, { n: 100, avg: 1010, sd: 50, by: { a: { dmg: 300, casts: 100 } } }]); assert.equal(r.avg, 1005); assert.ok(Math.abs(r.sd - Math.sqrt(2525)) < 1e-9); assert.equal(r.by.a.dmg, 2);
  assert.ok(C.verdict({ avg: 1000, se: 2 }, { avg: 1003, se: 2 }).tie); assert.ok(!C.verdict({ avg: 1000, se: 2 }, { avg: 1020, se: 2 }).tie);
});
test("Pawn: one line, 1 Attack Power = 1, hit per 1%, the off hand as a difference", () => {
  const p = C.pawn({ str: 1.1, agi: 1.2, ap: 0.5, hit: 0.6, crit: 0.5, haste: 0.4, exp: 0.3, arp: 0.1, mh: 5, oh: 2 }, "A: (b)\"c"); assert.match(p, /^\( Pawn: v1: "A bc": Class=Warrior,Strength=2\.200,.*\)$/); assert.match(p, /,Ap=1\.000,/); assert.match(p, /HitRating=12\.000/); assert.match(p, /MeleeDps=10\.000,OffHandDps=-6\.000/); assert.equal(C.pawn({ ap: 0 }, "x"), ""); assert.equal(C.pawn(null, "x"), "");
});
const pages = { overview: D.overview(g, s), st: D.learn(g, s, "st"), mt: D.learn(g, s, "mt"), cost: D.mistakes(s, "st") + D.mistakes(s, "mt"), versus: D.versus(s), worth: D.worth(g, s), races: D.races(s), tips: D.tips(g, s), rend: D.rendBox(s), set: X.settings(g, {}, {}, {}) };
test("guide: no list item longer than a glance", () => { for (const [k, h] of Object.entries(pages)) for (const m of h.matchAll(/<li\b[^>]*>((?:(?!<li)[\s\S])*?)<\/li>/g)) assert.ok(m[1].replace(/<details[\s\S]*<\/details>/, "").replace(/<[^>]+>/g, "").length < 230, k + ": " + m[1].slice(0, 60)); });
test("guide: each step adds damage, each listed mistake costs some, and sources are credited", () => { for (const v of Object.values(s.learn)) for (let i = 1; i < v.length; i++) assert.ok(v[i] > v[i - 1]); assert.doesNotMatch(pages.cost, /class='down'>(\+|0)/); for (const w of [/Ahlaundoh/, /mobalytics\.gg/, /method\.gg/, /MIT/]) assert.match(D.credits, w); });
test("guide: each advanced tip says whether it was simmed, and the Spearing bosses link to their guides", () => { const a = pages.tips.split("class='adv'").slice(1); assert.equal(a.length, 6); /* 17 Dec: the two Enrage cards are one */ for (const x of a) assert.match(x, /Simmed|not simmed|tooltip|Not tested/); for (const b of g.fights.flatMap(r => r.bosses).filter(b => b.spear_bonus)) assert.ok(pages.tips.includes("data-goboss='" + b.key + "'"), b.key); });
test("side: a tank kit is not simulated as Fury; before a run the known number shows, after a change the old run is called old", () => { assert.doesNotMatch(X.side(g, {}, {}, "", true, ""), /data-simrun/); assert.match(X.out(g, {}, "NOW"), /NOW/); assert.match(X.out(g, { res: { avg: 999, se: 1 }, stale: true }, "NOW"), /NOW[\s\S]*Your last run: 999/); });
test("link: every setting comes back from a link, and nonsense in a link is ignored", () => {
  let set = S.withCons(S.withCons(null, "flask", 0), "food", 13928); set = S.withBuff(set, "windfuryTotem", false); set = Object.assign(set, { mob: "MobTypeUndead" }); const o = Object.assign({}, C.DEFAULTS, { secs: 240, race: "Orc", hs: "60", cleave: 40, op: false, set }), back = X.fromLink(X.toLink(o));
  assert.deepEqual(Object.assign({}, C.DEFAULTS, back), o); assert.equal(X.toLink(C.DEFAULTS), ""); for (const bad of ["", "x", "[]", "null", "{\"race\":\"<b>\",\"secs\":9e9,\"hs\":{},\"op\":\"no\",\"c\":{\"__proto__\":1,\"flask\":\"1\",\"nope\":3},\"b\":[\"x\"],\"m\":\"y\"}"]) assert.deepEqual(X.fromLink(bad), {}, bad);
});
test("ready-made numbers: every Fury kit on the page has them, whichever finger a ring is on", () => {
  const has = (k, sc) => { const i = bake.kits.indexOf(P.key(k)); return i >= 0 && !!bake.runs[i + "|" + sc + "|base"]; }; for (const p of g.presets.filter(p => p.group !== "Tank")) { for (const sc of ["one", "two"]) assert.ok(has(M.kitOf(p, "st").kit, sc), p.key + " " + sc); for (const sc of ["pack", "adds"]) assert.ok(has(M.kitOf(p, "mt").kit, sc), p.key + " " + sc); }
  const k = M.copy(kit); [k.finger1, k.finger2] = [k.finger2, k.finger1]; assert.equal(P.key(k), P.key(kit)); assert.notEqual(M.pack(k), M.pack(kit));
});
test("side: a swap nobody has simmed shows no number, only the button", () => { const V = require("../js/view_gear.js"), p = g.presets.find(x => x.key === "phase1"), k = M.copy(p.kits.st.kit); k.head = [99999999, 0]; const h = V.now(g, J("items"), p, "st", k, true, { base: 1150 }); assert.match(h, /Press Simulate/); assert.doesNotMatch(h, /asymp/); });
test("guide: the page says when its numbers were made and on which sim", () => { assert.ok(s.made && /20\d\d/.test(s.made.date) && /wowsims/.test(s.made.sim), JSON.stringify(s.made)); assert.match(D.made(s), /umbers last made .+ on .*wowsims/); assert.equal(D.made({}), ""); });
test("guide: the Cleave and Bloodthirst line holds in the sim and quotes today's numbers", () => {
  for (const n of ["two", "pack"]) for (const [k, v] of Object.entries(s.cbt[n])) if (k !== "now") assert.ok(v < 0, n + " " + k + " " + v);
  const RW = require("../js/rotation_words.js");
  const w = RW.breaks.find(b => b.ab.includes("cleave")), e = RW.breaks.find(b => b.ab.includes("execute"));
  assert.match(w.d, new RegExp("skipping Bloodthirst cost " + -Math.round(s.cbt.pack.no_bt) + " DPS, holding Cleave back for it cost " + -Math.round(s.cbt.pack.cleave_held_for_bt) + " and never using Cleave cost " + -Math.round(s.cbt.pack.no_cleave)));
  assert.match(e.d, new RegExp("loses " + -Math.round(s.btex[0][1]) + " now.+gains " + Math.round(s.btex[4][1]) + " at"));
  assert.match(D.tips(g, s), /Never skip one for the other/);
});

test("import: the ChaseScore and WowSimsExporter addon export reads, and a #imp= link decodes", async () => {
  const W = require("../js/wowsims_link.js"), z = require("node:zlib");
  const j = { class: "warrior", race: "tauren", flavor: "forever", talents: "30303213102-050530045022100231", gear: { items: [{ id: 12640, enchant: 1506 }].concat(Array(16).fill(null)) }, chasescore: { owned: [{ id: 19103, where: "bag" }, { id: 871, where: "bank" }] } };
  const r = W.parseJsonExport(JSON.stringify(j)); assert.ok(r.ok); assert.deepEqual(r.kit.head, [12640, 1506]); assert.deepEqual(r.kit.neck, [0, 0]); assert.deepEqual(r.owned, [19103, 871]); assert.equal(r.talents, j.talents); assert.equal(r.race, "Tauren"); assert.equal(r.tal, j.talents); assert.equal(W.parseJsonExport(JSON.stringify(Object.assign({}, j, { talents: "", race: "gnome" }))).tal, "");
  const pay = z.deflateRawSync(Buffer.from(JSON.stringify(j)), { level: 9 }).toString("base64url");
  assert.equal(await W.decodeImp(pay), JSON.stringify(j));
});
test("fights: a boss kit copies as a ChaseScore set, 17 rows in wowsims slot order", () => {
  const F2 = require("../js/view_fights.js"), b = g.fights[0].bosses[0], j = JSON.parse(F2.csSet("Bandalar", b.kit || g.presets.find(p => p.key === "phase1").kits.st.kit));
  assert.equal(j.name, "Bandalar"); assert.equal(j.gear.items.length, 17); assert.ok(j.gear.items[0].id > 0);
});
test("fights: each boss page shows what the top logs do, what hits you and what kills you, with no player names", () => {
  const F2 = require("../js/view_fights.js"), st = J("strategy"), keys = Object.keys(st); assert.ok(keys.length >= 18, keys.length);
  const h = F2.topLogs(st.hyjal_time_lost_battalion); assert.match(h, /For the most damage/); assert.match(h, /What hits you/); assert.match(h, /What kills Fury warriors here/); assert.match(h, /Death Wish/);
  for (const k of keys) assert.match(st[k].cb1, /^!CB1![A-Za-z0-9+/=]+$/); assert.match(h, /Copy for ChaseBoss/);
});
test("fights: an ability that killed Fury warriors is never listed as doing no damage", () => {
  const F2 = require("../js/view_fights.js"), st = J("strategy");
  for (const k of Object.keys(st)) { const h = F2.topLogs(st[k]), q = (h.match(/Also cast, with no logged damage on Fury warriors: ([^<]*)\./) || [, ""])[1];
    for (const d of st[k].deaths || []) assert.ok(!q.split(", ").includes(d.cause), k + " " + d.cause); }
});
