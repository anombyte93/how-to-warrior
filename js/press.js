// "What do I press?": the sim's rotation (wowsims/forever default Fury list) plus the 40 rage rule both ways, which simmed 7 to 10
// DPS better on a boss and 6 to 9 with adds (20,000 fights, two kits), as one decision, stance included.
// state = { stance: "zerk"|"battle", rage, targets, targetPct, ready: {bloodthirst, whirlwind, spearing}, proc: {overpower}, rend: up? }
(function (root) {
  "use strict";
  const COST = { bloodthirst: 30, whirlwind: 25, execute: 15, overpower: 5, spearing: 15, rend: 10, heroic_strike: 15, cleave: 20 };
  const KEEP = 25;          // rage kept through a stance swap with Improved Tactical Mastery 3/3 (10 + 15)
  const SWAP_MAX = 40;      // swap stance, in or out, only at this much rage or less
  const left = rage => Math.min(rage, KEEP);
  const ans = (ability, why, stance) => ({ ability, why: why || "", stance: stance || null });
  function nextPress(s) {
    const rage = s.rage || 0, r = s.ready || {}, battle = s.stance === "battle", pack = (s.targets || 1) > 1, exec = (s.targetPct ?? 100) < 20,
      can = a => rage >= COST[a], op = !!(s.proc || {}).overpower && can("overpower"),
      wwReady = !!r.whirlwind, btReady = !!r.bloodthirst, quiet = !wwReady && !btReady, loss = rage - left(rage);
    const to = (a, why) => battle ? ans(a) : ans(a, why || (loss ? "Swapping costs " + loss + " rage, you keep " + KEEP : "No rage lost"), "battle");
    if (pack && wwReady && can("whirlwind") && (!battle || rage <= SWAP_MAX)) return battle ? ans("whirlwind", "Whirlwind needs Berserker Stance", "zerk") : ans("whirlwind");
    if (op && (battle || rage <= SWAP_MAX)) return to("overpower");
    if (r.spearing && can("spearing") && (battle || quiet && !exec && rage <= SWAP_MAX)) return to("spearing");
    if (exec && can("execute")) return ans("execute");
    if (wwReady && can("whirlwind") && !battle) return ans("whirlwind", r.spearing || op ? "Stay in Berserker: spend first, swap after" : "");
    if (btReady && can("bloodthirst")) return ans("bloodthirst", battle && wwReady ? "Works in any stance: spend, then swap back" : r.spearing && !battle ? "Stay in Berserker: spend first, swap after" : "");
    if (!pack && !exec && s.rend === false && can("rend") && (battle || rage <= SWAP_MAX && quiet)) return to("rend");
    if (battle && rage > SWAP_MAX) return ans("wait", "Over 40 rage: stay in Battle Stance and burn it first");
    if (battle) return ans("berserker_stance", loss ? "Nothing left for Battle Stance. You keep " + KEEP + " rage" : "Nothing left for Battle Stance. No rage lost");
    if (quiet && !exec && rage > SWAP_MAX && (r.spearing || (s.proc || {}).overpower)) return ans("wait", "Over 40 rage: burn it first, then swap to Battle Stance");
    if (wwReady || btReady) return ans("wait", "Save rage for " + (wwReady ? "Whirlwind (25)" : "Bloodthirst (30)"));
    return ans("wait");
  }
  // Heroic Strike / Cleave sit on the next swing, so they are a separate answer from the button above
  function nextQueue(s) {
    const rage = s.rage || 0, r = s.ready || {}, exec = (s.targetPct ?? 100) < 20;
    if ((s.targets || 1) > 1) return rage >= 25 ? ans("cleave") : ans("none");
    if (!exec && rage >= 40 || rage > 60 && !r.whirlwind && !r.bloodthirst) return ans("heroic_strike");
    return ans("none");
  }
  const api = { nextPress, nextQueue, COST, KEEP, SWAP_MAX };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.GuidePress = api;
})(typeof window !== "undefined" ? window : globalThis);
