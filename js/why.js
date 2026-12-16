// Where our pre-raid list differs from two other guides, and what the sim says about each difference. No DOM.
(function (root) {
  "use strict";
  const node = typeof module !== "undefined" && module.exports;
  const M = node ? require("./model.js") : root.GuideModel;
  const PAIRS = [["finger1", "finger2"], ["trinket1", "trinket2"]];
  // one entry per difference: { ref, slots, ours: [ids], theirs: [ids] }; rings and trinkets count as pairs, set pieces move together
  function diffs(kit, refs, items) {
    const out = [];
    for (const r of refs.lists) {
      const done = new Set(), id = s => M.id(kit, s), top = s => (r.kit[s] || [])[0];
      for (const group of r.together || []) { if (group.some(s => id(s) !== top(s))) out.push({ ref: r.key, slots: group.filter(s => top(s)), ours: group.map(id), theirs: group.map(top) }); group.forEach(s => done.add(s)); }
      for (const p of PAIRS) { const theirs = p.flatMap(s => r.kit[s] || []), mine = p.map(id); p.forEach(s => done.add(s));
        for (const s of p) if (id(s) && !theirs.includes(id(s))) { const to = theirs.find(x => !mine.includes(x) && !out.some(o => o.ref === r.key && o.theirs.includes(x))); if (to) out.push({ ref: r.key, slots: [s], ours: [id(s)], theirs: [to] }); } }
      for (const s of M.SLOTS) { if (done.has(s) || !top(s) || id(s) === top(s)) continue; if (s === "oh" && r.kit.oh.includes(id(s))) continue; out.push({ ref: r.key, slots: [s], ours: [id(s)], theirs: [top(s)] }); }
    }
    return out.filter(d => d.theirs.every(i => items[String(i)]));
  }
  // the same change asked for by both guides is one difference with two names
  function merged(list) { const m = {}; for (const d of list) { const k = d.slots.join("+") + ">" + d.theirs.join("+"); if (m[k]) m[k].refs.push(d.ref); else m[k] = { key: k, refs: [d.ref], slots: d.slots, ours: d.ours, theirs: d.theirs }; } return Object.values(m); }
  const wear = (kit, d) => { const k = M.copy(kit); d.slots.forEach((s, i) => { k[s] = [d.theirs[i], (kit[s] || [0, 0])[1]]; }); return k; };
  const NAMES = [[0, "Strength", 1], [1, "Agility", 1], [14, "Attack Power", 1], [17, "% hit", 10], [18, "% crit", 14], [19, "% haste", 10], [21, "% expertise", 10], [20, "armor penetration", 1]];
  // what ours has over theirs and the other way round, read from the item stats
  function stats(d, items) {
    const sum = (ids, k) => ids.reduce((a, i) => a + Number(((items[String(i)] || {}).s || {})[k] || 0), 0), more = [], less = [];
    for (const [k, n, div] of NAMES) { const v = (sum(d.ours, k) - sum(d.theirs, k)) / div; if (Math.abs(v) < 0.05) continue; const x = Math.abs(v), t = (n[0] === "%" ? x.toFixed(1).replace(/\.0$/, "") + n : Math.round(x) + " " + n); (v > 0 ? more : less).push(t); }
    return { more, less };
  }
  const api = { diffs, merged, wear, stats };
  if (node) module.exports = api; else root.Why = api;
})(typeof window !== "undefined" ? window : globalThis);
