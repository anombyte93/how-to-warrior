// The press tool. "Follow a fight" steps through one simmed fight (data/walk.json, the sim's own log); "Set it up yourself" asks press.js about any moment.
(function (root) {
  "use strict";
  const node = typeof module !== "undefined" && module.exports;
  const U = node ? require("./ui.js") : root.GuideUI, P = node ? require("./press.js") : root.GuidePress;
  const LEVELS = ["Four buttons", "+ The one rule", "+ Fill the gaps", "Everything"], CDS = ["whirlwind", "bloodthirst", "spearing"], MODES = [["fight", "Watch a fight"], ["play", "Play it yourself"], ["own", "Set up a moment"]];
  const FALL = { intercept: { name: "Intercept", icon: "ability_rogue_sprint" }, recklessness: { name: "Recklessness", icon: "ability_criticalstrike" }, hamstring: { name: "Hamstring", icon: "ability_shockwave" }, potion: { name: "Mighty Rage Potion", icon: "inv_potion_41", tip: "item:13442" }, charge: { name: "Charge", icon: "ability_warrior_charge" } };
  const ab = (g, k) => U.own(g.abilities, k) || U.own(FALL, k) || { name: k };
  const steps = (w, mode, level) => w[mode === "mt" ? "pack" : "boss"][Math.max(1, Math.min(4, level || 1)) - 1];
    // one short reason, from the numbers at that moment
  function why(list, i, mode) {
    const s = list[i], n = list[i + 1] || {}, mt = mode === "mt", lost = Math.max(0, s.r - P.KEEP), cost = lost ? "You keep 25 rage, so this costs " + lost + "." : "You have 25 rage or less, so this costs nothing.";
    switch (s.a) {
      case "berserker_rage": return s.t < 0 ? "Before the pull: free rage, and more when you are hit." : "Nothing else is ready. Free, and gives 10 rage.";
      case "bloodrage": return s.t < 0 ? "Before the pull: rage from nothing." : "Ready, with room for the rage. It uses no global, so press it along with anything.";
      case "battle_shout": return "It lasts 3 minutes. Have it up before the fight.";
      case "reckless_swings": return s.t < 0 ? "Before the pull. Your next 4 hits give 5 extra rage each." : "Nothing else is ready. Your next 4 hits give 5 extra rage each.";
      case "charge": return "Gets you there and gives rage. It only works out of combat, in Battle Stance.";
      case "intercept": return "Gets you there from Berserker Stance. Costs 10 rage.";
      case "death_wish": return mt ? "Packs die fast, so it goes in the pull, with every enemy in reach." : "About 30 seconds are left, so one Death Wish covers the rest, Execute included. It costs a global: press it before 20%."; case "recklessness": return "The last stretch: it goes with Execute.";
      case "potion": return "30 rage or less, so none of it is wasted.";
      case "battle_stance": return s.t < 0 ? "You need Battle Stance to Charge. " + cost : ({ overpower: "Overpower is lit. ", rend: "Rend is missing. ", spearing: "Spearing Strike is ready. " }[n.a] || "") + cost;
      case "berserker_stance": return (s.cd.whirlwind === 0 ? "Whirlwind is ready, and it needs Berserker Stance. " : "Nothing left to press here. ") + cost;
      case "spearing": return "Free, and gives 15 rage.";
      case "overpower": return "It is lit. 5 rage for a big hit.";
      case "rend": return s.rend > 0 ? "You are in Battle Stance with nothing better ready, so refresh it." : "Rend is missing, and you are in Battle Stance.";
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
  // guess mode: the buttons you can press, the same set all fight (before the pull has its own), in a fixed order
  const ORDER = ["whirlwind", "bloodthirst", "execute", "overpower", "spearing", "rend", "hamstring", "reckless_swings", "battle_stance", "berserker_stance", "charge", "intercept", "berserker_rage", "bloodrage", "battle_shout", "potion", "death_wish", "recklessness"];
  const choices = (list, s) => ORDER.filter(k => list.some(x => x.a === k && (x.t < 0) === (s.t < 0)));
  const time = t => t < 0 ? "Before the pull" : U.mmss(t);
  const bar = (rage, edit) => "<div class='wrage' role='img' aria-label='" + rage + " rage'><i style='width:" + rage + "%'></i><em style='left:25%'></em><em style='left:40%'></em><b><output>" + rage + "</output> rage</b>" + (edit ? "<input type='range' min='0' max='100' step='1' value='" + rage + "' data-press='rage' aria-label='Rage'>" : "") + "</div>";
  const hand = (sw, name) => sw ? "<div class='wsw' role='img' aria-label='" + name + " swing in " + sw[0].toFixed(1) + " seconds'><i style='width:" + Math.round(100 * (1 - Math.min(1, sw[0] / (sw[1] || 2.5)))) + "%'></i><b>" + name + " <output>" + sw[0].toFixed(1) + " s</output></b></div>" : "";
  const swing = s => s.sw || s.so ? "<div class='sws2'>" + hand(s.sw, "Main hand") + hand(s.so, "Off hand") + "</div>" : "";
  const chip = (g, k, on, txt, edit) => edit ? "<label class='cdc" + (on ? " on" : "") + "'><input type='checkbox' data-press='" + k + "'" + (on ? " checked" : "") + " aria-label='" + U.esc(ab(g, k).name) + "'>" + U.ic(ab(g, k).icon, 34, "", ab(g, k).tip) + "<b>" + txt + "</b></label>" : "<span class='cdc" + (on ? " on" : "") + "'>" + U.ic(ab(g, k).icon, 34, ab(g, k).name, ab(g, k).tip) + "<b>" + txt + "</b></span>";
  const OWNCD = { reckless_swings: 15, berserker_rage: 30, bloodrage: 60, potion: 120, death_wish: 180 }, FREE = { battle_stance: 1, berserker_stance: 1, bloodrage: 1, potion: 1, charge: 1, intercept: 1 };
  // time left on the buttons the sim log does not carry, counted from the last press
  const left = (list, i) => { const o = {}; for (const k in OWNCD) { o[k] = 0; for (let j = i - 1; j >= 0; j--) if (list[j].a === k) { o[k] = Math.max(0, Math.round((OWNCD[k] - (list[i].t - list[j].t)) * 10) / 10); break; } } return o; };
  const gcdOf = a => FREE[a] ? 0 : a === "reckless_swings" ? 1 : 1.5;
  // how long until the next press, and why: the global cooldown, or waiting for rage
  function pace(list, i) { const n = list[i + 1], g = gcdOf(list[i].a); if (!n || list[i].t < 0) return ""; const d = n.t - list[i].t; return (g ? "Global cooldown " + g + " s" : "No global cooldown") + (d > g + 0.25 ? ", then " + (d - g).toFixed(1) + " s with nothing to press" : ""); }
  const sec = t => t < 0 ? "pre" : (Math.round(t * 10) / 10).toFixed(1);
  // what you would see on your own bars at that moment
  function state(g, s, level) {
    const cd = (k, v) => chip(g, k, v === 0, v === 0 ? "ready" : v.toFixed(1) + " s");
    return "<div class='wst'><div class='wrow'><span class='wstance " + s.s + "'>" + U.ic(ab(g, s.s === "battle" ? "battle_stance" : "berserker_stance").icon, 26, "") + (s.s === "battle" ? "Battle Stance" : "Berserker Stance") + "</span><span class='muted'>" + (s.t == null ? "" : s.t < 0 ? "Before the pull" : sec(s.t) + " s") + "</span><span class='" + (s.hp < 20 ? "down" : "muted") + "'>Enemy " + (s.hp < 1 ? "under 1" : s.hp) + "%</span></div>" + bar(s.r) + swing(s) + "<div class='wrow'>" +
      CDS.filter(k => k !== "spearing" || level > 1).map(k => cd(k, s.cd[k])).join("") + (level > 1 ? chip(g, "overpower", s.op, s.op ? "lit" : "not lit") : "") + (level > 2 ? chip(g, "rend", s.rend > 0, s.rend > 15 ? "on it" : s.rend > 0 ? Math.ceil(s.rend) + " s left" : "missing") : "") + chip(g, "hamstring", s.r >= P.COST.hamstring, s.r >= P.COST.hamstring ? "ready" : "10 rage") + (s.left ? Object.keys(OWNCD).map(k => cd(k, s.left[k])).join("") : "") + (s.on ? "<span class='cdc on'>" + U.ic(ab(g, s.on).icon, 34, "") + "<b>queued</b></span>" : "") + "</div></div>";
  }
  function ownAnswer(g, mode, o) {
    const s = Object.assign({}, o, mode === "mt" && (o.targets || 1) < 2 ? { targets: 5 } : mode !== "mt" ? { targets: 1 } : {}), r = P.nextPress(s), a = ab(g, r.ability), q = P.queueAfter(s, r), sw = r.stance ? ab(g, r.stance === "battle" ? "battle_stance" : "berserker_stance") : null;
    return "<div class='wans answer2' aria-live='polite'>" + (sw ? U.ic(sw.icon, 64, sw.name, sw.tip) : "") + U.ic(a.icon, 64, a.name, a.tip) + "<div><small>Press</small><b>" + (sw ? U.esc(sw.name) + ", then " : "") + U.esc(a.name) + "</b>" + (r.why ? "<span class='why'>" + U.esc(r.why) + "</span>" : "") + (q.ability !== "none" ? "<span class='qq'>" + U.ic(ab(g, q.ability).icon, 22, "") + "Then queue " + U.esc(ab(g, q.ability).name) + "</span>" : "") + ((o.ready || {}).bloodrage && (o.rage || 0) <= 80 ? "<span class='qq'>" + U.ic(ab(g, "bloodrage").icon, 22, "") + "Bloodrage too: it uses no global</span>" : "") + "</div></div>";
  }
  function own(g, mode, o) {
    const rd = o.ready || {}, zerk = o.stance !== "battle", c = (k, on, a, b) => chip(g, k, !!on, on ? a : b, true);
    return "<p class='muted'>Press the icons and drag the bars to match what you see in game.</p><div class='wgrid'><div class='wst'><div class='seg' role='group' aria-label='Stance'><button type='button' data-stance='zerk' aria-pressed='" + zerk + "'>" + U.ic(ab(g, "berserker_stance").icon, 24, "") + "Berserker</button><button type='button' data-stance='battle' aria-pressed='" + !zerk + "'>" + U.ic(ab(g, "battle_stance").icon, 24, "") + "Battle</button></div>" + bar(o.rage || 0, true) +
      "<label class='rng'>Enemy health <output>" + (o.targetPct ?? 100) + "%</output><input type='range' min='0' max='100' step='5' value='" + (o.targetPct ?? 100) + "' data-press='pct'></label><div class='wrow'>" + c("whirlwind", rd.whirlwind, "ready", "cooldown") + c("bloodthirst", rd.bloodthirst, "ready", "cooldown") + c("spearing", rd.spearing, "ready", "cooldown") + c("overpower", (o.proc || {}).overpower, "lit", "not lit") + c("rend", o.rend !== false, "on it", "missing") + c("reckless_swings", rd.reckless_swings, "ready", "cooldown") + c("berserker_rage", rd.berserker_rage, "ready", "cooldown") + c("bloodrage", rd.bloodrage, "ready", "cooldown") + "</div></div>" + ownAnswer(g, mode, o) + "</div>";
  }
  // the sim's press at step i and why; with a pick, says first whether it was right
  function shown(g, list, i, mode, pick, ok) {
    const s = list[i], n = list[i + 1], a = ab(g, s.a);
    return "<div class='wans'>" + U.ic(a.icon, 64, a.name, a.tip) + "<div>" + (pick ? "<span class='res " + (ok ? "up'>Right!" : "down'>Not this time. You pressed " + U.esc(ab(g, pick).name) + ".") + "</span>" : "") + "<small>" + (pick && pick !== s.a ? "The sim pressed" : "Press") + "</small><b>" + U.esc(a.name) + "</b>" + (ok && pick !== s.a ? "<span class='aft'>It pressed " + U.esc(ab(g, pick).name) + " at the same moment too.</span>" : "") + "<span class='why'>" + U.esc(why(list, i, mode)) + "</span>" + (s.q ? "<span class='qq'>" + U.ic(ab(g, s.q).icon, 22, "") + "Then queue " + U.esc(ab(g, s.q).name) + "</span>" : "") + "<span class='aft'>" + after(g, s, n) + "</span><span class='aft'>" + pace(list, i) + "</span></div></div>";
  }
  // the presses so far, and a ? for this one (the answer once shown); 6 fit on a phone
  const past = (g, list, i, done) => list.slice(Math.max(0, i - 5), i + 1).map((x, k, l) => { const cur = k === l.length - 1; return "<span" + (cur ? " class='cur'" : "") + " aria-label='" + (cur && !done ? "This press" : U.esc(ab(g, x.a).name)) + "'>" + (cur && !done ? "<span class='ic q'>?</span>" : U.ic(ab(g, x.a).icon, 38, "")) + "<i>" + sec(x.t) + "</i></span>"; }).join("");
  function render(g, w, mode, st, o) {
    const head = "<h3>What do I press?</h3><div class='walk'><div class='tabs' role='group' aria-label='Tool'>" + MODES.map(([k, l]) => "<button type='button' data-walkmode='" + k + "' aria-pressed='" + (k === (st.mode || "fight")) + "'>" + l + "</button>").join("") + "<button type='button' data-tab='quiz'>Quiz me</button></div>";
    if (st.mode === "own") return head + own(g, mode, o || {}) + "</div>";
    const list = steps(w, mode, st.level), i = Math.max(0, Math.min(list.length - 1, st.i)), s = Object.assign({ left: left(list, i) }, list[i]), n = list[i + 1], a = ab(g, s.a), hide = st.guess && !st.shown;
    const answer = hide ? "<div class='wans'><div><small>Your turn</small><b>What do you press?</b><div class='pick'>" + choices(list, s).map(k => "<button type='button' data-walkpick='" + k + "'>" + U.ic(ab(g, k).icon, 44, "") + "<i>" + U.esc(ab(g, k).name) + "</i></button>").join("") + "</div></div></div>"
      : shown(g, list, i, mode, st.guess && st.pick, st.guess && st.pick === s.a);
    // a phone shows the first 6 of these, so the current press must be one of them
    const from = Math.max(0, Math.min(i - 2, list.length - 6)), strip = list.slice(from, from + 8).map((x, k) => { const j = from + k, un = st.guess && j >= i + (hide ? 0 : 1); return "<button type='button' data-walkto='" + j + "' aria-current='" + (j === i) + "' aria-label='Step " + (j + 1) + (un ? "" : ": " + U.esc(ab(g, x.a).name)) + "'>" + (un ? "<span class='ic q'>?</span>" : U.ic(ab(g, x.a).icon, 38, "")) + "<i>" + sec(x.t) + "</i></button>"; }).join("");
    return head + "<p class='muted'>One sim fight, " + (mode === "mt" ? "5 enemies" : "1 boss") + ", 1 minute. " + (st.guess ? "Press what you would press. It keeps score." : "Press Next to see each press and why.") + "</p><div class='tabs sm' role='group' aria-label='How much to play'>" + LEVELS.map((l, k) => "<button type='button' data-walklevel='" + (k + 1) + "' aria-pressed='" + (k + 1 === st.level) + "'>" + l + "</button>").join("") + "</div>" +
      "<div class='wgrid'>" + state(g, s, st.level) + answer + "</div><div class='wstrip'>" + strip + "</div><div class='wnav'><button type='button' class='ghost' data-walk='-1'" + (i ? "" : " disabled") + ">Back</button><button type='button' class='prime' data-walk='1'" + (i < list.length - 1 || hide ? "" : " disabled") + ">" + (hide ? "Show me" : "Next") + "</button><button type='button' class='ghost' data-walk='0'>Start again</button><span class='muted'>" + (i + 1) + " of " + list.length + "</span>" + (st.guess && st.tries ? "<b class='score' aria-live='polite'>" + st.right + " right out of " + st.tries + "</b>" : "") + "</div></div>";
  }
  // next state after a button: in guess mode the answer is shown first, then the next step
  function move(w, mode, st, by) {
    const len = steps(w, mode, st.level).length;
    if (by === 0) return Object.assign({}, st, { i: 0, shown: false, pick: "", right: 0, tries: 0 });
    if (by > 0 && st.guess && !st.shown) return Object.assign({}, st, { shown: true });
    return Object.assign({}, st, { i: Math.max(0, Math.min(len - 1, st.i + by)), shown: by < 0, pick: "" });
  }
  // one guess per step: it shows the answer and keeps the score
  function pick(w, mode, st, k) {
    if (!st.guess || st.shown) return st;
    return Object.assign({}, st, { pick: k, shown: true, tries: (st.tries || 0) + 1, right: (st.right || 0) + (steps(w, mode, st.level)[st.i].a === k ? 1 : 0) });
  }
  const api = { render, state, shown, past, bar, swing, ownAnswer, ab, left, pace, sec, move, pick, choices, why, steps, LEVELS };
  if (node) module.exports = api; else root.ViewWalk = api;
})(typeof window !== "undefined" ? window : globalThis);
