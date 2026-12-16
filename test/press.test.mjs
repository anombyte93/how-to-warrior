import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const P = require("../js/press.js"), V = require("../js/view_rotation.js");
const g = JSON.parse(readFileSync(new URL("../data/guide.json", import.meta.url)));
const base = { stance: "zerk", targets: 1, targetPct: 100, rage: 30, ready: {}, proc: {} }, ask = o => P.nextPress({ ...base, ...o });

test("press: 85 rage with everything ready spends in Berserker first, it does not swap and burn 60 rage", () => {
  const r = ask({ rage: 85, ready: { bloodthirst: true, whirlwind: true, spearing: true } });
  assert.equal(r.ability, "whirlwind"); assert.equal(r.stance, null); assert.match(r.why, /spend first/i);
  assert.equal(ask({ rage: 60, ready: { bloodthirst: true, spearing: true } }).ability, "bloodthirst");
});
test("press: Spearing Strike from Berserker names the stance and the rage it costs, once both strikes are on cooldown", () => {
  const r = ask({ rage: 40, ready: { spearing: true } });
  assert.deepEqual([r.ability, r.stance], ["spearing", "battle"]); assert.match(r.why, /costs 15 rage, you keep 25/); assert.match(r.why, /Free, and gives 15 rage/);
  assert.match(ask({ rage: 20, ready: { spearing: true } }).why, /No rage lost/);
});
test("press: in Battle Stance it never tells you to swap to Battle Stance, and gets you out when nothing is left", () => {
  assert.deepEqual([ask({ stance: "battle", ready: { spearing: true } }).ability, ask({ stance: "battle", ready: { spearing: true } }).stance], ["spearing", null]);
  assert.equal(ask({ stance: "battle", rage: 40 }).ability, "berserker_stance");
  assert.equal(ask({ stance: "battle", rage: 25, ready: { whirlwind: true } }).ability, "berserker_stance");
  assert.equal(ask({ stance: "battle", rage: 70, ready: { whirlwind: true, bloodthirst: true } }).ability, "bloodthirst");
});
test("press: the 40 rage rule works both ways: above it, burn rage in the stance you are in", () => {
  const z = ask({ rage: 60, ready: { spearing: true } }), b = ask({ stance: "battle", rage: 60 });
  for (const r of [z, b]) { assert.equal(r.ability, "hamstring"); assert.equal(r.stance, null); assert.match(r.why, /Over 40 rage/); }
  for (const s of ["zerk", "battle"]) assert.equal(P.nextQueue({ ...base, stance: s, rage: 60 }).ability, "heroic_strike");
});
test("press: Overpower waits above 40 rage in Berserker, but is free in Battle Stance", () => {
  assert.notEqual(ask({ rage: 60, proc: { overpower: true } }).ability, "overpower");
  assert.equal(ask({ rage: 40, proc: { overpower: true } }).stance, "battle");
  assert.equal(ask({ rage: 90, stance: "battle", proc: { overpower: true } }).ability, "overpower");
});
test("press: with 100 rage and nothing ready it spends, it never says wait or build rage", () => {
  for (const stance of ["zerk", "battle"]) for (const targets of [1, 3]) { const r = ask({ stance, targets, rage: 100 }); assert.notEqual(r.ability, "wait", stance + targets); assert.doesNotMatch(r.why, /build rage|save rage/i); }
});
test("press: Rend is offered on packs, with the life it needs", () => {
  const r = ask({ stance: "battle", targets: 3, rend: false }); assert.equal(r.ability, "rend"); assert.match(r.why, /25 s/);
  assert.equal(ask({ stance: "battle", targets: 3, rend: false, targetPct: 10 }).ability, "execute");
});
test("press: Spearing Strike is offered at 0 rage, because it is free", () => { assert.equal(ask({ stance: "battle", rage: 0, ready: { spearing: true } }).ability, "spearing"); });
test("press: Whirlwind is never offered as a Battle Stance button", () => {
  for (const targets of [1, 4]) for (let rage = 0; rage <= 100; rage += 5) { const r = ask({ stance: "battle", targets, rage, ready: { whirlwind: true } }); if (r.ability === "whirlwind") assert.equal(r.stance, "zerk"); }
});
test("press: execute under 20%, Whirlwind first on packs, Cleave and Heroic Strike are queue answers", () => {
  assert.equal(ask({ targetPct: 15 }).ability, "execute");
  assert.equal(ask({ targets: 3, ready: { whirlwind: true } }).ability, "whirlwind");
  const b = { stance: "battle", rage: 80, ready: { whirlwind: true, spearing: true }, proc: { overpower: true } };
  const w = ask({ ...b, targets: 3 }); assert.deepEqual([w.ability, w.stance], ["whirlwind", "zerk"]);   // 3 or more: at any rage, before any weave
  assert.equal(ask({ ...b, targets: 2 }).ability, "overpower");
  assert.equal(P.nextQueue({ ...base, targets: 3, rage: 60 }).ability, "cleave"); assert.equal(P.nextQueue({ ...base, targets: 3, rage: 20 }).ability, "none");
  assert.equal(P.nextQueue({ ...base, rage: 40 }).ability, "heroic_strike"); assert.equal(P.nextQueue({ ...base, rage: 35 }).ability, "none");
});
test("press: every state gives one known, affordable button", () => {
  const names = ["bloodthirst", "whirlwind", "spearing", "overpower"];
  for (const stance of ["zerk", "battle"]) for (let m = 0; m < 16; m++) for (let rage = 0; rage <= 100; rage += 5) for (const targetPct of [0, 100]) for (const targets of [1, 5]) for (const rend of [true, false]) {
    const ready = {}, proc = {}; names.forEach((n, i) => { if (m & (1 << i)) (n === "overpower" ? proc : ready)[n] = true; });
    const r = P.nextPress({ stance, targets, targetPct, rage, ready, proc, rend }), at = JSON.stringify({ stance, m, rage, targetPct, targets, rend, r });
    assert.ok(g.abilities[r.ability], at); assert.ok(rage >= (P.COST[r.ability] || 0), at); assert.notEqual(r.stance, stance, at);
    if (r.stance) assert.ok(Math.min(rage, P.KEEP) >= (P.COST[r.ability] || 0), "cannot afford it after the swap " + at);
  }
});
test("rotation view: pull, stance, rage and priority are all there, every icon known", () => {
  for (const mode of ["st", "mt"]) {
    const h = V.render(g, mode, base);
    for (const t of ["On the pull", "Stance swap", "Your rage", "What do I press", "Stuck in Battle Stance"]) assert.ok(h.includes(t), t);
    assert.match(h, /data-press='rage'/); assert.match(h, /data-stance='battle'/); assert.match(h, /class='answer'/); assert.ok(!/undefined|NaN/.test(h));
  }
  for (const k of ["pull", "open", "dance", "steps_st", "steps_mt"]) for (const s of g.rotation[k]) { assert.ok(g.abilities[s.ability] && g.abilities[s.ability].icon, k + " " + s.ability); assert.ok(s.short.split(" ").length <= 8, s.short); }
});

test("packs: Execute comes after Whirlwind and Cleave, before Bloodthirst; the trash opener charges and goes straight back", () => {
  const k = g.rotation.steps_mt.map(x => x.ability); assert.ok(k.indexOf("whirlwind") < k.indexOf("execute") && k.indexOf("cleave") < k.indexOf("execute") && k.indexOf("execute") < k.indexOf("bloodthirst"), k.join());
  assert.deepEqual(g.rotation.open.map(x => x.ability), ["battle_stance", "charge", "spearing", "berserker_stance", "whirlwind"]);
  const open = m => V.render(g, m, base).split("Trash: Charge in")[1].split("<h3>")[0]; assert.match(open("st"), />Spearing</); assert.doesNotMatch(open("mt"), />Spearing</); assert.match(open("mt"), />Charge</);
});
