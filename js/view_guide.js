// The written guide: overview, learning steps, our changes, stats, races, tips. Every number comes from data/study.json.
(function (root) {
  "use strict";
  const node = typeof module !== "undefined" && module.exports;
  const U = node ? require("./ui.js") : root.GuideUI;
  const ab = (g, k, size) => { const a = U.own(g.abilities, k) || (k === "hamstring" ? { name: "Hamstring", icon: "ability_shockwave" } : { name: k }); return U.ic(a.icon, size || 40, a.name, a.tip); };
  const n = v => Number(v).toLocaleString("en-US"), sg = v => (v > 0 ? "+" : v < 0 ? "&minus;" : "") + n(Math.abs(v));
  const card = (title, list, cls) => "<div class='gc " + (cls || "") + "'><b>" + title + "</b><ul>" + list.map(x => "<li>" + x + "</li>").join("") + "</ul></div>";
  function overview(g, s) {
    const lost = Math.round(-100 * s.buff.one.solo / s.dps.one);
    return "<p class='lead'>Fury hits hard, hits several enemies at once, and gets stronger under 20% health. Start with four buttons. Add one habit at a time.</p>" +
      "<div class='jump'><button type='button' class='prime' data-tab='rotation'>Teach me the buttons</button><button type='button' class='ghost' data-tab='sim'>Test an idea in the sim</button><button type='button' class='ghost' data-import>Use my gear</button></div>" +
      "<div class='gcs'>" + card("Good at", ["Packs: " + n(s.dps.pack) + " DPS on five enemies, " + n(s.dps.one) + " on one", "The last 20%: Execute is worth " + n(-s.rule.one.no_exec) + " DPS", "Steady rage: swings give the same rage in any gear"], "ok") +
      card("Bad at", ["Being alone: " + lost + "% less damage without raid buffs", "Missing Windfury Totem: " + sg(s.buff.one.no_windfury) + " DPS", "Adds that die before Whirlwind is ready"], "weak") + "</div><p class='muted'>Numbers: pre-raid gear, full raid buffs, perfect play in our sim. Expect less in a real raid.</p>";
  }
  // four steps, each with what it adds; the bar is the share of the full rotation
  const STEPS = [
    { t: "Four buttons", ab: { st: ["whirlwind", "bloodthirst", "execute", "heroic_strike"], mt: ["whirlwind", "cleave", "execute", "bloodthirst"] },
      st: ["Stay in Berserker Stance.", "Under 20% health: Execute first.", "Then Whirlwind, then Bloodthirst.", "Rage to spare: queue Heroic Strike."],
      mt: ["Stay in Berserker Stance.", "Whirlwind every time it is ready.", "Keep Cleave queued at 25 rage or more.", "Then Execute, then Bloodthirst."] },
    { t: "Add Overpower", ab: ["battle_stance", "overpower", "spearing", "berserker_stance"],
      st: ["It lights up when an enemy dodges you.", "40 rage or less: Battle Stance, Overpower.", "Spearing Strike too, if it is ready.", "Then back, once you are at 40 or less."],
      mt: ["Only while Whirlwind is on cooldown.", "40 rage or less: Battle Stance, Overpower.", "Spearing Strike too, if it is ready.", "Over 40 rage now? Stay: Cleave and Bloodthirst.", "Go back when Whirlwind is ready."] },
    { t: "Add Rend", ab: ["battle_stance", "rend", "berserker_stance"],
      st: ["In Battle Stance and Rend is missing? Press it.", "Skip it under 20% health."], mt: ["Same, on an enemy that will live 25 seconds.", "Skip it on packs that die fast."] },
    { t: "Swap just for Spearing", ab: ["battle_stance", "spearing", "berserker_stance"],
      st: ["Whirlwind and Bloodthirst both on cooldown, 40 rage or less.", "It is free and gives 15 rage, even if it is dodged."], mt: ["Whirlwind and Bloodthirst both on cooldown, 40 rage or less.", "Big Windfury? Spend it before you go back.", "Do this last: it is the smallest gain."] }];
  function learn(g, s, mode) {
    const mt = mode === "mt", v = s.learn[mt ? "pack" : "one"], full = v[v.length - 1];
    return "<h3>Learn it in four steps</h3><p class='muted'>" + (mt ? "Five enemies that all live." : "One boss.") + " Move on when a step feels automatic.</p><ol class='learn'>" + STEPS.map((x, i) => { const p = Math.round(100 * v[i] / full);
      return "<li><div class='lh'><i>" + (i + 1) + "</i><b>" + x.t + "</b><em>" + (i ? sg(v[i] - v[i - 1]) + " DPS" : n(v[0]) + " DPS") + "</em></div><div class='ics'>" + (Array.isArray(x.ab) ? x.ab : x.ab[mt ? "mt" : "st"]).map(k => ab(g, k)).join("") +
        "</div><ul>" + x[mt ? "mt" : "st"].map(l => "<li>" + l + "</li>").join("") + "</ul><div class='rb'><i style='width:" + p + "%'></i></div><small>" + p + "% of the full rotation</small></li>"; }).join("") + "</ol>";
  }
  function mistakes(s, mode) {
    const r = s.rule[mode === "mt" ? "pack" : "one"], mt = mode === "mt";
    const L = mt ? [["Never using Cleave", r.no_cleave], ["Never using Overpower", r.no_op], ["Saving Cleave until 50 rage", r.cleave50], ["Swapping stance at any rage", r.any_rage], ["Never using Execute", r.no_exec], ["Never using Rend", r.no_rend]]
      : [["Never using Execute", r.no_exec], ["Saving Heroic Strike until 80 rage", r.hs80], ["Never using Overpower", r.no_op], ["Saving Heroic Strike until 60 rage", r.hs60], ["Never using Rend", r.no_rend], ["Swapping stance at any rage", r.any_rage], ["No Hamstring in the gaps", r.no_ham]];
    const top = Math.max(...L.map(x => -x[1]));
    return "<h3>What each mistake costs</h3><ul class='costs'>" + L.sort((a, b) => a[1] - b[1]).map(([t, v]) => "<li><span>" + t + "</span><span class='rb'><i style='width:" + Math.round(100 * -v / top) + "%'></i></span><b class='down'>" + sg(v) + "</b></li>").join("") + "</ul>";
  }
  function versus(s) {
    const a = s.versus.one, b = s.versus.two, L = [["Heroic Strike from about 40 rage, not 60", -a.hs60, null], ["Use Spearing Strike", -a.no_spear, -b.no_spear], ["Swap stance at 40 rage, not 25", -a.op25, -b.op25], ["Two Death Wishes on a 4 minute fight, not one at the end", -a.dw_end_only, -b.dw_end_only]];
    return "<h3>What we changed, and what it is worth</h3><p class='muted'>Our starting point was Ahlaundoh's guide of 10 December, from before Spearing Strike was improved. This is our reading of it, in our sim, over 4 minutes.</p><ul class='costs vs'>" +
      L.map(([t, x, y]) => "<li><span>" + t + "</span><b class='up'>" + sg(x) + " <small>one target</small></b><b class='up'>" + (y === null ? "" : sg(y) + " <small>two targets</small>") + "</b></li>").join("") + "</ul>";
  }
  function stats(g, s) {
    const top = Math.max(...s.stats.map(x => x.pack));
    return "<p class='lead'>Get 8% hit first. After that Strength, Agility and crit are close, so let the sim decide between two items.</p><ul class='costs st3'>" +
      s.stats.map(x => "<li><span>" + x.name + " <small>per " + x.per + "</small></span><span class='rb'><i style='width:" + Math.round(100 * x.one / top) + "%'></i></span><b>" + U.fmt(x.one) + " <small>boss</small></b><b>" + U.fmt(x.pack) + " <small>pack</small></b></li>").join("") + "</ul>" +
      "<details class='more'><summary>As points, with 1 Attack Power = 1</summary><ul>" + s.stats.map(x => "<li>" + x.name + ": " + x.ap_one.toFixed(2) + (/Strength|Agility|Attack Power/.test(x.name) ? "" : " for each rating point") + "</li>").join("") + "</ul></details>" +
      "<details class='more'><summary>Good to know</summary><ul><li>10 hit, haste or expertise rating is 1%. 14 crit rating is 1%.</li><li>These are for the pre-raid kit. They move with every item you change.</li></ul></details>";
  }
  // simmed here, not yet in the kit data
  const EXTRA = [{ id: 13454, name: "Greater Arcane Elixir", icon: "inv_potion_109" }, { id: 6373, name: "Elixir of Fire Power", icon: "inv_potion_55" }];
  function worth(g, s) {
    const known = new Set(g.consumables.map(x => String(x.id))), c = g.consumables.concat(EXTRA.filter(x => !known.has(String(x.id)))).map(x => Object.assign({ one: s.cons.one[x.id], pack: s.cons.pack[x.id] }, x)).filter(x => x.one !== undefined).sort((a, b) => b.one + b.pack - a.one - a.pack), top = Math.max(...c.map(x => x.pack));
    return "<p class='lead'>Buy from the top down. Each line is the DPS you lose without it.</p><ul class='costs ci'>" + c.map(x => "<li>" + U.ic(x.icon, 34, "", "item:" + Number(x.id)) + "<span><a href='" + U.wh(x.id) + "' target='_blank' rel='noopener' data-tip='item:" + Number(x.id) + "'>" + U.esc(x.name) + "</a></span><span class='rb'><i style='width:" + Math.round(100 * Math.max(0, x.pack) / top) + "%'></i></span><b>" + n(x.one) + " <small>boss</small></b><b>" + n(x.pack) + " <small>pack</small></b></li>").join("") + "</ul>" +
      "<p class='muted'>The only profession that adds damage here is Engineering, for Goblin Sapper Charge: " + n(s.cons.one[10646]) + " DPS on a boss, " + n(s.cons.pack[10646]) + " on a pack.</p>";
  }
  const RACE = [["Horde", [["WindshaperSkyborne", "Skyborne"], ["Undead", "Undead"], ["Orc", "Orc"], ["Troll", "Troll"], ["Tauren", "Tauren"]]], ["Alliance", [["HighOrderSkyborne", "Skyborne"], ["NightElf", "Night Elf"], ["Human", "Human"], ["Gnome", "Gnome"], ["Dwarf", "Dwarf"]]]];
  function races(s) {
    const all = Object.values(s.race.one).concat(Object.values(s.race.pack)), top = Math.max(...all), pc = v => v ? "+" + v.toFixed(1) + "%" : "0%";
    return "<p class='lead'>Play the one you like. Best to worst is about " + Math.max(...Object.values(s.race.one)).toFixed(1) + "% on a boss.</p><div class='gcs'>" + RACE.map(([f, l]) => "<div class='gc'><b>" + f + "</b><ul class='costs rc'>" + l.sort((a, b) => s.race.one[b[0]] - s.race.one[a[0]]).map(([k, t]) =>
      "<li><span>" + t + "</span><span class='rb'><i style='width:" + Math.round(100 * s.race.one[k] / top) + "%'></i></span><b>" + pc(s.race.one[k]) + " <small>boss</small></b><b>" + pc(s.race.pack[k]) + " <small>pack</small></b></li>").join("") + "</ul></div>").join("") + "</div><p class='muted'>Compared with Tauren, the lowest, over 3 minutes. Racial cooldowns gain or lose with fight length. Tauren has War Stomp and extra health for tanking.</p>";
  }
  const MACRO = "#showtooltip Execute\n/cast [@mouseover,harm,nodead][] Execute";
  function tips(g, s) {
    const T = [["charge", "Trash: Charge at 25 rage or less, Intercept above that. On a pack, go straight back to Berserker and Whirlwind."], ["death_wish", "Do not hold Death Wish for a Crusader proc. Waiting up to 40 seconds gained nothing in our sim."],
      ["death_wish", "Trash: use Death Wish when 3 or more enemies are in reach and will live 30 seconds."], ["hamstring", "Hamstring for Windfury on one target only. On packs that rage is better spent on Cleave."], ["bloodthirst", "Pack and short of rage? Let Cleave have it. Bloodthirst hits one enemy, Cleave hits two."], ["execute", "Whirlwind beats Execute when 2 or more enemies are in reach."]];
    return "<ul class='tips'>" + T.map(([k, t]) => "<li>" + ab(g, k, 36) + "<span>" + t + "</span></li>").join("") + "</ul><h3>Execute the enemy under your mouse</h3><pre class='macro'>" + U.esc(MACRO) + "</pre><button type='button' class='ghost' data-copy>Copy macro</button>" +
      "<p class='muted'>Point at an enemy or its nameplate. With nothing under the mouse it uses your target. Over 20% health the game should refuse it; try it on a full health enemy first.</p>" +
      "<h3>Credits</h3><p class='muted'>Section order and starting point: the Fury Warrior guide by Ahlaundoh of Progress, on <a href='https://mobalytics.gg/wow-forever/classes/fury-warrior-guide' target='_blank' rel='noopener'>Mobalytics</a>. The words and numbers here are ours.</p>" +
      "<p class='muted'>Simulator: built from <a href='https://github.com/wowsims/forever' target='_blank' rel='noopener'>wowsims/forever</a>, MIT licence, with our changes. Not made or checked by the wowsims team.</p>";
  }
  const api = { overview, learn, mistakes, versus, stats, worth, races, tips, MACRO, STEPS };
  if (node) module.exports = api; else root.ViewGuide = api;
})(typeof window !== "undefined" ? window : globalThis);
