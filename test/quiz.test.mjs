// The quiz: the same link gives the same questions, and every question has one right answer on the screen.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url), J = n => JSON.parse(readFileSync(new URL("../data/" + n + ".json", import.meta.url)));
const Q = require("../js/quiz.js"), Z = require("../js/view_quiz.js"), Y = require("../js/view_walk.js"), P = require("../js/plan_runs.js"), R = require("../js/rotation_words.js"), g = P.enemies(J("guide"), J("sim")), walk = J("walk");
const bosses = g.fights.flatMap(r => r.bosses).map(b => ({ key: b.key, name: b.name, kill_s: b.kill_s, trash: b.trash, icon: b.icon, n: b.n, steady: b.steady, spear: b.spear_bonus, type: (b.types || [])[0] })), ctx = { walk, left: Y.left, why: Y.why, bosses, spear: bosses.filter(b => b.spear) }, find = k => bosses.find(b => b.key === k);
test("quiz: the same seed gives the same questions, another seed does not", () => { assert.deepEqual(Q.make(ctx, 42, 10), Q.make(ctx, 42, 10)); assert.notDeepEqual(Q.make(ctx, 42, 10), Q.make(ctx, 43, 10)); });
test("quiz: you get as many questions as you asked for, no two the same", () => { for (let s = 0; s < 120; s++) for (const n of [5, 20]) { const l = Q.make(ctx, s, n); assert.equal(l.length, n); assert.equal(new Set(l.map(q => JSON.stringify([q.kind, q.text, q.state, q.want]))).size, n); } });
test("quiz: one topic gives only that topic", () => { for (const [k] of Q.KINDS) assert.ok(Q.make(ctx, 7, 5, [k]).every(q => q.kind === k), k); });
test("quiz: the right answer is always on the screen and accepted, a wrong one is not", () => {
  for (let s = 0; s < 150; s++) for (const q of Q.make(ctx, s, 10)) { assert.ok(q.why, q.text); if (q.kind === "pull") { assert.deepEqual(q.items.slice().sort(), q.want.slice().sort()); assert.ok(Q.right(q, q.want)); assert.ok(!Q.right(q, q.items)); } else { assert.equal(q.opts.filter(o => o === q.want).length, 1, q.text); assert.ok(Q.right(q, q.want)); assert.ok(!Q.right(q, q.opts.find(o => o !== q.want))); } }
});
test("quiz: no question tells you to swap for Overpower under 20%", () => { for (let s = 0; s < 150; s++) for (const q of Q.make(ctx, s, 10, ["press"])) if (q.state.hp < 20) assert.ok(!["overpower", "battle_stance"].includes(q.want), JSON.stringify(q.state)); });
test("quiz: the Death Wish answer agrees with the boss guide", () => { for (let s = 0; s < 80; s++) for (const q of Q.make(ctx, s, 8, ["boss"])) if (/Death Wish/.test(q.text)) assert.equal(/^In the pull/.test(q.want), R.forBoss(find(q.boss)).dwPull); });
test("quiz: a shared link is read back, a broken one is ignored", () => {
  for (const [s, n, k] of [[0, 5, []], [1999999999, 20, ["pull", "boss"]]]) assert.deepEqual(Q.parse(Q.code(s, n, k)), { seed: s, n, kinds: k }); for (const bad of ["", "x", "abc.99", "abc.0", "abc.5.9", "<script>", "a.5.0.1", null, undefined]) assert.equal(Q.parse(bad), null, String(bad));
});
test("quiz: every screen is complete, and the result can be shared", () => {
  const st = { n: 10, kinds: [], qs: null }; assert.match(Z.render(g, st, find, "u"), /data-quizgo/); const qs = Q.make(ctx, 5, 10); for (const [i, q] of qs.entries()) for (const ans of [null, q.want, Array.isArray(q.want) ? q.items : q.opts.find(o => o !== q.want)]) assert.doesNotMatch(Z.render(g, { qs, i, ans, put: [], right: 1, log: [true] }, find, "u"), /undefined|NaN/);
  const h = Z.render(g, { qs, i: 10, ans: null, put: [], right: 8, log: qs.map((_, i) => i < 8) }, find, "https://x/#tab=quiz&quiz=a.10"); assert.match(h, /8 \/ 10/); assert.match(h, /I got 8 out of 10/); assert.match(h, /quiz=a\.10/);
});
