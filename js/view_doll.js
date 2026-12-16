// Gear as a character sheet: slot icons around a stats panel (hit gauge, crit, DPS). A slot opens its ranked options.
(function (root) {
  "use strict";
  const node = typeof module !== "undefined" && module.exports;
  const U = node ? require("./ui.js") : root.GuideUI, C = node ? require("./custom.js") : root.GuideCustom;
  const LEFT = ["head", "neck", "shoulder", "back", "chest", "wrist"], RIGHT = ["hands", "waist", "legs", "feet", "finger1", "finger2", "trinket1", "trinket2"],
    BOTTOM = ["mh", "oh", "ranged"];
  const LABEL = { head: "Head", neck: "Neck", shoulder: "Shoulders", back: "Back", chest: "Chest", wrist: "Wrists", hands: "Hands", waist: "Waist",
    legs: "Legs", feet: "Feet", finger1: "Ring", finger2: "Ring", trinket1: "Trinket", trinket2: "Trinket", mh: "Main hand", oh: "Off hand", ranged: "Ranged" };
  const ALT_SLOT = { finger2: "finger1", trinket2: "trinket1" };
  const tierKit = (g, tier, scen) => (U.own(U.own(g.gear.tiers, tier), scen) || {}).kit || null;
  function upsFor(g, items, tier, scen, imp) {
    if (!imp || !imp.ok || !tierKit(g, tier, scen)) return [];
    return C.upgrades(imp.kit, g, items, tier, scen);
  }
  function slotBtn(g, items, kit, slot, ups) {
    const [id, en] = kit[slot] || [0, 0], it = items[String(id)] || {};
    const ei = en ? U.own(g.enchant_icon, it.t + "|" + en) : null, up = ups.find(u => u.slot === slot && u.gain > 0);
    return "<button type='button' class='slot q" + (it.q || 0) + "' data-slot='" + slot + "' aria-label='" + U.esc(LABEL[slot] + ": " + (it.n || "empty")) + "'>" +
      U.ic(it.i, 44, it.n || "") + (ei ? "<span class='ench'>" + U.ic(ei, 18) + "</span>" : "") + (up ? "<span class='up'>+" + U.fmt(up.gain) + "</span>" : "") +
      "<span class='tx'><span class='sl'>" + LABEL[slot] + "</span><span class='nm'>" + U.esc(it.n || "empty") + "</span></span></button>";
  }
  function render(g, items, tier, scen, imp) {
    const mine = imp && imp.ok, t = U.own(U.own(g.gear.tiers, tier), scen);
    const kit = mine ? imp.kit : (t ? t.kit : {}), ups = upsFor(g, items, tier, scen, imp);
    const st = C.kitStats(kit, items, g.sets), hit = Math.min(12, st.hitPct);
    const mid = "<div class='mid'><div class='stat'><small>" + (mine ? "Your hit from gear" : "Hit from gear") + "</small><b>" + st.hitPct + "%</b>" +
      "<div class='gauge'><i style='width:" + (hit / 12 * 100).toFixed(1) + "%' class='" + (C.yellowCapped(st.hitPct) ? "ok" : "low") + "'></i>" +
      "<span class='cap' style='left:66.7%' title='8%: specials stop missing'></span></div><small class='muted'>8% caps Bloodthirst and Whirlwind</small></div>" +
      "<div class='stat'><small>Crit from gear</small><b>" + st.critPct + "%</b></div>" +
      (t ? "<div class='stat'><small>" + (mine ? "This tier sims" : "Sims") + "</small><b>" + U.fmt(t.dps) + "</b><small class='muted'>DPS</small></div>" : "") +
      (st.setBonuses.length ? "<div class='stat'><small>Sets</small><span>" + U.esc(st.setBonuses.join(", ")) + "</span></div>" : "") +
      (mine && ups.length ? "<div class='stat'><small>Upgrades waiting</small><b class='up2'>" + ups.filter(u => u.gain > 0).length + "</b></div>" : "") + "</div>";
    return "<div class='doll'><div class='col'>" + LEFT.map(s => slotBtn(g, items, kit, s, ups)).join("") + "</div>" + mid +
      "<div class='col'>" + RIGHT.map(s => slotBtn(g, items, kit, s, ups)).join("") + "</div><div class='bottom'>" +
      BOTTOM.map(s => slotBtn(g, items, kit, s, ups)).join("") + "</div></div>";
  }
  function popover(g, items, tier, scen, imp, slot) {
    if (!Object.prototype.hasOwnProperty.call(LABEL, slot)) return "";
    const alts = (U.own(U.own(U.own(g.gear.alts, tier), scen), ALT_SLOT[slot] || slot) || []).slice(0, 6);
    const top = Math.max(0.1, ...alts.map(a => a.gain));
    const rows = alts.map(a => "<li>" + U.itemLink(a.id, items, 30) + "<span class='bar'><i style='width:" + Math.max(0, Math.round(a.gain / top * 100)) +
      "%'></i></span><span class='num'>" + (a.gain >= 0 ? "+" : "") + U.fmt(a.gain) + "</span></li>").join("");
    const kit = imp && imp.ok ? imp.kit : ((U.own(U.own(g.gear.tiers, tier), scen) || {}).kit || {});
    const it = items[String((kit[slot] || [0])[0])] || {}, ench = (U.own(g.enchants, String(it.t)) || []).filter(e => e.dmg)[0];
    const ups = upsFor(g, items, tier, scen, imp), ui = ups.findIndex(u => u.slot === slot);
    const up = ui >= 0 ? "<div class='upg'>" + U.itemLink(ups[ui].to, items, 36) + (ups[ui].gain != null ? " <b class='up2'>+" + U.fmt(ups[ui].gain) + "</b>" : "") +
      " <button type='button' data-try='" + ui + "'>Try it in wowsims</button></div>" : "";
    return "<div class='pop' role='dialog' aria-label='" + U.esc(LABEL[slot]) + " options'><div class='poph'><b>" + U.esc(LABEL[slot]) +
      "</b><button type='button' class='x' data-close aria-label='Close'>&times;</button></div>" + up +
      (rows ? "<ol class='alts'>" + rows + "</ol><small class='muted'>DPS against the base kit, one swap at a time</small>" : "<p class='muted'>No ranked options for this slot.</p>") +
      (ench ? "<div class='en'>" + U.ic(U.own(g.enchant_icon, it.t + "|" + ench.id), 30, ench.name) + "<span><b>" + U.esc(ench.name) + "</b><small class='muted'>" + U.esc(ench.source) + "</small></span></div>" : "") +
      "</div>";
  }
  const api = { render, popover, LABEL };
  if (node) module.exports = api; else root.ViewDoll = api;
})(typeof window !== "undefined" ? window : globalThis);
