// Fights: boss tiles, a detail panel with the cooldown timeline, swaps, short warnings and a click-to-play video.
(function (root) {
  "use strict";
  const node = typeof module !== "undefined" && module.exports;
  const U = node ? require("./ui.js") : root.GuideUI;
  const TYPE_ICON = { Humanoid: "inv_misc_head_human_01", Undead: "spell_shadow_raisedead", Dragonkin: "inv_misc_head_dragon_black",
    Beast: "ability_hunter_pet_wolf", Elemental: "spell_frost_summonwaterelemental", Giant: "ability_racial_avatar" };
  const SLOT = { head: "Head", neck: "Neck", shoulder: "Shoulders", back: "Back", chest: "Chest", wrist: "Wrists", hands: "Hands", waist: "Waist",
    legs: "Legs", feet: "Feet", finger1: "Ring", finger2: "Ring", trinket1: "Trinket", trinket2: "Trinket", mh: "Main hand", oh: "Off hand", ranged: "Ranged" };
  const bossIcon = b => b.icon || (b.boss_icon) || TYPE_ICON[(b.types || [])[0]] || (b.trash ? "ability_warrior_cleave" : "achievement_boss_onyxia");
  const find = (g, key) => { for (const r of g.fights) for (const b of r.bosses) if (b.key === key) return b; return null; };
  function tiles(g, raid) {
    const r = g.fights.find(x => x.raid === raid) || g.fights[0];
    return U.tabs("raid", g.fights.map(x => [x.raid, x.raid]), r.raid) + "<div class='tiles'>" + r.bosses.map(b =>
      "<button type='button' class='bt' data-boss='" + U.esc(b.key) + "' aria-label='" + U.esc(b.name) + "'>" + U.ic(bossIcon(b), 56) +
      "<span class='bn'>" + U.esc(b.name) + "</span><span class='badges'>" + (b.types || []).map(t => "<span class='badge'>" + U.esc(t) + "</span>").join("") +
      (b.spear_bonus ? "<span class='badge gold'>Spearing +75%</span>" : "") + (b.video ? "<span class='badge cyan'>&#9654; video</span>" : "") + "</span></button>").join("") + "</div>";
  }
  // Markers: Death Wish at the pull and again at 3:00 (kills of 3:15+) or once at 20%; Recklessness in the last ~35 s;
  // Mighty Rage at the times the sim drank it (ready + rage 30 or less: Forever has no potion lockout, every 2:00, 16 Dec).
  function timeline(g, b) {
    const k = Math.max(30, b.kill_s || 180), pct = s => Math.max(0, Math.min(100, (s / k) * 100));
    const A = n => U.own(g.abilities, n) || {};
    const ms = [];
    if (b.death_wish === 2) ms.push([0, "death_wish", "Death Wish at the pull"], [Math.min(180, k), "death_wish", "Death Wish again"]);
    else ms.push([k * 0.8, "death_wish", "Death Wish at 20%"]);
    ms.push([Math.max(0, k - 35), "recklessness", "Recklessness, last ~35 s"]);
    const pots = Array.isArray(b.potions) && b.potions.length ? b.potions : (() => { const t = []; for (let x = 10; x < k - 5; x += 120) t.push(x); return t; })();
    pots.filter(x => x >= 0 && x <= k).forEach((x, i) => ms.push([x, "potion", "Mighty Rage #" + (i + 1) + " (rage 30 or less)"]));
    ms.sort((x, y) => x[0] - y[0]);
    const rows = [];
    const html = ms.map(([s, a, t]) => { const x = pct(s); let r = 0; while (rows[r] !== undefined && x - rows[r] < 6) r++; rows[r] = x;
      return "<span class='mk' style='left:" + x.toFixed(1) + "%;top:" + (-36 - r * 32) + "px' title='" + U.esc(t + " · " + U.mmss(s)) + "'>" +
        U.ic(A(a).icon, 30, t) + "</span>"; }).join("");
    return "<div class='tl' style='margin-top:" + (24 + rows.length * 32) + "px'><div class='tlbar'>" + html + "<span class='exe' style='left:80%'></span></div><div class='tlax'><span>0:00</span><span>20% ≈ " +
      U.mmss(k * 0.8) + "</span><span>" + U.mmss(k) + "</span></div></div>";
  }
  function lines(xs, cls, abilities) {
    const li = x => { const a = (abilities || []).find(a => x.toLowerCase().includes(a.name.toLowerCase()));
      return "<li class='" + cls + "'>" + (a ? U.ic(a.icon, 24, a.name) : "") + "<span>" + U.esc(x) + "</span></li>"; };
    if (!xs || !xs.length) return "";
    return "<ul class='lines'>" + xs.slice(0, 3).map(li).join("") + "</ul>" +
      (xs.length > 3 ? "<details class='more'><summary>" + (xs.length - 3) + " more</summary><ul class='lines'>" + xs.slice(3).map(li).join("") + "</ul></details>" : "");
  }
  function detail(g, items, key) {
    const b = typeof key === "string" ? find(g, key) : null;
    if (!b) return "";
    const swaps = b.swaps.length ? b.swaps.map(s => "<span class='sw'>" + U.itemLink(s.to, items, 36) + "<small>" + U.esc(SLOT[s.slot] || s.slot) + "</small></span>").join("")
      : "<span class='muted'>Phase 1 kit, no swap</span>";
    return "<div class='bd'><div class='bdh'>" + U.ic(bossIcon(b), 56) + "<div><h3>" + U.esc(b.name) + "</h3><span class='muted'>" + U.esc((b.types || []).join(", ") || "mixed") +
      (b.trash ? "" : " · kill ≈ " + U.mmss(b.kill_s)) + "</span></div></div>" +
      "<div class='bdg'><div>" + (b.trash ? "<h4>Trash</h4><p class='muted'>Packs: the Packs-and-adds rotation. Save Death Wish and Recklessness for bosses.</p>" : "<h4>Cooldowns</h4>" + timeline(g, b)) + "<h4>Swap in</h4><div class='sws'>" + swaps + "</div>" +
      (b.dont_die.length ? "<h4>Don't die</h4>" + lines(b.dont_die, "dd", b.abilities) : "") +
      (b.mechanics.length ? "<h4>Damage</h4>" + lines(b.mechanics, "mx", b.abilities) : "") + "</div>" +
      "<div>" + U.yt(b.video, b.name + " guide") + "</div></div></div>";
  }
  const spaced = s => String(s).replace(/([a-z])([A-Z])/g, "$1 $2");
  function typeChips(g, items) {
    const yes = g.types.filter(t => t.swaps.length), no = g.types.filter(t => !t.swaps.length);
    return "<div class='chips'>" + yes.map(t => "<div class='chip'><b>" + U.esc(spaced(t.label)) + "</b><small>" + U.esc(t.kind) + "</small><span>" +
      t.swaps.map(s => U.itemLink(s.to, items, 30)).join(" ") + "</span></div>").join("") + "</div>" +
      (no.length ? "<p class='muted'>No swap needed: " + no.map(t => U.esc(spaced(t.label))).join(", ") + ".</p>" : "");
  }
  const api = { tiles, detail, typeChips, TYPE_ICON };
  if (node) module.exports = api; else root.ViewFights = api;
})(typeof window !== "undefined" ? window : globalThis);
