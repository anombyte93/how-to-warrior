// Rotation: the pull, the stance swap, what to do at each rage level, the order, and the "what do I press?" widget.
(function (root) {
  "use strict";
  const node = typeof module !== "undefined" && module.exports;
  const U = node ? require("./ui.js") : root.GuideUI, P = node ? require("./press.js") : root.GuidePress, R = node ? require("./rotation_words.js") : root.RotationWords;
  const MODES = [["st", "One target"], ["mt", "Packs and adds"]];
  const STANCE = { zerk: ["berserker_stance", "Berserker"], battle: ["battle_stance", "Battle"] };
  const FALL = { charge: { name: "Charge", icon: "ability_warrior_charge" }, hamstring: { name: "Hamstring", icon: "ability_shockwave" } };
  const ab = (g, k) => U.own(g.abilities, k) || U.own(FALL, k) || { name: k };
  function answer(g, mode, state) {
    const s = Object.assign({}, state, mode === "mt" && (state.targets || 1) < 2 ? { targets: 2 } : {}), r = P.nextPress(s), a = ab(g, r.ability), q = P.queueAfter(s, r);
    const sw = r.stance ? ab(g, STANCE[r.stance][0]) : null, qa = q.ability !== "none" ? ab(g, q.ability) : null;
    return "<div class='answer' aria-live='polite'><div class='now'>" + (sw ? U.ic(sw.icon, 48, sw.name, sw.tip) + "<span class='then'>&rarr;</span>" : "") + U.ic(a.icon, 64, a.name, a.tip) + "</div><div><small>Press</small><b>" +
      (sw ? U.esc(sw.name) + ", then " : "") + U.esc(a.name) + "</b>" + (r.why ? "<span class='why'>" + U.esc(r.why) + "</span>" : "") +
      (qa ? "<span class='q'>" + U.ic(qa.icon, 22, qa.name, qa.tip) + "then queue " + U.esc(qa.name) + "</span>" : "") + "</div></div>";
  }
  const strip = (g, list, cls, tag) => "<ol class='strip" + (cls || "") + "'>" + list.map((st, i) => { const a = ab(g, st.ability);
    return "<li>" + U.ic(a.icon, 48, a.name, a.tip) + "<i>" + U.esc(tag ? tag(st, i) : String(i + 1)) + "</i><span class='lbl'>" + U.esc(st.short) + "</span></li>"; }).join("") + "</ol>";
  function render(g, mode, state, lead) {
    mode = mode === "mt" ? "mt" : "st";
    const s = state || {}, st = s.stance === "battle" ? "battle" : "zerk";
    const chk = (k, label, on) => "<label class='tog'><input type='checkbox' data-press='" + k + "'" + (on ? " checked" : "") + ">" + U.ic(ab(g, k).icon, 28, "", ab(g, k).tip) + U.esc(label) + "</label>", rd = s.ready || {};
    const widget = "<div class='press'><div class='ctl'><div class='seg' role='group' aria-label='Stance'>" + Object.entries(STANCE).map(([k, [a, l]]) => "<button type='button' data-stance='" + k + "' aria-pressed='" + (k === st) + "'>" + U.ic(ab(g, a).icon, 26, "", ab(g, a).tip) + l + " Stance</button>").join("") + "</div>" +
      "<label>Rage <output>" + (s.rage || 0) + "</output><input type='range' min='0' max='100' step='5' value='" + (s.rage || 0) + "' data-press='rage'></label>" +
      "<label>Target health <output>" + (s.targetPct ?? 100) + "%</output><input type='range' min='0' max='100' step='5' value='" + (s.targetPct ?? 100) + "' data-press='pct'></label>" +
      "<label>Targets <output>" + (s.targets || 1) + "</output><input type='range' min='1' max='5' value='" + (s.targets || 1) + "' data-press='targets'></label>" +
      "<div class='togs'>" + chk("bloodthirst", "Bloodthirst ready", rd.bloodthirst) + chk("whirlwind", "Whirlwind ready", rd.whirlwind) + chk("spearing", "Spearing ready", rd.spearing) + chk("overpower", "Overpower lit", (s.proc || {}).overpower) + chk("rend", "Rend is on it", s.rend !== false) + "</div>" +
      "</div>" + answer(g, mode, s) + "</div>";
    const ul = l => "<ul>" + l.map(x => "<li>" + U.esc(x) + "</li>").join("") + "</ul>", box = (k, t, l) => "<div class='stuck'>" + U.ic(ab(g, k).icon, 48, "") + "<div><b>" + U.esc(t) + "</b>" + ul(l) + "</div></div>", q = R.queue[mode];
    const vids = [U.yt(g.videos && g.videos.fury_guide, "Fury raid rotation"), U.yt(g.videos && g.videos.spearing, "Spearing Strike after the patch")].join("");
    return U.tabs("rot", MODES, mode) + (lead || "") + "<h3>What do I press?</h3>" + widget + "<h3>On the pull</h3>" + strip(g, R.pull[mode], " timed", x => x.t) + "<p class='muted'>" + U.esc(R.pullNote[mode]) + "</p>" +
      "<h3>After that: first one that is ready</h3>" + strip(g, R.steps[mode]) + box(q.ability, q.title, q.list) +
      "<h3>When to change stance</h3><div class='two'>" + box("battle_stance", "When to go to Battle Stance", R.swapIn) + box("berserker_stance", "In Battle Stance: go back or stay?", R.swapOut[mode]) + "</div>" +
      (vids ? "<h3>Watch</h3><div class='vids'>" + vids + "</div>" : "") +
      "<details class='more'><summary>Cooldowns and potions</summary><ul>" + R.cooldowns.map(x => "<li>" + U.esc(x) + "</li>").join("") + "</ul></details>";
  }
  const api = { render, answer };
  if (node) module.exports = api; else root.ViewRotation = api;
})(typeof window !== "undefined" ? window : globalThis);
