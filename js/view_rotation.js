// Rotation: the pull, the stance swap, what to do at each rage level, the order, and the "what do I press?" widget.
(function (root) {
  "use strict";
  const node = typeof module !== "undefined" && module.exports;
  const U = node ? require("./ui.js") : root.GuideUI, P = node ? require("./press.js") : root.GuidePress, R = node ? require("./rotation_words.js") : root.RotationWords;
  const FALL = { charge: { name: "Charge", icon: "ability_warrior_charge" }, hamstring: { name: "Hamstring", icon: "ability_shockwave" } };
  const ab = (g, k) => U.own(g.abilities, k) || U.own(FALL, k) || { name: k };
  const MODES = [["st", "One target"], ["mt", "Packs and adds"]];
  const strip = (g, list, cls, tag) => "<ol class='strip" + (cls || "") + "'>" + list.map((st, i) => { const a = ab(g, st.ability);
    return "<li>" + U.ic(a.icon, 48, a.name, a.tip) + "<i>" + U.esc(tag ? tag(st, i) : String(i + 1)) + "</i><span class='lbl'>" + U.esc(st.short) + "</span></li>"; }).join("") + "</ol>";
  // a rage bar cut into what each button costs: the picture behind "only with rage to spare"
  const cost = (g, parts, note) => { const tot = parts.reduce((a, p) => a + p[1], 0); return "<div class='rbar'><div class='rtrack'>" + parts.map(([k, n]) => "<span class='seg1 " + (k ? "" : "keep") + "' style='width:" + n * 2 + "%'>" + (k ? U.ic(ab(g, k).icon, 26, ab(g, k).name) : "") + "<b>" + n + "</b></span>").join("") + "<em style='left:" + tot * 2 + "%'>" + tot + "</em></div><small>" + U.esc(note) + "</small></div>"; };
  // icons that must all be true, then what to press
  const when = (g, list, to, word) => "<div class='when'>" + list.map(x => x[0] === "rage" ? "<span class='wt'><span class='mini'><i class='" + x[2] + "' style='" + (x[2] === "lo" ? "left:0;width:40%" : "left:40%;width:60%") + "'></i><em></em></span><small>" + U.esc(x[1]) + "</small></span>" : "<span class='wt" + (x[2] ? " off" : "") + "'>" + U.ic(ab(g, x[0]).icon, 38, ab(g, x[0]).name) + "<small>" + U.esc(x[1]) + "</small></span>").join("<b class='pl'>+</b>") + "<b class='ar'>&rarr;</b><span class='wt go'>" + to.map(k => U.ic(ab(g, k).icon, 44, ab(g, k).name)).join("") + "<small>" + U.esc(word) + "</small></span></div>";
  function rules(g, mode) {
    const mt = mode === "mt", go = k => when(g, k, ["battle_stance"], "Go to Battle Stance");
    return (mt ? "<h3>When to queue Cleave</h3><div class='rbars'>" + cost(g, [["cleave", 20], ["", 5]], "25 rage or more: keep it queued, in either stance.") + "</div>"
      : "<h3>When to queue Heroic Strike</h3><p class='muted'>Only when the rage for your next strike is still there after it.</p><div class='rbars'>" + cost(g, [["bloodthirst", 30], ["heroic_strike", 12]], "Bloodthirst back within 3 seconds: 42 or more") + cost(g, [["whirlwind", 25], ["heroic_strike", 12]], "Whirlwind back within 3 seconds: 37 or more") + cost(g, [["heroic_strike", 12], ["", 18]], "Neither is close: 30 or more") + "</div>") +
      "<h3>When to change stance</h3><div class='whens'>" + go([["rage", "40 or less", "lo"], ["overpower", "lit"]]) + go([["rage", "40 or less", "lo"], ["spearing", "ready"], ["whirlwind", "cooldown", 1], ["bloodthirst", "cooldown", 1]]) +
      when(g, [["battle_stance", "you are here"], ["rage", "over 40", "hi"]], mt ? ["cleave", "bloodthirst"] : ["bloodthirst", "hamstring", "heroic_strike"], "Stay and spend it") + when(g, [["battle_stance", "you are here"], ["rage", "40 or less", "lo"]], ["berserker_stance"], "Nothing left to press? Go back") + (mt ? when(g, [["battle_stance", "you are here"], ["whirlwind", "ready"]], ["berserker_stance", "whirlwind"], "3 or more enemies: go back now") : "") + "</div>";
  }
  // one fight: its pull, its order, and where the cooldowns go
  function fight(g, sel, pull, mode, kill) {   // kill = seconds, when you move the slider; else the boss's usual kill
    const all = g.fights.flatMap(r => r.bosses.map(b => [b, r.raid])), b = (all.find(x => x[0].key === sel) || [])[0], f = b ? R.forBoss(b, kill) : kill && mode !== "mt" ? Object.assign({}, R.general, { mode: "st" }, R.deathWish(kill)) : Object.assign({}, R.general, { mode: mode === "mt" ? "mt" : "st" }, mode === "mt" ? R.deathWish(0, true) : {}), ch = pull === "charge", list = R.pull(f, ch);
    return "<h3>Your pull and order, fight by fight</h3><div class='fsel'><label class='sel'>Fight<select data-rotboss><option value=''>Any boss</option>" + g.fights.map(r => "<optgroup label='" + U.esc(r.raid) + "'>" + r.bosses.map(x => "<option value='" + U.esc(x.key) + "'" + (x.key === sel ? " selected" : "") + ">" + U.esc(x.name) + "</option>").join("") + "</optgroup>").join("") + "</select></label><div class='seg' role='group' aria-label='Pull'><button type='button' data-pull='intercept' aria-pressed='" + !ch + "'>Tank pulled first</button><button type='button' data-pull='charge' aria-pressed='" + ch + "'>You can Charge</button></div></div>" +
      (b && b.trash || !b && mode === "mt" ? "" : "<label class='rng killt'>The kill takes <output>" + (kill || b ? U.mmss(kill || b.kill_s) : "any time") + "</output><input type='range' min='60' max='480' step='10' value='" + Math.round((kill || (b ? b.kill_s : 180)) / 10) * 10 + "' data-kill aria-label='Kill time'></label>") + "<h4>Pull</h4>" + strip(g, list, " timed", x => x.t) + "<p class='dwn " + (f.dwPull ? "up" : "gold") + "'>" + U.ic(ab(g, "death_wish").icon, 28, "") + "<span>" + U.esc(f.dw) + "</span></p><h4>Then: the first one that is ready</h4>" + strip(g, R.steps[f.mode]) + (f.note ? "<p class='muted'>" + U.esc(f.note) + "</p>" : "");
  }
  function render(g, mode, sel, pull, lead, tail, kill) {
    mode = mode === "mt" ? "mt" : "st";
    const vids = [U.yt(g.videos && g.videos.fury_guide, "Fury raid rotation"), U.yt(g.videos && g.videos.spearing, "Spearing Strike after the patch")].join("");
    return U.tabs("rot", MODES, mode) + (lead || "") + "<div data-sec='rfight'>" + fight(g, sel, pull, mode, kill) + "</div>" + rules(g, mode) + "<h3>Which strike wins?</h3>" + R.breaks.map(x => "<div class='brkp'>" + x.ab.map(k => U.ic(ab(g, k).icon, 40, ab(g, k).name)).join("<b>&gt;</b>") + "<span><b>" + U.esc(x.t) + "</b><small>" + U.esc(x.d) + "</small></span></div>").join("") + (tail || "") + (vids ? "<h3>Watch</h3><div class='vids'>" + vids + "</div>" : "");
  }
  const api = { render, fight, rules, strip };
  if (node) module.exports = api; else root.ViewRotation = api;
})(typeof window !== "undefined" ? window : globalThis);
