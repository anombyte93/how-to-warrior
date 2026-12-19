// Builds one request for the sim from the kit on screen and the choices beside it, and adds up its answers. No DOM.
(function (root) {
  "use strict";
  const S = typeof module !== "undefined" && module.exports ? require("./setup.js") : root.Setup;
  const DEFAULTS = { scene: "one", secs: 180, race: "Tauren", buffs: "raid", op: true, spear: true, rend: true, ham: true, hs: "smart", set: null, cleave: 25, n: 3000 };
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
    const o = Object.assign({}, DEFAULTS, opt), boss = String(o.scene).startsWith("boss:") ? (sim.bosses || {})[String(o.scene).slice(5)] : null, q = copy(boss ? sim.scenes[boss.targets.length > 1 ? "adds" : "one"] : sim.scenes[o.scene] || sim.scenes.one), p = q.raid.parties[0].players[0];
    // Arms (opt.spec "arms"): wowsims' own Arms rotation from data/sim.json "arms", in place of the template's Fury one. The switches
    // below that change the Fury rotation by name do not exist in it; only the Hamstring filler does.
    const arms = o.spec === "arms" && sim.arms && sim.arms.rotation ? sim.arms : null; if (arms) p.rotation = copy(arms.rotation);
    const rot = p.rotation;
    p.equipment = { items: sim.slots.map(s => { const v = kit[s]; if (!v || !v[0]) return {}; const d = { id: Number(v[0]) }; if (v[1]) d.enchant = Number(v[1]); return d; }) };
    if (S) S.apply(q, o.set, sim.stones, kit);
    p.race = "Race" + o.race; if (talents) p.talentsString = talents;
    if (boss) q.encounter = copy(boss); else q.encounter.duration = Math.min(600, Math.max(20, Number(o.secs) || 180));
    // the Conditions bar, in the sim's own names (they are in the binary): the time of day, and the area unless the fight is a boss's own.
    // Nothing from the bar leaves the fight as data/sim.json has it, which is how the numbers made ahead of time were made.
    if (o.night === true || o.night === false) q.encounter.timeOfDay = o.night ? "AreaTypeNight" : "AreaTypeDay";
    const ar = typeof o.area === "string" && /^[A-Za-z]+(\.[A-Za-z]+)*$/.test(o.area) ? o.area.split(".").map(a => "AreaType" + a) : null;
    if (ar && !boss) { const z = Object.values(sim.bosses || {}).find(b => Array.isArray(b.areaTypes) && b.areaTypes.length === ar.length && ar.every(a => b.areaTypes.includes(a)));
      q.encounter.areaTypes = ar; if (z && z.zoneId) q.encounter.zoneId = z.zoneId; else delete q.encounter.zoneId; }   // a raid's own areas bring its zone; any other mix has no zone we know, so none is sent
    if (o.buffs !== "raid") delete q.raid.buffs.windfuryTotem;
    if (o.buffs === "solo") { q.raid.buffs = {}; q.raid.debuffs = {}; p.buffs = {}; }
    if (!o.ham) drop(rot, "Hamstring Weave ON/OFF");
    if (arms) { if (o.bonus) p.bonusStats = { stats: o.bonus.stats || [], pseudoStats: o.bonus.pseudoStats ? pad(o.bonus.pseudoStats) : [], apiVersion: sim.api || 0 }; return q; }
    if (!o.op) drop(rot, "Overpower Weaving");
    if (!o.spear) off(rot, s => isSwap(s, 1310222));
    if (!o.rend) drop(rot, "Rend Weave ON/OFF");
    // "smart" keeps rage for the next strike and is what the template plays; a number is the plain rule, queue at that much rage
    if (o.hs !== "smart") { for (const x of rot.priorityList) if (isCast(bare(x.action), 11567)) x.action.condition = copy(sim.hsFlat); }
    if (o.hs !== "smart" && Number(o.hs) !== 40) { if (Number(o.hs) > 60) rageAt(rot, 11567, 60, o.hs); rageAt(rot, 11567, 40, o.hs); }
    if (Number(o.cleave) !== 25) rageAt(rot, 20569, 25, o.cleave);
    if (o.bonus) p.bonusStats = { stats: o.bonus.stats || [], pseudoStats: o.bonus.pseudoStats ? pad(o.bonus.pseudoStats) : [], apiVersion: sim.api || 0 };
    return q;
  }
  const PSEUDO = 40, pad = l => l.concat(Array(Math.max(0, PSEUDO - l.length)).fill(0));                        // the sim reads this list by number, so it must be full length
  // stat weights: each stat added alone, big enough to rise above luck; per = how much of it the answer is shown for
  const at = (n, v) => { const a = Array(n + 1).fill(0); a[n] = v; return a; };
  const STATS = [["str", "Strength", { stats: at(0, 40) }, 40, "Strength", 1], ["agi", "Agility", { stats: at(1, 40) }, 40, "Agility", 1], ["ap", "Attack Power", { stats: at(14, 80) }, 80, "Ap", 1], ["hit", "Hit", { stats: at(17, 20) }, 20, "HitRating", 10], ["crit", "Crit", { stats: at(18, 28) }, 28, "CritRating", 14],
    ["haste", "Haste", { stats: at(19, 20) }, 20, "HasteRating", 10], ["exp", "Expertise", { stats: at(21, 20) }, 20, "ExpertiseRating", 10], ["arp", "Armor Penetration", { stats: at(20, 100) }, 100, "ArmorPenetration", 1], ["mh", "Main hand DPS", { pseudoStats: at(0, 5) }, 5, "MeleeDps", 1], ["oh", "Off hand DPS", { pseudoStats: at(1, 5) }, 5, "OffHandDps", 1]];
  // the line Pawn imports: 1 Attack Power = 1; hit, crit, haste and expertise per 1%, because that is what a tooltip shows; the off hand as its difference from the main hand
  function pawn(w, name) {
    if (!w || !(w.ap > 0)) return ""; const ep = k => (w[k] || 0) / w.ap, o = STATS.map(([k, , , , key, per]) => [key, k === "oh" ? (w.oh === undefined ? 0 : ep("oh") - ep("mh")) : Math.max(0, ep(k)) * per]);
    return "( Pawn: v1: \"" + String(name).replace(/["():]/g, "") + "\": Class=Warrior," + o.filter(x => x[1]).map(([k, v]) => k + "=" + v.toFixed(3)).join(",") + " )";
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
  const api = { DEFAULTS, STATS, pawn, request, reduce, combine, verdict };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.SimCore = api;
})(typeof window !== "undefined" ? window : globalThis);
