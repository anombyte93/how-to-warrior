// The quiz: random "Play it yourself" moments from the simmed fights. The same link gives the same moments, and the sim's press is always on the screen.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url), J = n => JSON.parse(readFileSync(new URL("../data/" + n + ".json", import.meta.url)));
const Q = require("../js/quiz.js"), Z = require("../js/view_quiz.js"), Y = require("../js/view_walk.js"), g = J("guide"), data = J("quiz"), walk = J("walk");
const strip = q => ({ kind: q.kind, f: q.f, i: q.i, want: q.want });
test("quiz data: the same fights the walkthrough shows, all on Everything", () => {
  assert.equal(data.boss.length, 9); assert.equal(data.pack.length, 9);
  assert.ok(data.boss.some(l => JSON.stringify(l) === JSON.stringify(walk.boss[3]))); assert.ok(data.pack.some(l => JSON.stringify(l) === JSON.stringify(walk.pack[3])));
});
test("quiz: the same seed gives the same moments, another seed does not", () => { assert.deepEqual(Q.make(data, 42, 20).map(strip), Q.make(data, 42, 20).map(strip)); assert.notDeepEqual(Q.make(data, 42, 20).map(strip), Q.make(data, 43, 20).map(strip)); });
test("quiz: you get as many questions as you asked for, no two the same", () => { for (let s = 0; s < 200; s++) for (const n of [5, 20]) { const l = Q.make(data, s, n); assert.equal(l.length, n); assert.equal(new Set(l.map(Q.id)).size, n); } });
test("quiz: one kind of fight gives only that kind", () => { for (const [k] of Q.KINDS) assert.ok(Q.make(data, 7, 20, [k]).every(q => q.kind === k), k); });
test("quiz: every answer is the sim's own press, and it is one of the buttons", () => {
  for (let s = 0; s < 200; s++) for (const q of Q.make(data, s, 20)) {
    const st = q.list[q.i], opts = Y.choices(q.list, st); assert.equal(q.want[0], st.a); for (const w of q.want) assert.ok(opts.includes(w), w);
    assert.ok(Q.right(q, st.a)); for (const o of opts.filter(o => !q.want.includes(o))) assert.ok(!Q.right(q, o), o);
  }
});
test("quiz: a second press only counts when the first has no global cooldown", () => {
  const free = ["battle_stance", "berserker_stance", "bloodrage", "potion", "charge", "intercept"];
  for (let s = 0; s < 200; s++) for (const q of Q.make(data, s, 20)) if (q.want.length > 1) assert.ok(free.includes(q.list[q.i].a), q.want.join("+"));
});
test("quiz: never asks for Whirlwind against Bloodthirst on one boss when both are ready", () => {
  for (let s = 0; s < 200; s++) for (const q of Q.make(data, s, 20, ["boss"])) { const st = q.list[q.i]; if (st.t >= 0 && st.cd.whirlwind === 0 && st.cd.bloodthirst === 0) assert.ok(!["whirlwind", "bloodthirst"].includes(st.a)); }
});
test("quiz: a shared link is read back, a broken one is ignored", () => {
  for (const [s, n, k] of [[0, 5, []], [1999999999, 20, ["pack"]], [77, 10, ["boss"]]]) assert.deepEqual(Q.parse(Q.code(s, n, k)), { seed: s, n, kinds: k });
  for (const bad of ["", "x", "abc.99", "abc.0", "abc.5.9", "abc.5.2", "abc.5.01", "<script>", "a.5.0.1", null, undefined]) assert.equal(Q.parse(bad), null, String(bad));
});
test("quiz: every screen is the Play it yourself screen, complete, and the result can be shared", () => {
  const st = { n: 20, kinds: [], qs: null }; assert.match(Z.render(g, st, "u"), /data-quizgo/);
  for (const seed of [1, 2, 3]) { const qs = Q.make(data, seed, 20); for (const [i, q] of qs.entries()) for (const ans of [null, q.want[0], Y.choices(q.list, q.list[q.i]).find(o => !q.want.includes(o))]) {
    const h = Z.render(g, { qs, i, ans, right: 1, log: [true] }, "u"); assert.doesNotMatch(h, /undefined|NaN/); assert.match(h, /class='wst'/); assert.match(h, /wrage/); assert.match(h, /wstrip/);
    if (ans === null) { assert.match(h, /data-quizans/); assert.match(h, /ic q/); } else { assert.match(h, ans === q.want[0] ? /Right!/ : /Not this time/); assert.match(h, /class='why'/); assert.match(h, /data-quiznext/); }
  } }
  const qs = Q.make(data, 5, 10), h = Z.render(g, { qs, i: 10, ans: null, right: 8, log: qs.map((_, i) => i < 8) }, "https://x/#tab=quiz&quiz=a.10"); assert.match(h, /8 \/ 10/); assert.match(h, /I got 8 out of 10/); assert.match(h, /quiz=a\.10/);
});
test("quiz: the why after a pick is the same text Watch a fight shows", () => {
  const q = Q.make(data, 9, 1, ["boss"])[0], why = Y.why(q.list, q.i, "st"), h = Z.render(g, { qs: [q], i: 0, ans: q.want[0], right: 1, log: [true] }, "u");
  assert.ok(why.length > 5); assert.ok(h.includes(why.replace(/'/g, "&#39;")) || h.includes(why), why);
});
