import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const P = require("../js/press.js"), V = require("../js/view_rotation.js"), R = require("../js/rotation_words.js"), Y = require("../js/view_walk.js");
const w = JSON.parse(readFileSync(new URL("../data/walk.json", import.meta.url)));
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
  assert.equal(P.nextQueue({ ...base, rage: 30 }).ability, "heroic_strike"); assert.equal(P.nextQueue({ ...base, rage: 25 }).ability, "none");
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
    for (const t of ["On the pull", "first one that is ready", "When to change stance", "What do I press", "go back or stay"]) assert.ok(h.includes(t), t);
    assert.match(h, /data-press='rage'/); assert.match(h, /data-stance='battle'/); assert.match(h, /class='answer'/); assert.ok(!/undefined|NaN/.test(h));
  }
  for (const l of [...Object.values(R.pull), ...Object.values(R.steps)]) for (const s of l) { assert.ok((g.abilities[s.ability] || {}).icon || ["charge", "hamstring"].includes(s.ability), s.ability); assert.ok(s.short.split(" ").length <= 8, s.short); }
});
test("rotation words: the strip is the order the press tool gives, and Sweeping Strikes is nowhere (Fury never talents it)", () => {
  for (const [mode, targets] of [["st", 1], ["mt", 5]]) {
    const s = { stance: "battle", rage: 40, targets, targetPct: 100, ready: { bloodthirst: true, spearing: true }, proc: { overpower: true }, rend: false };
    const want = R.steps[mode].map(x => x.ability); assert.equal(P.nextPress(s).ability, "overpower"); assert.ok(want.indexOf("overpower") < want.indexOf("execute") && want.indexOf("execute") < want.indexOf("bloodthirst"), want.join());
    assert.equal(P.nextPress({ ...s, stance: "zerk", ready: { ...s.ready, whirlwind: true }, proc: {} }).ability, "whirlwind");
  }
  for (const mode of ["st", "mt"]) assert.doesNotMatch(V.render(g, mode, base), /sweeping/i);
});
test("queue: pressing the shown button and then the queued one never costs more rage than you have", () => {
  for (const stance of ["zerk", "battle"]) for (let m = 0; m < 16; m++) for (let rage = 0; rage <= 100; rage++) for (const targetPct of [10, 100]) for (const targets of [1, 5]) {
    const s = { stance, rage, targets, targetPct, ready: { bloodthirst: !!(m & 1), whirlwind: !!(m & 2), spearing: !!(m & 4) }, proc: { overpower: !!(m & 8) }, rend: true }, a = P.nextPress(s), q = P.queueAfter(s, a).ability; if (q === "none") continue;
    const held = a.stance || a.ability === "berserker_stance" ? Math.min(rage, 25) : rage, after = held - (P.COST[a.ability] || 0) + (P.GAIN[a.ability] || 0);
    assert.ok(after >= P.COST[q], JSON.stringify({ s, a, q, after }));
    if (q === "heroic_strike" && after <= 60 && s.ready.bloodthirst && a.ability !== "bloodthirst") assert.ok(after - 12 >= 30, JSON.stringify({ s, a, after }));
  }
  assert.equal(P.queueAfter({ ...base, rage: 40, ready: { bloodthirst: true } }, { ability: "bloodthirst" }).ability, "none");   // 45 rage is not 40
});
test("in Battle Stance on a pack with 80 rage and Whirlwind not ready it stays and spends", () => {
  const s = { stance: "battle", rage: 80, targets: 5, targetPct: 100, ready: { bloodthirst: true }, proc: {}, rend: true }, a = P.nextPress(s);
  assert.deepEqual([a.ability, a.stance, P.queueAfter(s, a).ability], ["bloodthirst", null, "cleave"]); assert.notEqual(P.nextPress({ ...s, ready: {} }).ability, "berserker_stance");
});
test("walkthrough: every step has a reason, rage adds up, and nothing in it needs the wrong stance", () => {
  for (const mode of ["st", "mt"]) for (let level = 1; level <= 4; level++) { const l = Y.steps(w, mode, level); assert.ok(l.length > 25);
    l.forEach((s, i) => { const h = Y.render(g, w, mode, { i, level, guess: false, shown: false }); assert.ok(Y.why(l, i, mode), s.a); assert.doesNotMatch(h, /undefined|NaN/); assert.ok(s.r >= (P.COST[s.a] || 0), JSON.stringify(s));
      if (s.a === "whirlwind") assert.equal(s.s, "zerk"); if (["overpower", "spearing", "rend", "charge"].includes(s.a)) assert.equal(s.s, "battle"); if (i) assert.ok(s.t >= l[i - 1].t); });
    if (level === 1) assert.ok(!l.some(s => ["overpower", "spearing", "rend", "battle_stance"].includes(s.a))); }
});
test("walkthrough: guessing hides the answer until you ask for it", () => {
  const a = { i: 8, level: 4, guess: true, shown: false }, name = g.abilities[Y.steps(w, "st", 4)[8].a].name, box = s => Y.render(g, w, "st", s).split("class='wans'")[1].split("wstrip")[0];
  assert.ok(!box(a).includes(name)); const b = Y.move(w, "st", a, 1); assert.deepEqual([b.i, b.shown], [8, true]); assert.ok(box(b).includes(name)); assert.deepEqual([Y.move(w, "st", b, 1).i, Y.move(w, "st", b, 1).shown], [9, false]);
});
