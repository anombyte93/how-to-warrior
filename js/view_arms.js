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
      "</tbody></table><p class='muted'>" + U.esc(a.versus_note || "") + "</p>";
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
  function rank(g, items, scen, kit) {
    const a = g && U.own(g, "arms"), sc = scen === "mt" ? "mt" : "st", ws = a && U.own(a.weapons || {}, sc) || []; if (!ws.length) return "<h3>Two-handers</h3><p class='muted'>Not simmed yet.</p>";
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
      "<p class='muted'>The practice tool, the fight-by-fight pulls and the quiz are written for Fury so far.</p>";
  }
  function render(g, items) {
    const a = g && U.own(g, "arms");
    if (!a || !a.meta) return "<h2>Arms</h2><p class='muted'>Arms kits are not simmed yet.</p>";
    return "<h2>Arms next to Fury, Phase 1 raid best in slot</h2><p class='lead'>" + U.esc(a.meta.lead || "") + "</p>" +
      "<h3>Arms next to Fury</h3>" + versus(a) + (a.study && a.study.note ? "<p class='muted'>" + U.esc(a.study.note) + "</p>" : "") + "<h3>The Arms kits</h3>" + kits(a, items) +
      "<h3>Two-handers, best first</h3><p class='muted'>" + U.esc(a.weapons_note || "") + "</p>" + weapons(a, items) + (a.temerabor ? "<p class='muted'>" + U.esc(a.temerabor) + "</p>" : "") +
      "<div class='gcs'>" + label(a.meta) + "</div>";
  }
  const api = { render, rank, rotation };
  if (node) module.exports = api; else root.ViewArms = api;
})(typeof window !== "undefined" ? window : globalThis);
