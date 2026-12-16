// "What do I press?": the first rotation step whose condition holds and whose rage you have. Upkeep steps with no
// condition (Battle Shout, Sunder, Sweeping) are reminders, not answers.
(function (root) {
  "use strict";
  const COST = { bloodthirst: 30, whirlwind: 25, execute: 15, overpower: 5, heroic_strike: 15, cleave: 20, sunder: 15, sweeping: 30 };
  const TEST = {
    targetsAtLeast: (v, s) => (s.targets || 1) >= v, targetBelow: (v, s) => (s.targetPct ?? 100) < v,
    ready: (v, s) => !!(s.ready || {})[v], proc: (v, s) => !!(s.proc || {})[v],
    rageAtLeast: (v, s) => (s.rage || 0) >= v, rageAtMost: (v, s) => (s.rage || 0) <= v };
  function holds(when, s) {
    const ks = Object.keys(when || {});
    return ks.length > 0 && ks.every(k => TEST[k] ? TEST[k](when[k], s) : false);
  }
  function first(steps, state, queue) {
    for (let i = 0; i < (steps || []).length; i++) {
      const st = steps[i];
      if (!!st.queue === queue && holds(st.when, state) && (state.rage || 0) >= (COST[st.ability] || 0)) return { ability: st.ability, index: i };
    }
    return null;
  }
  // the button for this global cooldown; Heroic Strike / Cleave are queued on the next swing, so they are a separate answer
  const nextPress = (steps, state) => first(steps, state, false) || { ability: "wait", index: -1 };
  const nextQueue = (steps, state) => first(steps, state, true) || { ability: "none", index: -1 };
  const api = { nextPress, nextQueue, COST };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.GuidePress = api;
})(typeof window !== "undefined" ? window : globalThis);
