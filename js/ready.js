// "Ready now": the best kit from what you own (ChaseScore's export: worn, bags, bank and mail), found with the fitted numbers (fit.js) and then
// simmed. Every piece is yours, with the enchant your copy has. No DOM but the panel's words.
(function (root) {
  "use strict";
  const node = typeof module !== "undefined" && module.exports;
  const U = node ? require("./ui.js") : root.GuideUI, M = node ? require("./model.js") : root.GuideModel, Fit = node ? require("./fit.js") : root.GuideFit;
  const rowsOf = imp => (imp && imp.ownedRows || []).filter(r => r && r.id), wornIds = imp => M.SLOTS.map(s => M.id(imp.kit, s)).filter(Boolean);
  const ownedSet = imp => new Set(rowsOf(imp).map(r => Number(r.id)).concat(wornIds(imp)));
  // the enchant on your copy: the worn one's, else the best-looking copy's (one that has an enchant at all)
  function enchantOf(imp, id) { for (const s of M.SLOTS) if (M.id(imp.kit, s) === id) return (imp.kit[s] || [0, 0])[1] || 0; const r = rowsOf(imp).filter(x => Number(x.id) === id); return ((r.find(x => x.enchant) || r[0] || {}).enchant) || 0; }
  const WHERE = { bag: "in your bags", bank: "in the bank", mail: "in the mail" };
  function whereIs(imp, id) { if (wornIds(imp).includes(id)) return "worn"; const w = rowsOf(imp).filter(x => Number(x.id) === id).map(x => x.where), k = ["bag", "bank", "mail"].find(x => w.includes(x)); return k ? WHERE[k] : "yours"; }
  // A kit to start the search from: what you wear, with a piece of yours wherever the slot is empty, has no number, or cannot be used by the spec
  function start(items, f, imp, pool, arms, never) {
    const k = M.copy(imp.kit), it = i => items[String(i)], used = s => M.TWIN[s] ? M.id(k, M.TWIN[s]) : 0;
    if (arms || M.twoH(it(M.id(k, "mh")))) { if (M.twoH(it(M.id(k, "mh"))) !== arms) k.mh = [0, 0]; k.oh = [0, 0]; }
    for (const s of M.SLOTS) { if (s === "oh" && arms) continue; const w = M.id(k, s); if (w && f.rest(s, w) !== null && !(never && never.has(w))) continue;
      const c = pool(s).filter(i => i !== used(s) && !(s === "oh" && i === M.id(k, "mh")) && (s !== "mh" || M.twoH(it(i)) === arms) && f.rest(s, i) !== null).sort((x, y) => f.rest(s, y) - f.rest(s, x))[0]; if (c) k[s] = [c, 0]; }
    return k;
  }
  // The best few kits you can put on now, best first: [{ kit, est }]. twoh: the two-handers to try as well, best first (Arms: the enemy decides)
  function kits(g, items, f, imp, o) {
    if (!f || !imp) return []; const arms = !!(o && o.arms), own = ownedSet(imp), pool = Fit.pool(g, items, f, { notsim: true, gone: true }, (o || {}).never, own), from = start(items, f, imp, pool, arms, (o || {}).never);
    const mine = k => { const c = M.copy(k); for (const s of M.SLOTS) { const i = M.id(c, s); c[s] = i ? [i, enchantOf(imp, i)] : [0, 0]; } return c; };
    const out = Fit.best(f, items, from, pool, 6, (o || {}).never).map(x => ({ kit: mine(x.kit), est: x.est }));
    if (arms && out.length) for (const w of (o.twoh || []).filter(i => own.has(i) && !(o.never && o.never.has(i))).slice(0, 3)) { const k = M.copy(out[0].kit); k.mh = [w, enchantOf(imp, w)]; k.oh = [0, 0]; if (!out.some(x => M.pack(x.kit) === M.pack(k))) out.push({ kit: k, est: f.total(k) }); }
    return out;
  }
  // what to put on: [{ slot, id, where }]
  const moves = (imp, kit) => Fit.moves(imp.kit, kit).map(([slot, id]) => ({ slot, id, where: id ? whereIs(imp, id) : "" }));
  // things you own that the sim has no item for (low-level pieces, mostly) and weapon or armour pieces it left out of this spec's lists
  const unknown = (items, imp) => [...ownedSet(imp)].filter(i => !items[String(i)]);
  function panel(g, items, imp, kit, st) {
    const mv = moves(imp, kit), un = unknown(items, imp).length, empty = M.SLOTS.filter(s => !M.id(kit, s) && !(s === "oh" && M.twoH(items[String(M.id(kit, "mh"))])));
    return "<div class='condl ready'><b>Ready now</b>, from the " + ownedSet(imp).size + " pieces you own" + (st && st.busy ? ". <span role='status'>Simming your best few...</span>" : st && st.simmed ? ": the best of " + st.n + " kits, simmed." : ": best by estimate.") +
      (mv.length ? "<ul class='rmv'>" + mv.map(m => "<li><span class='fs'>" + U.esc(M.LABEL[m.slot]) + "</span> " + (m.id ? "<span class='q" + ((items[String(m.id)] || {}).q || 0) + "'" + U.tip("item:" + m.id) + ">" + U.esc((items[String(m.id)] || {}).n || "item " + m.id) + "</span> <small class='muted'>" + U.esc(m.where) + "</small>" : "take it off") + "</li>").join("") + "</ul>" : " <span class='muted'>You wear it already.</span>") +
      (empty.length ? "<p class='muted'>Nothing you own fits: " + empty.map(s => U.esc(M.LABEL[s])).join(", ") + ".</p>" : "") + (imp.race ? "" : "<p class='muted'>Your race did not come over. Pick it under Settings: it changes the number.</p>") + (un ? "<p class='muted'>" + un + " of your pieces are not in the sim's item list and were left out.</p>" : "") + "</div>";
  }
  const api = { kits, moves, unknown, panel, ownedSet, whereIs, enchantOf };
  if (node) module.exports = api; else root.Ready = api;
})(typeof window !== "undefined" ? window : globalThis);
