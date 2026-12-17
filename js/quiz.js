// The quiz: random moments from simmed fights (data/quiz.json), each one the "Play it yourself" screen. Seeded, so a shared link gives a friend the very same moments. No DOM.
(function (root) {
  "use strict";
  const node = typeof module !== "undefined" && module.exports;
  const KINDS = [["boss", "One boss"], ["pack", "Five enemies"]], SAME = 0.05;
  function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const shuffle = (r, l) => { const a = l.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // one moment. A press with no global cooldown (a stance, Bloodrage) is made together with the next one, so either counts
  const FREE = { battle_stance: 1, berserker_stance: 1, bloodrage: 1, potion: 1, charge: 1, intercept: 1 };
  function moment(r, data, kind) {
    const fights = data[kind], f = Math.floor(r() * fights.length), list = fights[f], i = Math.floor(r() * list.length), s = list[i];
    if (kind === "boss" && s.t >= 0 && ["whirlwind", "bloodthirst"].includes(s.a) && s.cd.whirlwind === 0 && s.cd.bloodthirst === 0) return null;   // either is fine on one boss, so not a fair question
    const want = [s.a]; for (let j = i + 1; j < list.length && Math.abs(list[j].t - s.t) < SAME && FREE[list[j - 1].a]; j++) if (!want.includes(list[j].a)) want.push(list[j].a);
    return { kind, f, i, list, want };
  }
  const id = q => { const s = q.list[q.i]; return q.kind + JSON.stringify([s.t, s.a, s.s, s.r, s.hp, s.cd, s.op, s.rend]); };
  function make(data, seed, n, kinds) {
    const r = rng(seed), ks = KINDS.map(k => k[0]).filter(k => !kinds || !kinds.length || kinds.includes(k)), out = [], seen = new Set(); let order = [];
    for (let guard = 0; out.length < n && guard < n * 40; guard++) { if (!order.length) order = shuffle(r, ks); const q = moment(r, data, order.pop()); if (!q || seen.has(id(q))) continue; seen.add(id(q)); out.push(q); }
    return out;
  }
  const right = (q, a) => q.want.includes(a);
  const code = (seed, n, kinds) => seed.toString(36) + "." + n + (kinds && kinds.length && kinds.length < KINDS.length ? "." + kinds.map(k => KINDS.findIndex(x => x[0] === k)).join("") : "");
  function parse(c) { const m = /^([0-9a-z]{1,7})\.(\d{1,2})(?:\.([01]))?$/.exec(String(c || "")); if (!m) return null; const n = Number(m[2]); return n < 1 || n > 30 ? null : { seed: parseInt(m[1], 36), n, kinds: m[3] ? [KINDS[Number(m[3])][0]] : [] }; }
  const api = { KINDS, make, right, code, parse, id };
  if (node) module.exports = api; else root.Quiz = api;
})(typeof window !== "undefined" ? window : globalThis);
