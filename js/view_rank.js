// Ranking tab: #1, #2, #3... complete kits by simmed DPS. Each row shows what it wears that #1 does not; one click wears it.
(function (root) {
  "use strict";
  const node = typeof module !== "undefined" && module.exports;
  const U = node ? require("./ui.js") : root.GuideUI, M = node ? require("./model.js") : root.GuideModel, G = node ? require("./view_gear.js") : root.ViewGear;
  const POOLS = [["raid", "With raid drops"], ["pre", "Pre-raid"]];
  const rows = (g, pool, scen) => U.own(U.own(g.ladder, pool), scen) || [];
  function diff(top, kit) {   // slot-blind: the same two rings in the other order are no change
    const have = new Set(M.SLOTS.map(s => M.id(top, s)));
    return M.SLOTS.map(s => M.id(kit, s)).filter(i => i && !have.has(i));
  }
  function render(g, items, pool, scen, kit) {
    if (!POOLS.some(p => p[0] === pool)) pool = "raid";
    const rs = rows(g, pool, scen); if (!rs.length) return U.tabs("pool", POOLS, pool) + "<p class='muted'>Not simmed yet.</p>";
    const top = rs[0], low = rs[rs.length - 1].dps, span = Math.max(1, top.dps - low);
    return U.tabs("pool", POOLS, pool) + "<ol class='ladder'>" + rs.map((r, i) => {
      const d = diff(top.kit, r.kit), c = M.cost(r.kit, items);
      const ics = (i ? d : M.SLOTS.map(s => M.id(r.kit, s)).filter(Boolean)).map(x => { const it = items[String(x)] || {};
        return "<span class='iw q" + (it.q || 0) + "'" + U.tip("item:" + x) + ">" + U.ic(it.i, i ? 40 : 32, it.n || "") + "</span>"; }).join("");
      return "<li><button type='button' class='rk" + (i ? "" : " first") + "' data-rank='" + i + "' aria-pressed='" + M.same(r.kit, kit) + "'><span class='no'>" + (i + 1) + "</span>" +
        "<span class='rd'><b>" + Math.round(r.dps) + "</b><small>" + (i ? "&minus;" + U.fmt(top.dps - r.dps) : "DPS") + "</small></span><span class='ri'>" + (r.tag ? "<span class='tag'>" + U.esc(r.tag) + "</span>" : "") +
        "<span class='ics'>" + (i ? "<em>swap</em>" : "") + ics + "</span><span class='rb'><i style='width:" + (20 + 80 * (r.dps - low) / span).toFixed(0) + "%'></i></span></span>" +
        (c.gold ? "<span class='rg'>" + G.gold(c.gold) + "</span>" : "") + "</button></li>"; }).join("") + "</ol>" + sets(g);
  }
  // what each set bonus adds, boss / boss + adds; red means the pieces cost more than the bonus gives
  const sgn = v => "<b class='" + (v > 0.5 ? "up" : v < -0.5 ? "down" : "") + "'>" + (v > 0 ? "+" : v < 0 ? "&minus;" : "") + U.fmt(Math.abs(v)) + "</b>";
  function sets(g) {
    const s = g.set_worth || []; if (!s.length) return "";
    return "<h4>What a set is worth (boss / with adds)</h4><div class='setw'>" + s.map(x => "<div class='sx'" + U.tip(x.tip) + ">" + U.ic(x.icon, 40, "") + "<span><b>" + U.esc(x.name) + " (" + x.n + ")</b><small>" + sgn(x.st) + " / " + sgn(x.mt) + (x.note ? " " + U.esc(x.note) : "") + "</small></span></div>").join("") + "</div>";
  }
  const api = { render, sets, diff, rows, POOLS };
  if (node) module.exports = api; else root.ViewRank = api;
})(typeof window !== "undefined" ? window : globalThis);
