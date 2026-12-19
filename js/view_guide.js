// The written guide: overview, learning steps, our changes, stats, races, tips. Every number comes from data/study.json.
(function (root) {
  "use strict";
  const node = typeof module !== "undefined" && module.exports;
  const U = node ? require("./ui.js") : root.GuideUI, R = node ? require("./rotation_words.js") : root.RotationWords, C = node ? require("./sim_core.js") : root.SimCore;
  const ab = (g, k, size) => { const a = U.own(g.abilities, k) || (k === "retaliation" ? { name: "Retaliation", icon: "ability_warrior_challange" } : k === "hamstring" ? { name: "Hamstring", icon: "ability_shockwave" } : { name: k }); return U.ic(a.icon, size || 40, a.name, a.tip); };
  const n = v => Number(v).toLocaleString("en-US"), sg = v => (v > 0 ? "+" : v < 0 ? "&minus;" : "") + n(Math.abs(v));
  const card = (title, list, cls) => "<div class='gc " + (cls || "") + "'><b>" + title + "</b><ul>" + list.map(x => "<li>" + x + "</li>").join("") + "</ul></div>";
  function overview(g, s) {
    const lost = Math.round(-100 * s.buff.one.solo / s.dps.one);
    return "<p class='lead'>Fury hits hard, hits several enemies at once, and gets stronger under 20% health. Start with four buttons. Add one habit at a time.</p>" +
      "<div class='jump'><button type='button' class='prime' data-tab='rotation'>Teach me the buttons</button><button type='button' class='ghost' data-tab='gear'>Open the sim</button><button type='button' class='ghost' data-tab='quiz'>Take the quiz</button><button type='button' class='ghost' data-import>Use my gear</button></div>" +
      "<div class='gcs'>" + card("Good at", ["Packs: " + n(s.dps.pack) + " DPS on five enemies, " + n(s.dps.one) + " on one", "The last 20%: Execute is worth " + n(-s.rule.one.no_exec) + " DPS", "Steady rage: swings give the same rage in any gear"], "ok") +
      card("Bad at", ["Being alone: " + lost + "% less damage without raid buffs", "Missing Windfury Totem: " + sg(s.buff.one.no_windfury) + " DPS", "Adds that die before Whirlwind is ready"], "weak") + "</div><p class='muted'>Numbers: pre-raid gear, full raid buffs, perfect play in our sim. Expect less in a real raid.</p>";
  }
  // four steps, each with what it adds; the bar is the share of the full rotation
  const STEPS = [
    { t: "Four buttons", ab: { st: ["whirlwind", "bloodthirst", "execute", "heroic_strike"], mt: ["whirlwind", "cleave", "execute", "bloodthirst"] },
      st: ["Stay in Berserker Stance.", "Under 20% health: Execute first.", "Then Whirlwind, then Bloodthirst.", "Rage to spare: queue Heroic Strike."],
      mt: ["Stay in Berserker Stance.", "Whirlwind every time it is ready.", "Keep Cleave queued at 25 rage or more.", "Then Execute, then Bloodthirst."] },
    { t: "The one simple rule", rule: true, ab: ["battle_stance", "overpower", "berserker_stance"],
      st: ["Overpower lights up and you have 40 rage or less?", "Battle Stance, Overpower, back to Berserker.", "Do it even if Bloodthirst is ready. Not under 20%."],
      mt: ["Overpower lights up, Whirlwind is on cooldown and you have 40 rage or less?", "Battle Stance, Overpower, back to Berserker.", "Over 40 rage after it? Stay: Cleave and Bloodthirst."] },
    { t: "Fill the gaps", ab: { st: ["hamstring", "reckless_swings", "berserker_rage"], mt: ["reckless_swings", "berserker_rage", "bloodrage"] },
      st: ["Nothing ready? Hamstring: it can set off Windfury.", "No rage for it? Reckless Swings, then Berserker Rage."], mt: ["Nothing ready? Reckless Swings, then Berserker Rage.", "Save the rage for Cleave, so no Hamstring."] },
    { t: "Everything", ab: ["battle_stance", "spearing", "rend", "berserker_stance"],
      st: ["Both strikes on cooldown, 40 rage or less: swap just for Spearing.", "In Battle Stance, put Rend up or refresh it."], mt: ["Whirlwind and Bloodthirst on cooldown: swap just for Spearing.", "Rend an enemy that will live 25 seconds."] }];
  function learn(g, s, mode) {
    const mt = mode === "mt", v = s.learn[mt ? "pack" : "one"], full = v[v.length - 1];
    return "<h3>Learn it in four steps</h3><p class='muted'>" + (mt ? "Five enemies that all live." : "One boss.") + " Move on when a step feels automatic.</p><ol class='learn'>" + STEPS.map((x, i) => { const p = Math.round(100 * v[i] / full);
      return "<li><div class='lh'><i>" + (i + 1) + "</i><b>" + x.t + "</b><em>" + (i ? sg(v[i] - v[i - 1]) + " DPS" : n(v[0]) + " DPS") + "</em></div><div class='ics'>" + (Array.isArray(x.ab) ? x.ab : x.ab[mt ? "mt" : "st"]).map(k => ab(g, k)).join("") +
        "</div><ul>" + x[mt ? "mt" : "st"].map(l => "<li>" + l + "</li>").join("") + "</ul>" + (x.rule ? "<details class='more'><summary>As a macro</summary><pre class='macro'>" + U.esc(R.macro) + "</pre><button type='button' class='ghost' data-copy='rule'>Copy macro</button><p class='muted'>Press it 3 times. A sequence does not skip a step it cannot cast, so use it only when Overpower is lit. Not tested in game yet.</p><p class='muted'>Leave Spearing, Rend and Bloodthirst out of it. Adding each one changed less than 1 DPS on one boss.</p></details>" : "") + "<div class='rb'><i style='width:" + p + "%'></i></div><small>" + p + "% of the full rotation</small></li>"; }).join("") + "</ol>";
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
  // stat weights from runs on the gear on screen; w = { one: { str: dps per point, ... }, pack: {...}, who }
  const SHOW = { str: 20, agi: 20, ap: 40, hit: 10, crit: 14, haste: 10, exp: 10, arp: 50, mh: 1, oh: 1 }, PER = { str: "per 20", agi: "per 20", ap: "per 40", hit: "per 1%", crit: "per 1%", haste: "per 1%", exp: "per 1%", arp: "per 50", mh: "per 1", oh: "per 1" };
  function stats(g, w, st) {
    const btn = "<button type='button' class='" + (w ? "ghost" : "prime") + "' data-weights" + (st && st.busy ? " disabled" : "") + ">" + (w ? "Work them out again on my gear" : "Work out my stat weights") + "</button>";
    if (!w) return "<p class='lead'>What each stat is worth on the gear you have on. About a minute, in your browser.</p>" + btn;
    const l = C.STATS.filter(x => w.one[x[0]] !== undefined && w.pack[x[0]] !== undefined).map(([k, name]) => ({ k, name, one: w.one[k] * SHOW[k], pack: w.pack[k] * SHOW[k] })).sort((a, b) => b.one - a.one), top = Math.max(...l.map(x => x.pack), 1), f = v => v < 0.05 ? "0.0" : U.fmt(v);
    const box = (sc, t) => { const p = C.pawn(w[sc], "How to Warrior " + t); return "<h4>" + t + "</h4><textarea readonly rows='3' aria-label='Pawn string, " + t + "'>" + U.esc(p) + "</textarea><button type='button' class='ghost' data-copy='pawn-" + sc + "'>Copy for Pawn</button>"; };
    return "<p class='lead'>What each stat adds on " + U.esc(w.who) + ", from our own sim. Changed your gear? Work them out again.</p><ul class='costs st3'>" +
      l.map(x => "<li><span>" + x.name + " <small>" + PER[x.k] + "</small></span><span class='rb'><i style='width:" + Math.max(0, Math.round(100 * x.one / top)) + "%'></i></span><b>" + f(x.one) + " <small>boss</small></b><b>" + f(x.pack) + " <small>pack</small></b></li>").join("") + "</ul><div class='jump'>" + btn + "</div>" +
      "<h3>Put these in Pawn</h3><p class='muted'>In game: /pawn, Import, paste. Attack Power counts as 1; hit, crit, haste and expertise are per 1%, the way your tooltips show them.</p><div class='two'><div>" + box("one", "Boss") + "</div><div>" + box("pack", "Packs") + "</div></div>" +
      "<details class='more'><summary>Good to know</summary><ul><li>Hit is worth much more until your special attacks stop missing, at 8%.</li><li>Pawn cannot score procs and set bonuses. For a trinket or a set, wear it here and press Simulate.</li><li>Differences under about 1 DPS are luck.</li><li>Pawn values every one-hander as a main hand, because it cannot know which hand you will use. For your off hand, compare on the Gear tab.</li><li>Both lines pass Pawn's own import code (Pawn 2.14.12, which reads Forever's expertise and haste lines). Not yet pasted in the game by us.</li></ul></details>";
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
  const row3 = (head, l) => "<div class='cmpb'><b>" + head + "</b>" + l.map(([t, v]) => "<span><small>" + t + "</small><em class='" + (v > 0.5 ? "up" : v < -0.5 ? "down" : "muted") + "'>" + (v > 0 ? "+" : v < 0 ? "&minus;" : "") + U.fmt(Math.abs(v)) + "</em></span>").join("") + "</div>";
  function rendBox(s) {
    return "<h3>Refresh Rend, or wait until it is gone?</h3><p>Already in Battle Stance on one boss with nothing better ready? Refresh it. It is a small gain. On a pack it makes no difference.</p><div class='cmps'>" + row3("One boss", s.rend.one.map(([t, v]) => [t ? t + " s left or less" : "only when missing", v])) + row3("Five enemies", s.rend.pack.map(([t, v]) => [t ? t + " s left or less" : "only when missing", v])) + "</div><p class='muted'>DPS against pressing it only when it is missing, 10,000 fights each.</p>";
  }
  const adv = (g, k, t, body, src) => "<details class='adv'><summary>" + ab(g, k, 36) + "<b>" + t + "</b></summary><div>" + body + "<small class='muted'>" + src + "</small></div></details>";
  const link = (b, t) => "<button type='button' class='lnk' data-goboss='" + U.esc(b.key) + "'>" + U.esc(t || b.name) + "</button>";
  function tips(g, s) {
    const T = [["intercept", "The tank usually pulls first, so plan on Intercept. Charge only works before you are in combat."], ["charge", "Going in first on trash? Charge at 25 rage or less, then straight back to Berserker and Whirlwind."], ["death_wish", "Death Wish costs a global. Use it before 20%, never during Execute."], ["death_wish", "Do not hold Death Wish for a Crusader proc. Waiting up to 40 seconds gained nothing in our sim."], ["hamstring", "Hamstring for Windfury on one target only. On packs that rage is better spent on Cleave."], ["execute", "Whirlwind beats Execute when 2 or more enemies are in reach."]];
    const spear = g.fights.flatMap(r => r.bosses).filter(b => b.spear_bonus), taunt = U.own(g.abilities, "mocking") ? "mocking" : "battle_shout";
    return "<h3>Tips</h3><ul class='tips'>" + T.map(([k, t]) => "<li>" + ab(g, k, 36) + "<span>" + t + "</span></li>").join("") + "</ul><h3>Advanced tips</h3><div class='advs'>" +
      adv(g, "cleave", "Packs: Cleave and Bloodthirst, both", "<p>Cleave uses your swing, not a global, and hits two enemies. Keep it queued from 25 rage, and still press Bloodthirst the moment it is ready. Never skip one for the other.</p><p>On five enemies, skipping Bloodthirst lost " + (-Math.round(s.cbt.pack.no_bt)) + " DPS, and holding Cleave back for it lost " + (-Math.round(s.cbt.pack.cleave_held_for_bt)) + ". Cleaving only with rage to spare for Bloodthirst lost " + (-Math.round(s.cbt.pack.cleave_spare55)) + ". Never using Cleave lost " + (-Math.round(s.cbt.pack.no_cleave)) + ".</p><p>On two enemies, skipping Bloodthirst lost " + (-Math.round(s.cbt.two.no_bt)) + ".</p>", "Simmed, two and five enemies, 20,000 fights each.") +
      adv(g, "rend", "Rend on several enemies", "<p>Only with a free press while you are already in Battle Stance. Put it on an enemy that has none and will live 25 seconds.</p><div class='cmps'>" + row3("Five enemies, Rend on 2 or more", s.rendmany.map(([t, v]) => ["pack lives " + t + " s", v])) + "</div>", "Simmed, 5,000 fights each. Skip it on packs that die fast.") +
      adv(g, "spearing", "Spearing Strike on Giants and Dragonkin", "<p>It hits them for 150% weapon damage, not 75%. Use it every time it is ready, at 40 rage or less.</p><p>Bosses: " + spear.map(b => link(b)).join(", ") + ".</p>", "From the in-game tooltip. It also works on mounted enemies and on shields that absorb physical damage.") +
      adv(g, "execute", "Execute the enemy under your mouse", "<pre class='macro'>" + U.esc(MACRO) + "</pre><button type='button' class='ghost' data-copy='exec'>Copy macro</button><p>Point at an enemy or its nameplate. With nothing under the mouse it uses your target. Over 20% health the game should refuse it, so test it on a full health enemy first.</p>", "Not tested in game by us yet.") +
      adv(g, "berserker_rage", "Get hit for Enrage", "<p>Being hit can set off Enrage, 6% more damage for 12 seconds, and gives rage. More mobs on you, more of both. " +
        "One mob on you is a small gain; two or more is a big one.</p><div class='cmps'>" + row3("Mobs on you, not on the tank", s.bold.hit.map(([t, v]) => [t + (t > 1 ? " mobs" : " mob"), v])) + "</div>" +
        "<p><b>How:</b> on trash, attack the mob marked with the cross while the tank holds the skull.</p><p>With two or more mobs, pull one loose mob onto you with Mocking Blow: Battle Stance, 10 rage and a global, a 2 minute cooldown. It hits you for 6 seconds.</p><p>Skip Taunt: it needs Defensive Stance, and the two swaps cost more rage than the Enrage is worth.</p>" +
        (s.bold.mock ? "<div class='cmps'>" + row3("Mocking Blow at the pull, mobs on the tank", s.bold.mock.map(([t, v]) => [t + (t > 1 ? " mobs" : " mob"), v])) + "</div>" : "") +
        "<p><b>Before you do:</b> ask your healers, never on a boss, and say so to your tank: it takes a mob off them.</p>", "Simmed, 30 second trash fights, 5,000 each. How hard trash mobs hit is our guess; Mocking Blow is measured against the same fight with that mob on the tank.") +
      adv(g, "retaliation", "Retaliation: from 3 mobs up", "<p>It hits back at everything that hits you, for 15 seconds. With 3 or more mobs on you it is a huge gain, with 1 or 2 it is a loss. Go to Battle Stance, press it, then go back.</p><p>Count the mobs, not your buffs: 600 more Attack Power did not change the answer. Three mobs can kill you in seconds, so have a healer ready.</p><div class='cmps'>" + row3("Retaliation, against not using it", s.bold.ret.map(([t, v]) => [t + (t > 1 ? " mobs" : " mob"), v])) + "</div>", "Simmed, 30 second fights, 5,000 each, all mobs hitting you.") + "</div>";
  }
  const credits = "<p class='muted'>Starting point: the Fury Warrior guide by Ahlaundoh of Progress, on <a href='https://mobalytics.gg/wow-forever/classes/fury-warrior-guide' target='_blank' rel='noopener'>Mobalytics</a>. The sim window follows the layout of <a href='https://wowsims.com/forever/warrior/dps/' target='_blank' rel='noopener'>wowsims</a>, the boss pages the order of <a href='https://www.method.gg/wow-forever/raids/hyjal-summit' target='_blank' rel='noopener'>Method</a>. The words and numbers are ours.</p>" +
    "<p class='muted'>Simulator: built from <a href='https://github.com/wowsims/forever' target='_blank' rel='noopener'>wowsims/forever</a>, MIT licence, with our changes. Not made or checked by the wowsims team.</p>";
  // when the numbers were made, and on which sim (study.json "made", written by make_study.py)
  const made = s => s && s.made ? "<p class='muted'>" + U.esc(s.made.what || "Numbers") + " last made " + U.esc(s.made.date) + " on " + U.esc(s.made.sim) + ".</p>" : "";
  const api = { overview, learn, mistakes, versus, stats, worth, races, tips, rendBox, credits, made, MACRO, STEPS };
  if (node) module.exports = api; else root.ViewGuide = api;
})(typeof window !== "undefined" ? window : globalThis);
