// "What do I press?": the sim's rotation (wowsims/forever default Fury list) plus the 40 rage rule both ways, which simmed 7 to 10
// DPS better on a boss and 6 to 9 with adds (20,000 fights, two kits), as one decision, stance included.
// state = { stance: "zerk"|"battle", rage, targets, targetPct, ready: {bloodthirst, whirlwind, spearing, reckless_swings}, proc: {overpower},
//           rend: true = up, false = missing, "old" = 15 s or less left, soon: Bloodthirst or Whirlwind comes back within one global cooldown }
(function (root) {
  "use strict";
  const COST = { bloodthirst: 30, whirlwind: 25, execute: 10, overpower: 5, spearing: 0, rend: 10, heroic_strike: 12, cleave: 20, hamstring: 10, reckless_swings: 0, berserker_rage: 0 };
  const GAIN = { spearing: 15, berserker_rage: 10 };      // Spearing Strike is free and adds 15 rage, landed or not
  const KEEP = 25;          // rage kept through a stance swap with Improved Tactical Mastery 3/3 (10 + 15)
  const SWAP_MAX = 40;      // swap stance, in or out, only at this much rage or less
  const HAM_MIN = 10;       // Hamstring fills an empty global cooldown: every hit can set off Windfury
  const left = rage => Math.min(rage, KEEP);
  const ans = (ability, why, stance) => ({ ability, why: why || "", stance: stance || null });
  function nextPress(s) {
    const rage = s.rage || 0, r = s.ready || {}, battle = s.stance === "battle", pack = (s.targets || 1) > 1, exec = (s.targetPct ?? 100) < 20,
      can = a => rage >= COST[a], lit = !!(s.proc || {}).overpower, op = lit && !exec && can("overpower"),
      wwReady = !!r.whirlwind, btReady = !!r.bloodthirst, quiet = !wwReady && !btReady, gap = quiet && !s.soon, loss = rage - left(rage), low = rage <= SWAP_MAX;
    const to = (a, why) => battle ? ans(a, why) : ans(a, (why ? why + ". " : "") + (loss ? "Swapping costs " + loss + " rage, you keep " + KEEP : "No rage lost"), "battle");
    if (pack && wwReady && can("whirlwind") && (!battle || low || s.targets > 2)) return battle ? ans("whirlwind", "Whirlwind needs Berserker Stance", "zerk") : ans("whirlwind");
    if (op && (battle || low)) return to("overpower");
    if (r.spearing && (battle ? !(btReady && rage > 100 - GAIN.spearing) : gap && !exec && low)) return to("spearing", "Free, and gives 15 rage");
    if (exec && can("execute")) return ans("execute");
    if (wwReady && can("whirlwind") && !battle) return ans("whirlwind", !low && (r.spearing || lit) ? "Spend first, swap stance after" : "");
    if (btReady && can("bloodthirst")) return ans("bloodthirst", battle && wwReady ? "Works in any stance: spend, then swap back" : !battle && !low && (r.spearing || lit) ? "Spend first, swap stance after" : "");
    if (!exec && s.rend === false && can("rend") && (battle || low && gap)) return to("rend", pack ? "Only on a mob that will live 25 s or more" : "");
    if (battle && !exec && !pack && s.rend === "old" && gap && can("rend")) return ans("rend", "Nothing else is ready, so refresh it");
    if (battle && low) return ans("berserker_stance", loss ? "Nothing left for Battle Stance. You keep " + KEEP + " rage" : "Nothing left for Battle Stance. No rage lost");
    const swapFor = !battle && !exec && !low ? (lit ? "Overpower" : r.spearing ? "Spearing Strike" : s.rend === false ? "Rend" : "") : "";
    const dump = battle ? "Over 40 rage: burn it here, then go back to Berserker" : swapFor ? "Over 40 rage: burn it, then swap for " + swapFor : "";
    if (!pack && !exec && (battle || gap) && rage >= HAM_MIN) return ans("hamstring", dump || "Fills the gap: every hit can set off Windfury");
    if (gap && r.reckless_swings) return ans("reckless_swings", "Your next 4 hits give 5 rage each");
    if (gap && r.berserker_rage && !battle && rage <= 90) return ans("berserker_rage", "Free, and gives 10 rage");
    const q = nextQueue(s); if (q.ability !== "none") return ans(q.ability, dump || "Nothing else is ready: it goes off on your next swing");
    if (exec) return ans("wait", "Execute needs 10 rage");
    if (wwReady || btReady) return ans("wait", "Save rage for " + (wwReady && !battle ? "Whirlwind (25)" : "Bloodthirst (30)"));
    return ans("wait");
  }
  // Heroic Strike / Cleave sit on the next swing, so they are a separate answer from the button above.
  // Heroic Strike only with rage to spare: after its 12 you can still pay for the strike that comes back within 3 seconds.
  const queueAt = s => { const r = s.ready || {}; return COST.heroic_strike + (r.bloodthirst || s.soon ? COST.bloodthirst : r.whirlwind ? COST.whirlwind : 18); };
  function nextQueue(s) {
    const rage = s.rage || 0, r = s.ready || {}, exec = (s.targetPct ?? 100) < 20;
    if ((s.targets || 1) > 1) return rage >= 25 ? ans("cleave") : ans("none");
    if (!exec && rage >= queueAt(s) || rage > 60 && !r.whirlwind && !r.bloodthirst) return ans("heroic_strike");
    return ans("none");
  }
  // the same question once the button above is pressed and paid for
  function queueAfter(s, a) {
    if (a.ability === "wait" || a.ability === "heroic_strike" || a.ability === "cleave") return ans("none");
    const held = a.stance || a.ability === "berserker_stance" ? left(s.rage || 0) : s.rage || 0;
    const rage = a.ability === "execute" ? 0 : Math.min(100, held - (COST[a.ability] || 0) + (GAIN[a.ability] || 0));
    return nextQueue(Object.assign({}, s, { rage, ready: Object.assign({}, s.ready, { [a.ability]: false }) }));
  }
  // "What to do when": the same decision asked over and over with everything ready, so the picture can never disagree with the widget
  function order(stance, rage, targets, targetPct) {
    const s = { stance, rage, targets: targets || 1, targetPct: targetPct ?? 100, ready: { bloodthirst: true, whirlwind: true, spearing: true, reckless_swings: true }, proc: { overpower: true }, rend: false }, out = [];
    for (let i = 0; i < 10; i++) {
      const a = nextPress(s); if (out.some(x => x.ability === a.ability)) break; out.push(a);
      if (a.ability === "overpower") s.proc.overpower = false; else if (a.ability === "rend") s.rend = true; else if (s.ready[a.ability]) s.ready[a.ability] = false; else break;
    }
    const q = nextQueue(s).ability; return { steps: out, queue: q === "none" || out.some(x => x.ability === q) ? null : q };
  }
  const api = { nextPress, nextQueue, queueAfter, queueAt, order, COST, GAIN, KEEP, SWAP_MAX, HAM_MIN };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.GuidePress = api;
})(typeof window !== "undefined" ? window : globalThis);
