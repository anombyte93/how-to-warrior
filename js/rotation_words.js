// The written rotation: every strip and rule on the Rotation page. Each claim was simmed first (README, "Where the rotation rules come from").
(function (root) {
  "use strict";
  const x = (ability, short, t) => t ? { ability, short, t } : { ability, short };
  const PRE = [x("berserker_rage", "Berserker Rage", "-4.5 s"), x("bloodrage", "Bloodrage", "-3 s"), x("battle_shout", "Battle Shout", "-3 s"), x("reckless_swings", "Reckless Swings", "-1.5 s"), x("battle_stance", "Battle Stance", "-1.2 s"), x("charge", "Charge in", "pull")];
  const W = {
    pull: { st: PRE.concat([x("bloodthirst", "Bloodthirst", "0 s"), x("berserker_stance", "Berserker Stance", "0 s"), x("whirlwind", "Whirlwind", "1.5 s")]), mt: PRE.concat([x("berserker_stance", "Berserker Stance", "0 s"), x("whirlwind", "Whirlwind", "0 s")]) },
    pullNote: { st: "Bloodthirst works in Battle Stance, so Charge pays for it. After Whirlwind, use the list below.", mt: "Whirlwind first on a pack. If Overpower lights up, take it next." },
    steps: {
      st: [x("overpower", "Overpower when lit, 40 rage or less"), x("execute", "Execute under 20%"), x("whirlwind", "Whirlwind"), x("bloodthirst", "Bloodthirst"), x("spearing", "Spearing, 40 rage or less"), x("rend", "Rend if it is missing"), x("hamstring", "Hamstring in a gap"), x("reckless_swings", "Reckless Swings in a gap")],
      mt: [x("whirlwind", "Whirlwind before everything"), x("overpower", "Overpower when lit, 40 rage or less"), x("execute", "Execute a target under 20%"), x("bloodthirst", "Bloodthirst"), x("spearing", "Spearing, 40 rage or less"), x("rend", "Rend if it lives 25 s")] },
    queue: {
      st: { ability: "heroic_strike", title: "Heroic Strike: only with rage to spare", list: ["It costs 12. Keep enough for your next strike: 25 for Whirlwind, 30 for Bloodthirst.", "Bloodthirst ready within 3 seconds: queue at 42 or more.", "Whirlwind ready within 3 seconds: queue at 37 or more.", "Neither is close: queue at 30 or more."] },
      mt: { ability: "cleave", title: "Cleave: keep it queued", list: ["Queue it at 25 rage or more, in either stance.", "Short of rage for it? Wait for the swing. Hamstring costs 10 rage and gets about 3 back on average."] } },
    swapIn: ["You have 40 rage or less. A swap keeps only 25.", "Overpower is lit: go, even if Bloodthirst is ready.", "Spearing Strike is ready: go only if Whirlwind and Bloodthirst are both on cooldown."],
    swapOut: { st: ["40 rage or less and nothing left to press: go back.", "Over 40 rage: stay. Bloodthirst, Hamstring and Heroic Strike all work here.", "Go back once you are at 40 or less."],
      mt: ["Whirlwind ready on 3 or more enemies: go back now.", "Whirlwind not ready and over 40 rage: stay. Queue Cleave and press Bloodthirst.", "40 rage or less and nothing left to press: go back."] },
    cooldowns: ["Death Wish: if the kill is 3:20 or longer, use it at the pull and again when it is back. Shorter: hold the one for the last 20%.", "Recklessness in the last 30-40 seconds, with Death Wish.", "Stat trinkets and Cloudkeeper Legplates only while Death Wish is up.", "Mighty Rage Potion: one early at 30 rage or less, one under 20% health. It is back every 2:00."]
  };
  if (typeof module !== "undefined" && module.exports) module.exports = W; else root.RotationWords = W;
})(typeof window !== "undefined" ? window : globalThis);
