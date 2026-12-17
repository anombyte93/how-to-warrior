// The quiz: random "Play it yourself" moments from the simmed fights. The same link gives the same moments, and the sim's press is always on the screen.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url), J = n => JSON.parse(readFileSync(new URL("../data/" + n + ".json", import.meta.url)));
const Q = require("../js/quiz.js"), Z = require("../js/view_quiz.js"), Y = require("../js/view_walk.js"), P = require("../js/plan_runs.js"), R = require("../js/rotation_words.js"), g = P.enemies(J("guide"), J("sim")), data = J("quiz"), walk = J("walk");
const bosses = g.fights.flatMap(r => r.bosses).map(b => ({ key: b.key, name: b.name, kill_s: b.kill_s, trash: b.trash, icon: b.icon, n: b.n, steady: b.steady, spear: b.spear_bonus, type: (b.types || [])[0] })), ctx = { quiz: data, bosses, spear: bosses.filter(b => b.spear) }, find = k => bosses.find(b => b.key === k);
const MOM = ["boss", "pack"];
const strip = q => ({ kind: q.kind, f: q.f, i: q.i, want: q.want });
test("quiz data: the same fights the walkthrough shows, all on Everything", () => {
  assert.equal(data.boss.length, 9); assert.equal(data.pack.length, 9);
  assert.ok(data.boss.some(l => JSON.stringify(l) === JSON.stringify(walk.boss[3]))); assert.ok(data.pack.some(l => JSON.stringify(l) === JSON.stringify(walk.pack[3])));
});
test("quiz: the same seed gives the same moments, another seed does not", () => { assert.deepEqual(Q.make(ctx, 42, 20).map(strip), Q.make(ctx, 42, 20).map(strip)); assert.notDeepEqual(Q.make(ctx, 42, 20).map(strip), Q.make(ctx, 43, 20).map(strip)); });
test("quiz: you get as many questions as you asked for, no two the same", () => { for (let s = 0; s < 200; s++) for (const n of [5, 20]) { const l = Q.make(ctx, s, n); assert.equal(l.length, n); assert.equal(new Set(l.map(Q.id)).size, n); } });
test("quiz: one topic gives only that topic, and moments are about half of a mixed quiz", () => { for (const [k] of Q.KINDS) assert.ok(Q.make(ctx, 7, k === "stance" ? 4 : 10, [k]).every(q => q.kind === k), k); let m = 0; for (let s = 0; s < 50; s++) m += Q.make(ctx, s, 20).filter(q => q.list).length; assert.ok(m > 350 && m < 650, String(m)); });
test("quiz: the pull, queue, stance and boss plan questions have their right answer on the screen, accepted, and a wrong one is not", () => {
  for (let s = 0; s < 150; s++) for (const q of Q.make(ctx, s, 10, ["pull", "queue", "stance", "plan"])) { assert.ok(q.why, q.text); if (q.kind === "pull") { assert.deepEqual(q.items.slice().sort(), q.want.slice().sort()); assert.ok(Q.right(q, q.want)); assert.ok(!Q.right(q, q.items)); } else { assert.equal(q.opts.filter(o => o === q.want).length, 1, q.text); assert.ok(Q.right(q, q.want)); assert.ok(!Q.right(q, q.opts.find(o => o !== q.want))); } }
});
test("quiz: the Death Wish answer agrees with the boss guide", () => { for (let s = 0; s < 80; s++) for (const q of Q.make(ctx, s, 6, ["plan"])) if (/Death Wish/.test(q.text)) assert.equal(/^In the pull/.test(q.want), R.forBoss(find(q.boss)).dwPull); });
test("quiz: every answer is the sim's own press, and it is one of the buttons", () => {
  for (let s = 0; s < 200; s++) for (const q of Q.make(ctx, s, 20, MOM)) {
    const st = q.list[q.i], opts = Y.choices(q.list, st); assert.equal(q.want[0], st.a); for (const w of q.want) assert.ok(opts.includes(w), w);
    assert.ok(Q.right(q, st.a)); for (const o of opts.filter(o => !q.want.includes(o))) assert.ok(!Q.right(q, o), o);
  }
});
test("quiz: a second press only counts when the first has no global cooldown", () => {
  const free = ["battle_stance", "berserker_stance", "bloodrage", "potion", "charge", "intercept"];
  for (let s = 0; s < 200; s++) for (const q of Q.make(ctx, s, 20, MOM)) if (q.want.length > 1) assert.ok(free.includes(q.list[q.i].a), q.want.join("+"));
});
test("quiz: never asks for Whirlwind against Bloodthirst on one boss when both are ready", () => {
  for (let s = 0; s < 200; s++) for (const q of Q.make(ctx, s, 20, ["boss"])) { const st = q.list[q.i]; if (st.t >= 0 && st.cd.whirlwind === 0 && st.cd.bloodthirst === 0) assert.ok(!["whirlwind", "bloodthirst"].includes(st.a)); }
});
test("quiz: a shared link is read back, a broken one is ignored", () => {
  for (const [s, n, k] of [[0, 5, []], [1999999999, 20, ["pack"]], [77, 10, ["boss", "pull", "plan"]]]) assert.deepEqual(Q.parse(Q.code(s, n, k)), { seed: s, n, kinds: k });
  for (const bad of ["", "x", "abc.99", "abc.0", "abc.5.9", "abc.5.6", "abc.5.00", "abc.5.0123450", "<script>", "a.5.0.1", null, undefined]) assert.equal(Q.parse(bad), null, String(bad));
});
test("quiz: every screen is in the Play it yourself frame, complete, and the result can be shared", () => {
  const st = { n: 20, kinds: [], qs: null }; assert.match(Z.render(g, st, find, "u"), /data-quizgo/);
  for (const seed of [1, 2, 3, 4]) { const qs = Q.make(ctx, seed, 20); for (const [i, q] of qs.entries()) { const wrong = q.list ? Y.choices(q.list, q.list[q.i]).find(o => !q.want.includes(o)) : q.kind === "pull" ? q.items : q.opts.find(o => o !== q.want), good = q.list ? q.want[0] : q.want;
    for (const ans of [null, good, wrong]) { const h = Z.render(g, { qs, i, ans, put: [], right: 1, log: [true] }, find, "u"); assert.doesNotMatch(h, /undefined|NaN/, q.kind); assert.match(h, /class='qz walk'/); assert.match(h, /class='qwho'/); assert.match(h, /wans/);
      if (q.list) { assert.match(h, /class='wst'/); assert.match(h, /wrage/); assert.match(h, /wstrip/); }
      if (ans === null) assert.match(h, q.kind === "pull" ? /data-place/ : /data-quizans/); else { assert.match(h, ans === good ? /Right!/ : /Not this time/); assert.match(h, /class='why'/); assert.match(h, /data-quiznext/); } } } }
  const qs = Q.make(ctx, 5, 10), h = Z.render(g, { qs, i: 10, ans: null, put: [], right: 8, log: qs.map((_, i) => i < 8) }, find, "https://x/#tab=quiz&quiz=a.10"); assert.match(h, /8 \/ 10/); assert.match(h, /I got 8 out of 10/); assert.match(h, /quiz=a\.10/);
});
test("quiz: the why after a pick is the same text Watch a fight shows", () => {
  const q = Q.make(ctx, 9, 1, ["boss"])[0], why = Y.why(q.list, q.i, "st"), h = Z.render(g, { qs: [q], i: 0, ans: q.want[0], right: 1, log: [true] }, find, "u");
  assert.ok(why.length > 5); assert.ok(h.includes(why.replace(/'/g, "&#39;")) || h.includes(why), why);
});
test("quiz: the Spearing Strike question does not show its answer before you pick", () => {
  let n = 0; for (let s = 0; s < 60; s++) for (const [i, q] of Q.make(ctx, s, 6, ["plan"]).entries()) if (q.bosses) { n++; const h = Z.render(g, { qs: [q], i: 0, ans: null, put: [], right: 0, log: [] }, find, "u"); assert.equal(h.split(find(q.want).name).length - 1, 1, find(q.want).name); }
  assert.ok(n > 5);
});
