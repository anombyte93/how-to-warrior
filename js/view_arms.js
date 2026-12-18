// The Arms tab: Arms raid kits simmed ahead of time (data/guide.json "arms"), next to Fury on the same terms. Nothing here is run in the
// page: our in-page sim plays Fury only, so every Arms number on this tab comes from guide.json "arms" and from nowhere else.
(function (root) {
  "use strict";
  const node = typeof module !== "undefined" && module.exports;
  const U = node ? require("./ui.js") : root.GuideUI;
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
  function weapons(a, items) {
    return ["st", "mt"].map(sc => { const ws = U.own(a.weapons || {}, sc) || []; if (!ws.length) return "";
      const top = Math.max(...ws.map(w => w.dps)), dw = U.own(a.dual_wield || {}, sc);
      return "<h4>" + FIGHT[sc] + "</h4><table class='armsw'><thead><tr><th>Weapon</th><th>Where from</th><th>DPS</th><th>vs best</th></tr></thead><tbody>" +
        ws.map(w => "<tr><td>" + U.itemLink(w.id, items, 20) + "</td><td><small>" + U.esc(w.src || "") + "</small></td><td>" + U.fmt(w.dps) + "</td><td>" + (w.dps === top ? "Best" : sg(w.dps - top)) + "</td></tr>").join("") +
        (num(dw) ? "<tr><td>Two one-handers instead (Arms talents)</td><td><small>" + U.esc(a.dual_wield_note || "") + "</small></td><td>" + U.fmt(dw) + "</td><td>" + sg(dw - top) + "</td></tr>" : "") +
        "</tbody></table>"; }).join("");
  }
  function render(g, items) {
    const a = g && U.own(g, "arms");
    if (!a || !a.meta) return "<h2>Arms</h2><p class='muted'>Arms kits are not simmed yet.</p>";
    return "<h2>Arms, Phase 1 raid best in slot</h2><p class='lead'>" + U.esc(a.meta.lead || "") + "</p>" +
      "<h3>Arms next to Fury</h3>" + versus(a) + "<h3>The Arms kits</h3>" + kits(a, items) +
      "<h3>Two-handers, best first</h3><p class='muted'>" + U.esc(a.weapons_note || "") + "</p>" + weapons(a, items) +
      "<div class='gcs'>" + label(a.meta) + "</div>";
  }
  const api = { render };
  if (node) module.exports = api; else root.ViewArms = api;
})(typeof window !== "undefined" ? window : globalThis);
