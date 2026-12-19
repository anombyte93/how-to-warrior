// Numbers for the kit you are wearing. Every item number on the page was simmed alone on a ready-made kit, so it prices the
// item's hit at that kit's hit: take a hit piece off and nothing else moved. Here each number is split into "its hit" and
// "the rest", and the hit is priced on the kit's baked curve (DPS against total hit, bake.json runs "h:<rating>") at the hit
// of the kit you wear. On the ready-made kit itself every number is the baked one. Still an estimate: only Simulate is exact. No DOM.
(function (root) {
  "use strict";
  const node = typeof module !== "undefined" && module.exports;
  const M = node ? require("./model.js") : root.GuideModel, P = node ? require("./plan_runs.js") : root.PlanRuns;
  const ARMS = "arms_raid", SIG = "|" + JSON.stringify({ t: "arms" }), r1 = v => Math.round(v * 10) / 10, own = (o, k) => o && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined;
  // points [[x, y], ...]: straight between them, the last slope carried on beyond the ends
  function curve(points) {
    const p = points.slice().sort((a, b) => a[0] - b[0]);
    return { at(h) { let i = p.findIndex(x => x[0] >= h); if (i < 0) i = p.length - 1; if (i === 0) i = 1; const [x0, y0] = p[i - 1], [x1, y1] = p[i]; return y0 + (y1 - y0) * (h - x0) / (x1 - x0); } };
  }
  // The fit for a ready-made kit and fight (key: a preset, or imported gear played as Arms), or null when there is nothing to
  // fit with: a tank kit, an imported Fury kit (its numbers are the general run's), or no baked curve. null = today's numbers.
  function from(g, items, bake, key, scen) {
    if (!g || !items || !bake || M.tankKey(g, key)) return null;
    const arms = M.armsKey(g, key), pk = arms ? ARMS : key, p = (g.presets || []).find(x => x.key === pk), t = p && own(own(g.gear.swaps || {}, pk) || {}, scen);
    if (!p || p.group === "Tank" || !t) return null;
    const base = M.kitOf(p, scen), ref = base && base.kit; if (!ref) return null;
    const n = (bake.kits || []).indexOf(P.key(ref)), scene = scen === "mt" ? "adds" : "one", run = id => own(bake.runs || {}, n + "|" + scene + "|" + id + (arms ? SIG : "")), b = n < 0 ? null : run("base"); if (!b) return null;
    const hit = kit => M.gearStats(g, items, kit).hit, h0 = hit(ref), pts = [[h0, 0]];
    for (const r of P.HIT) { const x = run("h:" + r); if (!x) return null; pts.push([h0 + r / 10, x[0] - b[0]]); }
    const cv = curve(pts), at = kit => cv.at(hit(kit)), wear = (kit, slot, i) => { const k = Object.assign({}, kit); k[slot] = [i, (kit[slot] || [0, 0])[1]]; return k; };
    // the part of an item's number that is not its hit; null = the item has no number. A ring or trinket listed under its twin slot
    // only is read as the page reads it today (M.gain): as if measured in this slot, so the ready-made kit shows the baked number.
    function rest(slot, i) { if (i === M.id(ref, slot)) return 0; const v = M.gain(g, scen, slot, i, pk); return typeof v === "number" ? v - at(wear(ref, slot, i)) : null; }
    // DPS for wearing `to` in the slot of the kit you wear
    function delta(kit, slot, to) { const fr = M.id(kit, slot); if (fr === to) return 0; const a = rest(slot, fr), b2 = rest(slot, to); return a === null || b2 === null ? null : r1(b2 - a + at(wear(kit, slot, to)) - at(kit)); }
    // the whole kit against the ready-made one (pieces with no number are left out)
    function total(kit) { let d = 0; for (const s of M.SLOTS) { const x = rest(s, M.id(kit, s)); if (x !== null) d += x; } return r1(d + at(kit)); }
    return { key: pk, scen, ref, h0, hit, at, rest, delta, total };
  }
  const api = { curve, from };
  if (node) module.exports = api; else root.GuideFit = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
