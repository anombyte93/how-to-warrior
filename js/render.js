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

  function overview(g) {
    const t = g.gear.tiers, sp = (g.talents.find(x => x.key === "spear") || {}).gain || {};
    const tile = (big, small, icon) => "<div class='tile'>" + (icon ? "<img class='ic' width='40' height='40' alt='' src='https://wow.zamimg.com/images/wow/icons/large/" + icon + ".jpg'>" : "") +
      "<b>" + big + "</b><small>" + esc(small) + "</small></div>";
    return "<div class='tiles3'>" + tile(Math.round(t.pre_raid.st.dps) + " DPS", "Pre-raid best in slot", "inv_helmet_03") +
      tile(Math.round(t.phase1.st.dps) + " DPS", "Phase 1 best in slot", "inv_chest_plate16") +
      tile("+" + Math.round(sp.st || 0) + " DPS", "from Spearing Strike (15 Dec hotfix)", "ability_warrior_innerrage") + "</div>" +
      "<p class='lead'>Dual-wield, Berserker Stance, Bloodthirst and Whirlwind. Dip into Battle Stance every 15 s for Spearing Strike.</p>";
  }

  function consumables(g) {
    return "<div class='cons'>" + g.consumables.map(c => "<a class='con' href='" + wh(c.id) + "' target='_blank' rel='noopener' data-wowhead='item=" + Number(c.id) + "&domain=forever'>" +
      icon(c.icon) + "<span>" + esc(c.name) + "</span><small>" + esc(c.what) + "</small></a>").join("") + "</div>" +
      "<p class='muted'>Mighty Rage: drink it in combat whenever it is ready and your rage is 30 or less. Forever has no potion lockout, so that is every 2:00.</p>";
  }

  function r14(g) {
    return "<div class='tiles3'><div class='tile'><b>24,750</b><small>Rank Points for Rank 14</small></div><div class='tile'><b>Week 9-10</b><small>earliest, if capped</small></div>" +
      "<div class='tile'><b>+0 DPS</b><small>Rank 14 gear over the Phase 1 raid kit</small></div></div>" +
      "<details class='more'><summary>Details</summary><ul>" + g.r14.summary.map(x => "<li>" + esc(x) + "</li>").join("") + "</ul><p class='muted'>Reported or datamined, not confirmed by Blizzard.</p></details>";
  }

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
    return "<ul><li>" + esc(g.meta.sim) + ", 20,000 fights per final result, two independent seeds.</li><li>Single target: " + esc(g.meta.fights.st) +
      ".</li><li>Multi-target: " + esc(g.meta.fights.mt) + ".</li><li>Raid fights: " + esc(g.meta.fights.boss) + ". Items: " + esc(g.meta.faction) + ".</li>" +
      "<li>Videos are other creators' YouTube guides, credited on YouTube. Icons and item links load from Wowhead.</li></ul>" +
      "<p class='muted'>Not affiliated with Blizzard, Wowhead or wowsims.</p>";
  }

  const api = { SLOTS, TIERS, SCENS, esc, overview, stats, gear, enchants, consumables, r14, yourGear, method };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.GuideRender = api;
})(typeof window !== "undefined" ? window : globalThis);
