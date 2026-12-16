// Talent trees in the ForeverDiff calculator's shape: icon grid on the tree art, rank badges, unspent talents greyed.
(function (root) {
  "use strict";
  const node = typeof module !== "undefined" && module.exports;
  const U = node ? require("./ui.js") : root.GuideUI;
  function render(g, which) {
    which = which === "ibr" ? "ibr" : "spec";
    const t = g.talents.find(x => x.key === (which === "ibr" ? "ibr" : "spear")) || g.talents[0];
    const trees = g.talent_tree.map(tr => {
      const sum = tr.talents.reduce((a, x) => a + x[which], 0);
      const cells = tr.talents.map(x => {
        const p = x[which], diff = which === "spec" && x.spec !== x.ibr;
        const cls = "tal" + (diff ? " diff" : p ? "" : " off");
        return "<span class='" + cls + "' title='" + U.esc(x.name + " " + p + "/" + x.max) + "' style='grid-row:" + (x.row + 1) + ";grid-column:" + (x.col + 1) + "'>" +
          U.ic(x.icon, 36, x.name) + "<b>" + p + "/" + x.max + "</b>" + (diff ? "<em>" + (x.spec > x.ibr ? "+1" : "&minus;1") + "</em>" : "") + "</span>";
      }).join("");
      const bg = /^https:\/\/wow\.zamimg\.com\//.test(tr.bg || "") ? " style=\"background-image:url('" + U.esc(tr.bg) + "')\"" : "";
      return "<div class='tree'" + bg + "><h3>" + U.esc(tr.name) + " <b>" + sum + "</b></h3><div class='tgrid'>" + cells + "</div></div>";
    }).join("");
    const gain = t.gain ? "<div class='pills'><span class='pill'>+" + U.fmt(t.gain.st) + " DPS one target</span><span class='pill'>+" + U.fmt(t.gain.mt) +
      " with adds</span><span class='pill gold'>+" + U.fmt(t.gain.giant) + " on Giants and Dragonkin</span></div>" : "";
    return U.tabs("talents", [["spec", "Spearing Strike (recommended)"], ["ibr", "Before the hotfix"]], which) + gain +
      "<div class='trees'>" + trees + "</div><p class='tstr'><code>" + U.esc(t.string) + "</code> " +
      "<a target='_blank' rel='noopener' href='https://wowsims.com/forever/warrior/dps/'>Open wowsims</a> &middot; " +
      "<a target='_blank' rel='noopener' href='https://foreverdiff.gg/talent-calc/warrior'>ForeverDiff talent calculator</a></p>" +
      "<details class='more'><summary>Why</summary><ul>" + t.notes.map(n => "<li>" + U.esc(n) + "</li>").join("") + "</ul></details>";
  }
  const api = { render };
  if (node) module.exports = api; else root.ViewTalents = api;
})(typeof window !== "undefined" ? window : globalThis);
