// The worn kit: presets, one-click swaps, the DPS estimate, prices, and the compact kit string kept in the URL. No DOM.
(function (root) {
  "use strict";
  const node = typeof module !== "undefined" && module.exports;
  const U = node ? require("./ui.js") : root.GuideUI;
  const SLOTS = ["head", "neck", "shoulder", "back", "chest", "wrist", "hands", "waist", "legs", "feet",
    "finger1", "finger2", "trinket1", "trinket2", "mh", "oh", "ranged"];
  const LABEL = { head: "Head", neck: "Neck", shoulder: "Shoulders", back: "Back", chest: "Chest", wrist: "Wrists", hands: "Hands", waist: "Waist",
    legs: "Legs", feet: "Feet", finger1: "Ring", finger2: "Ring", trinket1: "Trinket", trinket2: "Trinket", mh: "Main hand", oh: "Off hand", ranged: "Ranged" };
  const TWIN = { finger1: "finger2", finger2: "finger1", trinket1: "trinket2", trinket2: "trinket1" };
  const SCENS = [["st", "Boss"], ["mt", "Boss + adds"]];
  const id = (kit, s) => ((kit || {})[s] || [0, 0])[0];
  const copy = k => JSON.parse(JSON.stringify(k || {}));
  const preset = (g, key) => g.presets.find(p => p.key === key) || g.presets.find(p => p.key === "phase1") || g.presets[0];
  const kitOf = (p, scen) => U.own(p.kits, scen) || p.kits.st;
  // DPS per item, each simmed alone on the chosen preset's own kit (its worn items are 0); an imported kit has no such run
  // and reads the general one. A slot's own value wins: a ring in the other finger replaces a different ring.
  const tankKey = (g, key) => { const p = g.presets.find(x => x.key === key); return !!p && p.group === "Tank"; };
  const table = (g, scen, key) => U.own(U.own(g.gear.swaps || {}, key || "") || {}, scen) || (tankKey(g, key) ? {} : U.own(g.gear.gains, scen) || {});   // never Fury DPS for a tank
  function gain(g, scen, slot, iid, key) {
    const t = table(g, scen, key), v = U.own(t, slot + "|" + iid), w = TWIN[slot] ? U.own(t, TWIN[slot] + "|" + iid) : undefined;
    return v !== undefined ? v : w !== undefined ? w : null;
  }
  // DPS gained by wearing `to` instead of `from` in that slot (each measured alone on one reference kit); null = not measured
  function delta(g, scen, slot, from, to, key) {
    if (from === to) return 0;
    const a = gain(g, scen, slot, from, key), b = gain(g, scen, slot, to, key);
    if (Array.isArray(a) || Array.isArray(b)) return Array.isArray(a) && Array.isArray(b) ? b.map((x, i) => x - a[i]) : null;   // tank: [threat, effective health]
    return a === null || b === null ? null : Math.round((b - a) * 10) / 10;
  }
  // the kit's own sim result when this exact kit (items and enchants) is a preset or a ranked kit
  function simmed(g, scen, kit) {
    const key = k => SLOTS.map(s => (k[s] || [0, 0]).join(".")).join("-"), want = key(kit);
    for (const p of g.presets) if (p.group !== "Tank" && p.kits[scen] && key(p.kits[scen].kit) === want) return p.kits[scen].dps;
    for (const pool of Object.values(g.ladder)) for (const r of pool[scen] || []) if (key(r.kit) === want) return r.dps;
    return null;
  }
  // DPS of one enchant over another on the same slot type; an empty slot counts as the weakest one simmed
  function enchDelta(g, scen, type, from, to) {
    if (from === to) return 0;
    const f = scen === "mt" ? "gain_mt" : "gain", es = U.own(g.enchants, String(type)) || [], low = Math.min(0, ...es.map(e => e[f] == null ? 0 : e[f]));
    const v = i => { if (!i) return low; const e = es.find(x => x.id === i); return !e || e[f] == null ? null : e[f]; }, a = v(from), b = v(to);
    return a === null || b === null ? null : Math.round((b - a) * 10) / 10;
  }
  function estimate(g, p, scen, kit, items) {
    const exact = simmed(g, scen, kit); if (exact !== null && p.group !== "Tank") return { dps: exact, changed: 0, unknown: 0 };
    const base = kitOf(p, scen); let dps = base.dps, changed = 0, unknown = 0;
    if (p.group === "Tank") { for (const s of SLOTS) if (id(base.kit, s) !== id(kit, s)) changed++; return { dps: base.dps, changed, unknown: changed }; }
    for (const s of SLOTS) {
      if (id(base.kit, s) === id(kit, s)) {
        const a = (base.kit[s] || [0, 0])[1], b = (kit[s] || [0, 0])[1], it = items && items[String(id(kit, s))]; if (a === b || !it) continue;
        changed++; const x = enchDelta(g, scen, it.t, a, b); if (x === null) unknown++; else dps += x; continue;
      }
      changed++; const d = delta(g, scen, s, id(base.kit, s), id(kit, s), p.key); if (d === null) unknown++; else dps += d;
    }
    return { dps: Math.round(dps * 10) / 10, changed, unknown };
  }
  // Buffed character sheet for any kit: the sim's own sheet for one reference kit (g.sheet) moved by the gear difference.
  // The steps are the sim's: Kings +10% to attributes, 2 Attack Power per Strength, 20 Agility per 1% crit, 10 hit rating
  // and 14 crit rating per 1%; off hand 10% easier than main hand (tests compare it with the sim's sheets of other kits).
  const ADD = ["str", "agi", "ap", "hit", "crit", "haste"];
  function gearStats(g, items, kit) {
    const o = { str: 0, agi: 0, sta: 0, ap: 0, hit: 0, crit: 0, haste: 0, exp: 0, arp: 0, hp: 0, arm: 0, sets: [] }, n = {};
    const add = s => { o.str += s[0] || 0; o.agi += s[1] || 0; o.sta += s[2] || 0; o.ap += s[14] || 0; o.hit += (s[17] || 0) / 10; o.crit += (s[18] || 0) / 14;
      o.haste += (s[19] || 0) / 10; o.arp += s[20] || 0; o.exp += (s[21] || 0) / 10; o.hp += s[29] || 0; o.arm += s[27] || 0; };
    for (const s of SLOTS) { const [i, e] = kit[s] || [0, 0], it = items[String(i)]; if (!it) continue; add(it.s || {});
      if (e) add(U.own(g.ench_stats, it.t + "|" + e) || {}); if (it.set) n[it.set] = (n[it.set] || 0) + 1; }
    for (const [sid, c] of Object.entries(n)) { const set = g.sets[sid]; if (!set) continue;
      for (const [k, b] of Object.entries(set.bonuses || {})) if (c >= Number(k)) { for (const a of ADD) o[a] += b[a] || 0; o.sta += b.sta || 0; o.sets.push(set.name + " (" + k + ")"); } }
    return o;
  }
  // physical damage a level-63 boss deals that armour takes away, in %: armour / (armour + 400 + 85 x 63), at most 75% (the sim's own rule)
  // The armour here is the gear's plus 2 per Agility; raid buffs would add the same to every kit.
  const reduce = a => Math.min(75, 100 * a / (a + 5755));
  // what wearing item `to` in `slot` does to health and armour, set bonuses included
  function tough(g, items, kit, slot, to) {
    const k = copy(kit); k[slot] = [to, (kit[slot] || [0, 0])[1]]; const a = sheet(g, items, kit), b = sheet(g, items, k);
    return { hp: Math.round(b.hp - a.hp), armor: Math.round(b.armor - a.armor), dr: Math.round((b.dr - a.dr) * 10) / 10, eh: Math.round(ehp(b) - ehp(a)) };
  }
  // health against physical hits: health / (1 - armour's share), so armour counts as well as Stamina
  const ehp = v => v.hp / (1 - v.dr / 100);
  // the yardstick the player picks in: the 2-set PvP bonus, +20 Stamina, as health against physical hits on this kit
  const TWO = 20 * 1.1 * 15.75, twoSet = (g, items, kit) => TWO / (1 - sheet(g, items, kit).dr / 100);
  // a swap's worth when you would give up `a.n` DPS for that 2-set's Stamina: DPS plus its share of that
  const worth = (o, a) => o.d === null || Array.isArray(o.d) ? null : Math.round((o.d + (a && a.n ? a.n * (o.eh || 0) / a.ref : 0)) * 10) / 10;
  function sheet(g, items, kit) {
    const r = g.sheet.v, a = gearStats(g, items, g.sheet.kit), b = gearStats(g, items, kit), d = k => b[k] - a[k];
    const v = { str: r.str + 1.1 * d("str"), agi: r.agi + 1.1 * d("agi"), sta: r.sta + 1.1 * d("sta"), hit: r.hit + d("hit"), exp: r.exp + d("exp"), haste: r.haste + d("haste"), arp: r.arp + d("arp"), sets: b.sets };
    v.ap = r.ap + 2 * (v.str - r.str) + d("ap"); v.crit = r.crit + (v.agi - r.agi) / 20 + d("crit"); v.hp = r.hp + 15.75 * (v.sta - r.sta) + d("hp");
    v.hitOh = v.hit + r.hitOh - r.hit; v.armor = b.arm + 2 * v.agi; v.dr = reduce(v.armor);
    const miss = h => Math.max(0, r.miss - (h - r.hit)), dodge = e => Math.max(0, r.dodge - (e - r.exp));
    v.critCap = r.critCap + (r.miss - miss(v.hit)) + (r.dodge - dodge(v.exp)); v.over = v.crit - v.critCap;
    return v;
  }
  // gold to get the crafted / auction pieces: the auction price, or the materials when nobody has listed one
  function cost(kit, items) {
    let gold = 0, unseen = [];
    for (const s of SLOTS) { const a = (items[String(id(kit, s))] || {}).ah; if (!a) continue;
      gold += a.ask || a.mats || 0; if (!a.seen) unseen.push(id(kit, s)); }
    return { gold, unseen };
  }
  const KIND = [["raid", "Raid"], ["pvp", "PvP rank"], ["exalted", "Exalted"], ["unseen", "Not on AH yet"]];
  const flags = it => ({ raid: it.k === "raid" || it.k === "token" || /rep: The Watchers/.test(it.src || ""), pvp: it.k === "pvp", honor: it.k === "honor", exalted: it.rep === "Exalted", unseen: !!(it.ah && !it.ah.seen) });
  function options(g, items, scen, slot, kit, hide, query, key, alive) {
    const t = table(g, scen, key), from = id(kit, slot), other = TWIN[slot] ? id(kit, TWIN[slot]) : 0, seen = new Set(), out = [];
    for (const k of Object.keys(t)) {
      const [s, n] = k.split("|"); if (s !== slot && s !== TWIN[slot]) continue;
      const i = Number(n), it = items[n]; if (!it || seen.has(i) || (i === other && i !== from)) continue; seen.add(i);
      const f = flags(it); if (i !== from && Object.keys(f).some(x => f[x] && hide && hide[x])) continue;
      if (query && !it.n.toLowerCase().includes(query.toLowerCase())) continue;
      const o = { id: i, d: delta(g, scen, slot, from, i, key) }; if (!tankKey(g, key)) Object.assign(o, tough(g, items, kit, slot, i)); out.push(o);
    }
    const v = o => o.d === null ? -1e9 : Array.isArray(o.d) ? o.d[1] : alive && alive.n ? worth(o, alive) : o.d;
    return out.sort((a, b) => v(b) - v(a)).slice(0, 40);
  }
  const pack = kit => SLOTS.map(s => { const [a, b] = (kit || {})[s] || [0, 0]; return (a || 0).toString(36) + (b ? "." + b.toString(36) : ""); }).join("-");
  function unpack(str) {
    const p = String(str || "").split("-"); if (p.length !== SLOTS.length || !p.every(x => /^[0-9a-z]{1,6}(\.[0-9a-z]{1,5})?$/.test(x))) return null;
    const k = {}; p.forEach((x, i) => { const [a, b] = x.split("."); k[SLOTS[i]] = [parseInt(a, 36), b ? parseInt(b, 36) : 0]; }); return k;
  }
  const same = (a, b) => SLOTS.every(s => id(a, s) === id(b, s));
  const api = { SLOTS, LABEL, TWIN, SCENS, KIND, id, copy, reduce, tough, worth, ehp, twoSet, TWO, preset, kitOf, gain, delta, simmed, enchDelta, estimate, tankKey, table, gearStats, sheet, cost, flags, options, pack, unpack, same };
  if (node) module.exports = api; else root.GuideModel = api;
})(typeof window !== "undefined" ? window : globalThis);
