// Walk through one simmed fight, one press at a time. Every press, rage number and cooldown comes from the sim's own log (data/walk.json).
(function (root) {
  "use strict";
  const node = typeof module !== "undefined" && module.exports;
  const U = node ? require("./ui.js") : root.GuideUI, P = node ? require("./press.js") : root.GuidePress;
  const LEVELS = ["Four buttons", "+ Overpower", "+ Rend", "Everything"], CDS = ["whirlwind", "bloodthirst", "spearing"];
  const FALL = { intercept: { name: "Intercept", icon: "ability_rogue_sprint" }, recklessness: { name: "Recklessness", icon: "ability_criticalstrike" }, hamstring: { name: "Hamstring", icon: "ability_shockwave" }, potion: { name: "Mighty Rage Potion", icon: "inv_potion_41", tip: "item:13442" }, charge: { name: "Charge", icon: "ability_warrior_charge" } };
  const ab = (g, k) => U.own(g.abilities, k) || U.own(FALL, k) || { name: k };
  const steps = (w, mode, level) => w[mode === "mt" ? "pack" : "boss"][Math.max(1, Math.min(4, level || 1)) - 1];
    // one short reason, from the numbers at that moment
  function why(list, i, mode) {
    const s = list[i], n = list[i + 1] || {}, mt = mode === "mt", lost = Math.max(0, s.r - P.KEEP), cost = lost ? "You keep 25 rage, so this costs " + lost + "." : "You have 25 rage or less, so this costs nothing.";
    switch (s.a) {
      case "berserker_rage": return s.t < 0 ? "Before the pull: free rage, and more when you are hit." : "A free global, and nothing better is ready.";
      case "bloodrage": return s.t < 0 ? "Before the pull: rage from nothing." : "It is ready and you have room for the rage.";
      case "battle_shout": return "It lasts 3 minutes. Have it up before the fight.";
      case "reckless_swings": return s.t < 0 ? "Before the pull. Your next 4 hits give 5 extra rage each." : "Nothing else is ready. Your next 4 hits give 5 extra rage each.";
      case "charge": return "Gets you there and gives rage. It only works out of combat, in Battle Stance.";
      case "intercept": return "Gets you there from Berserker Stance. Costs 10 rage.";
      case "death_wish": case "recklessness": return "Under 20% health, so the big cooldowns go now.";
      case "potion": return "30 rage or less, so none of it is wasted.";
      case "battle_stance": return s.t < 0 ? "You need Battle Stance to Charge. " + cost : ({ overpower: "Overpower is lit. ", rend: "Rend is missing. ", spearing: "Spearing Strike is ready. " }[n.a] || "") + cost;
      case "berserker_stance": return (s.cd.whirlwind === 0 ? "Whirlwind is ready, and it needs Berserker Stance. " : "Nothing left to press here. ") + cost;
      case "spearing": return "Free, and gives 15 rage.";
      case "overpower": return "It is lit. 5 rage for a big hit.";
      case "rend": return "Rend is missing, and you are in Battle Stance.";
      case "execute": return "Under 20% health. It spends all your rage, so there is nothing to save.";
      case "whirlwind": return mt ? "Ready. On a pack this beats every other button." : "Ready, and you can pay for it.";
      case "bloodthirst": return s.s === "battle" ? "It works in this stance too. Spend the rage here before you go back." : s.cd.whirlwind > 0 ? "Whirlwind is on cooldown, Bloodthirst is ready." : "Ready, and you can pay for it.";
      case "hamstring": return s.r > 40 && s.s === "battle" ? "Over 40 rage: spend it here, do not swap it away." : "Nothing else is ready. Every hit can set off Windfury.";
    }
    return "";
  }
  function after(g, s, n) {
    const L = []; if (s.p && !/_stance$/.test(s.a)) L.push("Costs " + s.p + " rage"); if (s.land) L.push(s.land.length > 1 ? s.land.length + " " + ab(g, s.land[0]).name + "s land" : ab(g, s.land[0]).name + " lands"); if (s.wf) L.push("Windfury!"); if (s.g) L.push("+" + s.g + " rage");
    if (n && n.op && !s.op) L.push("Overpower lights up"); return L.length ? L.join(" &middot; ") : "Nothing yet";
  }
  const time = t => t < 0 ? "Before the pull" : U.mmss(t);
  function render(g, w, mode, st) {
    const list = steps(w, mode, st.level), i = Math.max(0, Math.min(list.length - 1, st.i)), s = list[i], n = list[i + 1], a = ab(g, s.a), hide = st.guess && !st.shown;
    const chip = (k, on, txt) => "<span class='cdc" + (on ? " on" : "") + "'>" + U.ic(ab(g, k).icon, 30, ab(g, k).name, ab(g, k).tip) + "<b>" + txt + "</b></span>";
    const state = "<div class='wst'><div class='wrow'><span class='wstance " + s.s + "'>" + U.ic(ab(g, s.s === "battle" ? "battle_stance" : "berserker_stance").icon, 26, "") + (s.s === "battle" ? "Battle Stance" : "Berserker Stance") + "</span><span class='muted'>" + time(s.t) + "</span><span class='muted'>Enemy " + s.hp + "%</span></div>" +
      "<div class='wrage' role='img' aria-label='" + s.r + " rage'><i style='width:" + s.r + "%'></i><em style='left:25%'></em><em style='left:40%'></em><b>" + s.r + " rage</b></div><div class='wrow'>" +
      CDS.filter(k => k !== "spearing" || st.level > 1).map(k => chip(k, s.cd[k] === 0, s.cd[k] === 0 ? "ready" : s.cd[k].toFixed(1) + " s")).join("") + (st.level > 1 ? chip("overpower", s.op, s.op ? "lit" : "not lit") : "") + (st.level > 2 ? chip("rend", s.rend > 0, s.rend > 0 ? "on it" : "missing") : "") + (s.on ? "<span class='cdc on'>" + U.ic(ab(g, s.on).icon, 30, "") + "<b>queued</b></span>" : "") + "</div></div>";
    const answer = hide ? "<div class='wans'><span class='ic q'>?</span><div><small>Your turn</small><b>What do you press?</b><span class='why'>Look at the rage and what is ready.</span></div></div>"
      : "<div class='wans'>" + U.ic(a.icon, 64, a.name, a.tip) + "<div><small>Press</small><b>" + U.esc(a.name) + "</b><span class='why'>" + U.esc(why(list, i, mode)) + "</span>" + (s.q ? "<span class='qq'>" + U.ic(ab(g, s.q).icon, 22, "") + "Then queue " + U.esc(ab(g, s.q).name) + "</span>" : "") + "<span class='aft'>" + after(g, s, n) + "</span></div></div>";
    const from = Math.max(0, Math.min(i - 2, list.length - 8)), strip = list.slice(from, from + 8).map((x, k) => { const j = from + k, un = st.guess && j >= i + (hide ? 0 : 1); return "<button type='button' data-walkto='" + j + "' aria-current='" + (j === i) + "' aria-label='Step " + (j + 1) + (un ? "" : ": " + U.esc(ab(g, x.a).name)) + "'>" + (un ? "<span class='ic q'>?</span>" : U.ic(ab(g, x.a).icon, 38, "")) + "<i>" + (x.t < 0 ? "pre" : U.mmss(x.t)) + "</i></button>"; }).join("");
    return "<h3>Walk through a fight</h3><p class='muted'>One real sim fight, " + (mode === "mt" ? "5 enemies" : "1 boss") + ", 1 minute. Press Next.</p><div class='walk'><div class='tabs' role='group' aria-label='How much to play'>" + LEVELS.map((l, k) => "<button type='button' data-walklevel='" + (k + 1) + "' aria-pressed='" + (k + 1 === st.level) + "'>" + l + "</button>").join("") + "</div>" +
      "<div class='wgrid'>" + state + answer + "</div><div class='wstrip'>" + strip + "</div><div class='wnav'><button type='button' class='ghost' data-walk='-1'" + (i ? "" : " disabled") + ">Back</button><button type='button' class='prime' data-walk='1'" + (i < list.length - 1 || hide ? "" : " disabled") + ">" + (hide ? "Show me" : "Next") + "</button><button type='button' class='ghost' data-walk='0'>Start again</button><label class='tog'><input type='checkbox' data-walkguess" + (st.guess ? " checked" : "") + ">Let me guess first</label><span class='muted'>" + (i + 1) + " of " + list.length + "</span></div></div>";
  }
  // next state after a button: in guess mode the answer is shown first, then the next step
  function move(w, mode, st, by) {
    const len = steps(w, mode, st.level).length;
    if (by === 0) return Object.assign({}, st, { i: 0, shown: false });
    if (by > 0 && st.guess && !st.shown) return Object.assign({}, st, { shown: true });
    return Object.assign({}, st, { i: Math.max(0, Math.min(len - 1, st.i + by)), shown: by < 0 });
  }
  const api = { render, move, why, steps, LEVELS };
  if (node) module.exports = api; else root.ViewWalk = api;
})(typeof window !== "undefined" ? window : globalThis);
