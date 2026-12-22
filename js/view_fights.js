// Fights: boss tiles, a detail panel with the cooldown timeline, swaps, short warnings and a click-to-play video.
(function (root) {
  "use strict";
  const node = typeof module !== "undefined" && module.exports;
  const U = node ? require("./ui.js") : root.GuideUI, R = node ? require("./rotation_words.js") : root.RotationWords, C = node ? require("./cond.js") : root.Cond;
  const TYPE_ICON = { Humanoid: "inv_misc_head_human_01", Undead: "spell_shadow_raisedead", Dragonkin: "inv_misc_head_dragon_black",
    Beast: "ability_hunter_pet_wolf", Elemental: "spell_frost_summonwaterelemental", Giant: "ability_racial_avatar" };
  const SLOT = { head: "Head", neck: "Neck", shoulder: "Shoulders", back: "Back", chest: "Chest", wrist: "Wrists", hands: "Hands", waist: "Waist",
    legs: "Legs", feet: "Feet", finger1: "Ring", finger2: "Ring", trinket1: "Trinket", trinket2: "Trinket", mh: "Main hand", oh: "Off hand", ranged: "Ranged" };
  const bossIcon = b => b.icon || (b.boss_icon) || TYPE_ICON[(b.types || [])[0]] || (b.trash ? "ability_warrior_cleave" : "achievement_boss_onyxia");
  const find = (g, key) => { for (const r of g.fights) for (const b of r.bosses) if (b.key === key) return b; return null; };
  // the row of round portraits: one raid at a time
  function strip(g, raid, open) {
    const r = g.fights.find(x => x.raid === raid) || g.fights[0];
    return U.tabs("raid", g.fights.map(x => [x.raid, x.raid]), r.raid) + "<div class='faces' role='group' aria-label='Bosses'>" + r.bosses.map(b => "<button type='button' class='face' data-boss='" + U.esc(b.key) + "' aria-pressed='" + (b.key === open) + "'>" + U.ic(bossIcon(b), 56) + "<span>" + U.esc(b.name.replace(/,.*| \(.*/, "")) + "</span></button>").join("") + "</div>";
  }
  // Markers: Death Wish at the pull and again at 3:00 (kills of 3:15+) or once at 20%; Recklessness in the last ~35 s;
  // Mighty Rage at the times the sim drank it (ready + rage 30 or less: Forever has no potion lockout, every 2:00, 16 Dec).
  function timeline(g, b) {
    const k = Math.max(30, b.kill_s || 180), pct = s => Math.max(0, Math.min(100, (s / k) * 100)), d = R.deathWish(k, b.trash);
    const A = n => U.own(g.abilities, n) || {};
    const ms = [];
    if (d.dwPull) { ms.push([0, "death_wish", "Death Wish in the pull"]); if (k >= 198) ms.push([Math.min(180, k), "death_wish", "Death Wish again"]); }
    else ms.push([Math.min(k - 31, k * 0.8 - 2), "death_wish", "Death Wish " + d.at]);
    ms.push([Math.max(0, k * 0.8 - 1.5), "recklessness", "Recklessness, just before Execute"]);
    const pots = Array.isArray(b.potions) && b.potions.length ? b.potions : (() => { const t = []; for (let x = 10; x < k - 5; x += 120) t.push(x); return t; })();
    pots.filter(x => x >= 0 && x <= k).forEach((x, i) => ms.push([x, "potion", "Mighty Rage #" + (i + 1) + " (rage 30 or less)"]));
    ms.sort((x, y) => x[0] - y[0]);
    const rows = [];
    const html = ms.map(([s, a, t]) => { const x = pct(s); let r = 0; while (rows[r] !== undefined && x - rows[r] < 6) r++; rows[r] = x;
      return "<span class='mk' style='left:" + x.toFixed(1) + "%;top:" + (-36 - r * 32) + "px' title='" + U.esc(t + " · " + U.mmss(s)) + "'>" +
        U.ic(A(a).icon, 30, t) + "</span>"; }).join("");
    return "<div class='tl' style='margin-top:" + (24 + rows.length * 32) + "px'><div class='tlbar'>" + html + "<span class='exe' style='left:80%'></span></div><div class='tlax'><span>0:00</span><span class='ex20'>20% at " +
      U.mmss(k * 0.8) + "</span><span>" + U.mmss(k) + "</span></div></div>";
  }
  // v = { d, e }: inside the error it is a tie
  const sg = x => Math.abs(x.d) <= Math.max(1, x.e || 0) ? "<b class='muted'>tie</b>" : sgn(x.d);
  const sgn = v => "<b class='" + (v > 0.5 ? "up" : v < -0.5 ? "down" : "") + "'>" + (v > 0 ? "+" : v < 0 ? "&minus;" : "") + U.fmt(Math.abs(v)) + " DPS</b>";
  // a sentence with the boss's abilities picked out
  const rich = (x, abl) => { let h = U.esc(x); for (const a of abl || []) { const n = U.esc(a.name); if (h.includes(n)) h = h.replace(n, "<span class='abl'>" + U.ic(a.icon, 22, "") + "<b>" + n + "</b></span>"); } return h; };
  const sec = (id, over, title, body) => body ? "<section class='gsec' id='g-" + id + "'><header><small>" + U.esc(over) + "</small><h3>" + title + "</h3></header><div>" + body + "</div></section>" : "";
  const fact = (k, v) => "<div class='fact'><small>" + k + "</small><b>" + v + "</b></div>";
  const val = v => v === "worn" ? 0 : v ? v.d : -1e6;
  // a time after the usual kill only happens on a slower one
  const late = (x, b) => U.esc(x).replace(/~?(\d{1,2}):(\d\d)/g, (m, a, c) => !b.trash && Number(a) * 60 + Number(c) >= b.kill_s ? "<span class='late'>" + m + "</span>" : m);
  // one boss, in the order raid guides use: title, introduction, quick plan, mechanics, your gear. mine = { dps, se, gains: { "slot:id": {d, e} }, all, busy, who }
  // What the top Fury kills on this boss do, and what hits and kills Fury warriors there (Warcraft Logs, data/strategy.json)
  const mmss = t => t == null ? "" : Math.floor(t / 60) + ":" + String(Math.round(t % 60)).padStart(2, "0");
  // Arms two-handers on this boss (guide.json arms.boss_weapons): the Arms raid kit on the boss's own fight with each two-hander a
  // raider can hold. A winner is named only when its gap is over the sim's noise; otherwise it says so.
  function armsWeapons(g, items, key) {
    const W = (g.arms || {}).boss_weapons, w = W && U.own(W.by || {}, key); if (!w || !Array.isArray(w.rows)) return "";
    const it = i => items[String(i)] || {}, nm = i => U.esc(it(i).n || "item " + Number(i)), tipd = i => "<span class='q" + (Number(it(i).q) || 0) + "'" + U.tip("item:" + Number(i)) + ">" + nm(i) + "</span>";
    const sgn = d => (d >= 0 ? "+" : "&minus;") + Math.abs(Number(d)).toFixed(1), best = w.rows[0], noise = Number(w.noise) || 0;
    const bar = Math.max(noise, 3);   // a swap is named only for a gap over the sim's noise and worth making: 3 DPS or more
    const call = !best ? "" : best[1] >= bar ? "<b>Hold " + nm(best[0]) + " here:</b> " + sgn(best[1]) + " DPS over " + nm(w.kit) + "." :
      best[1] > -bar ? nm(w.kit) + " and " + nm(best[0]) + " are too close to call here (" + sgn(best[1]) + " DPS)." : "<b>" + nm(w.kit) + "</b> is the one to hold here.";
    const why = i => { const t = U.own(W.why || {}, String(i)); return typeof t === "string" && t ? "<br><small class='muted'>" + U.esc(t) + "</small>" : ""; };
    return "<h4>Two-handers on this boss</h4><p>" + call + "</p><ul class='tl'><li>" + tipd(w.kit) + " <small class='muted'>" + U.fmt(w.base) + " DPS, in the Arms Best in slot kit</small>" + why(w.kit) + "</li>" +
      w.rows.map(([i, d]) => "<li>" + tipd(i) + " <b class='" + (d >= bar ? "up" : d <= -bar ? "down" : "") + "'>" + sgn(d) + "</b>" + why(i) + "</li>").join("") + "</ul>" +
      "<p class='muted'>The Arms Best in slot kit on this boss's own fight (its enemy type, area, length and adds), at night, " + Number(W.fights).toLocaleString("en-US") + " fights each, twice, " + U.esc(W.made || "") + ". Differences under " + noise + " DPS are luck; under 3 they are not worth a swap.</p>";
  }
  // spec "arms": the presses are the top Arms warriors' own (strategy.json <boss>.arms); what hits you and what kills is the Fury study's,
  // the same melee spot. The ChaseBoss plan is a Fury plan (Death Wish), so Arms does not get it. No Arms logs for a boss: say so.
  // Arms swaps on this boss (guide.json arms.boss_swaps): the Arms raid kit on the boss's own fight with every allowed item that carries a
  // condition or sits within 6 DPS of the kit's own piece. A row is a swap that cleared the sim's noise and 3 DPS at 20,000 fights, twice.
  // No row for a boss says so with the count tried: a searched "nothing" is an answer too.
  function armsSwaps(g, items, key) {
    const S = (g.arms || {}).boss_swaps, v = S && U.own(S.by || {}, key); if (!v || !Array.isArray(v.rows)) return "";
    const rows = v.rows.filter(r => Array.isArray(r) && Number(r[2]) > 0), n = Number(v.tried) || 0, all = v.all && Number(v.all.gain);
    return "<h4>Other swaps on this boss</h4>" + (rows.length ? "<div class='swl'>" + rows.map(([s, i, d]) => "<div class='swr'>" + U.itemLink(i, items, 40) + "<small>" + U.esc(SLOT[s] || s) + "</small><b class='up'>+" + Number(d).toFixed(1) + "</b><button type='button' class='ghost' data-swap='" + U.esc(s) + ":" + Number(i) + "'>Wear</button></div>").join("") + "</div>" +
        (all > 0 ? "<p>All of them together: <b class='up'>+" + all.toFixed(1) + "</b> DPS.</p>" : "")
      : "<p class='muted'>No other swap is worth making here: of the " + n + " items tried, none gains " + Number(S.rule) + " DPS or more.</p>") +
      "<p class='muted'>The Arms Best in slot kit (its " + (v.kit === "mt" ? "boss + adds" : "one boss") + " kit, " + U.fmt(v.base) + " DPS here) on this boss's own fight at night, with each of " + n + " allowed items in turn: every one that carries a condition, and every one within 6 DPS of the kit's own piece. " + Number(S.fights).toLocaleString("en-US") + " fights each, twice, " + U.esc(S.made || "") + ". Each swap is measured alone, from the kit; differences under " + Number(v.noise) + " DPS are luck.</p>";
  }
  // The Arms plan in the Quick plan: the sim's own pull and order (guide.json arms.rotation) and, where the top Arms logs were read for
  // this boss (strategy.json <boss>.arms), their opener and what they do with their cooldowns. Those lines then leave the logs block,
  // so nothing is said twice. No logs for a boss: the pull and the order alone, nothing made up.
  const ARMS_PLAN = /^(Open with|Recklessness|Mighty Rage Potion|Goblin Sapper Charge|Sweeping Strikes)/;
  const armsLines = st => st && st.arms && Array.isArray(st.arms.max_dps) ? st.arms.max_dps.filter(x => x && typeof x.text === "string") : [];
  function armsPlan(g, b, st, f) {
    const R = (g.arms || {}).rotation; if (!R || !Array.isArray(R.pull) || !Array.isArray(R.st)) return "";
    const md = armsLines(st), open = md.find(x => /^Open with/.test(x.text)), cds = md.filter(x => ARMS_PLAN.test(x.text) && x !== open), order = f.mode === "mt" && Array.isArray(R.mt) ? R.mt : R.st;
    const li = x => "<li>" + U.esc(x.text) + " <small class='muted'>" + U.esc(x.from || "") + "</small></li>";
    return "<h4>Your pull as Arms</h4><ul class='tl'>" + R.pull.map(p => "<li>" + U.esc(p[1]) + (p[2] ? " <small class='muted'>" + (p[2] === "pull" ? "the pull" : U.esc(p[2])) + "</small>" : "") + "</li>").join("") + (open ? li(open) : "") + "</ul>" +
      (cds.length ? "<h4>Your cooldowns as Arms</h4><ul class='tl'>" + cds.map(li).join("") + "</ul>" : "") +
      "<h4>Your order as Arms</h4><ol class='tl'>" + order.map(x => "<li>" + U.esc(x[1]) + "</li>").join("") + "</ol><p class='muted'>" + U.esc(f.note || "") + " The pull and the order are the sim's; the opener and cooldown lines are what the top Arms warriors did on this boss.</p>" +
      "<button type='button' class='ghost' data-gorot='" + U.esc(b.key) + "'>See the whole order for this fight</button>";
  }
  function topLogs(st, spec, planned) {
    if (!st) return "";
    const arms = spec === "arms", A = arms ? st.arms : null, L = st.logs || {}, md = arms ? armsLines(st).filter(x => !planned || !ARMS_PLAN.test(x.text)) : st.max_dps || [], w = st.watch || [], de = st.deaths || [], seen = new Set(), hits = [], quiet = [];
    const killer = n => de.find(d => d.cause === n);
    for (const x of w) { if (seen.has(x.name)) continue; seen.add(x.name);   // one row per ability name
      if (!/no logged damage/.test(x.what || "")) hits.push(x);
      else if (killer(x.name)) hits.push(Object.assign({}, x, { what: "No damage under this name in the logged totals, yet it dealt " + Math.round(100 * killer(x.name).share) + "% of the killing blows on Fury warriors here." }));
      else quiet.push(x.name); }
    const fk = Number(L.fury_kills) || "?", lead = arms ? (A ? "Presses: from the top Arms warriors' " + Number(A.logs.arms_kills) + " kills of this boss (kills of about " + mmss(A.logs.kill_time_median_s) + "), read " + U.esc(A.logs.read || "") + ". " : "No top Arms logs read for this boss yet. ") + "What hits you: from " + fk + " logged Fury warriors, who stand in the same melee spot. What most players did, not a sim."
      : "From the " + (L.top_n || "?") + " best of " + (L.fury_kills || "?") + " logged Fury warriors on this boss" + (L.kill_time_median_s ? ", kills of about " + mmss(L.kill_time_median_s) : "") + ". What most of them do, not a sim.";
    return "<p class='muted'>" + lead + "</p>" +
      (md.length ? "<h4>For the most damage" + (arms ? " as Arms" : "") + "</h4><ul class='tl'>" + md.map(x => "<li>" + U.esc(x.text) + " <small class='muted'>" + U.esc(x.from || "") + "</small></li>").join("") + "</ul>" : "") +
      (hits.length ? "<h4>What hits you</h4><ul class='tl'>" + hits.slice(0, 8).map(x => "<li><b>" + U.esc(x.name) + "</b>" + (x.first_s != null ? " <small>first at " + mmss(x.first_s) + (x.gap_s ? ", every " + Math.round(x.gap_s) + " s" : "") + "</small>" : "") +
        "<br>" + U.esc(x.what || "") + (x.do && !/^not clear/.test(x.do) ? "<br><b>Do:</b> " + U.esc(x.do) : "") + "</li>").join("") + "</ul>" : "") +
      (quiet.length ? "<p class='muted'>Also cast, with no logged damage on Fury warriors: " + quiet.map(U.esc).join(", ") + ".</p>" : "") +
      (de.length ? "<h4>What kills Fury warriors here</h4><p>" + de.slice(0, 4).map(x => U.esc(x.cause) + " " + Math.round(100 * x.share) + "%").join(", ") + ".</p>" : "") +
      (st.cb1 && !arms ? "<h4>ChaseBoss plan</h4><p class='muted'>These calls on your screen in the fight: copy, then type /cboss import in game and paste.</p><textarea class='cbplan' readonly rows='3'>" + U.esc(st.cb1) + "</textarea><button type='button' class='ghost' data-copy>Copy for ChaseBoss</button>" : "");
  }
  // the raid kit's best changes on this boss under its own conditions (guide.json cond_kits): by day and at night, only where
  // the climb gained 3 DPS or more; night matters only for Spirit of Eskhandar's 3-piece crit, which doubles.
  // The row for the time of day picked in the Conditions bar is marked; a boss the sim has not done says so (cond.js)
  function condKits(g, items, b, night) {
    const tod = night === false ? "Day" : "Night", row = (t, lab) => { const x = C.at(g, "boss:" + b.key, t), v = x.v; return "<li" + (t === tod ? " class='on' aria-current='true'" : "") + "><b>" + lab + ":</b> " +
      (x.state === "kit" ? U.esc(C.stepWords(items, v)) + ". " + U.fmt(v.dps) + " DPS, " + U.fmt(v.gain) + " more than the raid kit." : x.state === "same" ? "simmed, the raid kit as it is." : "not simmed yet.") + "</li>"; };
    return "<h4>Raid kit changes for this boss</h4><p class='muted'>From the raid best-in-slot kit, simmed on this fight with its enemy type and zone. Night is the server's clock; it doubles Spirit of Eskhandar's 3-piece crit.</p><ul class='qs ckr'>" + row("Day", "By day") + row("Night", "At night") + "</ul>";
  }
  // what the boss drops (data/loot.json): best for you first, on the gear on screen. m.loot = [{ id, pct, slot, d, own }], d null = no number for this spec
  function lootList(items, m, b) {
    const l = m.loot || []; if (!l.length) return b.trash ? "<p class='muted'>No drops recorded for this trash.</p>" : "<p class='muted'>No drops recorded for this boss yet.</p>";
    const pc = v => typeof v === "number" ? (v < 10 ? Math.round(v * 10) / 10 : Math.round(v)) + "%" : "<span class='muted' title='Seen on this boss, but not in enough logs to give a chance'>chance not known</span>", num = x => typeof x.d === "number";
    const row = x => "<div class='swr lt'>" + U.itemLink(x.id, items, 40) + "<small>" + [U.esc(SLOT[x.slot] || ""), pc(x.pct)].filter(Boolean).join(", ") + (x.own ? "<i class='up'>you own it</i>" : "") + "</small>" + (x.worn ? "<b class='gold'>in the kit</b><span></span>" : num(x) ? sgn(x.d) + "<button type='button' class='ghost' data-swap='" + U.esc(x.slot) + ":" + x.id + "'>Wear</button>" : "") + "</div>";
    const good = l.filter(num).sort((x, y) => y.d - x.d), rest = l.filter(x => !num(x));
    return (good.length ? "<p class='muted'>The number is DPS against the piece now in that slot (" + U.esc(m.who || "your gear") + "), one swap at a time.</p><div class='swl'>" + good.map(row).join("") + "</div>" : "") +
      (rest.length ? "<details class='more'" + (good.length ? "" : " open") + "><summary>" + (good.length ? "Other drops" : "All drops") + ": " + rest.length + "</summary><div class='swl'>" + rest.map(row).join("") + "</div></details>" : "");
  }
  function guide(g, items, key, mine) {
    const b = typeof key === "string" ? find(g, key) : null; if (!b) return "<p class='lead'>Pick a boss.</p>";
    const raid = g.fights.find(r => r.bosses.includes(b)).raid, f = R.forBoss(b), m = mine || {}, type = (b.types || []).join(", ") || "Mixed", nm = b.name.replace(/ \(.*/, ""), fury = !m.spec || m.spec === "fury", specName = { arms: "Arms", prot: "Protection" }[m.spec] || "Fury";
    const intro = "<p>" + U.esc(nm) + (b.trash ? " is pack fighting: Whirlwind and Cleave do the work." : " is " + (f.mode === "mt" ? "a fight with " + b.n + " enemies at once." : (b.n || 1) > 1 ? "one boss with adds that come and go." : "one target from start to finish.")) + " " + (b.dont_die.length ? "The thing most likely to kill you: " + U.esc(((b.abilities || []).find(a => b.dont_die[0].includes(a.name)) || { name: b.dont_die[0].split(/[:,;.]/)[0] }).name) + "." : "") + "</p><div class='facts'>" +
      fact("Kill time", b.trash ? "40 s a pack" : "about " + U.mmss(b.kill_s)) + fact("Enemy type", U.esc(type)) + fact("Enemies", b.trash ? "a pack" : (b.n || 1) > 1 ? b.steady ? b.n + " all fight" : "1 + " + (b.n - 1) + " adds" : "1") + (fury ? fact("Death Wish", f.dwPull ? "In the pull" : "Hold it") : "") + (b.spear_bonus ? fact("Spearing Strike", "Double damage") : "") + (m.danger ? fact("Danger", { high: "High", medium: "Medium", low: "Low" }[m.danger.tier] + ": " + m.danger.deaths + "% of Fury warriors died") : "") + "</div>";
    const plan = m.spec === "arms" ? armsPlan(g, b, m.strat, f) : "";
    const quick = "<ul class='qs'>" + b.dont_die.slice(0, 3).map(x => "<li>" + rich(x, b.abilities) + "</li>").join("") + (fury ? "<li>" + U.ic("spell_shadow_deathpact", 22, "") + " " + U.esc(f.dw) + "</li>" : "") + "</ul>" + (fury ? (b.trash ? "" : "<h4>Your cooldowns</h4>" + timeline(g, b)) + "<button type='button' class='ghost' data-gorot='" + U.esc(b.key) + "'>See the pull and order for this fight</button>" : m.spec === "arms" ? plan || "<p class='muted'>The Arms pull and order are on the Rotation tab.</p>" : "<p class='muted'>The cooldown plan and the pull order for this fight are written for Fury so far.</p>");
    const times = (b.timings || []).filter(x => !/log|top kills/i.test(x));
    const mech = b.mechanics.length || times.length ? "<ul class='qs'>" + b.mechanics.map(x => "<li>" + rich(x, b.abilities) + "</li>").join("") + "</ul>" + (times.length ? "<h4>When things happen</h4><ul class='qs'>" + times.map(x => "<li>" + late(x, b) + "</li>").join("") + "</ul>" + (times.some(x => late(x, b).includes("class='late'")) ? "<p class='muted'>Struck-out times come after the usual kill at " + U.mmss(b.kill_s) + ". You only see them if the kill is slower.</p>" : "") : "") : "";
    const mineBox = "<div class='mine' aria-live='polite'>" + (m.dps ? "<div class='big'><b>" + U.fmt(m.dps) + "</b><small>DPS on " + U.esc(m.who || "your gear") + "</small></div>" : "") + "<button type='button' class='prime' data-simboss" + (m.busy ? " disabled" : "") + ">" + (m.busy ? "Working..." : m.dps ? "Run it again" : "Sim my gear on this boss") + "</button></div>";
    const gear = !fury && m.tank ? "<p class='muted'>The tank kits were simmed ahead of time on one boss, not boss by boss. Our sim plays Arms and Fury: pick one at the top to sim this fight.</p>" :
      !fury ? "<p>Your " + specName + " gear on this boss, in our sim, with its enemy type and zone.</p>" + mineBox + (m.spec === "arms" && armsWeapons(g, items, b.key) ? armsWeapons(g, items, b.key) + (armsSwaps(g, items, b.key) || "<p class='muted'>Other swaps boss by boss are worked out for Fury so far. Swap a piece on the Gear tab and sim it here.</p>") : "<p class='muted'>Gear swaps boss by boss are worked out for Fury so far. Swap a piece on the Gear tab and sim it here.</p>") :
      "<p>Every number here is your own gear on this boss, in our sim.</p><div class='mine' aria-live='polite'>" + (m.tank ? "<p class='muted'>Our sim plays Arms and Fury. Pick one at the top to sim this boss.</p>" : (m.dps ? "<div class='big'><b>" + U.fmt(m.dps) + "</b><small>DPS on " + U.esc(m.who || "your gear") + "</small></div>" : "") + "<button type='button' class='prime' data-simboss" + (m.busy ? " disabled" : "") + ">" + (m.busy ? "Working..." : m.dps ? "Run it again" : "Sim my gear on this boss") + "</button>") + "</div>" +
      condKits(g, items, b, m.night) + (b.swaps.length ? "<h4>Items to try on this boss</h4><div class='swl'>" + b.swaps.map(s => ({ s, v: (m.gains || {})[s.slot + ":" + s.to] })).sort((x, y) => val(y.v) - val(x.v)).map(({ s, v }) => { const it = items[String(s.to)] || {}, low = v && v.d < -Math.max(1, v.e || 0), note = low ? it.set ? "only with the whole set" : "worse on your gear" : "";
        return "<div class='swr" + (low ? " low" : "") + "'>" + U.itemLink(s.to, items, 40) + "<small>" + U.esc(SLOT[s.slot] || s.slot) + (note ? "<i>" + note + "</i>" : "") + "</small>" + (v === undefined ? "<small class='muted'>not worked out yet</small>" : v === "worn" ? "<small class='up'>you wear it</small>" : sg(v)) + "<button type='button' class='ghost' data-swap='" + s.slot + ":" + s.to + "'>" + (low ? "Try it" : "Wear") + "</button></div>"; }).join("") + "</div>" + (m.gains && m.gains.all ? "<p>All of them together: " + sg(m.gains.all) + (b.swaps.some(s => (items[String(s.to)] || {}).set && ((m.gains || {})[s.slot + ":" + s.to] || {}).d < -2) ? ". Set pieces can lose alone and still win together." : ".") + "</p>" : "") : "<p class='muted'>No swap beats the normal raid kit here.</p>") + (m.danger && m.danger.rate > 0 && !m.tank ? "<button type='button' class='ghost' data-survgo='" + U.esc(b.key) + "'>Gear that keeps you alive here</button>" : "") + "<button type='button' class='ghost' data-wear='" + U.esc(b.key) + "'>Wear our best kit for this boss</button>" +
      "<textarea class='csset' readonly hidden>" + U.esc(csSet(b.name.replace(/ \(.*/, ""), b.kit)) + "</textarea><button type='button' class='ghost' data-copy>Copy for ChaseScore</button>" + (b.n > 1 && !b.steady && !b.trash ? "<p class='muted'>Adds in the sim come at even times and live about 10 seconds. A real pull is messier.</p>" : "");
    // ChaseScore set: paste into /cs sets, then /cs wear <name> out of combat. 17 rows in wowsims slot order.
    const S = [["intro", "Introduction", intro], ["quick", "Quick plan", quick], ["logs", "From the top logs", topLogs(m.strat, m.spec === "prot" ? "fury" : m.spec, !!plan)], ["mech", "Mechanics and strategy", mech], ["loot", "Loot", m.loot ? lootList(items, m, b) : ""], ["gear", "Your gear here", gear], ["video", "Video", U.yt(b.video, nm + " guide")]].filter(x => x[2]);
    return "<article class='bg'><div class='bgm'><header class='bgt'><div><small>" + U.esc(raid) + "</small><h2>" + U.esc(nm) + "</h2><small>" + specName + " Warrior boss guide</small></div>" + U.ic(bossIcon(b), 96, "") + "</header>" + S.map(([id, t, h]) => sec(id, id === "intro" ? "" : nm, t, h)).join("") + "</div><nav class='bgn' aria-label='On this page'>" + S.map(([id, t]) => "<button type='button' data-gsec='" + id + "'>" + t + "</button>").join("") + "</nav></article>";
  }
  const spaced = s => String(s).replace(/([a-z])([A-Z])/g, "$1 $2");
  // swaps by enemy type, with what each gives on the gear on screen; gains = { "mob:id": {d, e} | "worn" }
  function typeChips(g, items, plan, gains, busy) {
    const by = {}; for (const p of plan || []) (by[p.label] = by[p.label] || []).push(p); const all = Object.entries(by); if (!all.length) return "";
    return "<h3>Swap for the enemy</h3><p class='muted'>What each swap gives your gear on that kind of enemy.</p><div class='chips'>" + all.map(([l, ps]) => "<div class='chip'><b>" + U.esc(spaced(l)) + "</b>" + ps.map(p => { const v = p.same ? "worn" : (gains || {})[p.mob + ":" + p.swap.to]; return "<div class='tsw'>" + U.itemLink(p.swap.to, items, 34) + (v === undefined ? "<small class='muted'>?</small>" : v === "worn" ? "<small class='up'>worn</small>" : sg(v)) + "</div>"; }).join("") + "</div>").join("") + "</div><button type='button' class='ghost' data-types" + (busy ? " disabled" : "") + ">Work them out on my gear</button>";
  }
  const about = g => "<div class='mh'><b>How the numbers were made</b><button type='button' class='x' data-close aria-label='Close'>&times;</button></div><div class='mb'><ul><li>" + U.esc(g.meta.sim) +
    ", " + U.esc(g.meta.faction) + ".</li><li>Boss: " + U.esc(g.meta.fights.st) + ".</li><li>Adds: " + U.esc(g.meta.fights.mt) + ".</li><li>Kits and rankings are whole-kit sims. &asymp; marks an estimate after you swap something: press Simulate for the real number.</li><li>Gains beside consumables, buffs, enemy types and bosses: 5,000 fights each, made ahead of time for our kits, or in your browser for yours.</li>" +
    "<li>Prices: " + U.esc(g.meta.prices) + "</li><li>Videos belong to their YouTube creators.</li></ul></div>";
  const SL = ["head", "neck", "shoulder", "back", "chest", "wrist", "hands", "waist", "legs", "feet", "finger1", "finger2", "trinket1", "trinket2", "mh", "oh", "ranged"];
  function csSet(name, kit) { return JSON.stringify({ name, gear: { items: SL.map(s => { const [id, e] = (kit || {})[s] || [0, 0]; return id ? (e ? { id, enchant: e } : { id }) : null; }) } }); }
  const api = { csSet, topLogs, strip, guide, timeline, typeChips, about, find, bossIcon };
  if (node) module.exports = api; else root.ViewFights = api;
})(typeof window !== "undefined" ? window : globalThis);
