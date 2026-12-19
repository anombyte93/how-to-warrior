// The Arms quiz. Every question is a measurement the page already carries (guide.json arms): the Arms order with one rule moved or
// dropped (arms.order_study, DPS against the sim's own order), the sim's Arms pull (arms.rotation.pull) and the two-handers boss by
// boss (arms.boss_weapons). A question is asked only where the sim shows a real gap: 3 DPS or more. Seeded like Fury's. No DOM.
(function (root) {
  "use strict";
  const KINDS = [["order", "Which goes first"], ["rule", "Keep it or drop it"], ["pull", "Pull order"], ["weapon", "Two-hander by boss"]], GAP = 3;
  const SCENE = { one: "One boss", adds: "A boss with adds", pack: "Five enemies" }, ON = { one: "on one boss", adds: "on a boss with adds", pack: "on five enemies" };
  const NAME = { slam: "Slam", mortal_strike: "Mortal Strike", rend: "Rend", spearing: "Spearing Strike", execute: "Execute" };
  // [the one the sim presses first, the other, the run that swapped them, the moment in words]
  const PAIRS = [["slam", "mortal_strike", "ms_above_slam", "Slam and Mortal Strike are both ready."], ["slam", "rend", "rend_above_slam_ms", "Rend has fallen off and Slam is ready."],
    ["slam", "spearing", "spear_above_slam", "Slam and Spearing Strike are both ready."], ["mortal_strike", "execute", "execute_above_ms", "The enemy is under 20%. Mortal Strike and Execute are both ready."]];
  // [the run, its scenes, the question, what the run did in words]. A "no_" run dropped the press, so a loss means: yes, keep it.
  // Any other run made a change, so a loss means: no, do not.
  const RULES = [["no_rend", ["one", "adds", "pack"], "Do you keep Rend up?", "Without Rend"], ["no_slam", ["one", "adds", "pack"], "Is Slam worth a global?", "Without Slam"],
    ["no_spear", ["one", "adds", "pack"], "Do you press Spearing Strike when it is ready?", "Without Spearing Strike"], ["no_sweeping", ["adds", "pack"], "Do you use Sweeping Strikes?", "Without Sweeping Strikes"],
    ["no_whirlwind", ["adds", "pack"], "Do you swap to Berserker Stance for Whirlwind?", "Without Whirlwind"], ["ww_one_target_low", ["one"], "Do you swap to Berserker Stance for Whirlwind?", "Swapping stance for Whirlwind on one target"],
    ["hs_at_40", ["adds"], "You have 40 rage. Do you queue Heroic Strike?", "Heroic Strike from 40 rage instead of Cleave"], ["cleave_at_60", ["adds", "pack"], "You have 45 rage. Do you wait for 60 before you queue Cleave?", "Waiting for 60 rage to Cleave"]];
  const one = (r, l) => l[Math.floor(r() * l.length)], num = v => Math.abs(v).toFixed(1), rec = o => o && typeof o === "object" && !Array.isArray(o) ? o : {};
  const real = (S, sc, k) => { const v = rec(S[sc])[k]; return typeof v === "number" && v <= -GAP ? v : null; };
  const proof = S => " (" + Number(S.fights || 0).toLocaleString("en-US") + " fights, " + (S.seeds === 2 ? "twice" : "once") + ", on the Arms Best in slot kit)";
  // what the questions are made of, once per page: ctx.arms = data(guide, items, bosses)
  function data(g, items, bosses) {
    const a = rec(rec(g).arms), W = rec(rec(a.boss_weapons).by), it = i => rec(rec(items)[String(i)]), lab = i => ({ name: String(it(i).n || "item " + i), icon: it(i).i });
    const weapons = (Array.isArray(bosses) ? bosses : []).filter(b => Object.prototype.hasOwnProperty.call(W, b.key)).map(b => { const w = rec(W[b.key]), rows = Array.isArray(w.rows) ? w.rows : [], best = rows[0], bar = Math.max(Number(w.noise) || 0, GAP);
      if (!best || !(Math.abs(best[1]) >= bar)) return null; const ids = [w.kit].concat(rows.map(x => x[0])).map(String), want = String(best[1] >= bar ? best[0] : w.kit), note = rec(rec(a.boss_weapons).why)[want];
      return { boss: b.key, name: String(b.name).replace(/ \(.*/, ""), opts: ids, want, labels: Object.fromEntries(ids.map(i => [i, lab(i)])),
        why: (best[1] >= bar ? lab(best[0]).name + " sims " + num(best[1]) + " DPS over " + lab(w.kit).name + " here." : lab(w.kit).name + " stays: the next best, " + lab(best[0]).name + ", sims " + num(best[1]) + " DPS lower here.") + (typeof note === "string" && note ? " " + note : "") }; }).filter(Boolean);
    return { study: rec(a.order_study), pull: Array.isArray(rec(a.rotation).pull) ? a.rotation.pull.filter(x => Array.isArray(x) && x.length >= 3) : [], weapons };
  }
  const G = {
    order(r, A, sh) {
      const S = A.study, all = PAIRS.flatMap(p => Object.keys(SCENE).filter(sc => real(S, sc, p[2]) !== null).map(sc => [p, sc])); if (!all.length) return null;
      const [[a, b, k, when], sc] = one(r, all), v = real(S, sc, k);
      return { kind: "order", scene: sc, study: k, text: SCENE[sc] + ". " + when + " Which do you press first?", opts: sh(r, [a, b]), want: a, why: NAME[a] + " first. " + NAME[b] + " first lost " + num(v) + " DPS " + ON[sc] + proof(S) + "." };
    },
    rule(r, A) {
      const S = A.study, all = RULES.flatMap(x => x[1].filter(sc => real(S, sc, x[0]) !== null).map(sc => [x, sc])); if (!all.length) return null;
      const [[k, , ask, did], sc] = one(r, all), v = real(S, sc, k);
      return { kind: "rule", scene: sc, study: k, text: SCENE[sc] + ". " + ask, opts: ["yes", "no"], want: /^no_/.test(k) ? "yes" : "no", why: did + " the sim lost " + num(v) + " DPS " + ON[sc] + proof(S) + "." };
    },
    pull(r, A, sh, right) {
      const P = A.pull; if (P.length < 4) return null; const n = 4 + Math.floor(r() * (P.length - 3)), want = P.slice(P.length - n), S = { want: want.map(x => x[0]), slots: want.map(x => x[2]) };
      let mix = sh(r, S.want); while (right(S, mix)) mix = mix.slice(1).concat(mix[0]);
      return { kind: "pull", text: "Arms: nobody is in combat yet. Put the pull in order.", items: mix, slots: S.slots, want: S.want, why: "The sim's own Arms pull: " + want.map(x => x[1] + (x[2] === "pull" ? "" : " at " + x[2])).join(", ") + "." };
    },
    weapon(r, A, sh) {
      if (!A.weapons.length) return null; const w = one(r, A.weapons);
      return { kind: "weapon", boss: w.boss, text: "Which two-hander do you hold on " + w.name + "?", opts: sh(r, w.opts), want: w.want, labels: w.labels, why: w.why };
    }
  };
  // lib = { rng, shuffle, right, id } from quiz.js, so both quizzes are seeded and judged the same way
  function make(ctx, seed, n, kinds, lib) {
    const A = ctx.arms || data(), r = lib.rng(seed), ks = KINDS.map(k => k[0]).filter(k => !kinds || !kinds.length || kinds.includes(k)), deck = ks.flatMap(k => k === "pull" ? [k] : [k, k]), out = [], seen = new Set(); let order = [];
    for (let guard = 0; out.length < n && guard < n * 40; guard++) { if (!order.length) order = lib.shuffle(r, deck); const q = G[order.pop()](r, A, lib.shuffle, lib.right); if (!q || seen.has(lib.id(q))) continue; seen.add(lib.id(q)); out.push(q); }
    return out;
  }
  const api = { KINDS, make, data };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.ArmsQuiz = api;
})(typeof window !== "undefined" ? window : globalThis);
