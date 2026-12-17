// The written rotation: pulls, order, rules of thumb and tips. Each claim was simmed first unless it says "worked out" (README, "Where the rotation rules come from").
(function (root) {
  "use strict";
  const x = (ability, short, t) => t ? { ability, short, t } : { ability, short };
  const BEFORE = [x("berserker_rage", "Berserker Rage", "-4.5 s"), x("bloodrage", "Bloodrage", "-3 s"), x("battle_shout", "Battle Shout", "-3 s"), x("reckless_swings", "Reckless Swings", "-1.5 s")];
  const W = {
    // f = { mode, dwPull }; charge = nobody is in combat yet and you can Charge
    pull(f, charge) {
      // times count from the pull: Death Wish, Bloodthirst and Whirlwind each use a 1.5 second global
      const pack = f.mode === "mt", L = []; let t = 0; const at = () => (t ? String(t) : "0") + " s", gcd = (k, n) => { L.push(x(k, n, at())); t += 1.5; }, pot = () => L.push(x("potion", "Mighty Rage at 30 rage or less", at()));
      if (charge) {
        L.push(x("battle_stance", "Battle Stance", "-1.2 s"), x("charge", "Charge in", "pull")); if (!pack) gcd("bloodthirst", "Bloodthirst"); if (!pack) t = 0.5; L.push(x("berserker_stance", "Berserker Stance", at())); pot(); if (!pack) t = 1.5;
        if (f.dwPull) gcd("death_wish", "Death Wish"); gcd("whirlwind", "Whirlwind");
      } else { L.push(x("intercept", "Intercept in", "pull")); pot(); if (f.dwPull) gcd("death_wish", "Death Wish"); if (!pack) gcd("bloodthirst", "Bloodthirst"); gcd("whirlwind", "Whirlwind"); }
      return BEFORE.concat(L);
    },
    // Death Wish by kill time, against the best way to hold it: 1:30 -24, 2:00 -21, 2:30 -16, 3:00 -11, 3:20 +11, 3:35 +19, 4:00 +18. It costs a global, so it goes before Execute starts.
    deathWish(kill, trash) {
      if (trash) return { dwPull: true, at: "in the pull", dw: "Death Wish in the pull: yes. Trash dies fast, so use it as soon as 3 or more enemies are in reach." };
      if (kill >= 198) return { dwPull: true, at: "in the pull", dw: "Death Wish in the pull: yes. The kill is long enough for a second one 3 minutes later." };
      const early = kill <= 145; return { dwPull: false, at: early ? "30 seconds before the kill" : "just before 20%", dw: "Death Wish in the pull: NO. You only get one here. Use it " + (early ? "about 30 seconds before the kill" : "just before 20%, at about 22%") + ", so its global is gone when Execute starts." };
    },
    general: { mode: "st", dwPull: true, dw: "Death Wish in the pull: yes if the kill takes 3:20 or longer, because you get a second one. Pick a boss to see where not to." },
    forBoss(b, kill) {
      const k = kill || b.kill_s, n = b.n || 1, many = b.trash || b.steady && n >= 3, d = W.deathWish(k, b.trash);
      return Object.assign({ mode: many ? "mt" : "st", kill: k, note: b.trash ? "Everything here is a pack: Whirlwind and Cleave first." : many ? n + " enemies the whole fight, so this is the pack order." : n > 1 ? "While adds are up, use the order under Packs and adds. Go back to this one when they die." : "One target all fight." }, d);
    },
    steps: {
      st: [x("execute", "Execute under 20%"), x("overpower", "Overpower when lit, 40 rage or less"), x("whirlwind", "Whirlwind"), x("bloodthirst", "Bloodthirst"), x("spearing", "Spearing, 40 rage or less"), x("rend", "Rend, or refresh it"), x("hamstring", "Hamstring in a gap"), x("reckless_swings", "Reckless Swings in a gap"), x("berserker_rage", "Berserker Rage in a gap")],
      mt: [x("whirlwind", "Whirlwind before everything"), x("execute", "Execute a target under 20%"), x("overpower", "Overpower when lit, 40 rage or less"), x("bloodthirst", "Bloodthirst"), x("spearing", "Spearing, 40 rage or less"), x("rend", "Rend if it lives 25 s"), x("reckless_swings", "Reckless Swings in a gap"), x("berserker_rage", "Berserker Rage in a gap")] },
    breaks: [
      { ab: ["whirlwind", "bloodthirst"], t: "2 or more enemies: Whirlwind first. One boss: it does not matter.", d: "On one boss the order changed less than 4 DPS, even with 2,000 more Attack Power." },
      { ab: ["execute", "bloodthirst"], t: "Under 20%: Execute first, until you have about 400 more Attack Power than pre-raid gear.", d: "Bloodthirst first loses 26 now, ties at about 1,900 Attack Power on the Stats panel, and gains 34 at 2,500." },
      { ab: ["cleave", "bloodthirst"], t: "2 or more enemies: keep Cleave queued from 25 rage and still press Bloodthirst when it is ready. Never skip one for the other.", d: "On five enemies, skipping Bloodthirst cost 36 DPS, holding Cleave back for it cost 24 and never using Cleave cost 220." },
      { ab: ["hamstring", "reckless_swings", "berserker_rage"], t: "Nothing ready on one boss: Hamstring, then Reckless Swings, then Berserker Rage.", d: "Reckless Swings before Hamstring lost 6 to 7 DPS. All three come after Overpower." }],
    macro: "#showtooltip Overpower\n/castsequence reset=4/target Battle Stance, Overpower, Berserker Stance"
  };
  if (typeof module !== "undefined" && module.exports) module.exports = W; else root.RotationWords = W;
})(typeof window !== "undefined" ? window : globalThis);
