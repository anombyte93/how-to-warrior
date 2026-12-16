// The ranking beside the gear: #1, #2, #3... complete kits by simmed DPS. Each row shows what it wears that #1 does not; one click wears it.
(function (root) {
  "use strict";
  const node = typeof module !== "undefined" && module.exports;
  const U = node ? require("./ui.js") : root.GuideUI, M = node ? require("./model.js") : root.GuideModel, G = node ? require("./view_gear.js") : root.ViewGear;
  const POOLS = [["raid", "Raid"], ["pre", "Pre-raid"], ["soon", "Not on AH yet"]];
  const rows = (g, pool, scen) => U.own(U.own(g.ladder, pool), scen) || [];
  function diff(top, kit) {   // slot-blind: the same two rings in the other order are no change
    const have = new Set(M.SLOTS.map(s => M.id(top, s)));
    return M.SLOTS.map(s => M.id(kit, s)).filter(i => i && !have.has(i));
  }
  const row = (attr, no, big, small, body, on) => "<li><button type='button' class='rk" + (no === 1 ? " first" : "") + "' " + attr + " aria-pressed='" + on + "'><span class='no'>" + no + "</span><span class='rd'><b>" + big + "</b><small>" + small + "</small></span><span class='ri'>" + body + "</span></button></li>";
  // the two tank kits side by side: effective health first, threat second
  function tank(g, cur) {
    return "<h3>Tank kits</h3><ol class='ladder'>" + g.presets.filter(p => p.group === "Tank").sort((a, b) => b.kits.st.ehp - a.kits.st.ehp).map((p, i) =>
      row("data-preset='" + U.esc(p.key) + "'", i + 1, Math.round(p.kits.st.ehp / 1000) + "k", "eff. health", "<span><b>" + U.esc(p.label) + "</b><br>" + Math.round(p.kits.st.tps).toLocaleString("en") + " threat</span>", p.key === cur)).join("") + "</ol>";
  }
  function render(g, items, pool, scen, kit, p) {
    if (p && p.group === "Tank") return tank(g, p.key);
    if (!POOLS.some(x => x[0] === pool)) pool = "raid";
    const rs = rows(g, pool, scen), head = "<h3>Ranking</h3>" + U.tabs("pool", POOLS, pool); if (!rs.length) return head + "<p class='muted'>Not simmed yet.</p>";
    const top = rs[0], g0 = M.cost(top.kit, items).gold;
    return head + "<ol class='ladder'>" + rs.map((r, i) => {
      const ics = diff(top.kit, r.kit).map(x => { const it = items[String(x)] || {}; return "<span class='iw q" + (it.q || 0) + "'" + U.tip("item:" + x) + ">" + U.ic(it.i, 28, it.n || "") + "</span>"; }).join("");
      const g1 = M.cost(r.kit, items).gold;
      return row("data-rank='" + i + "'", i + 1, Math.round(r.dps), i ? "&minus;" + U.fmt(top.dps - r.dps) : "DPS",
        i ? "<span class='ics'>" + ics + "</span>" + (g1 !== g0 ? "<small class='rg'>" + G.gold(g1) + "</small>" : "") : "<span><b>Best</b>" + (g0 ? " <small class='rg'>" + G.gold(g0) + "</small>" : "") + "</span>", M.same(r.kit, kit)); }).join("") + "</ol>" + pairs(g, items, p, scen) + sets(g);
  }
  // two pieces that are better together: both items, the total, and what each does alone, against the kit of that list
  function pairs(g, items, p, scen) {
    const l = ((g.pairs || {})[p && p.key] || {})[scen] || []; if (!l.length) return "";
    return "<h3>Set pairs</h3><div class='setw'>" + l.map(x => { const it = Object.entries(x.items).map(([s, id]) => [s, id, items[String(id)] || {}]);
      return "<div class='sx pr'><span class='ics'>" + it.map(([, id, i]) => "<span class='iw q" + (i.q || 0) + "'" + U.tip("item:" + id) + ">" + U.ic(i.i, 28, i.n || "") + "</span>").join("") + "</span><span><b>" + U.esc(x.name) + " (" + x.n + ")</b><small>" + sgn(x.dps) + " together</small><small>" +
        it.filter(([s]) => x.parts && x.parts[s] !== undefined).map(([s, , i]) => U.esc(i.n || s) + " alone " + sgn(x.parts[s])).join(", ") + "</small>" + (x.text ? "<small>" + U.esc(x.text) + "</small>" : "") + "</span></div>"; }).join("") + "</div>";
  }
  // what each set bonus adds, boss / boss + adds; red means the pieces cost more than the bonus gives
  const sgn = v => "<b class='" + (v > 0.5 ? "up" : v < -0.5 ? "down" : "") + "'>" + (v > 0 ? "+" : v < 0 ? "&minus;" : "") + U.fmt(Math.abs(v)) + "</b>";
  function sets(g) {
    const s = g.set_worth || []; if (!s.length) return "";
    return "<h3>Set bonuses: boss / adds</h3><div class='setw'>" + s.map(x => "<div class='sx'" + U.tip(x.tip) + ">" + U.ic(x.icon, 30, "") + "<span><b>" + U.esc(x.name) + " (" + x.n + ")</b><small>" + sgn(x.st) + " / " + sgn(x.mt) + (x.note ? " " + U.esc(x.note) : "") + "</small></span></div>").join("") + "</div>";
  }
  const api = { render, pairs, sets, diff, rows, POOLS };
  if (node) module.exports = api; else root.ViewRank = api;
})(typeof window !== "undefined" ? window : globalThis);
