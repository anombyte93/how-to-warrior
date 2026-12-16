// The simulator panel: pick a fight, change one thing, run it, compare with the run before.
(function (root) {
  "use strict";
  const node = typeof module !== "undefined" && module.exports;
  const U = node ? require("./ui.js") : root.GuideUI, C = node ? require("./sim_core.js") : root.SimCore;
  const SCENES = [["one", "One boss"], ["two", "2 enemies"], ["pack", "5-enemy pack"], ["adds", "Boss + adds"]];
  const RACES = [["Orc", "Orc"], ["Tauren", "Tauren"], ["Troll", "Troll"], ["Undead", "Undead"], ["WindshaperSkyborne", "Skyborne (Horde)"], ["Human", "Human"], ["Dwarf", "Dwarf"], ["Gnome", "Gnome"], ["NightElf", "Night Elf"], ["HighOrderSkyborne", "Skyborne (Alliance)"]];
  const BUFFS = [["raid", "Full raid"], ["nowf", "No Windfury"], ["solo", "No buffs"]], COUNTS = [["1000", "Quick"], ["2000", "Normal"], ["8000", "Exact"]];
  const TOGGLES = [["op", "overpower", "Swap for Overpower"], ["spear", "spearing", "Swap for Spearing"], ["rend", "rend", "Keep Rend up"], ["ham", "hamstring", "Hamstring filler"]];
  // ability behind each damage source; the rest are grouped by what they are
  const SPELL = { 23894: "bloodthirst", 1680: "whirlwind", 20662: "execute", 20647: "execute", 11567: "heroic_strike", 20569: "cleave", 11585: "overpower", 1310222: "spearing", 11574: "rend", 7373: "hamstring" };
  const OTHER = { "OtherActionAttack:14": ["White swings, main hand", "inv_sword_04"], "OtherActionAttack:15": ["White swings, off hand", "inv_axe_01"], "spell:10610": ["Windfury hits", "spell_nature_windfury"] };
  function source(g, k) {
    const id = Number(k.split(":")[1]), ab = k.startsWith("spell:") && SPELL[id];
    if (ab) { const a = U.own(g.abilities, ab) || { name: ab === "hamstring" ? "Hamstring" : ab, icon: "ability_shockwave" }; return { key: ab, name: a.name, icon: a.icon, tip: a.tip }; }
    const o = U.own(OTHER, k); return o ? { key: k, name: o[0], icon: o[1] } : { key: "rest", name: "Weapon, trinket and bomb hits", icon: "inv_misc_gear_01" };
  }
  function rows(g, res) {
    const m = {}; for (const [k, v] of Object.entries(res.by)) { const s = source(g, k), r = m[s.key] || (m[s.key] = { s, dmg: 0, casts: 0 }); r.dmg += v.dmg; r.casts += v.casts; }
    return Object.values(m).sort((a, b) => b.dmg - a.dmg);
  }
  const pick = (k, label, list, cur) => "<label class='sel'>" + label + "<select data-simopt='" + k + "'>" + list.map(([v, l]) => "<option value='" + v + "'" + (String(cur) === v ? " selected" : "") + ">" + l + "</option>").join("") + "</select></label>";
  const label = (o) => { const d = C.DEFAULTS, off = TOGGLES.filter(t => !o[t[0]]).map(t => "no " + t[2].replace(/^(Swap for|Keep) | up$| filler$/g, "")); if (Number(o.hs) !== d.hs) off.push("Heroic Strike at " + o.hs); if (Number(o.cleave) !== d.cleave) off.push("Cleave at " + o.cleave); if (o.race !== d.race) off.push(RACES.find(r => r[0] === o.race)[1]); if (o.buffs !== "raid") off.push(BUFFS.find(b => b[0] === o.buffs)[1].toLowerCase()); return off.length ? off.join(", ") : "our rotation"; };
  function result(g, st) {
    if (st.error) return "<p class='down' role='alert'>" + U.esc(st.error) + "</p>";
    if (st.busy) { const l = st.load != null && st.load < 1 && !st.done, p = Math.round(100 * (l ? st.load : st.done || 0)); return "<p>" + (l ? "Getting the sim, about 7 MB, once" : "Fighting") + " <b>" + p + "%</b></p><div class='rb'><i style='width:" + p + "%'></i></div>"; }
    const r = st.res; if (!r) return "<p class='muted'>Press Simulate. It runs here in your browser, on the kit you picked.</p>";
    let cmp = "";
    if (st.base && st.base !== r) { const v = C.verdict(st.base, r), same = st.base.secs === r.secs && st.base.scene === r.scene;
      cmp = "<p class='cmp'>" + (same ? (v.tie ? "<b class='gold'>A tie</b>" : "<b class='" + (v.d > 0 ? "up'>+" : "down'>&minus;") + U.fmt(Math.abs(v.d)) + " DPS</b>") + " against " + U.esc(st.base.label) + " (" + U.fmt(st.base.avg) + ")" : "A different fight: press Compare from here to start again.") + "</p>"; }
    const list = rows(g, r), tot = list.reduce((a, x) => a + x.dmg, 0) || 1, top = list[0] ? list[0].dmg : 1;
    return "<div class='big'><b>" + U.fmt(r.avg) + "</b><small>DPS, give or take " + U.fmt(2 * r.se) + "</small></div><small class='muted'>" + U.esc(r.label) + ", " + r.n.toLocaleString("en-US") + " fights</small>" + cmp +
      "<button type='button' class='ghost' data-simbase>" + (st.base === r ? "Now change one thing and run it again" : "Compare from here") + "</button><ol class='brk'>" +
      list.map(x => "<li>" + U.ic(x.s.icon, 30, "", x.s.tip) + "<span><span class='bl'>" + U.esc(x.s.name) + "</span><span class='rb'><i style='width:" + Math.round(100 * x.dmg / top) + "%'></i></span></span><b>" + Math.round(100 * x.dmg / tot) + "%</b><small>" + (x.s.key === "rest" || x.casts < 0.05 ? "" : (x.casts).toFixed(x.casts < 10 ? 1 : 0) + " x " + Math.round(x.dmg / (x.casts || 1)).toLocaleString("en-US")) + "</small></li>").join("") + "</ol>";
  }
  function render(g, opt, st, kitName, tank) {
    const o = Object.assign({}, C.DEFAULTS, opt), one = o.scene === "one";
    if (tank) return "<p class='muted'>The simulator plays Fury. Pick a raid or pre-raid kit first.</p>";
    const ctl = "<div class='ctl'>" + "<div class='tabs' role='group' aria-label='Fight'>" + SCENES.map(([k, l]) => "<button type='button' data-simset='scene:" + k + "' aria-pressed='" + (k === o.scene) + "'>" + l + "</button>").join("") + "</div>" +
      "<label>Fight length <output>" + U.mmss(o.secs) + "</output><input type='range' min='20' max='420' step='10' value='" + o.secs + "' data-simopt='secs'></label><div class='togs'>" +
      TOGGLES.map(([k, a, l]) => "<label class='tog'><input type='checkbox' data-simopt='" + k + "'" + (o[k] ? " checked" : "") + ">" + U.ic((U.own(g.abilities, a) || { icon: "ability_shockwave" }).icon, 26, "") + l + "</label>").join("") + "</div><div class='sels'>" +
      (one ? pick("hs", "Heroic Strike at", [["30", "30 rage"], ["40", "40 rage"], ["50", "50 rage"], ["60", "60 rage"], ["80", "80 rage"]], o.hs) : pick("cleave", "Cleave at", [["25", "25 rage"], ["30", "30 rage"], ["40", "40 rage"], ["50", "50 rage"], ["60", "60 rage"]], o.cleave)) +
      pick("race", "Race", RACES, o.race) + pick("buffs", "Buffs", BUFFS, o.buffs) + pick("n", "Fights", COUNTS, o.n) + "</div>" +
      "<button type='button' class='prime' data-simrun" + (st.busy ? " disabled" : "") + ">Simulate " + U.esc(kitName) + "</button></div>";
    return "<div class='press simp'>" + ctl + "<div class='simout' aria-live='polite' data-sec='simout'>" + result(g, st) + "</div></div>" +
      "<details class='more'><summary>What this sim is</summary><ul><li>Our own copy of the open-source wowsims Forever sim (484de46), changed where raid logs disagreed with it.</li><li>Main change: an off-hand crit gives 2.5 times the base rage, not 3 times. Read from two warriors' logs so far.</li><li>It plays the rotation on this page, perfectly. You will be lower. Use it to compare, not to promise.</li><li>The kit numbers under Gear came from the unchanged sim, so they differ by a few DPS.</li></ul></details>";
  }
  const api = { render, result, rows, label, SCENES, RACES };
  if (node) module.exports = api; else root.ViewSim = api;
})(typeof window !== "undefined" ? window : globalThis);
