// The quiz: seeded, so a shared link gives a friend the very same questions. Every answer is checked against the press rules or the simmed fights. No DOM.
(function (root) {
  "use strict";
  const node = typeof module !== "undefined" && module.exports;
  const P = node ? require("./press.js") : root.GuidePress, R = node ? require("./rotation_words.js") : root.RotationWords;
  const KINDS = [["pull", "Pull order"], ["press", "What do I press?"], ["queue", "Rage and swing timer"], ["stance", "Stance"], ["boss", "Boss plans"]];
  function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const int = (r, a, b) => a + Math.floor(r() * (b - a + 1)), one = (r, l) => l[Math.floor(r() * l.length)];
  const shuffle = (r, l) => { const a = l.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const bossOf = (r, ctx) => one(r, ctx.bosses.filter(b => !b.trash));
  const LETTER = { whirlwind: "Whirlwind", bloodthirst: "Bloodthirst" };
  const G = {
    pull(r, ctx) {
      const b = bossOf(r, ctx), f = R.forBoss(b), charge = r() < 0.3, seen = new Set(), all = R.pull(f, charge).filter(x => !seen.has(x.ability) && seen.add(x.ability)), n = charge ? 5 : Math.min(6, all.length), from = Math.max(0, all.length - n), want = all.slice(from);
      let mix = shuffle(r, want.map(x => x.ability)); const S = { want: want.map(x => x.ability), slots: want.map(x => x.t) }; while (right(S, mix)) mix = mix.slice(1).concat(mix[0]);
      return { kind: "pull", boss: b.key, text: b.name + ": " + (charge ? "nobody is in combat yet." : "the tank has already pulled.") + " Put the pull in order.", items: mix, slots: want.map(x => x.t), want: want.map(x => x.ability), why: f.dw };
    },
    press(r, ctx) {   // a moment from a simmed fight where the press rules and the sim agree, so there is one right answer
      for (let k = 0; k < 400; k++) {
        const mt = r() < 0.45, l = ctx.walk[mt ? "pack" : "boss"][3], i = int(r, 7, l.length - 2), s = l[i], st = ctx.left(l, i);
        const q = { stance: s.s, rage: s.r, targets: mt ? 5 : 1, targetPct: s.hp, ready: { whirlwind: s.cd.whirlwind === 0, bloodthirst: s.cd.bloodthirst === 0, spearing: s.cd.spearing === 0, reckless_swings: st.reckless_swings === 0, berserker_rage: st.berserker_rage === 0 }, proc: { overpower: s.op }, rend: s.rend > 15 ? true : s.rend > 0 ? "old" : false, soon: [s.cd.whirlwind, s.cd.bloodthirst].some(x => x > 0 && x < 1.5) };
        const a = P.nextPress(q), want = a.stance ? (a.stance === "battle" ? "battle_stance" : "berserker_stance") : a.ability; if (want !== s.a || ["bloodrage", "potion", "recklessness", "death_wish"].includes(s.a)) continue;
        if (!mt && ["whirlwind", "bloodthirst"].includes(want) && s.cd.whirlwind === 0 && s.cd.bloodthirst === 0) continue;       // a tie on one boss, so not a fair question
        const pool = shuffle(r, ["whirlwind", "bloodthirst", "execute", "overpower", "spearing", "rend", "hamstring", "battle_stance", "berserker_stance", "reckless_swings"].filter(x => x !== want)).slice(0, 4);
        return { kind: "press", text: mt ? "Five enemies. What do you press?" : "One boss. What do you press?", state: Object.assign({ left: st }, s), opts: shuffle(r, pool.concat(want)), want, why: ctx.why(l, i, mt ? "mt" : "st"), mt };
      }
    },
    queue(r) {
      const mt = r() < 0.3, bt = r() < 0.5 ? 0 : int(r, 35, 60) / 10, ww = r() < 0.3 ? 0 : int(r, 35, 80) / 10, base = P.queueAt({ targets: mt ? 5 : 1, ready: { bloodthirst: bt === 0, whirlwind: ww === 0 } }), need = mt ? 25 : base; let rage = int(r, 12, 78); if (Math.abs(rage - need) < 3) rage = need + (r() < 0.5 ? -6 : 6);
      const yes = rage >= need, q = mt ? "cleave" : "heroic_strike";
      return { kind: "queue", text: "Your next swing lands soon. Do you queue " + (mt ? "Cleave" : "Heroic Strike") + "?", state: { s: r() < 0.5 ? "zerk" : "battle", r: rage, hp: int(r, 30, 95), cd: { whirlwind: ww, bloodthirst: bt, spearing: int(r, 10, 90) / 10 }, op: false, rend: 9, sw: [int(r, 2, 9) / 10, 2.3] }, opts: ["yes", "no"], want: yes ? "yes" : "no", queue: q,
        why: mt ? "On a pack, queue Cleave from 25 rage. You have " + rage + "." : "Heroic Strike costs 12. " + (bt === 0 ? "Bloodthirst needs 30, so you want 42." : ww === 0 ? "Whirlwind needs 25, so you want 37." : "Neither strike is close, so 30 is enough.") + " You have " + rage + ".", mt };
    },
    stance(r) {
      const t = int(r, 0, 3), low = r() < 0.5, rage = low ? int(r, 8, 36) : int(r, 48, 92), S = { hp: int(r, 30, 95), rend: 12 };
      if (t === 0) return { kind: "stance", text: "Overpower just lit up. Do you swap to Battle Stance now?", state: Object.assign(S, { s: "zerk", r: rage, cd: { whirlwind: 4.5, bloodthirst: 2.5, spearing: 8 }, op: true }), opts: ["yes", "no"], want: low ? "yes" : "no", why: low ? "40 rage or less, so the swap costs little. Go." : "A swap keeps only 25 rage, so it would burn " + (rage - 25) + ". Spend first, then go." };
      if (t === 1) return { kind: "stance", text: "Whirlwind and Bloodthirst are on cooldown and you just hit a big Windfury. Go back to Berserker?", state: Object.assign(S, { s: "battle", r: int(r, 60, 95), cd: { whirlwind: 5.5, bloodthirst: 3, spearing: 14 }, op: false }), opts: ["yes", "no"], want: "no", why: "Stay. Going back keeps only 25 rage. Spend it here first with Bloodthirst, Hamstring and Heroic Strike or Cleave." };
      if (t === 2) return { kind: "stance", text: "Five enemies, Whirlwind is ready and you are in Battle Stance. Go back now?", state: Object.assign(S, { s: "battle", r: int(r, 28, 60), cd: { whirlwind: 0, bloodthirst: 2, spearing: 10 }, op: false }), opts: ["yes", "no"], want: "yes", why: "On 3 or more enemies Whirlwind beats everything else, so go back for it right away." };
      return { kind: "stance", text: "Spearing Strike is ready. One boss. Swap just for Spearing?", state: Object.assign(S, { s: "zerk", r: low ? int(r, 10, 36) : int(r, 30, 38), cd: { whirlwind: low ? 5 : 0, bloodthirst: low ? 3 : 0, spearing: 0 }, op: false }), opts: ["yes", "no"], want: low ? "yes" : "no", why: low ? "Both strikes are on cooldown and you have 40 rage or less, so it is free damage and 15 rage." : "Whirlwind and Bloodthirst are ready. Press those first." };
    },
    boss(r, ctx) {
      const b = bossOf(r, ctx), f = R.forBoss(b), t = r();
      if (t < 0.25 && ctx.spear.length) { const good = one(r, ctx.spear), rest = shuffle(r, ctx.bosses.filter(x => !x.trash && !x.spear)).slice(0, 3); return { kind: "boss", text: "On which boss does Spearing Strike hit twice as hard?", opts: shuffle(r, rest.concat(good).map(x => x.key)), bosses: true, want: good.key, boss: good.key, why: good.name + " is a " + good.type + ". Spearing Strike deals double weapon damage to Giants and Dragonkin." }; }
      return { kind: "boss", text: b.name + " dies after about " + Math.floor(b.kill_s / 60) + ":" + String(Math.round(b.kill_s % 60)).padStart(2, "0") + ". When do you use Death Wish?", opts: ["In the pull, and again after 3 minutes", "Hold it for the end, just before Execute", "As soon as Execute starts"], want: f.dwPull ? "In the pull, and again after 3 minutes" : "Hold it for the end, just before Execute", boss: b.key, why: f.dw };
    }
  };
  function make(ctx, seed, n, kinds) {
    const r = rng(seed), ks = KINDS.map(k => k[0]).filter(k => !kinds || !kinds.length || kinds.includes(k)), out = [], seen = new Set(); let order = [];
    for (let guard = 0; out.length < n && guard < n * 30; guard++) { if (!order.length) order = shuffle(r, ks); const q = G[order.pop()](r, ctx); if (!q) continue; const id = q.kind + JSON.stringify([q.text, q.state && [q.state.r, q.state.t], q.want]); if (seen.has(id)) continue; seen.add(id); out.push(q); }
    return out;
  }
  // two presses at the same time may go in either order
  const fits = (q, i, k) => q.want.some((x, j) => x === k && q.slots[j] === q.slots[i]);
  const right = (q, a) => Array.isArray(q.want) ? Array.isArray(a) && new Set(a).size === q.want.length && q.want.every((_, i) => fits(q, i, a[i])) : a === q.want;
  const code = (seed, n, kinds) => seed.toString(36) + "." + n + (kinds && kinds.length && kinds.length < KINDS.length ? "." + kinds.map(k => KINDS.findIndex(x => x[0] === k)).join("") : "");
  function parse(c) { const m = /^([0-9a-z]{1,7})\.(\d{1,2})(?:\.([0-4]{1,5}))?$/.exec(String(c || "")); if (!m) return null; const n = Number(m[2]); return n < 1 || n > 30 ? null : { seed: parseInt(m[1], 36), n, kinds: m[3] ? [...m[3]].map(i => KINDS[Number(i)][0]) : [] }; }
  const api = { KINDS, make, right, fits, code, parse };
  if (node) module.exports = api; else root.Quiz = api;
})(typeof window !== "undefined" ? window : globalThis);
