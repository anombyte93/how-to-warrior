// Arms (data/guide.json "arms"): the two-hander list on the Gear tab, the rotation as the sim plays it, and the Arms vs Fury page.
// The numbers here were made ahead of time and come from guide.json "arms" and from nowhere else; with Arms picked, Simulate plays Arms itself.
(function (root) {
  "use strict";
  const node = typeof module !== "undefined" && module.exports;
  const U = node ? require("./ui.js") : root.GuideUI, M = node ? require("./model.js") : root.GuideModel;
  const SLOTS = ["head", "neck", "shoulder", "back", "chest", "wrist", "hands", "waist", "legs", "feet", "finger1", "finger2", "trinket1", "trinket2", "mh", "ranged"];
  const LABEL = { head: "Head", neck: "Neck", shoulder: "Shoulders", back: "Back", chest: "Chest", wrist: "Wrists", hands: "Hands", waist: "Waist", legs: "Legs",
    feet: "Feet", finger1: "Ring", finger2: "Ring", trinket1: "Trinket", trinket2: "Trinket", mh: "Two-hander", ranged: "Ranged" };
  const FIGHT = { st: "One boss", mt: "Boss + adds" };
  const num = v => typeof v === "number" && isFinite(v);
  const dps = (sc, v) => "<b data-arms-dps='" + sc + "'>" + (num(v) ? U.fmt(v) : "not simmed") + "</b>";
  const sg = v => num(v) ? "<i class='gn " + (v >= 0 ? "up" : "down") + "'>" + (v >= 0 ? "+" : "&minus;") + U.fmt(Math.abs(v)) + "</i>" : "-";
  function label(m) {
    return "<div class='gc'><b>How these numbers were made</b><ul>" +
      "<li>Sim: " + U.esc(m.sim) + "</li><li>Talents: <code>" + U.esc(m.talents) + "</code> (" + U.esc(m.talents_note || "") + ")</li>" +
      "<li>Rotation: " + U.esc(m.rotation) + "</li><li>Fights: " + U.esc(m.fights) + "</li>" + (m.potion ? "<li>Potions: " + U.esc(m.potion) + "</li>" : "") +
      "<li>Simmed: " + U.esc(m.date) + "</li></ul></div>" +
      "<div class='gc weak'><b>Not verified</b><ul>" + (m.not_verified || []).map(x => "<li>" + U.esc(x) + "</li>").join("") + "</ul></div>";
  }
  function versus(a) {
    return "<table class='armsvs'><thead><tr><th>Fight</th><th>Arms</th><th>Fury</th><th>Arms vs Fury</th></tr></thead><tbody>" +
      ["st", "mt"].map(sc => { const v = U.own(a.versus || {}, sc) || {}, ar = U.own(v, "arms"), fu = U.own(v, "fury");
        return "<tr><td>" + FIGHT[sc] + "</td><td>" + dps(sc, ar) + "</td><td>" + (num(fu) ? U.fmt(fu) : "not simmed") + "</td><td>" + (num(ar) && num(fu) ? sg(ar - fu) : "-") + "</td></tr>"; }).join("") +
      "</tbody></table><p class='muted'>" + U.esc(a.versus_note || "") + "</p>" + versusPre(a);
  }
  // the same question in pre-raid gear: the gear most raiders wear in the first weeks
  function versusPre(a) {
    const vp = U.own(a, "versus_pre"); if (!vp || !["st", "mt"].every(sc => num((vp[sc] || {}).arms) && num((vp[sc] || {}).fury))) return "";
    return "<h4>In pre-raid gear</h4><table class='armsvs'><thead><tr><th>Fight</th><th>Arms</th><th>Fury</th><th>Arms vs Fury</th></tr></thead><tbody>" +
      ["st", "mt"].map(sc => "<tr><td>" + FIGHT[sc] + "</td><td><b>" + U.fmt(vp[sc].arms) + "</b></td><td>" + U.fmt(vp[sc].fury) + "</td><td>" + sg(vp[sc].arms - vp[sc].fury) + "</td></tr>").join("") +
      "</tbody></table><p class='muted'>" + U.esc(a.versus_pre_note || "") + "</p>";
  }
  function kits(a, items) {
    const k = sc => (U.own(a.kits || {}, sc) || {}).kit || {}, ench = (sc, s) => { const e = (k(sc)[s] || [0, 0])[1]; return e ? " <small class='muted'>" + U.esc(U.own(a.ench || {}, String(e)) || "enchant " + e) + "</small>" : ""; };
    return "<table class='armskit'><thead><tr><th>Slot</th><th>" + FIGHT.st + "</th><th>" + FIGHT.mt + "</th></tr></thead><tbody>" +
      SLOTS.map(s => "<tr><td>" + LABEL[s] + "</td>" + ["st", "mt"].map(sc => { const i = (k(sc)[s] || [0])[0];
        return "<td>" + (i ? U.itemLink(i, items, 20) + ench(sc, s) : "<span class='muted'>empty</span>") + "</td>"; }).join("") + "</tr>").join("") + "</tbody></table>" +
      "<p>" + ["st", "mt"].map(sc => { const u = U.own(a.links || {}, sc); return u && /^https:\/\/wowsims\.com\//.test(u) ? "<a href='" + U.esc(u) + "' target='_blank' rel='noopener'>Open the " + FIGHT[sc].toLowerCase() + " kit in wowsims</a>" : ""; }).filter(Boolean).join(" &middot; ") + "</p>";
  }
  // every two-hander against the one the kit wears, so a PvP rank weapon above it reads as what it is: better, and left out of the kit
  const pvp = w => /^PvP rank/.test(w.src || ""), ownOf = (a, sc) => ((((U.own(a.kits || {}, sc) || {}).kit || {}).mh) || [0])[0];
  const baseOf = (a, sc) => { const o = ownOf(a, sc), w = (U.own(a.weapons || {}, sc) || []).find(x => x.id === o); return w ? w.dps : null; };
  function weapons(a, items) {
    return ["st", "mt"].map(sc => { const ws = U.own(a.weapons || {}, sc) || []; if (!ws.length) return "";
      const own = ownOf(a, sc), base = baseOf(a, sc), dw = U.own(a.dual_wield || {}, sc), vs = v => base === null ? "-" : sg(v - base);
      // a second column where an enemy type moves the answer: the same rows on a Humanoid (Temerabor's Attack Power counts there)
      const me = ws.find(w => w.id === own), hum = !!me && num(me.hum) && ws.every(w => num(w.hum)), hv = w => w.id === own ? "In the kit" : sg(w.hum - me.hum);
      return "<h4>" + FIGHT[sc] + "</h4><table class='armsw'><thead><tr><th>Weapon</th><th>Where from</th><th>vs the kit's" + (hum ? ", any enemy" : "") + "</th>" + (hum ? "<th>On a Humanoid</th>" : "") + "</tr></thead><tbody>" +
        ws.map(w => "<tr><td>" + U.itemLink(w.id, items, 20) + "</td><td><small>" + U.esc(w.src || "") + (pvp(w) ? ": not in the kit" : "") + "</small></td><td>" + (w.id === own ? "In the kit" : vs(w.dps)) + "</td>" + (hum ? "<td>" + hv(w) + "</td>" : "") + "</tr>").join("") +
        (num(dw) ? "<tr><td>Two one-handers instead (Arms talents)</td><td><small>" + U.esc(a.dual_wield_note || "") + "</small></td><td>" + vs(dw) + "</td>" + (hum ? "<td></td>" : "") + "</tr>" : "") +
        "</tbody></table>"; }).join("");
  }
  // Gear tab, beside the kit: the two-handers for the fight on screen, best first, one press wears it (Crusader stays on)
  // key: the ready-made kit worn. The raid kit's list is guide.json "arms".weapons (20,000 fights x 2 each); any other Arms kit with an
  // item list of its own (a pre-raid kit) reads its two-handers from that list, measured on that kit.
  function rankOwn(g, items, sc, kit, t) {
    const a = U.own(g, "arms"), worn = M.id(kit, "mh"), it = id => items[String(id)] || {}, rows = (a.pool2h || []).filter(i => typeof t["mh|" + i] === "number").map(i => ({ id: i, d: t["mh|" + i] })).sort((x, y) => y.d - x.d);
    const zero = rows.find(r => r.d === 0 && (U.own(g.presets.find(p => U.own(U.own(g.gear.swaps || {}, p.key) || {}, sc) === t) || {}, "kits") || {})[sc].kit.mh[0] === r.id), top = rows.filter((r, i) => i < 12 || r === zero || r.id === worn);
    const why = r => { const x = it(r.id); return x.k === "pvp" ? "A PvP rank reward: left out of the ready-made kits" : x.k === "raid" || x.k === "token" ? "A raid drop, so not in a pre-raid kit. " + (x.src || "") : x.src || ""; };
    return "<h3>Two-handers <small class='muted'>" + FIGHT[sc].toLowerCase() + "</small></h3><p class='muted wnote'>Against this kit's own two-hander, nothing else changed, 3,000 fights each. Press one to wear it.</p><ol class='ladder wpl twoh'>" +
      top.map((r, i) => { const me = r === zero, d = r.d;
        return "<li><button type='button' class='rk" + (i ? "" : " first") + "' data-wpn='" + Number(r.id) + "' aria-pressed='" + (r.id === worn) + "'><span class='no'>" + (rows.indexOf(r) + 1) + "</span><span class='rd'><b>" +
          (me ? "0.0" : "<span class='" + (d > 0.5 ? "up" : d < -0.5 ? "down" : "") + "'>" + (d > 0 ? "+" : d < 0 ? "&minus;" : "") + U.fmt(Math.abs(d)) + "</span>") + "</b><small>" + (me ? "this kit" : "DPS") + "</small></span><span class='ri'>" +
          "<span class='ics'><span class='iw q" + (it(r.id).q || 0) + "'" + U.tip("item:" + r.id) + ">" + U.ic(it(r.id).i, 28, it(r.id).n || "") + "</span>" + (it(r.id).k === "pvp" ? "<span class='tag bad'>PvP rank</span>" : it(r.id).k === "raid" ? "<span class='tag'>Raid</span>" : "") + "</span><span class='wn'>" + U.esc(it(r.id).n || r.id) + "</span>" +
          "<small class='wpn'>" + U.esc(why(r)) + "</small></span></button></li>"; }).join("") + "</ol>";
  }
  function rank(g, items, scen, kit, key) {
    const a = g && U.own(g, "arms"), sc = scen === "mt" ? "mt" : "st", ws = a && U.own(a.weapons || {}, sc) || []; if (!ws.length) return "<h3>Two-handers</h3><p class='muted'>Not simmed yet.</p>";
    const t = key && key !== "arms_raid" && (g.presets || []).some(p => p.key === key && p.spec === "arms") ? U.own(U.own(g.gear.swaps || {}, key) || {}, sc) : null; if (t) return rankOwn(g, items, sc, kit, t);
    const own = ownOf(a, sc), base = baseOf(a, sc), worn = M.id(kit, "mh"), it = id => items[String(id)] || {}, dw = U.own(a.dual_wield || {}, sc);
    return "<h3>Two-handers <small class='muted'>" + FIGHT[sc].toLowerCase() + "</small></h3><p class='muted wnote'>Against this kit's own two-hander, nothing else changed. Press one to wear it.</p><ol class='ladder wpl twoh'>" +
      ws.map((w, i) => { const d = base === null ? null : w.dps - base, me = w.id === own;
        return "<li><button type='button' class='rk" + (i ? "" : " first") + "' data-wpn='" + Number(w.id) + "' aria-pressed='" + (w.id === worn) + "'><span class='no'>" + (i + 1) + "</span><span class='rd'><b>" +
          (me ? "0.0" : d === null ? "-" : "<span class='" + (d > 0.5 ? "up" : d < -0.5 ? "down" : "") + "'>" + (d > 0 ? "+" : d < 0 ? "&minus;" : "") + U.fmt(Math.abs(d)) + "</span>") + "</b><small>" + (me ? "this kit" : "DPS") + "</small></span><span class='ri'>" +
          "<span class='ics'><span class='iw q" + (it(w.id).q || 0) + "'" + U.tip("item:" + w.id) + ">" + U.ic(it(w.id).i, 28, it(w.id).n || "") + "</span>" + (pvp(w) ? "<span class='tag bad'>PvP rank</span>" : "") + "</span><span class='wn'>" + U.esc(it(w.id).n || w.id) + "</span>" +
          "<small class='wpn'>" + U.esc(pvp(w) ? "A rank 14 reward: better, and left out of the ready-made kit like every PvP rank weapon" : w.note || w.src || "") + "</small></span></button></li>"; }).join("") + "</ol>" +
      "<p class='muted wc'>" + U.esc(a.weapons_note || "") + (num(dw) && base !== null ? " Two one-handers with Arms talents: " + U.fmt(Math.abs(dw - base)) + " DPS " + (dw < base ? "less" : "more") + "." : "") + "</p>";
  }
  // the rotation as the sim plays it: the pull, then the first line that is ready
  function rotation(g, mode) {
    const a = g && U.own(g, "arms"), r = a && U.own(a, "rotation"); if (!r) return "<p class='muted'>No Arms rotation yet.</p>";
    const ab = k => U.own(a.abilities || {}, k) || U.own(g.abilities || {}, k) || { name: k, icon: "ability_shockwave" }, mt = mode === "mt";
    const li = (x, t) => { const b = ab(x[0]); return "<li><span class='rs'" + (b.tip ? U.tip(b.tip) : "") + ">" + U.ic(b.icon, 40, b.name) + "</span><span><b>" + U.esc(b.name) + "</b><small>" + U.esc(x[1]) + "</small></span>" + (t ? "<i>" + U.esc(x[2]) + "</i>" : "") + "</li>"; };
    return U.tabs("rot", [["st", "One boss"], ["mt", "Boss + adds"]], mt ? "mt" : "st") + "<p class='lead'>" + U.esc(r.note || "") + "</p><h3>Before the pull</h3><ol class='arot pull'>" + (r.pull || []).map(x => li(x, true)).join("") + "</ol>" +
      "<h3>Then: the first one that is ready</h3><ol class='arot'>" + (U.own(r, mt ? "mt" : "st") || []).map(x => li(x)).join("") + "</ol>" + (!mt && r.counts ? "<p class='muted'>" + U.esc(r.counts) + "</p>" : "") +
      (study(g) ? learn(g, mode) + mistakes(g, mode) + logs(g, {}) : "") + "<p class='muted'>The pull and the cooldowns fight by fight are on each boss page under Fights, and the Quiz tab has an Arms quiz. The practice tool is written for Fury so far.</p>";
  }
  // "New to Arms?" (guide.json "arms".guide): a study on the Arms pre-raid kit, 20,000 fights a run, and what the top Arms warriors
  // press in Warcraft Logs. One boss, or the boss with adds (the two fights the Arms kits are made for).
  const study = g => { const a = g && U.own(g, "arms"), u = a && U.own(a, "guide"); return u && u.learn && u.rule && u.dps ? u : null; };
  const n0 = v => Number(v).toLocaleString("en-US"), sgn = v => (v > 0 ? "+" : v < 0 ? "&minus;" : "") + n0(Math.abs(v));
  const abi = (g, k, size) => { const a = U.own((U.own(g, "arms") || {}).abilities || {}, k) || U.own(g.abilities || {}, k) || { name: k, icon: "ability_shockwave" }; return U.ic(a.icon, size || 40, a.name, a.tip); };
  const card = (title, list, cls) => "<div class='gc " + (cls || "") + "'><b>" + title + "</b><ul>" + list.map(x => "<li>" + x + "</li>").join("") + "</ul></div>";
  const fight = mode => mode === "mt" ? "adds" : "one";
  function overview(g) {
    const u = study(g), a = g.arms, lost = Math.round(-100 * u.buff.one.solo / u.dps.one), wf = Math.round(-100 * u.buff.one.no_windfury / u.dps.one);
    const vp = U.own(a, "versus_pre"), lead = vp && vp.st && num(vp.st.arms) && num(vp.st.fury) ? Math.round(vp.st.arms - vp.st.fury) : null;   // both kits from the same night's sim, or nothing
    return "<p class='lead'>Arms swings one big two-hander. Mortal Strike, Overpower and Execute do the damage, and Windfury Totem makes it work. Start with three buttons. Add one habit at a time.</p>" +
      "<div class='jump'><button type='button' class='prime' data-tab='rotation'>Show me the rotation</button><button type='button' class='ghost' data-tab='gear'>Open the sim</button><button type='button' class='ghost' data-tab='arms'>Arms or Fury?</button><button type='button' class='ghost' data-import>Use my gear</button></div>" +
      "<div class='gcs'>" + card("Good at", ["Adds: " + n0(u.dps.adds) + " DPS with adds on the boss, " + n0(u.dps.one) + " on the boss alone", "The last 20%: Execute is worth " + n0(Math.round(-u.rule.one.no_exec)) + " DPS"].concat(lead > 0 ? ["Pre-raid gear: " + n0(lead) + " DPS over the Fury pre-raid kit on one boss"] : []), "ok") +
      card("Bad at", ["No Windfury Totem: " + sgn(u.buff.one.no_windfury) + " DPS, " + wf + "% of your damage", "Being alone: " + lost + "% less damage without raid buffs", "Moving: a real kill loses presses, and the filler goes first"], "weak") + "</div>" +
      "<p class='muted'>Numbers: the Arms pre-raid kit, full raid buffs, perfect play in our sim, " + U.esc(String((u.made || {}).date || "")) + ". Expect less in a real raid.</p>";
  }
  // four steps, each with what it adds; the bar is the share of the full rotation
  const STEPS = [
    { t: "Three buttons", ab: { st: ["mortal_strike", "execute", "heroic_strike"], mt: ["sweeping", "mortal_strike", "execute", "cleave"] },
      st: ["Stay in Battle Stance.", "Mortal Strike every time it is ready.", "Under 20% health: Execute.", "80 rage or more: queue Heroic Strike."],
      mt: ["Sweeping Strikes whenever 2 or more enemies are up.", "Mortal Strike every time it is ready.", "Under 20% health: Execute.", "40 rage or more: queue Cleave."] },
    { t: { st: "Slam", mt: "Whirlwind" }, ab: { st: ["slam"], mt: ["berserker_stance", "whirlwind", "battle_stance"] },
      st: ["Slam every time it is ready, ahead of Mortal Strike.", "It has a cooldown here and does not hold up your swing.", "Not under 20%: Execute there."],
      mt: ["Whirlwind ready and 25 to 40 rage: Berserker Stance, Whirlwind, back to Battle.", "With 4 or more enemies, at any rage."] },
    { t: { st: "The Battle Stance three", mt: "The single-target buttons" }, ab: { st: ["overpower", "rend", "spearing"], mt: ["slam", "overpower", "rend", "spearing"] },
      st: ["Overpower the moment it lights up.", "Keep Rend on the boss, not under 20%.", "Spearing Strike when ready: it gives rage."],
      mt: ["Slam when ready, ahead of Mortal Strike.", "Overpower the moment it lights up.", "Keep Rend up; Spearing Strike when ready."] },
    { t: "Fill the gaps", ab: ["hamstring"],
      st: ["Nothing ready? Hamstring: under Windfury Totem it can set off an extra swing.", "Top players fit in about a third of the sim's Hamstrings."], mt: ["Nothing ready? Hamstring, under Windfury Totem.", "Rage first for Cleave and Whirlwind."] }];
  function learn(g, mode) {
    const u = study(g); if (!u) return ""; const mt = mode === "mt", m = mt ? "mt" : "st", v = u.learn[fight(mode)], full = v[v.length - 1];
    return "<h3>Learn it in four steps</h3><p class='muted'>" + (mt ? "The boss with adds coming in." : "One boss.") + " Cooldowns and potions are in every step. Move on when a step feels automatic.</p><ol class='learn'>" + STEPS.map((x, i) => { const p = Math.round(100 * v[i] / full);
      return "<li><div class='lh'><i>" + (i + 1) + "</i><b>" + (typeof x.t === "string" ? x.t : x.t[m]) + "</b><em>" + (i ? sgn(v[i] - v[i - 1]) + " DPS" : n0(v[0]) + " DPS") + "</em></div><div class='ics'>" + (Array.isArray(x.ab) ? x.ab : x.ab[m]).map(k => abi(g, k)).join("") +
        "</div><ul>" + x[m].map(l => "<li>" + l + "</li>").join("") + "</ul><div class='rb'><i style='width:" + p + "%'></i></div><small>" + p + "% of the full rotation</small></li>"; }).join("") + "</ol>";
  }
  const COSTS = { no_exec: "Never using Execute", no_op: "Never using Overpower", no_ham: "No Hamstring in the gaps", no_rend: "Never using Rend", no_slam: "Never using Slam", no_spear: "Never using Spearing Strike", no_reck: "Never using Recklessness",
    no_hs: "Never using Heroic Strike", hs40: "Heroic Strike from 40 rage, not 80", ms_first: "Mortal Strike ahead of Slam", no_sweep: "Never using Sweeping Strikes", no_ww: "Never using Whirlwind", no_cleave: "Never using Cleave" };
  function mistakes(g, mode) {
    const u = study(g); if (!u) return ""; const r = u.rule[fight(mode)], L = Object.keys(COSTS).filter(k => typeof r[k] === "number" && r[k] < -0.5).map(k => [COSTS[k], r[k]]).sort((a, b) => a[1] - b[1]), top = Math.max(1, ...L.map(x => -x[1]));
    const tie = typeof r.hs60 === "number" && Math.abs(r.hs60) < 4 ? "<p class='muted'>Heroic Strike from 60 rage instead of 80: " + sgn(r.hs60) + " DPS, too little to matter.</p>" : "";
    return "<h3>What each mistake costs</h3><ul class='costs'>" + L.map(([t, v]) => "<li><span>" + t + "</span><span class='rb'><i style='width:" + Math.round(100 * -v / top) + "%'></i></span><b class='down'>" + sgn(Math.round(v)) + "</b></li>").join("") + "</ul>" + tie +
      "<p class='muted'>DPS lost against the full rotation on the Arms pre-raid kit, 20,000 fights each; differences under " + n0(Math.ceil(2 * (u.se || {})[fight(mode)] || 2)) + " DPS are luck.</p>";
  }
  function logs(g, items) {
    const u = study(g), L = u && u.logs; if (!L) return ""; const w = (L.weapons || [])[0], d = L.destiny || {}, nm = i => (items && items[String(i)] || {}).n || (i === 647 ? "Destiny" : "item " + i);
    return "<h3>What the top Arms warriors do</h3><p class='muted'>The " + n0(L.warriors) + " best-placed Arms warriors on Hyjal Summit in Warcraft Logs, " + n0(L.kills) + " boss kills, read on " + U.esc(L.date) + ". Presses in 3 minutes of a kill, next to the sim's on one boss.</p>" +
      "<table class='armsvs'><thead><tr><th>Button</th><th>Top players</th><th>Our sim</th></tr></thead><tbody>" + L.rows.map(([k, name, a, b]) => "<tr><td>" + abi(g, k, 22) + " " + U.esc(name) + "</td><td>" + U.fmt(a) + "</td><td>" + U.fmt(b) + "</td></tr>").join("") + "</tbody></table>" +
      "<ul class='tips'><li><span>Same buttons, same order of worth. A real kill has moving and mechanics in it: they fit in about four fifths of the sim's Mortal Strikes and Overpowers, and a third of its Hamstrings.</span></li>" +
      (w ? "<li><span>" + n0(w[1]) + " of the " + n0(L.warriors) + " wield " + U.esc(nm(w[0])) + ". Its Strength proc is up " + n0(d.up) + "% of a kill in the logs, " + U.fmt(d.per_min) + " times a minute; the sim gives " + n0(d.sim_up) + "% with a Hamstring in every gap and " + n0(d.sim_up_noham) + "% with none.</span></li>" : "") +
      "<li><span>" + n0(L.ranked) + " Arms warriors are ranked on every Hyjal boss, and the best of them are level with the best Fury warriors.</span></li>" +
      (L.reck && L.reck.bosses ? "<li><span>Recklessness: most of them use it on " + n0(L.reck.used_on) + " of the " + n0(L.reck.bosses) + " bosses only. The sim uses it every fight, where it is worth " + n0(Math.round(-u.rule.one.no_reck)) + " DPS.</span></li>" : "") +
      (L.also ? "<li><span>On bosses with adds they also press Whirlwind " + U.fmt(L.also.Whirlwind) + ", Cleave " + U.fmt(L.also.Cleave) + " and Sweeping Strikes " + U.fmt(L.also["Sweeping Strikes"]) + " times in 3 minutes.</span></li>" : "") + "</ul>";
  }
  function worth(g) {
    const u = study(g), c = (g.consumables || []).map(x => Object.assign({ one: u.cons.one[String(x.id)], adds: u.cons.adds[String(x.id)] }, x)).filter(x => typeof x.one === "number").sort((a, b) => b.one + b.adds - a.one - a.adds), top = Math.max(1, ...c.map(x => x.adds));
    return "<p class='lead'>Buy from the top down. Each line is the DPS you lose without it.</p><ul class='costs ci'>" + c.map(x => "<li>" + U.ic(x.icon, 34, "", "item:" + Number(x.id)) + "<span><a href='" + U.wh(x.id) + "' target='_blank' rel='noopener' data-tip='item:" + Number(x.id) + "'>" + U.esc(x.name) + "</a></span><span class='rb'><i style='width:" + Math.round(100 * Math.max(0, x.adds) / top) + "%'></i></span><b>" + n0(Math.max(0, x.one)) + " <small>boss</small></b><b>" + n0(Math.max(0, x.adds)) + " <small>adds</small></b></li>").join("") + "</ul>";
  }
  const RACE = [["Horde", [["WindshaperSkyborne", "Skyborne"], ["Undead", "Undead"], ["Orc", "Orc"], ["Troll", "Troll"], ["Tauren", "Tauren"]]], ["Alliance", [["HighOrderSkyborne", "Skyborne"], ["NightElf", "Night Elf"], ["Human", "Human"], ["Gnome", "Gnome"], ["Dwarf", "Dwarf"]]]];
  function races(g) {
    const u = study(g), s = u.race, all = Object.values(s.one).concat(Object.values(s.adds)), top = Math.max(0.1, ...all), pc = v => v > 0 ? "+" + v.toFixed(1) + "%" : v < 0 ? "&minus;" + (-v).toFixed(1) + "%" : "0%";
    return "<p class='lead'>Play the one you like. Best to worst is about " + (Math.max(...Object.values(s.one)) - Math.min(...Object.values(s.one))).toFixed(1) + "% on a boss.</p><div class='gcs'>" + RACE.map(([f, l]) => "<div class='gc'><b>" + f + "</b><ul class='costs rc'>" + l.slice().sort((a, b) => s.one[b[0]] - s.one[a[0]]).map(([k, t]) =>
      "<li><span>" + t + "</span><span class='rb'><i style='width:" + Math.max(0, Math.round(100 * s.one[k] / top)) + "%'></i></span><b>" + pc(s.one[k]) + " <small>boss</small></b><b>" + pc(s.adds[k]) + " <small>adds</small></b></li>").join("") + "</ul></div>").join("") + "</div><p class='muted'>Compared with Tauren, over 3 minutes. A tenth of a percent is about 1 DPS: under half a percent is luck.</p>";
  }
  function guide(g, items, mode) {
    if (!study(g)) return "<p class='muted'>The Arms guide is not written yet.</p>";
    return overview(g) + U.tabs("rot", [["st", "One boss"], ["mt", "Boss + adds"]], mode === "mt" ? "mt" : "st") + learn(g, mode) + mistakes(g, mode) + logs(g, items) + "<h3>Consumables, best first</h3>" + worth(g) + "<h3>Which race?</h3>" + races(g);
  }
  function render(g, items) {
    const a = g && U.own(g, "arms");
    if (!a || !a.meta) return "<h2>Arms</h2><p class='muted'>Arms kits are not simmed yet.</p>";
    return "<h2>Arms next to Fury, Phase 1 raid best in slot</h2><p class='lead'>" + U.esc(a.meta.lead || "") + "</p>" +
      "<h3>Arms next to Fury</h3>" + versus(a) + (a.study && a.study.note ? "<p class='muted'>" + U.esc(a.study.note) + "</p>" : "") + "<h3>The Arms kits</h3>" + kits(a, items) +
      "<h3>Two-handers, best first</h3><p class='muted'>" + U.esc(a.weapons_note || "") + "</p>" + weapons(a, items) + (a.temerabor ? "<p class='muted'>" + U.esc(a.temerabor) + "</p>" : "") +
      "<div class='gcs'>" + label(a.meta) + "</div>";
  }
  const api = { render, rank, rotation, guide, learn, mistakes, logs, STEPS };
  if (node) module.exports = api; else root.ViewArms = api;
})(typeof window !== "undefined" ? window : globalThis);
