// Talent trees in the ForeverDiff calculator's shape: icon grid on the tree art, rank badges, unspent talents greyed.
(function (root) {
  "use strict";
  const node = typeof module !== "undefined" && module.exports;
  const U = node ? require("./ui.js") : root.GuideUI, Sp = node ? require("./spec.js") : root.GuideSpec;
  const bgOf = tr => /^https:\/\/wow\.zamimg\.com\//.test(tr.bg || "") ? " style=\"background-image:url('" + U.esc(tr.bg) + "')\"" : "";
  // one build, from its talent string: Arms (guide.json "arms".meta) and Protection (guide.json "prot")
  function build(g, str, lead) {
    const pts = Sp.points(g, str);
    return lead + "<div class='trees'>" + g.talent_tree.map((tr, i) => "<div class='tree'" + bgOf(tr) + "><h3>" + U.esc(tr.name) + " <b>" + pts[i].reduce((a, x) => a + x, 0) + "</b></h3><div class='tgrid'>" +
      tr.talents.map((x, j) => { const p = pts[i][j]; return "<span class='tal" + (p ? "" : " off") + "' role='img' aria-label='" + U.esc(x.name + " " + p + "/" + x.max) + "'" + U.tip("spell:" + x.spell) + " style='grid-row:" + (x.row + 1) + ";grid-column:" + (x.col + 1) + "'>" + U.ic(x.icon, 36, x.name) + "<b>" + p + "/" + x.max + "</b></span>"; }).join("") +
      "</div></div>").join("") + "</div><p class='tstr'><code>" + U.esc(str) + "</code></p>";
  }
  function render(g, which, spec) {
    spec = Sp.of(spec);
    if (spec === "arms") { const m = (U.own(g, "arms") || {}).meta || {}; return m.talents ? build(g, m.talents, "<p class='lead'>" + U.esc(m.talents_note || "The Arms build") + ".</p><p class='muted'>The build the Arms kits were simmed with, and the one Simulate plays while Arms is picked.</p>") : "<p class='muted'>No Arms build yet.</p>"; }
    if (spec === "prot") { const m = U.own(g, "prot") || {}; return m.talents ? build(g, m.talents, "<p class='lead'>" + U.esc(m.talents_note || "The tank build") + "</p>") : "<p class='muted'>No tank build yet.</p>"; }
    which = which === "ibr" ? "ibr" : "spec";
    const t = g.talents.find(x => x.key === (which === "ibr" ? "ibr" : "spear")) || g.talents[0];
    const trees = g.talent_tree.map(tr => {
      const sum = tr.talents.reduce((a, x) => a + x[which], 0);
      const cells = tr.talents.map(x => {
        const p = x[which], diff = which === "spec" && x.spec !== x.ibr;
        const cls = "tal" + (diff ? " diff" : p ? "" : " off");
        return "<span class='" + cls + "' role='img' aria-label='" + U.esc(x.name + " " + p + "/" + x.max) + "'" + U.tip("spell:" + x.spell) + " style='grid-row:" + (x.row + 1) + ";grid-column:" + (x.col + 1) + "'>" +
          U.ic(x.icon, 36, x.name) + "<b>" + p + "/" + x.max + "</b>" + (diff ? "<em>" + (x.spec > x.ibr ? "+1" : "&minus;1") + "</em>" : "") + "</span>";
      }).join("");
      const bg = /^https:\/\/wow\.zamimg\.com\//.test(tr.bg || "") ? " style=\"background-image:url('" + U.esc(tr.bg) + "')\"" : "";
      return "<div class='tree'" + bg + "><h3>" + U.esc(tr.name) + " <b>" + sum + "</b></h3><div class='tgrid'>" + cells + "</div></div>";
    }).join("");
    const gain = t.gain ? "<div class='pills'><span class='pill'>+" + U.fmt(t.gain.st) + " DPS one target</span><span class='pill'>+" + U.fmt(t.gain.mt) +
      " with adds</span><span class='pill gold'>+" + U.fmt(t.gain.giant) + " on Giants and Dragonkin</span></div>" : "";
    return U.tabs("talents", [["spec", "Spearing Strike (recommended)"], ["ibr", "Before the hotfix"]], which) + gain +
      "<div class='trees'>" + trees + "</div><p class='tstr'><code>" + U.esc(t.string) + "</code></p>";
  }
  const api = { render };
  if (node) module.exports = api; else root.ViewTalents = api;
})(typeof window !== "undefined" ? window : globalThis);
