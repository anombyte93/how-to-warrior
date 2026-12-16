// "Play it out": starts from the widget's setup and runs the fight forward, one press at a time. Every press comes from press.js.
// Swing times and rage are averages from the sim (g.play), so the same start always plays the same way; a real fight is bumpier.
(function (root) {
  "use strict";
  const P = typeof module !== "undefined" && module.exports ? require("./press.js") : root.GuidePress;
  const CD = { bloodthirst: 6, whirlwind: 10, spearing: 15, reckless_swings: 15, overpower: 5 }, GCD = 1.5, REND = 21, PROC = 5, E = 1e-6;
  const SWAP = { battle: "battle_stance", zerk: "berserker_stance" };
  function run(start, m, secs) {
    const ready = start.ready || {}, st = { t: 0, stance: start.stance === "battle" ? "battle" : "zerk", rage: start.rage || 0, at: {}, opUntil: (start.proc || {}).overpower ? PROC : -1, rendUntil: start.rend === false ? -1 : REND / 2,
      mh: m.mh / 2, oh: m.oh / 2, op: m.op, queue: null, hits: 0, hitsUntil: 0, landed: [] };
    for (const k of ["bloodthirst", "whirlwind", "spearing", "reckless_swings"]) st.at[k] = ready[k] ? 0 : CD[k] / 2;
    st.at.overpower = 0;
    const add = n => { st.rage = Math.max(0, Math.min(100, st.rage + n)); };
    const hit = () => { if (st.hits > 0 && st.t <= st.hitsUntil) { st.hits--; add(5); } };
    const view = () => {
      const r = {}; for (const k of ["bloodthirst", "whirlwind", "spearing", "reckless_swings"]) r[k] = st.at[k] <= st.t + E;
      const s = { stance: st.stance, rage: Math.floor(st.rage + E), targets: start.targets, targetPct: start.targetPct, ready: r, proc: { overpower: st.opUntil > st.t + E && st.at.overpower <= st.t + E }, rend: st.rendUntil > st.t + E };
      s.soon = ["bloodthirst", "whirlwind"].some(k => !r[k] && st.at[k] - st.t < GCD); return s;
    };
    const queue = () => { const q = P.nextQueue(view()).ability; if (q !== "none") st.queue = q; };
    const nextEvent = () => Math.min(st.mh, st.oh, st.op, ...["bloodthirst", "whirlwind", "spearing", "reckless_swings"].map(k => st.at[k]).filter(x => x > st.t + E), ...["bloodthirst", "whirlwind"].map(k => st.at[k] - GCD + 2 * E).filter(x => x > st.t + E));
    function until(to) {   // white swings, procs and slow rage up to that moment
      while (true) {
        const n = Math.min(st.mh, st.oh, st.op); if (n > to + E) break;
        add((n - st.t) * m.slow); st.t = Math.max(st.t, n);
        if (n === st.mh) { if (st.queue && st.rage >= P.COST[st.queue]) { add(m.wf - P.COST[st.queue]); st.landed.push(st.queue); } else add(m.mhRage + m.wf); st.queue = null; hit(); st.mh += m.mh; }
        else if (n === st.oh) { add(m.ohRage); hit(); st.oh += m.oh; }
        else { st.opUntil = st.t + PROC; st.op += m.op; }
        queue();
      }
      add((to - st.t) * m.slow); st.t = to;
    }
    const out = [], end = secs || 30;
    while (st.t < end && out.length < 60) {
      queue(); const s = view(), a = P.nextPress(s), step = { t: st.t, ability: a.ability, why: a.why, from: s.stance, to: null, rage: s.rage, queue: st.queue }; st.landed = [];
      const idle = !(a.ability in CD) && !["hamstring", "rend", "execute", "berserker_stance"].includes(a.ability);
      if (idle) {   // nothing to press: let time pass until the answer changes
        while (st.t < end + 5) { until(nextEvent()); const b = P.nextPress(view()); if (b.ability !== a.ability || b.stance) break; }
        step.wait = true;
      } else if (a.ability === "berserker_stance") { step.to = "zerk"; st.stance = "zerk"; st.rage = Math.min(st.rage, P.KEEP); }
      else {
        if (a.stance) { step.to = a.stance; st.stance = a.stance; step.lost = Math.max(0, s.rage - P.KEEP); st.rage = Math.min(st.rage, P.KEEP); }
        if (a.ability === "execute") st.rage = 0; else add((P.GAIN[a.ability] || 0) - P.COST[a.ability]);
        if (a.ability !== "reckless_swings") { add(m.wf); hit(); } else { st.hits = 4; st.hitsUntil = st.t + 8; }
        if (CD[a.ability]) st.at[a.ability] = st.t + CD[a.ability];
        if (a.ability === "overpower") st.opUntil = -1; if (a.ability === "rend") st.rendUntil = st.t + REND;
        until(st.t + GCD);
      }
      step.end = st.t; step.after = Math.floor(st.rage + E); step.stance = st.stance; step.landed = st.landed.slice();
      step.cd = {}; for (const k of ["bloodthirst", "whirlwind", "spearing", "reckless_swings"]) step.cd[k] = Math.max(0, st.at[k] - st.t);
      step.lit = st.opUntil > st.t + E; out.push(step);
    }
    return out;
  }
  const api = { run, CD, GCD, SWAP };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.GuidePlay = api;
})(typeof window !== "undefined" ? window : globalThis);
