// Builds one request for the sim from the kit on screen and the choices beside it, and adds up its answers. No DOM.
(function (root) {
  "use strict";
  const DEFAULTS = { scene: "one", secs: 180, race: "Tauren", buffs: "raid", op: true, spear: true, rend: true, ham: true, hs: 40, cleave: 25, n: 2000 };
  const OFF = { const: { val: "false" } }, copy = x => JSON.parse(JSON.stringify(x));
  const bare = a => { const b = Object.assign({}, a); delete b.condition; return JSON.stringify(b); };
  const isSwap = (s, id) => s.includes("strictSequence") && s.includes('"spellId":' + id + "}");
  const isCast = (s, id) => s.startsWith('{"castSpell":{"spellId":{"spellId":' + id + (s.includes('"tag"') ? "," : "}"));
  function off(rot, test) { for (const x of rot.priorityList) if (test(bare(x.action))) x.action.condition = OFF; }
  // take an ability's switch out of the list, so the stance rules stop waiting for it
  const drop = (rot, name) => { rot.priorityList = rot.priorityList.filter(x => (x.action.groupReference || {}).groupName !== name); };
  // the number a rule compares your rage with
  function rageAt(rot, spell, from, to) {
    for (const x of rot.priorityList) if (isCast(bare(x.action), spell) && x.action.condition)
      x.action.condition = JSON.parse(JSON.stringify(x.action.condition), (k, v) => v && v.cmp && v.cmp.lhs && v.cmp.lhs.currentRage && v.cmp.rhs.const.val === String(from) ? { cmp: Object.assign({}, v.cmp, { rhs: { const: { val: String(to) } } }) } : v);
  }
  function request(sim, kit, opt, talents) {
    const o = Object.assign({}, DEFAULTS, opt), q = copy(sim.scenes[o.scene] || sim.scenes.one), p = q.raid.parties[0].players[0], rot = p.rotation;
    p.equipment = { items: sim.slots.map(s => { const v = kit[s]; if (!v || !v[0]) return {}; const d = { id: Number(v[0]) }; if (v[1]) d.enchant = Number(v[1]); return d; }) };
    p.consumables.mhImbueId = kit.mh ? sim.stones[String(kit.mh[0])] || 0 : 0; p.consumables.ohImbueId = kit.oh ? sim.stones[String(kit.oh[0])] || 0 : 0;
    p.race = "Race" + o.race; if (talents) p.talentsString = talents;
    q.encounter.duration = Math.min(600, Math.max(20, Number(o.secs) || 180));
    if (o.buffs !== "raid") delete q.raid.buffs.windfuryTotem;
    if (o.buffs === "solo") { q.raid.buffs = {}; q.raid.debuffs = {}; p.buffs = {}; }
    if (!o.op) drop(rot, "Overpower Weaving");
    if (!o.spear) off(rot, s => isSwap(s, 1310222));
    if (!o.rend) drop(rot, "Rend Weave ON/OFF");
    if (!o.ham) drop(rot, "Hamstring Weave ON/OFF");
    if (Number(o.hs) !== 40) { if (Number(o.hs) > 60) rageAt(rot, 11567, 60, o.hs); rageAt(rot, 11567, 40, o.hs); }
    if (Number(o.cleave) !== 25) rageAt(rot, 20569, 25, o.cleave);
    return q;
  }
  // the parts of one answer the page shows
  function reduce(res, n) {
    const err = res.error || res.errorResult; if (err) return { error: typeof err === "string" ? err : err.message || "The sim stopped" };
    const u = res.raidMetrics.parties[0].players[0], by = {};
    for (const a of u.actions || []) { const d = a.targets.reduce((s, t) => s + (t.damage || 0), 0); if (!d) continue;
      const id = a.id.spellId || a.id.itemId || a.id.otherId, k = (a.id.otherId ? a.id.otherId + ":" + (a.id.tag || 0) : (a.id.itemId ? "item:" : "spell:") + id), c = a.targets.reduce((s, t) => s + (t.casts || 0), 0), r = by[k] || (by[k] = { dmg: 0, casts: 0 }); r.dmg += d; r.casts += c; }
    return { n, avg: u.dps.avg, sd: u.dps.stdev, by };
  }
  function combine(parts) {
    let n = 0, m = 0, sq = 0; const by = {};
    for (const p of parts) { n += p.n; m += p.n * p.avg; sq += p.n * (p.sd * p.sd + p.avg * p.avg); for (const [k, v] of Object.entries(p.by)) { const r = by[k] || (by[k] = { dmg: 0, casts: 0 }); r.dmg += v.dmg; r.casts += v.casts; } }
    const avg = n ? m / n : 0, sd = n ? Math.sqrt(Math.max(0, sq / n - avg * avg)) : 0;
    for (const v of Object.values(by)) { v.dmg /= n || 1; v.casts /= n || 1; }
    return { n, avg, sd, se: n ? sd / Math.sqrt(n) : 0, by };
  }
  // is b really better than a, or is it luck? Two standard errors of the difference
  function verdict(a, b) { const d = b.avg - a.avg, e = 2 * Math.sqrt(a.se * a.se + b.se * b.se); return { d, e, tie: Math.abs(d) <= Math.max(e, 1) }; }
  const api = { DEFAULTS, request, reduce, combine, verdict };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.SimCore = api;
})(typeof window !== "undefined" ? window : globalThis);
