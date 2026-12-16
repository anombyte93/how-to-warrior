// Pure render functions: guide.json + items.json (+ an imported kit) -> HTML strings. No DOM here, so node tests run them.
(function (root) {
  "use strict";
  const SLOTS = ["head", "neck", "shoulder", "back", "chest", "wrist", "hands", "waist", "legs", "feet",
    "finger1", "finger2", "trinket1", "trinket2", "mh", "oh", "ranged"];
  const SLOT_LABEL = { head: "Head", neck: "Neck", shoulder: "Shoulders", back: "Back", chest: "Chest", wrist: "Wrists",
    hands: "Hands", waist: "Waist", legs: "Legs", feet: "Feet", finger1: "Ring", finger2: "Ring", trinket1: "Trinket",
    trinket2: "Trinket", mh: "Main hand", oh: "Off hand", ranged: "Ranged" };
  const TIERS = [["pre_raid", "Pre-raid"], ["phase1", "Phase 1 BiS"], ["absolute", "With Rank 14 and Exalted reps"]];
  const SCENS = [["st", "Single target"], ["mt", "Multi-target"], ["blend", "Both"]];
  const STAT = { "0": "Strength", "1": "Agility", "2": "Stamina", "14": "Attack Power", "21": "Expertise rating" };
  const Q = ["q0", "q1", "q2", "q3", "q4", "q5"];

  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const icon = n => n ? "<img class='ic' loading='lazy' alt='' src='https://wow.zamimg.com/images/wow/icons/medium/" + esc(n) + ".jpg'>" : "<span class='ic'></span>";
  const wh = id => "https://www.wowhead.com/forever/item=" + Number(id);
  function itemLink(id, items) {
    if (!id) return "<span class='muted'>empty</span>";
    const it = items[String(id)];
    if (!it) return icon(null) + "<a href='" + wh(id) + "' target='_blank' rel='noopener'>item " + Number(id) + "</a> <span class='muted'>(not in this guide)</span>";
    return icon(it.i) + "<a class='" + (Q[it.q] || "") + "' href='" + wh(id) + "' target='_blank' rel='noopener' data-wowhead='item=" + Number(id) + "&domain=forever'>" + esc(it.n) + "</a>";
  }
  function statText(st) {
    const o = [];
    for (const [k, v] of Object.entries(st || {})) {
      if (k === "17") o.push((v / 10) + "% hit"); else if (k === "18") o.push((Math.round(v / 1.4) / 10) + "% crit");
      else if (STAT[k]) o.push("+" + v + " " + STAT[k]);
    }
    return o.join(", ");
  }
  const tabs = (group, opts, cur) => "<div class='tabs' role='tablist'>" + opts.map(([k, l]) =>
    "<button type='button' data-opt='" + esc(group) + "' data-val='" + esc(k) + "' aria-pressed='" + (k === cur) + "'>" + esc(l) + "</button>").join("") + "</div>";
  const own = (o, k) => o != null && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined;   // URL values never reach the prototype
  const fmt = n => n == null ? "-" : (Math.round(n * 10) / 10).toFixed(1);
  const mmss = s => Math.floor(s / 60) + ":" + String(Math.round(s % 60)).padStart(2, "0");

  function overview(g) {
    return "<p class='lead'>Fury dual-wields two fast one-handers, lives in Berserker Stance and turns rage into Bloodthirst, Whirlwind and Heroic Strike. " +
      "Since the 15 Dec 2026 hotfix it also dips into Battle Stance every 15 seconds for Spearing Strike, which now gives rage instead of costing it.</p>" +
      "<ul><li>Hit: 8% makes your specials stop missing against bosses. Past that, hit still helps your white swings.</li>" +
      "<li>Strength and Attack Power beat Agility one for one; crit is strong once you are hit capped.</li>" +
      "<li>Death Wish, Recklessness and your potions are planned per fight, below.</li></ul>" +
      "<p class='muted'>Numbers come from " + esc(g.meta.sim) + ", " + esc(g.meta.faction) + " items, Spearing Strike talents.</p>";
  }

  function talents(g, cur) {
    const t = g.talents.find(x => x.key === cur) || g.talents[0];   // find() compares values, so URL text is safe here
    const gain = t.gain ? "<p class='gain'>Against the build without it: +" + fmt(t.gain.st) + " DPS on one target, +" + fmt(t.gain.mt) +
      " with adds, +" + fmt(t.gain.giant) + " on Giants and Dragonkin.</p>" : "";
    return tabs("talents", g.talents.map(x => [x.key, x.label]), t.key) +
      "<p><code class='talent'>" + esc(t.string) + "</code> <a target='_blank' rel='noopener' href='https://wowsims.com/forever/warrior/dps/'>open wowsims</a></p>" +
      gain + "<ul>" + t.notes.map(n => "<li>" + esc(n) + "</li>").join("") + "</ul>";
  }

  function rotation(g, cur) {
    const key = cur === "mt" ? "mt" : "st";
    return tabs("rot", [["st", "One target"], ["mt", "Packs and adds"]], key) +
      "<ol class='prio'>" + g.rotation[key].map(x => "<li>" + esc(x) + "</li>").join("") + "</ol>" +
      "<h3>Cooldowns and potions</h3><ul>" + g.rotation.cooldowns.map(x => "<li>" + esc(x) + "</li>").join("") + "</ul>";
  }

  function stats(g) {
    return "<ul>" + g.stats.notes.map(x => "<li>" + esc(x) + "</li>").join("") + "</ul>";
  }

  function gear(g, items, tier, scen) {
    if (!TIERS.some(x => x[0] === tier)) tier = "phase1";
    if (!SCENS.some(x => x[0] === scen)) scen = "st";
    const tt = own(g.gear.tiers, tier) || {}, t = own(tt, scen);
    if (!t) return tabs("tier", TIERS, tier) + tabs("scen", SCENS, scen) + "<p class='muted'>Not simmed for this choice.</p>";
    const rows = SLOTS.map(s => {
      const [id, en] = t.kit[s] || [0, 0]; const it = items[String(id)] || {};
      return "<tr><td>" + SLOT_LABEL[s] + "</td><td>" + itemLink(id, items) + "</td><td class='muted'>" + esc(statText(it.s)) +
        "</td><td class='src'>" + esc(it.src || "") + "</td></tr>";
    }).join("");
    return tabs("tier", TIERS, tier) + tabs("scen", SCENS, scen) +
      "<p class='gain'>" + fmt(t.dps) + " DPS in the sim (" + (scen === "blend" ? "average of the single-target and multi-target fights" : esc(g.meta.fights[scen])) + ").</p>" +
      "<div class='scroll'><table><thead><tr><th>Slot</th><th>Item</th><th>Stats</th><th>Where from</th></tr></thead><tbody>" + rows + "</tbody></table></div>";
  }

  const ENCH_TYPES = [["1", "Head"], ["2", "Neck"], ["3", "Shoulders"], ["4", "Back"], ["5", "Chest"], ["6", "Wrists"], ["7", "Hands"],
    ["9", "Legs"], ["10", "Feet"], ["13", "Weapons"]];
  function enchants(g) {
    const rows = ENCH_TYPES.filter(([t]) => (g.enchants[t] || []).length).map(([t, label]) => {
      const e = g.enchants[t][0];
      if (!e.dmg) return "<tr><td>" + label + "</td><td colspan='2' class='muted'>No Phase 1 enchant here adds damage (resistance or utility only).</td></tr>";
      const seen = new Set([e.name]), alt = [];
      for (const a of g.enchants[t].slice(1)) { if (seen.has(a.name)) continue; seen.add(a.name); alt.push(a); if (alt.length === 2) break; }
      const gap = a => { const d = (a.gain || 0) - (e.gain || 0); return (d >= 0 ? "+" : "") + fmt(d); };
      return "<tr><td>" + label + "</td><td><b>" + esc(e.name) + "</b><div class='muted'>" + esc(e.source) + "</div></td><td class='muted'>" +
        alt.map(a => esc(a.name) + " (" + gap(a) + ")").join("; ") + "</td></tr>";
    }).join("");
    return "<p class='muted'>Every Phase 1 enchant was simmed in every slot; the next two show how far behind they are (DPS, one target).</p>" +
      "<div class='scroll'><table><thead><tr><th>Slot</th><th>Best</th><th>Next best</th></tr></thead><tbody>" + rows + "</tbody></table></div>";
  }

  function consumables(g) {
    return "<ul class='cons'>" + g.consumables.map(c => "<li>" + icon(c.icon) + "<a href='" + wh(c.id) + "' target='_blank' rel='noopener'>" +
      esc(c.name) + "</a> <span class='muted'>" + esc(c.what) + "</span></li>").join("") + "</ul>" +
      "<p>Potions: one Mighty Rage about 1 s before the pull, one more in combat at 20% or in the big add phase. Never a third.</p>";
  }

  function fights(g, items, raid) {
    const r = g.fights.find(x => x.raid === raid) || g.fights[0];
    const list = (title, xs) => xs && xs.length ? "<h4>" + title + "</h4><ul>" + xs.map(x => "<li>" + esc(x) + "</li>").join("") + "</ul>" : "";
    return tabs("raid", g.fights.map(x => [x.raid, x.raid]), r.raid) + "<div class='cards'>" + r.bosses.map(b =>
      "<article class='card' id='boss-" + esc(b.key) + "'><h3>" + esc(b.name) + "</h3>" +
      "<p class='muted'>" + esc(b.types.join(", ") || "mixed") + (b.trash ? "" : " · kill about " + mmss(b.kill_s)) + "</p>" +
      "<p><b>Death Wish:</b> " + (b.death_wish === 2 ? "two (at the pull and when it is back)" : "one, held for the last 20%") + ".</p>" +
      (b.spear_bonus ? "<p class='gain'>Spearing Strike hits this one for 75% more.</p>" : "") +
      "<p><b>Gear:</b> " + (b.swaps.length ? b.swaps.map(s => SLOT_LABEL[s.slot] + ": " + itemLink(s.to, items)).join("; ") : "the Phase 1 BiS kit, no swap") + "</p>" +
      list("Mechanics", b.mechanics) + list("Don't die", b.dont_die) + list("Timings", b.timings) + "</article>").join("") + "</div>";
  }

  function types(g, items) {
    return "<div class='scroll'><table><thead><tr><th>Against</th><th>Swap in (Phase 1 BiS)</th></tr></thead><tbody>" + g.types.map(t =>
      "<tr><td>" + esc(t.kind) + ": " + esc(t.label) + "</td><td>" + (t.swaps.length ? t.swaps.map(s => itemLink(s.to, items)).join("; ") :
        "<span class='muted'>same as single target</span>") + "</td></tr>").join("") + "</tbody></table></div>";
  }

  function r14(g) { return "<ul>" + g.r14.summary.map(x => "<li>" + esc(x) + "</li>").join("") + "</ul><p class='muted'>Rank details are reported or datamined, not confirmed by Blizzard.</p>"; }

  function yourGear(imp, g, items, C, tier, scen) {
    if (!imp) return "";
    if (!imp.ok) return "<p class='err'>" + esc(imp.why) + "</p>";
    const st = C.kitStats(imp.kit, items, g.sets);
    const hasKit = !!own(own(g.gear.tiers, tier), scen);
    const ups = hasKit ? C.upgrades(imp.kit, g, items, tier, scen) : [], gaps = C.enchantGaps(imp.kit, g, items), adv = C.talentAdvice(imp.talents, g);
    const capped = C.yellowCapped(st.hitPct);
    return (imp.note ? "<p class='warn'>" + esc(imp.note) + "</p>" : "") +
      "<p><b>Hit from gear:</b> " + st.hitPct + "% " + (capped ? "<span class='gain'>(specials capped)</span>" : "<span class='warn'>(" + (8 - st.hitPct).toFixed(1) + "% short of the 8% cap)</span>") +
      " · <b>Crit from gear:</b> " + st.critPct + "%" + (st.setBonuses.length ? " · <b>Sets:</b> " + esc(st.setBonuses.join(", ")) : "") + "</p>" +
      (adv.length ? "<p class='gain'>" + esc(adv[0].text) + "</p>" : "") +
      "<h3>Your upgrades toward " + esc((TIERS.find(t => t[0] === tier) || [, tier])[1]) + "</h3>" +
      (ups.length ? "<div class='scroll'><table><thead><tr><th>Slot</th><th>You have</th><th>Upgrade</th><th class='num'>About</th><th></th></tr></thead><tbody>" +
        ups.map((u, i) => "<tr><td>" + SLOT_LABEL[u.slot] + "</td><td>" + itemLink(u.from, items) + "</td><td>" + itemLink(u.to, items) +
          "</td><td class='num'>" + (u.gain == null ? "<span class='muted'>?</span>" : (u.gain >= 0 ? "+" : "") + fmt(u.gain)) +
          "</td><td><button type='button' data-try='" + i + "'>Try it in wowsims</button></td></tr>").join("") + "</tbody></table></div>" +
        "<p class='muted'>\"About\" is the gain measured on a reference kit; your own number can differ. Try it in wowsims opens your own setup with that one swap.</p>"
        : hasKit ? "<p class='gain'>Nothing in this tier beats what you wear.</p>" : "<p class='muted'>Not simmed for this choice yet; pick Single target.</p>") +
      (gaps.length ? "<h3>Enchants</h3><ul>" + gaps.map(x => "<li>" + SLOT_LABEL[x.slot] + ": " + esc(x.best.name) + " (+" + fmt(x.gain) + " DPS)</li>").join("") + "</ul>" : "");
  }

  function method(g) {
    return "<p>Every number on this page is a <a href='https://wowsims.com/forever/warrior/dps/' target='_blank' rel='noopener'>wowsims</a> simulation (" +
      esc(g.meta.sim) + "), 20,000 fights per final result on two independent seeds. Fights: " + esc(g.meta.fights.st) + "; " + esc(g.meta.fights.mt) +
      "; " + esc(g.meta.fights.boss) + ". Boss notes are written from those logs and the encounter journal. Items: " + esc(g.meta.faction) + ".</p>" +
      "<p class='muted'>Not affiliated with Blizzard, Wowhead or wowsims. Item links and icons load from Wowhead.</p>";
  }

  const api = { SLOTS, TIERS, SCENS, esc, overview, talents, rotation, stats, gear, enchants, consumables, fights, types, r14, yourGear, method };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.GuideRender = api;
})(typeof window !== "undefined" ? window : globalThis);
