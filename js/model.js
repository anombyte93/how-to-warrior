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
  // an Arms kit: the Arms ready-made kit, or your own gear while Arms is picked ("mine@arms")
  const ARMS = "arms_raid", armsKey = (g, key) => /@arms$/.test(String(key || "")) || (g.presets.find(x => x.key === key) || {}).spec === "arms";
  // a two-hander is left out of the Fury lists (items.json "x"); for Arms it is the weapon
  const twoH = it => !!it && /^two-hander/.test(it.x || "");
  // why an item is left out of the lists: the Fury reason (items.json "x"), or for Arms a two-hander the Arms pool does not hold (guide.json "arms".pool2h)
  const leftOut = (g, it, arms, i) => !it ? "" : arms && twoH(it) ? ((U.own(g, "arms") || {}).pool2h || []).includes(Number(i)) ? "" : "a two-hander outside the Arms pool: low item level or quality, or no known source yet"
    : it.x || (arms && Array.isArray(it.sl) && (it.sl.includes("mh") || it.sl.includes("oh")) ? "a one-hander: the Arms kits play a two-hander, and two one-handers sim far lower" : "");
  const table = (g, scen, key) => U.own(U.own(g.gear.swaps || {}, key || "") || {}, scen) || (tankKey(g, key) ? {} : armsKey(g, key) ? U.own(U.own(g.gear.swaps || {}, ARMS) || {}, scen) || {} : U.own(g.gear.gains, scen) || {});   // never Fury DPS for a tank or for Arms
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
  // fit (js/fit.js, optional): the kit's hit is priced on its baked curve for the hit this kit has, not once per piece at the ready-made kit's hit
  // hold (optional): { slot: true } for slots whose swap cannot be estimated (a piece the conditions put there: its number was measured without them)
  function estimate(g, p, scen, kit, items, fit, hold) {
    const exact = simmed(g, scen, kit); if (exact !== null && p.group !== "Tank") return { dps: exact, changed: 0, unknown: 0 };
    const base = kitOf(p, scen); let dps = base.dps, changed = 0, unknown = 0;
    if (p.group === "Tank") { for (const s of SLOTS) if (id(base.kit, s) !== id(kit, s)) changed++; return { dps: base.dps, changed, unknown: changed }; }
    for (const s of SLOTS) {
      if (id(base.kit, s) === id(kit, s)) {
        const a = (base.kit[s] || [0, 0])[1], b = (kit[s] || [0, 0])[1], it = items && items[String(id(kit, s))]; if (a === b || !it) continue;
        changed++; const x = enchDelta(g, scen, it.t, a, b); if (x === null) unknown++; else dps += x; continue;
      }
      changed++; if (hold && hold[s]) { unknown++; continue; } const to = fit && fit.rest(s, id(kit, s)), was = fit && fit.rest(s, id(base.kit, s)), d = fit ? to === null || was === null ? null : to - was : delta(g, scen, s, id(base.kit, s), id(kit, s), p.key); if (d === null) unknown++; else dps += d;
    }
    if (fit) dps += fit.at(kit) - fit.at(base.kit);   // measured from the kit the number came with: the ready-made kit (both 0) or gear of your own
    return { dps: Math.round(dps * 10) / 10, changed, unknown };
  }
  // Buffed character sheet for any kit: the sim's own sheet for one reference kit (g.sheet) moved by the gear difference.
  // The steps are the sim's: Kings +10% to attributes, 2 Attack Power per Strength, 20 Agility per 1% crit, 10 hit rating
  // and 14 crit rating per 1%; off hand 10% easier than main hand (tests compare it with the sim's sheets of other kits).
  const ADD = ["str", "agi", "ap", "hit", "crit", "haste"];
  function gearStats(g, items, kit) {
    const o = { str: 0, agi: 0, sta: 0, ap: 0, hit: 0, crit: 0, haste: 0, exp: 0, arp: 0, hp: 0, arm: 0, res: [0, 0, 0, 0, 0], sets: [] }, n = {};
    const add = s => { o.str += s[0] || 0; o.agi += s[1] || 0; o.sta += s[2] || 0; o.ap += s[14] || 0; o.hit += (s[17] || 0) / 10; o.crit += (s[18] || 0) / 14;
      o.haste += (s[19] || 0) / 10; o.arp += s[20] || 0; o.exp += (s[21] || 0) / 10; o.hp += s[29] || 0; o.arm += s[27] || 0; for (let r = 0; r < 5; r++) o.res[r] += s[32 + r] || 0; };
    for (const s of SLOTS) { const [i, e] = kit[s] || [0, 0], it = items[String(i)]; if (!it) continue; add(it.s || {});
      if (e) add(U.own(g.ench_stats, it.t + "|" + e) || {}); if (it.set) n[it.set] = (n[it.set] || 0) + 1; }
    for (const [sid, c] of Object.entries(n)) { const set = g.sets[sid]; if (!set) continue;
      for (const [k, b] of Object.entries(set.bonuses || {})) if (c >= Number(k)) { for (const a of ADD) o[a] += b[a] || 0; o.sta += b.sta || 0; o.sets.push(set.name + " (" + k + ")"); } }
    return o;
  }
  // physical damage a level-63 boss deals that armour takes away, in %: armour / (armour + 400 + 85 x 63), at most 75% (the sim's own rule)
  // The armour here is the gear's plus 2 per Agility; raid buffs would add the same to every kit.
  const reduce = a => Math.min(75, 100 * a / (a + 5755));
  // spell damage of a school a level-63 boss's resistance roll takes away on average, in %: R / (R + 8 x 63 + 19), at most 75%
  // (EV-0091 in the sim's evidence notes: K = 8L + 19 fits Forever's logs at levels 20 to 60). Tauren have 10 Nature resistance.
  const SCHOOLS = ["Arcane", "Fire", "Frost", "Nature", "Shadow"], resist = r => Math.min(75, 100 * r / (r + 8 * 63 + 19));
  // what wearing item `to` in `slot` does to health and armour, set bonuses included
  // effective health against one boss's mix of damage: health / the share that still lands, each school cut by its own
  // armour or resistance (mix: shares by school from the logs; holy is never cut)
  function fightEh(v, mix) { const land = (mix.physical || 0) * (1 - v.dr / 100) + (mix.holy || 0) + SCHOOLS.reduce((t, s, i) => t + (mix[s.toLowerCase()] || 0) * (1 - resist(v.res[i]) / 100), 0); return v.hp / Math.max(land, 0.05); }
  function tough(g, items, kit, slot, to, mix) {
    const k = copy(kit); k[slot] = [to, (kit[slot] || [0, 0])[1]]; const a = sheet(g, items, kit), b = sheet(g, items, k);
    const pct = (x, y) => Math.round(1000 * (y / x - 1)) / 10, res = [];
    a.res.forEach((r, i) => { const s = b.res[i]; if (s !== r) res.push({ school: SCHOOLS[i], from: r, to: s, cut: Math.round((resist(s) - resist(r)) * 10) / 10, eh: pct(a.hp / (1 - resist(r) / 100), b.hp / (1 - resist(s) / 100)) }); });
    return { hp: Math.round(b.hp - a.hp), armor: Math.round(b.armor - a.armor), dr: Math.round((b.dr - a.dr) * 10) / 10, eh: Math.round(ehp(b) - ehp(a)),
      ehPct: pct(ehp(a), ehp(b)), res, hpFrom: Math.round(a.hp), armorFrom: Math.round(a.armor), fight: mix ? pct(fightEh(a, mix), fightEh(b, mix)) : undefined };
  }
  // health against physical hits: health / (1 - armour's share), so armour counts as well as Stamina
  const ehp = v => v.hp / (1 - v.dr / 100);
  // the yardstick the player picks in: the 2-set PvP bonus, +20 Stamina, as health against physical hits on this kit
  const TWO = 20 * 1.1 * 15.75, twoSet = (g, items, kit) => TWO / (1 - sheet(g, items, kit).dr / 100);
  // a swap's worth when you would give up `a.n` DPS for that 2-set's Stamina: DPS plus its share of that
  const worth = (o, a) => o.d === null || Array.isArray(o.d) ? null : Math.round((o.d + (a && a.n ? a.n * (o.eh || 0) / a.ref : 0)) * 10) / 10;
  // the reference: the Fury raid kit's sheet, or with a two-hander in hand the Arms kit's (guide.json "arms".sheet), each the sim's own
  const sheetRef = (g, items, kit) => twoH(items[String(id(kit, "mh"))]) && U.own(U.own(g, "arms") || {}, "sheet") || g.sheet;
  function sheet(g, items, kit) {
    const ref = sheetRef(g, items, kit), r = ref.v, a = gearStats(g, items, ref.kit), b = gearStats(g, items, kit), d = k => b[k] - a[k];
    const v = { str: r.str + 1.1 * d("str"), agi: r.agi + 1.1 * d("agi"), sta: r.sta + 1.1 * d("sta"), hit: r.hit + d("hit"), exp: r.exp + d("exp"), haste: r.haste + d("haste"), arp: r.arp + d("arp"), sets: b.sets };
    v.ap = r.ap + 2 * (v.str - r.str) + d("ap"); v.crit = r.crit + (v.agi - r.agi) / 20 + d("crit"); v.hp = r.hp + 15.75 * (v.sta - r.sta) + d("hp");
    v.hitOh = v.hit + r.hitOh - r.hit; v.armor = b.arm + 2 * v.agi; v.dr = reduce(v.armor); v.res = b.res.map((x, i) => x + (i === 3 ? 10 : 0));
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
  const KIND = [["raid", "Raid"], ["pvp", "PvP rank"], ["exalted", "Exalted"], ["unseen", "Not on AH yet"], ["nosrc", "Source unknown"], ["gone", "Not in game yet"], ["notsim", "Not simmed"]];
  const flags = it => ({ gone: it.k === "unseen", nosrc: it.k === "unknown", raid: it.k === "raid" || it.k === "token" || /rep: The Watchers/.test(it.src || ""), pvp: it.k === "pvp", honor: it.k === "honor", exalted: it.rep === "Exalted", unseen: !!(it.ah && !it.ah.seen) });
  // Every item a warrior can wear in the slot (items.json "sl"), not only the simmed ones (17 Dec). Each option: d = DPS
  // change measured on this kit (how "kit"), or from the general run when the kit has no swap run of its own (an imported
  // kit: how "general"), else null with why. A ready-made kit never borrows another kit's number. Items the sim pool
  // leaves out carry their reason (items.json "x") and are hidden unless hide.notsim is false. Best first; the caller pages it.
  const base = slot => slot.replace(/[12]$/, "");
  const fits = (it, slot) => !!it && Array.isArray(it.sl) && it.sl.includes(base(slot));
  function deltaOf(g, scen, slot, from, to, key) {
    const d = delta(g, scen, slot, from, to, key), own = !!U.own(U.own(g.gear.swaps || {}, key || "") || {}, scen);
    return { d, how: d === null ? null : own || tankKey(g, key) ? "kit" : "general" };   // your own gear as Arms reads the Arms kit's run: "general"
  }
  const clash = (items, kit, slot, i) => { const lc = (items[String(i)] || {}).lc; return !!lc && SLOTS.some(s => s !== slot && (items[String(id(kit, s))] || {}).lc === lc); };
  const matches = (it, query) => !query || it.n.toLowerCase().includes(query.toLowerCase());
  function candidates(items, slot, kit, query) {
    const from = id(kit, slot), other = TWIN[slot] ? id(kit, TWIN[slot]) : 0, out = [];
    for (const n of Object.keys(items)) { const i = Number(n), it = items[n]; if (!fits(it, slot) || (i === other && i !== from) || !matches(it, query)) continue; out.push(i); }
    if (from && !out.includes(from) && items[String(from)]) out.push(from);
    return out;
  }
  // how many items each filter hides here, so the page can say so: {raid: 12, notsim: 431, ...}
  // the item the ready-made kit (preset key) wears in the slot, which no filter hides: swap it out and it stays to swap back
  const presetPick = (g, key, scen, slot) => { const p = key && g.presets.find(x => x.key === key), k = p && U.own(p.kits || {}, scen); return k && k.kit ? id(k.kit, slot) : 0; };
  function hiddenBy(g, items, slot, kit, hide, query, key, scen) {
    const n = {}, from = id(kit, slot), pk = presetPick(g, key, scen || "st", slot);
    for (const i of candidates(items, slot, kit, query)) { if (i === from || i === pk) continue; const it = items[String(i)], f = Object.assign(flags(it), { notsim: !!leftOut(g, it, armsKey(g, key), i) });
      for (const k of Object.keys(f)) if (f[k] && hide && hide[k]) n[k] = (n[k] || 0) + 1; }
    return n;
  }
  // fit (js/fit.js, optional): each number is re-priced for the hit of the kit worn now
  function options(g, items, scen, slot, kit, hide, query, key, alive, fit) {
    const from = id(kit, slot), pk = presetPick(g, key, scen, slot), arms = armsKey(g, key), res = [];
    for (const i of candidates(items, slot, kit, query)) {
      const it = items[String(i)], f = Object.assign(flags(it), { notsim: !!leftOut(g, it, arms, i) }); if (i !== from && i !== pk && Object.keys(f).some(x => f[x] && hide && hide[x])) continue;
      const r = deltaOf(g, scen, slot, from, i, key), fd = fit && typeof r.d === "number" ? fit.delta(kit, slot, i) : null, d = fd === null ? r.d : fd, how = r.how, o = { id: i, d, how }; if (i === pk && i !== from) o.pre = true;
      if (d === null) o.why = leftOut(g, it, arms, i) || (clash(items, kit, slot, i) ? "only one crafted tier piece can be worn at a time, and this kit already wears one" : tankKey(g, key) ? "not in the tank swap run yet" : arms ? "not simmed on the Arms kit yet: wear it and press Simulate" : "in the sim pool, not simmed on this kit yet");
      if (!tankKey(g, key)) Object.assign(o, tough(g, items, kit, slot, i, alive && alive.mix)); res.push(o);
    }
    const v = o => o.d === null ? -1e9 - (leftOut(g, items[String(o.id)], arms, o.id) ? 1e3 : 0) + (items[String(o.id)].l || 0) : Array.isArray(o.d) ? o.d[1] : alive && alive.n ? worth(o, alive) : o.d;
    return res.sort((a, b) => (b.how === "kit") - (a.how === "kit") || v(b) - v(a));
  }
  // Best kit from what you own (ChaseScore's owned list plus what you wear): per slot, the owned item with the best measured
  // change against what is worn now, one slot at a time, never the same item in both rings or trinkets, never two crafted
  // tier pieces. Single-item numbers do not add up exactly (hit cap, sets), so the page asks for a Run after.
  // marks: { itemId: "use" | "keep" | "never" } from the player; "never" items are left out ("keep" = keep it for another fight, still offered)
  function ownedBest(g, items, scen, kit, owned, key, marks) {
    const mk = marks || {}, have = new Set((owned || []).map(Number).concat(SLOTS.map(s => id(kit, s))).filter(i => i && mk[i] !== "never")), out = copy(kit), picks = [], none = [];
    for (const slot of SLOTS) {
      const from = id(kit, slot); let best = null;
      for (const i of have) {
        const it = items[String(i)]; if (i === from || !fits(it, slot)) continue;
        if (TWIN[slot] && id(out, TWIN[slot]) === i) continue; if (clash(items, out, slot, i)) continue;
        const d = delta(g, scen, slot, from, i, key); if (d === null) { if (!none.includes(i)) none.push(i); continue; }
        const v = Array.isArray(d) ? d[1] : d; if (v > 0.5 && (!best || v > best.d)) best = { slot, from, to: i, d: v };
      }
      if (best) { out[slot] = [best.to, (kit[slot] || [0, 0])[1] || 0]; picks.push(best); }
    }
    return { kit: out, picks, none: none.filter(i => !picks.some(p => p.to === i)) };
  }
  // what to get next: per slot, the best item you do not own (in the game, simmed, not PvP rank) and how much it beats what
  // you wear there; slots where you already wear the best come back with gap 0
  function nextUp(g, items, scen, kit, owned, key) {
    const have = new Set((owned || []).map(Number).concat(SLOTS.map(s => id(kit, s)))), out = [];
    for (const slot of SLOTS) {
      const from = id(kit, slot); let best = null;
      for (const n of Object.keys(items)) {
        const i = Number(n), it = items[n]; if (have.has(i) || !fits(it, slot) || leftOut(g, it, armsKey(g, key), i) || it.k === "unseen" || it.k === "pvp") continue;
        if (TWIN[slot] && id(kit, TWIN[slot]) === i) continue; if (clash(items, kit, slot, i)) continue;
        const d = delta(g, scen, slot, from, i, key); if (d === null || Array.isArray(d)) continue;
        if (!best || d > best.d) best = { slot, from, to: i, d };
      }
      out.push(best && best.d > 0.5 ? best : { slot, from, to: 0, d: 0 });
    }
    return out.sort((a, b) => b.d - a.d);
  }
  // the next best piece for a slot of a ready-made kit, from the kit's own run: { id, d } with d = its DPS against the kit's piece, or null.
  // hide: the kinds the kit itself never wears (PvP rank, unseen crafts ...), so the runner-up is one the kit could have had
  function nextBest(g, items, scen, slot, kit, key, hide) {
    const t = U.own(U.own(g.gear.swaps || {}, key || "") || {}, scen); if (!t || tankKey(g, key)) return null; const arms = armsKey(g, key), from = id(kit, slot), other = TWIN[slot] ? id(kit, TWIN[slot]) : 0; let best = null;
    for (const k of Object.keys(t)) { const [s, n] = k.split("|"), i = Number(n), it = items[n], d = t[k]; if (s !== slot || typeof d !== "number" || !it || i === from || i === other || clash(items, kit, slot, i)) continue;
      const f = Object.assign(flags(it), { notsim: !!leftOut(g, it, arms, i) }); if (Object.keys(f).some(x => f[x] && hide && hide[x])) continue; if (!best || d > best.d) best = { id: i, d }; }
    return best;
  }
  // what to change between two setups (per-fight kits): [{slot, from, to}] for every slot that differs
  const swapList = (a, b) => SLOTS.filter(s => id(a, s) !== id(b, s) || ((a || {})[s] || [0, 0])[1] !== ((b || {})[s] || [0, 0])[1]).map(s => ({ slot: s, from: (a || {})[s] || [0, 0], to: (b || {})[s] || [0, 0] }));
  const pack = kit => SLOTS.map(s => { const [a, b] = (kit || {})[s] || [0, 0]; return (a || 0).toString(36) + (b ? "." + b.toString(36) : ""); }).join("-");
  function unpack(str) {
    const p = String(str || "").split("-"); if (p.length !== SLOTS.length || !p.every(x => /^[0-9a-z]{1,6}(\.[0-9a-z]{1,5})?$/.test(x))) return null;
    const k = {}; p.forEach((x, i) => { const [a, b] = x.split("."); k[SLOTS[i]] = [parseInt(a, 36), b ? parseInt(b, 36) : 0]; }); return k;
  }
  const same = (a, b) => SLOTS.every(s => id(a, s) === id(b, s));
  const api = { nextBest, SLOTS, LABEL, TWIN, SCENS, KIND, SCHOOLS, resist, fightEh, id, ownedBest, nextUp, swapList, candidates, hiddenBy, deltaOf, copy, reduce, tough, worth, ehp, twoSet, TWO, preset, kitOf, gain, delta, simmed, enchDelta, estimate, tankKey, armsKey, twoH, leftOut, sheetRef, table, gearStats, sheet, cost, flags, options, pack, unpack, same };
  if (node) module.exports = api; else root.GuideModel = api;
})(typeof window !== "undefined" ? window : globalThis);
