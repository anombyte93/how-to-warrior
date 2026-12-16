// Customises the guide to an imported kit. Pure functions over guide.json / items.json (no DOM).
// Stat indices are the wowsims ones: 0 Strength, 1 Agility, 14 Attack Power, 17 hit rating (10 = 1%), 18 crit rating (14 = 1%).
(function (root) {
  "use strict";
  const HIT_PER_PCT = 10, CRIT_PER_PCT = 14, YELLOW_CAP = 8;   // 8%: the sim's special-attack miss against a level-63 boss
  const PAIRS = [["finger1", "finger2"], ["trinket1", "trinket2"]];
  const SLOTS = ["head", "neck", "shoulder", "back", "chest", "wrist", "hands", "waist", "legs", "feet",
    "finger1", "finger2", "trinket1", "trinket2", "mh", "oh", "ranged"];

  function kitStats(kit, items, sets) {
    const out = { hitPct: 0, critPct: 0, str: 0, agi: 0, sta: 0, ap: 0, setBonuses: [], unknown: [] };
    const count = {};
    for (const s of SLOTS) {
      const [id] = kit[s] || [0, 0];
      if (!id) continue;
      const it = items[String(id)];
      if (!it) { out.unknown.push(s); continue; }
      const st = it.s || {};
      out.hitPct += (st["17"] || 0) / HIT_PER_PCT; out.critPct += (st["18"] || 0) / CRIT_PER_PCT;
      out.str += st["0"] || 0; out.agi += st["1"] || 0; out.ap += st["14"] || 0; out.sta += st["2"] || 0;
      if (it.set) count[it.set] = (count[it.set] || 0) + 1;
    }
    for (const [sid, n] of Object.entries(count)) {
      const set = sets[sid]; if (!set) continue;
      for (const [k, b] of Object.entries(set.bonuses || {})) {
        if (n < Number(k)) continue;
        out.hitPct += b.hit || 0; out.critPct += b.crit || 0; out.str += b.str || 0; out.agi += b.agi || 0; out.ap += b.ap || 0;
        out.setBonuses.push(set.name + " (" + k + ")");
      }
    }
    out.hitPct = Math.round(out.hitPct * 10) / 10; out.critPct = Math.round(out.critPct * 10) / 10;
    return out;
  }

  const yellowCapped = hitPct => hitPct + 1e-9 >= YELLOW_CAP;

  function gainOf(guide, scen, slot, id) {
    const g = ((guide.gear || {}).gains || {})[scen] || {};
    const v = g[slot + "|" + id];
    return typeof v === "number" ? v : null;
  }

  // Per slot (rings and trinkets as pairs): the tier kit's item where theirs differs. gain is the sims' screen gain of
  // the tier item over theirs on a reference kit (null when either item was never measured).
  function upgrades(kit, guide, items, tier, scen) {
    const target = ((((guide.gear || {}).tiers || {})[tier] || {})[scen] || {}).kit || {};
    const out = [], paired = new Set();
    for (const [a, b] of PAIRS) {
      paired.add(a); paired.add(b);
      const mine = [kit[a], kit[b]].map(v => (v || [0, 0])[0]), want = [target[a], target[b]].map(v => (v || [0, 0])[0]);
      const freeSlots = [a, b].filter((slot, i) => !mine[i] || !want.includes(mine[i]));   // slots holding a non-BiS item
      for (const w of want) {
        if (!w || mine.includes(w)) continue;
        const slot = freeSlots.shift(); if (!slot) break;
        out.push(row(slot, (kit[slot] || [0, 0])[0], w));
      }
    }
    for (const s of SLOTS) {
      if (paired.has(s)) continue;
      const w = (target[s] || [0, 0])[0], m = (kit[s] || [0, 0])[0];
      if (w && w !== m) out.push(row(s, m, w));
    }
    function row(slot, from, to) {
      const gt = gainOf(guide, scen, slot, to), gf = from ? gainOf(guide, scen, slot, from) : 0;
      const known = !!items[String(from)] || !from;
      const gain = gt === null || gf === null || !known ? null : Math.round((gt - gf) * 10) / 10;
      return { slot, from, to, gain };
    }
    // An upgrade list lists upgrades: drop swaps measured at no gain, and unmeasured swaps away from a higher-tier item.
    const RANK = { pre_raid: 0, phase1: 1, absolute: 2 };
    const higher = r => { const f = items[String(r.from)]; return f && f.tier in RANK && RANK[f.tier] > (RANK[tier] ?? 9); };
    return out.filter(r => r.gain === null ? !higher(r) : r.gain > 0).sort((x, y) => (y.gain ?? -1e9) - (x.gain ?? -1e9));
  }

  function enchantGaps(kit, guide, items) {
    const out = [];
    for (const s of SLOTS) {
      const [id, en] = kit[s] || [0, 0];
      const it = items[String(id)]; if (!it) continue;
      const list = (guide.enchants || {})[String(it.t)] || [];
      if (!list.length) continue;
      const best = list[0], mine = list.find(e => e.id === en);
      if (best.id === en) continue;
      const gain = Math.round(((best.gain || 0) - (mine ? mine.gain || 0 : 0)) * 10) / 10;
      if (gain > 0) out.push({ slot: s, have: en, best, gain });
    }
    return out.sort((a, b) => b.gain - a.gain);
  }

  // Spearing Strike sits at Arms position 9 (the talent string's 9th Arms digit).
  function talentAdvice(talents, guide) {
    const spear = (guide.talents || []).find(t => t.key === "spear");
    if (!spear || !talents) return [];
    const arms = String(talents).split("-")[0] || "";
    if (arms[8] === "1") return [];
    const g = spear.gain || {};
    return [{ key: "spear", text: "Take Spearing Strike (one point out of Enrage): since the 15 Dec hotfix it gives 15 rage. The sims: +" +
      g.st + " DPS on one target, +" + g.mt + " on packs, +" + g.giant + " on Giants and Dragonkin. Talent string " + spear.string + "." }];
  }

  const api = { kitStats, yellowCapped, upgrades, enchantGaps, talentAdvice, YELLOW_CAP };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.GuideCustom = api;
})(typeof window !== "undefined" ? window : globalThis);
