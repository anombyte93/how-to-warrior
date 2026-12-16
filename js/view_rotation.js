// Rotation: a numbered icon strip, the "what do I press?" widget, and the two guide videos.
(function (root) {
  "use strict";
  const node = typeof module !== "undefined" && module.exports;
  const U = node ? require("./ui.js") : root.GuideUI, P = node ? require("./press.js") : root.GuidePress;
  const MODES = [["st", "One target"], ["mt", "Packs and adds"]];
  function answer(g, mode, state) {
    const steps = mode === "mt" ? g.rotation.steps_mt : g.rotation.steps_st;
    const r = P.nextPress(steps, state), a = U.own(g.abilities, r.ability) || { name: r.ability };
    const q = P.nextQueue(steps, state), qa = q.ability !== "none" ? (U.own(g.abilities, q.ability) || { name: q.ability }) : null;
    return "<div class='answer' aria-live='polite'>" + U.ic(a.icon, 64, a.name) + "<div><small>Press</small><b>" + U.esc(a.name) + "</b>" +
      (qa ? "<span class='q'>" + U.ic(qa.icon, 22, qa.name) + "and queue " + U.esc(qa.name) + "</span>" : "") + "</div></div>";
  }
  function render(g, mode, state) {
    mode = mode === "mt" ? "mt" : "st";
    const steps = mode === "mt" ? g.rotation.steps_mt : g.rotation.steps_st, s = state || {};
    const strip = "<ol class='strip'>" + steps.map((st, i) => { const a = U.own(g.abilities, st.ability) || {};
      return "<li>" + U.ic(a.icon, 48, a.name) + "<i>" + (i + 1) + "</i><span class='lbl'>" + U.esc(st.short) + "</span></li>"; }).join("") + "</ol>";
    const chk = (k, label) => { const a = U.own(g.abilities, k) || {};
      return "<label class='tog'><input type='checkbox' data-press='" + k + "'" + (((s.ready || {})[k] || (s.proc || {})[k]) ? " checked" : "") + ">" + U.ic(a.icon, 28) + U.esc(label) + "</label>"; };
    const widget = "<div class='press'><div class='ctl'>" +
      "<label>Rage <output>" + (s.rage || 0) + "</output><input type='range' min='0' max='100' step='5' value='" + (s.rage || 0) + "' data-press='rage'></label>" +
      "<label>Target health <output>" + (s.targetPct ?? 100) + "%</output><input type='range' min='0' max='100' step='5' value='" + (s.targetPct ?? 100) + "' data-press='pct'></label>" +
      "<label>Targets <output>" + (s.targets || 1) + "</output><input type='range' min='1' max='5' value='" + (s.targets || 1) + "' data-press='targets'></label>" +
      "<div class='togs'>" + chk("bloodthirst", "Bloodthirst ready") + chk("whirlwind", "Whirlwind ready") + chk("spearing", "Spearing ready") + chk("overpower", "Overpower lit") + "</div>" +
      "</div>" + answer(g, (s.targets || 1) >= 2 ? "mt" : mode, s) + "</div>";
    const vids = [U.yt(g.videos && g.videos.fury_guide, "Fury raid rotation"), U.yt(g.videos && g.videos.spearing, "Spearing Strike after the patch")].join("");
    return U.tabs("rot", MODES, mode) + strip + "<h3>What do I press?</h3>" + widget +
      (vids ? "<h3>Watch</h3><div class='vids'>" + vids + "</div>" : "") +
      "<details class='more'><summary>Cooldowns and potions</summary><ul>" + g.rotation.cooldowns.map(x => "<li>" + U.esc(x) + "</li>").join("") + "</ul></details>";
  }
  const api = { render, answer };
  if (node) module.exports = api; else root.ViewRotation = api;
})(typeof window !== "undefined" ? window : globalThis);
