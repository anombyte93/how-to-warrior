// The Arms quiz: every answer comes from a measurement on the page's own data (the Arms order with one rule moved or dropped,
// the sim's Arms pull, the two-handers boss by boss). The same link gives the same questions; Fury's quiz is not touched.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { open } from "./helpers/page.mjs";
const require = createRequire(import.meta.url), J = n => JSON.parse(readFileSync(new URL("../data/" + n + ".json", import.meta.url)));
const Q = require("../js/quiz.js"), A = require("../js/quiz_arms.js"), Z = require("../js/view_quiz.js"), F = require("../js/view_fights.js"), P = require("../js/plan_runs.js"), Sp = require("../js/spec.js");
const g = P.enemies(J("guide"), J("sim")), I = J("items"), S = g.arms.order_study, text = h => h.replace(/<[^>]+>/g, " ").replace(/&minus;/g, "-").replace(/&#39;/g, "'").replace(/\s+/g, " ");
const bosses = g.fights.flatMap(r => r.bosses).map(b => ({ key: b.key, name: b.name, kill_s: b.kill_s, trash: b.trash, icon: b.icon, n: b.n, steady: b.steady, spear: b.spear_bonus, type: (b.types || [])[0] }));
const ctx = { spec: "arms", quiz: J("quiz"), bosses, spear: bosses.filter(b => b.spear), arms: A.data(g, I, bosses) }, fury = { quiz: J("quiz"), bosses, spear: bosses.filter(b => b.spear) };
const strip = q => [q.kind, q.text, q.want], KINDS = A.KINDS.map(k => k[0]), boss = k => bosses.find(b => b.key === k);
test("arms quiz: four topics, and the Arms tab list has the quiz", () => {
  assert.deepEqual(KINDS, ["order", "rule", "pull", "weapon"]); assert.deepEqual(Q.kinds("arms"), A.KINDS); assert.deepEqual(Q.kinds("fury"), Q.KINDS); assert.deepEqual(Q.kinds(), Q.KINDS);
  assert.ok(Sp.tabs("arms").includes("quiz") && Sp.tabs("fury").includes("quiz") && !Sp.tabs("prot").includes("quiz"));
});
test("arms quiz: the same seed gives the same questions, another seed does not, and no two are the same", () => {
  assert.deepEqual(Q.make(ctx, 42, 20).map(strip), Q.make(ctx, 42, 20).map(strip)); assert.notDeepEqual(Q.make(ctx, 42, 20).map(strip), Q.make(ctx, 43, 20).map(strip));
  for (let s = 0; s < 120; s++) for (const n of [5, 20]) { const l = Q.make(ctx, s, n); assert.equal(l.length, n, "seed " + s); assert.equal(new Set(l.map(Q.id)).size, n); assert.ok(l.every(q => KINDS.includes(q.kind))); }
});
test("arms quiz: one topic gives only that topic, and a mixed quiz has all four", () => {
  for (const k of KINDS) { const l = Q.make(ctx, 7, 3, [k]); assert.ok(l.length >= 2 && l.every(q => q.kind === k), k + " " + l.length); }
  const seen = new Set(); for (let s = 0; s < 30; s++) for (const q of Q.make(ctx, s, 20)) seen.add(q.kind); assert.deepEqual([...seen].sort(), KINDS.slice().sort());
});
test("arms quiz: every right answer is on the screen and accepted, a wrong one is not, and each says why with a number", () => {
  for (let s = 0; s < 150; s++) for (const q of Q.make(ctx, s, 12)) {
    assert.ok(q.why && q.text, q.kind);
    if (q.kind === "pull") { assert.deepEqual(q.items.slice().sort(), q.want.slice().sort()); assert.ok(Q.right(q, q.want)); assert.ok(!Q.right(q, q.items)); continue; }
    assert.ok(q.opts.includes(q.want), q.text); assert.ok(Q.right(q, q.want)); for (const o of q.opts.filter(o => o !== q.want)) assert.ok(!Q.right(q, o), q.text + " " + o);
    assert.match(q.why, /\d+\.\d DPS/, q.kind + ": the why carries the measured number: " + q.why);
  }
});
test("arms quiz: 'which first' is the sim's own order and quotes the measured loss of the other way round", () => {
  const R = g.arms.rotation, at = (l, k) => l.findIndex(x => x[0] === k); let n = 0;
  for (let s = 0; s < 150; s++) for (const q of Q.make(ctx, s, 8, ["order"])) { n++;
    const l = q.scene === "one" ? R.st : R.mt, [a, b] = q.opts.slice().sort((x, y) => at(l, x) - at(l, y)); assert.ok(at(l, a) >= 0 && at(l, b) > at(l, a), q.text);
    assert.equal(q.want, a, q.text + ": the one higher in the sim's order"); const v = S[q.scene][q.study]; assert.ok(v <= -3, q.study + " on " + q.scene + " is a real loss: " + v);
    assert.ok(q.why.includes(Math.abs(v).toFixed(1) + " DPS"), q.why); }
  assert.ok(n > 100); const none = Q.make(ctx, 1, 30, ["order"]).filter(q => q.study === "ms_above_slam" && q.scene === "pack");
  assert.equal(S.pack.ms_above_slam, 1.3); assert.equal(none.length, 0, "control: a gap inside the noise (five enemies, Mortal Strike or Slam first) is never asked");
});
test("arms quiz: 'keep it or drop it' answers yes only where dropping it lost 3 DPS or more, and no where the change itself lost", () => {
  const asked = new Set();
  for (let s = 0; s < 200; s++) for (const q of Q.make(ctx, s, 10, ["rule"])) { const v = S[q.scene][q.study]; asked.add(q.study + "|" + q.scene);
    assert.ok(typeof v === "number" && v <= -3, q.study + " " + q.scene + " " + v); assert.equal(q.want, /^no_/.test(q.study) ? "yes" : "no", q.text); assert.deepEqual(q.opts, ["yes", "no"]); assert.ok(q.why.includes(Math.abs(v).toFixed(1) + " DPS")); }
  for (const k of ["no_rend|one", "no_slam|adds", "no_whirlwind|pack", "ww_one_target_low|one", "hs_at_40|adds", "cleave_at_60|pack"]) assert.ok(asked.has(k), k);
  for (const k of ["no_sunder|one", "hs_at_60|one", "no_whirlwind|one", "cleave_at_60|one", "hs_at_40|pack"]) assert.ok(!asked.has(k), "control: no question where the sim shows no loss: " + k);
});
test("arms quiz: the pull question is the sim's Arms pull, and two presses at the same time may swap", () => {
  const R = g.arms.rotation.pull; let n = 0;
  for (let s = 0; s < 60; s++) for (const q of Q.make(ctx, s, 3, ["pull"])) { n++; const tail = R.slice(R.length - q.want.length); assert.deepEqual(q.want, tail.map(x => x[0])); assert.deepEqual(q.slots, tail.map(x => x[2])); assert.ok(q.want.length >= 4);
    const i = q.slots.indexOf("-3 s"); if (i >= 0 && q.slots[i + 1] === "-3 s") { const sw = q.want.slice(); [sw[i], sw[i + 1]] = [sw[i + 1], sw[i]]; assert.ok(Q.right(q, sw)); }
    const bad = q.want.slice(); [bad[0], bad[bad.length - 1]] = [bad[bad.length - 1], bad[0]]; assert.ok(!Q.right(q, bad)); }
  assert.ok(n > 60);
});
test("arms quiz: the two-hander question agrees with the boss page, and a boss too close to call is never asked", () => {
  const W = g.arms.boss_weapons.by, asked = new Set();
  for (let s = 0; s < 200; s++) for (const q of Q.make(ctx, s, 6, ["weapon"])) { asked.add(q.boss); const w = W[q.boss], best = w.rows[0], bar = Math.max(w.noise, 3), t = text(F.guide(g, I, q.boss, { spec: "arms" }));
    assert.ok(Math.abs(best[1]) >= bar, q.boss); const want = best[1] >= bar ? best[0] : w.kit; assert.equal(q.want, String(want)); assert.deepEqual(q.opts.slice().sort(), [w.kit].concat(w.rows.map(x => x[0])).map(String).sort());
    assert.ok(best[1] >= bar ? t.includes("Hold " + I[String(want)].n + " here") : t.includes(I[String(want)].n + " is the one to hold here"), q.boss + ": the page says the same");
    for (const o of q.opts) assert.equal(q.labels[o].name, I[o].n); assert.ok(boss(q.boss) && q.text.includes(boss(q.boss).name.replace(/ \(.*/, ""))); }
  const close = Object.keys(W).filter(k => Math.abs(W[k].rows[0][1]) < Math.max(W[k].noise, 3)); assert.ok(close.includes("hyjal_council_of_thorns") && asked.size >= 6, asked.size + " asked");
  for (const k of close) assert.ok(!asked.has(k), k);
});
test("arms quiz: a shared code keeps its topics, and Fury's quiz is as it was", () => {
  const c = Q.code(77, 10, ["rule", "weapon"], "arms"); assert.equal(c, (77).toString(36) + ".10.13"); assert.deepEqual(Q.parse(c, "arms"), { seed: 77, n: 10, kinds: ["rule", "weapon"] }); assert.equal(Q.parse("x.10.45", "arms"), null, "a topic Arms does not have");
  assert.equal(Q.code(77, 10, [], "arms"), (77).toString(36) + ".10"); assert.deepEqual(Q.parse("x.10.45"), { seed: 33, n: 10, kinds: ["stance", "plan"] }); assert.equal(Q.code(77, 10, ["pull"]), (77).toString(36) + ".10.2");
  const f = Q.make(fury, 42, 20); assert.ok(f.every(q => Q.KINDS.some(k => k[0] === q.kind)) && f.some(q => q.list), "Fury still gets its simmed moments"); assert.deepEqual(Q.make(Object.assign({ spec: "fury" }, fury), 42, 20).map(q => q.kind), f.map(q => q.kind));
});
test("arms quiz view: the start page, each kind of question before and after an answer, and the score", () => {
  const find = k => { const b = g.fights.flatMap(r => r.bosses).find(x => x.key === k); return b && Object.assign({}, b, { icon: F.bossIcon(b) }); };
  const st0 = { n: 10, kinds: [], qs: null, spec: "arms" }, start = Z.render(g, st0, find, "u"); for (const [k, l] of A.KINDS) assert.ok(start.includes("data-quizkind='" + k + "'") && start.includes(l), l); assert.ok(!start.includes("data-quizkind='stance'")); assert.match(text(start), /Arms/);
  const fs = Z.render(g, { n: 10, kinds: [], qs: null }, find, "u"); assert.ok(fs.includes("data-quizkind='stance'") && !fs.includes("data-quizkind='weapon'"), "Fury's start page is its own"); assert.match(text(fs), /18 simmed fights/);
  const seen = new Set();
  for (let s = 0; s < 40; s++) { const qs = Q.make(ctx, s, 8); qs.forEach((q, i) => { seen.add(q.kind);
    const st = { n: 8, kinds: [], qs, i, ans: null, put: [], right: 0, log: [], spec: "arms" }, h = Z.render(g, st, find, "u"), topic = A.KINDS.find(k => k[0] === q.kind)[1]; assert.ok(text(h).includes(topic), topic); assert.ok(!/undefined|NaN/.test(text(h)), q.kind + ": " + text(h).slice(0, 200));
    if (q.kind === "pull") { assert.ok(h.includes("data-place='" + q.items[0] + "'")); st.put = q.want.slice(); st.ans = q.want.slice(); const d = Z.render(g, st, find, "u"); assert.match(text(d), /Right!/); assert.ok(text(d).includes(q.why)); return; }
    for (const o of q.opts) assert.ok(h.includes("data-quizans='" + o + "'"), o); if (q.kind === "weapon") for (const o of q.opts) assert.ok(text(h).includes(I[o].n)); if (q.kind === "order") assert.ok(text(h).includes(q.want === "mortal_strike" ? "Mortal Strike" : q.want === "slam" ? "Slam" : ""));
    st.ans = q.want; const ok = Z.render(g, st, find, "u"); assert.match(text(ok), /Right!/); assert.ok(text(ok).includes(q.why), q.why); assert.ok(!/undefined|NaN/.test(text(ok))); if (q.kind === "weapon") assert.ok(ok.includes("data-goboss='" + q.boss + "'"));
    st.ans = q.opts.find(o => o !== q.want); assert.match(text(Z.render(g, st, find, "u")), /Not this time\./); }); }
  assert.equal(seen.size, 4); const qs = Q.make(ctx, 3, 8), end = Z.render(g, { n: 8, kinds: [], qs, i: 8, ans: null, put: [], right: 5, log: qs.map((_, i) => i < 5), spec: "arms" }, find, "https://x/#tab=quiz&spec=arms&quiz=3.8");
  assert.match(text(end), /5 \/ 8/); assert.ok(end.includes("spec=arms")); for (const k of new Set(qs.map(q => q.kind))) assert.ok(text(end).includes(A.KINDS.find(x => x[0] === k)[1]));
});
test("arms quiz page: the Arms quiz tab opens, starts, takes an answer, and its link carries the spec; changing spec starts a fresh quiz", async () => {
  const p = await open("tab=quiz&spec=arms"); assert.deepEqual(p.shown(), ["quiz"]); assert.ok(p.html("quiz").includes("data-quizkind='weapon'") && !p.html("quiz").includes("data-quizkind='stance'"));
  p.fire("click", "quizkind", "pull"); p.fire("click", "quizn", "5"); p.fire("click", "quizgo"); assert.match(p.opts().quiz, /^[0-9a-z]+\.5\.013$/); assert.equal(p.opts().spec, "arms"); assert.match(p.html("quiz"), /1 of 5/);
  const ans = /data-quizans='([^']+)'/.exec(p.html("quiz")); assert.ok(ans, "a question with buttons"); p.fire("click", "quizans", ans[1]); assert.match(p.html("quiz"), /Right!|Not this time\./); assert.match(p.html("quiz"), /data-quiznext/);
  const code = p.opts().quiz, q1 = p.html("quiz"); const again = await open("tab=quiz&spec=arms&quiz=" + code); assert.match(again.html("quiz"), /You opened a shared quiz: 5 questions/); again.fire("click", "quizgo"); again.fire("click", "quizans", ans[1]); assert.equal(again.html("quiz"), q1, "the shared link replays the same question");
  p.fire("click", "spec", "fury"); assert.equal(p.opts().quiz || "", ""); assert.ok(p.html("quiz").includes("data-quizkind='stance'") && p.html("quiz").includes("data-quizgo"), "Fury's start page, no Arms question left over");
  const f = await open("tab=quiz"); f.fire("click", "quizgo"); assert.match(f.html("quiz"), /1 of 20/); assert.ok(!f.opts().spec || f.opts().spec === "fury");
});
