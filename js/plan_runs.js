// Which runs answer which question: every gain, the stat weights, the other guides' picks, enemy types and bosses. Shared by the page and tools/bake.mjs. No DOM.
// A run is { id, kit, opt }; its answer is compared with the run of the same kit and settings with nothing changed.
(function (root) {
  "use strict";
  const node = typeof module !== "undefined" && module.exports;
  const C = node ? require("./sim_core.js") : root.SimCore, S = node ? require("./setup.js") : root.Setup, M = node ? require("./model.js") : root.GuideModel, W = node ? require("./why.js") : root.Why;
  const TOG = ["op", "spear", "rend", "ham"], merge = (o, x) => Object.assign({}, o, x);
  function gains(kit, opt) {
    const set = opt.set, out = [];
    for (const c of S.CONS) { const v = S.cur(set, c.key); for (const id of [0, ...c.opts.map(x => x.id)]) if (id !== v) out.push({ id: "c:" + c.key + ":" + id, kit, opt: merge(opt, { set: S.withCons(set, c.key, id) }) }); }
    for (const b of S.BUFFS) out.push({ id: "b:" + b.key, kit, opt: merge(opt, { set: S.withBuff(set, b.key, !S.buffOn(set, b.key)) }) });
    for (const x of S.DEBUFFS) { if (x.note) continue; const v = S.debOf(set, x.key); for (const k of ["", ...x.opts.map(o => o.key)]) if (k !== v) out.push({ id: "d:" + x.key + ":" + k, kit, opt: merge(opt, { set: S.withDeb(set, x.key, k) }) }); }
    for (const k of opt.spec === "arms" ? ["ham"] : TOG) out.push({ id: "r:" + k, kit, opt: merge(opt, { [k]: opt[k] === false }) });   // the Arms rotation has only the Hamstring switch
    return out;
  }
  const stats = kit => C.STATS.filter(s => s[0] !== "oh" || M.id(kit, "oh"));   // no off hand, no off-hand weight
  const weights = (kit, opt) => stats(kit).map(s => ({ id: "w:" + s[0], kit, opt: merge(opt, { bonus: s[2] }) }));
  // the hit curve: the kit with this much hit rating more or less (10 = 1%), so a list can price hit for the kit you are wearing (fit.js)
  const HIT = [-60, -50, -40, -30, -20, -10, 10, 20, 30];
  // Every baked curve bends at the hit cap (8%: below it a point of hit is worth about 15 DPS, above it 1 to 6). A kit whose own hit
  // is off the cap (h0, in %) gets one more run on the cap itself, or the bend falls somewhere inside a straight piece of its curve.
  const CAP = 8, capRating = h0 => { if (typeof h0 !== "number") return null; const r = Math.round((CAP - h0) * 10); return !r || HIT.includes(r) || r < HIT[0] || r > HIT[HIT.length - 1] ? null : r; };
  const hit = (kit, opt, h0) => { const c = capRating(h0); return (c === null ? HIT : HIT.concat(c)).map(r => { const st = Array(18).fill(0); st[17] = r; return { id: "h:" + r, kit, opt: merge(opt, { bonus: { stats: st } }) }; }); };
  const why = (kit, refs, items) => W.merged(W.diffs(kit, refs, items)).map(d => ({ id: "y:" + d.key, kit: W.wear(kit, d), opt: {}, diff: d }));
  const wearAll = (kit, swaps) => { const k = M.copy(kit); for (const s of swaps) { const tw = M.TWIN[s.slot]; if (M.id(k, s.slot) === s.to || tw && M.id(k, tw) === s.to) continue; k[s.slot] = [s.to, (kit[s.slot] || [0, 0])[1]]; } return k; };
  // each enemy type with its own swaps: your kit against it, then your kit with the swap
  const MOB = new Set(S.MOBS.map(m => m[0]));
  function types(g, kit, opt) {
    const out = [];
    for (const t of g.types) { if (!t.swaps.length) continue; const mob = ["MobType", "CreatureFamily"].map(p => p + t.label).find(x => MOB.has(x)); if (!mob) continue;
      for (const s of t.swaps) { const o = merge(opt || {}, { set: merge({ cons: {}, buffs: {} }, merge((opt || {}).set, { mob })) }), k = wearAll(kit, [s]); out.push({ mob, label: t.label, swap: s, same: M.same(k, kit), base: { id: "t:" + mob, kit, opt: o }, job: { id: "t:" + mob + ":" + s.to, kit: k, opt: o } }); } }
    return out;
  }
  // a boss: each of its swaps alone, then all of them
  const boss = (b, kit, opt) => b.swaps.map(s => ({ id: "s:" + s.slot + ":" + s.to, kit: wearAll(kit, [s]), opt: opt || {} })).concat(b.swaps.length > 1 ? [{ id: "s:all", kit: wearAll(kit, b.swaps), opt: opt || {} }] : []);
  // how many enemies each boss fight has in the sim, and whether they all live to the end
  // and the area types the fight is in ("Haunted", "Cavernous"), as the sim has them
  function enemies(g, sim) { for (const r of g.fights) for (const b of r.bosses) { const f = (sim.bosses || {})[b.key] || {}, t = f.targets || []; b.n = t.length || 1; b.steady = !t.length || t[0].id !== 99999; if (Array.isArray(f.areaTypes)) b.areas = f.areaTypes.map(a => String(a).replace(/^AreaType/, "")); } return g; }
  // one name for a kit, whichever finger a ring is on
  function key(kit) { const k = M.copy(kit); for (const [a, b] of [["finger1", "finger2"], ["trinket1", "trinket2"]]) if (M.id(k, a) > M.id(k, b)) [k[a], k[b]] = [k[b], k[a]]; return M.pack(k); }
  // one item at a time in a slot of the kit worn now: the exact answer for a list. A two-hander takes both hands.
  const slot = (kit, s, ids, opt, items) => ids.map(i => { const k = M.copy(kit); k[s] = [i, (kit[s] || [0, 0])[1]]; if (s === "mh" && M.twoH((items || {})[String(i)])) k.oh = [0, 0]; return { id: "i:" + s + ":" + i, kit: k, opt }; });
  const api = { key, enemies, gains, weights, stats, why, types, boss, wearAll, HIT, hit, CAP, capRating, slot };
  if (node) module.exports = api; else root.PlanRuns = api;
})(typeof window !== "undefined" ? window : globalThis);
