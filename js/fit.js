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
    const arms = M.armsKey(g, key), has = k => !!own(own(g.gear.swaps || {}, k) || {}, scen) && (g.presets || []).some(x => x.key === k);   // an Arms kit with a list of its own reads that; gear of your own played as Arms reads the raid kit's
    const pk = arms ? has(key) ? key : ARMS : key, p = (g.presets || []).find(x => x.key === pk), t = p && own(own(g.gear.swaps || {}, pk) || {}, scen);
    if (!p || p.group === "Tank" || !t) return null;
    const base = M.kitOf(p, scen), ref = base && base.kit; if (!ref) return null;
    const n = (bake.kits || []).indexOf(P.key(ref)), scene = scen === "mt" ? "adds" : "one", run = id => own(bake.runs || {}, n + "|" + scene + "|" + id + (arms ? SIG : "")), b = n < 0 ? null : run("base"); if (!b) return null;
    const hit = kit => M.gearStats(g, items, kit).hit, h0 = hit(ref), pts = [[h0, 0]];
    for (const r of P.HIT) { const x = run("h:" + r); if (!x) return null; pts.push([h0 + r / 10, x[0] - b[0]]); }
    const cr = P.capRating(h0), cx = cr === null ? null : run("h:" + cr); if (cx) pts.push([h0 + cr / 10, cx[0] - b[0]]);   // the point on the hit cap, where the curve bends
    const cv = curve(pts), at = kit => cv.at(hit(kit)), wear = (kit, slot, i) => { const k = Object.assign({}, kit); k[slot] = [i, (kit[slot] || [0, 0])[1]]; return k; };
    // A ring or trinket has a row for each of the two slots, each against that slot's own ready-made piece. Where only the twin
    // slot's row exists (the item sits in the twin slot of the ready-made kit, or was never run here), that row is moved over by
    // how much the two ready-made pieces differ, hit aside: the middle value of that difference over the items that have both rows.
    const D = {}, raw = (slot, i) => { const v = own(t, slot + "|" + i); return typeof v === "number" ? v - at(wear(ref, slot, i)) : null; };
    for (const [a, b] of [["finger1", "finger2"], ["trinket1", "trinket2"]]) { const ds = [];
      for (const k of Object.keys(t)) { const [s, n] = k.split("|"), i = Number(n); if (s !== a || i === M.id(ref, a) || i === M.id(ref, b)) continue; const x = raw(a, i), y = raw(b, i); if (x !== null && y !== null) ds.push(x - y); }
      ds.sort((x, y) => x - y); D[a] = ds.length ? ds[ds.length >> 1] : 0; D[b] = -D[a]; }
    // the part of an item's number that is not its hit, against the ready-made piece of that slot; null = the item has no number
    const memo = new Map(), rest = (slot, i) => { const k = slot + "|" + i; if (!memo.has(k)) memo.set(k, rest0(slot, i)); return memo.get(k); };   // asked thousands of times by a search
    function rest0(slot, i) { if (i === M.id(ref, slot)) return 0; const v = raw(slot, i); if (v !== null) return v; const tw = M.TWIN[slot]; if (!tw) return null; if (i === M.id(ref, tw)) return D[slot]; const w = raw(tw, i); return w === null ? null : w + D[slot]; }
    // DPS for wearing `to` in the slot of the kit you wear
    function delta(kit, slot, to) { const fr = M.id(kit, slot); if (fr === to) return 0; const a = rest(slot, fr), b2 = rest(slot, to); return a === null || b2 === null ? null : r1(b2 - a + at(wear(kit, slot, to)) - at(kit)); }
    // the whole kit against the ready-made one (pieces with no number are left out)
    function total(kit) { let d = 0; for (const s of M.SLOTS) { const x = rest(s, M.id(kit, s)); if (x !== null) d += x; } return r1(d + at(kit)); }
    return { curveAt: h => cv.at(h), key: pk, scen, ref, h0, hit, at, rest, delta, total };
  }
  // What a slot may wear in a search: every item with a number in the kit's table that the filters do not hide (hide: the picker's
  // { pvp, exalted, unseen, ... }), that is not ruled out (never: a Set of ids) and, given an owned Set, that you own.
  function pool(g, items, f, hide, never, owned) {
    const t = M.table(g, f.scen, f.key), arms = M.armsKey(g, f.key), by = {};
    for (const k of Object.keys(t)) { const [s, n] = k.split("|"), i = Number(n), it = items[n]; if (!it || typeof t[k] !== "number" || never && never.has(i) || owned && !owned.has(i)) continue;
      const fl = Object.assign(M.flags(it), { notsim: !!M.leftOut(g, it, arms, i) }); if (Object.keys(fl).some(x => fl[x] && hide && hide[x])) continue;
      for (const sl of [s, M.TWIN[s]]) if (sl) (by[sl] = by[sl] || new Set()).add(i); }
    // the ready-made kit's own pieces have no row (every row is measured against them): they are a choice like any other
    for (const s of M.SLOTS) { const i = M.id(f.ref, s), it = items[String(i)]; if (!i || !it || never && never.has(i) || owned && !owned.has(i)) continue;
      const fl = M.flags(it); if (Object.keys(fl).some(x => fl[x] && hide && hide[x])) continue; for (const sl of [s, M.TWIN[s]]) if (sl) (by[sl] = by[sl] || new Set()).add(i); }
    return s => [...(by[s] || [])];
  }
  // The best whole kits by the fitted numbers, best first, at most n, no two the same. A kit's number is the sum of its pieces'
  // "rest" plus the curve at its total hit, so the search walks the slots keeping, for every hit total, the best sum so far:
  // exact for that sum, where one slot at a time is not (it cannot trade a hit piece here for one there). Rings, trinkets and the
  // two hands are picked as pairs (never the same item twice, a two-hander alone); a limited kind (items.json "lc") is worn once;
  // a worn piece with no number stays. Each kit found is the best one for its hit total.
  function best(f, items, kit, pool, n, never) {
    const it = i => items[String(i)] || {}, hi = i => Math.round((it(i).s || {})[17] || 0), lc = i => it(i).lc || 0, PAIRS = [["finger1", "finger2"], ["trinket1", "trinket2"], ["mh", "oh"]];
    const cand = s => { const w = M.id(kit, s); if (f.rest(s, w) === null) return null; const out = [];
      const ps = pool(s), ids = never && never.has(w) && ps.length ? ps : [w, ...ps];   // the worn piece stays a choice unless it is ruled out and the slot has another
      for (const i of new Set(ids)) { const r = f.rest(s, i); if (r !== null) out.push({ mv: [[s, i]], r, h: hi(i), lcs: lc(i) ? [lc(i)] : [] }); } return out; };
    const lean = os => { const m = new Map(); for (const o of os) { const k = o.h + "|" + o.lcs.join(","), x = m.get(k); if (!x || o.r > x.r) m.set(k, o); } return [...m.values()]; };   // per hit and limited kind, the best
    const fixed = [], groups = [], paired = new Set(PAIRS.flat());
    for (const s of M.SLOTS) if (!paired.has(s)) { const c = cand(s); if (c) groups.push(lean(c)); else fixed.push(s); }
    for (const [a, b] of PAIRS) { const ca = cand(a), cb = cand(b); if (!ca) fixed.push(a); if (!cb) fixed.push(b);
      if (ca && cb) { const os = [], top2 = c => { const m = new Map(); for (const o of c.slice().sort((x, y) => y.r - x.r)) { const k = o.h + "|" + o.lcs.join(","), l = m.get(k) || []; if (l.length < 2) { l.push(o); m.set(k, l); } } return [...m.values()].flat(); };   // two a kind, so a pair never runs out
        for (const x of top2(ca)) for (const y of top2(cb)) { const i = x.mv[0][1], j = y.mv[0][1]; if (i && i === j) continue; if (a === "mh" && M.twoH(it(i)) && j) continue; if (x.lcs[0] && x.lcs[0] === y.lcs[0]) continue;
          os.push({ mv: [x.mv[0], y.mv[0]], r: x.r + y.r, h: x.h + y.h, lcs: x.lcs.concat(y.lcs).sort() }); } groups.push(lean(os)); }
      else if (ca || cb) { const keep = M.id(kit, ca ? b : a); groups.push(lean((ca || cb).filter(o => !o.mv[0][1] || o.mv[0][1] !== keep))); } }
    let st = new Map([["0|", { r: 0, h: 0, lcs: fixed.map(s => lc(M.id(kit, s))).filter(Boolean).sort(), mv: [] }]]);
    for (const os of groups) { const nx = new Map(); for (const a of st.values()) for (const o of os) { if (o.lcs.some(x => a.lcs.includes(x))) continue;
        const lcs = o.lcs.length ? a.lcs.concat(o.lcs).sort() : a.lcs, h = a.h + o.h, k = h + "|" + lcs.join(","), x = nx.get(k), r = a.r + o.r; if (!x || r > x.r) nx.set(k, { r, h, lcs, mv: a.mv.concat(o.mv) }); }
      st = nx; }
    const seen = new Set(), out = [];
    for (const a of st.values()) { const k = Object.assign({}, kit); for (const [s, i] of a.mv) k[s] = [i, (kit[s] || [0, 0])[1]]; const key = M.pack(k); if (seen.has(key)) continue; seen.add(key); out.push({ kit: k, est: total(f, k) }); }
    return out.sort((x, y) => y.est - x.est).slice(0, n || 6);
  }
  const total = (f, k) => f.total(k);
  // What to change to get from the kit worn to a found kit: [[slot, item]]. The two rings (and the two trinkets) are a pair: a piece
  // that only changes hand is no move, and a new piece is listed against the hand whose piece left.
  function moves(kit, to) {
    const out = [], twin = new Set(Object.keys(M.TWIN));
    for (const s of M.SLOTS) { if (twin.has(s)) continue; if (M.id(to, s) !== M.id(kit, s)) out.push([s, M.id(to, s)]); }
    for (const [a, b] of [["finger1", "finger2"], ["trinket1", "trinket2"]]) { const was = [M.id(kit, a), M.id(kit, b)], now = [M.id(to, a), M.id(to, b)], left = [a, b].filter((s, i) => !now.includes(was[i])), came = now.filter(i => !was.includes(i));
      came.forEach((i, n) => out.push([left[n] || a, i])); }
    return out.sort((x, y) => M.SLOTS.indexOf(x[0]) - M.SLOTS.indexOf(y[0]));
  }
  const api = { curve, from, pool, best, moves };
  if (node) module.exports = api; else root.GuideFit = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
