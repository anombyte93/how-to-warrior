// Where an item comes from, as data (data/loot.json, made by tools/loot.mjs from wowsims' item database and the drop rates in our logs):
// a line to read, and for a raid drop the boss guide it belongs to. No DOM.
(function (root) {
  "use strict";
  const node = typeof module !== "undefined" && module.exports;
  const U = node ? require("./ui.js") : root.GuideUI;
  const PROF = { 1: "Alchemy", 2: "Blacksmithing", 3: "Enchanting", 4: "Engineering", 5: "Herbalism", 6: "Inscription", 7: "Jewelcrafting", 8: "Leatherworking", 9: "Mining", 10: "Skinning", 11: "Tailoring" };
  const REP = { 4: "Neutral", 5: "Friendly", 6: "Honored", 7: "Revered", 8: "Exalted" };
  const zone = (L, z) => U.own(L.zones || {}, String(z)) || "", npc = (L, n) => U.own(L.npcs || {}, String(n)) || null;
  const join = l => l.filter(Boolean).join(", ");
  function line(L, s) {
    const [k, a, b, c, d] = s;
    if (k === "d") {   // ["d", npc id or 0, zone id or 0, a name for a chest, a group or trash, percent]
      const n = npc(L, a), z = zone(L, b), boss = n && n[1] || U.own(L.groups || {}, b + "|" + c) || "", pct = typeof d === "number" ? (d < 10 ? Math.round(d * 10) / 10 : Math.round(d)) + "%" : "";
      if (!n && /^world drop$/i.test(c || "")) return { text: "World drop", boss: "", kind: k };
      if (!n && /^trash$/i.test(c || "")) return { text: join(["Drops from trash", z]), boss, kind: k };
      if (!n && /^multiple npcs$/i.test(c || "")) return { text: join(["Drops from several enemies", z]), boss: "", kind: k };
      return { text: join(["Drops from " + (n ? n[0] : c || "an enemy we have no name for"), z, pct]), who: n ? n[0] : c || "", zone: z, pct: typeof d === "number" ? d : null, npc: Number(a) || 0, boss, kind: k };
    }
    if (k === "q") return { text: "Quest: " + b, quest: Number(a), boss: "", kind: k };
    if (k === "v") return { text: join(["Sold by " + b, zone(L, c)]), npc: Number(a), boss: "", kind: k };
    if (k === "c") return { text: "Crafted: " + (PROF[a] || "a profession"), boss: "", kind: k };
    if (k === "p") return { text: a ? "PvP rank reward" : "PvP vendor", boss: "", kind: k };
    if (k === "r") return { text: join(["Reputation: " + (U.own(L.factions || {}, String(a)) || "a faction"), REP[b] || ""]), boss: "", kind: k };
    return { text: String(a || ""), boss: String(b || ""), kind: "t" };   // ["t", our own words, boss key]: not in the database
  }
  // every known way to get it, a raid boss first; nothing known says so and never guesses
  function of(L, items, id) {
    const list = (U.own((L || {}).items || {}, String(id)) || []).map(s => line(L, s)); if (list.length) return list.sort((x, y) => (y.boss ? 1 : 0) - (x.boss ? 1 : 0) || (y.pct || 0) - (x.pct || 0));
    const it = (items || {})[String(id)] || {}; return [{ text: it.k === "raid" || it.k === "token" ? "Boss not recorded" : it.src || "Source not recorded", boss: "", kind: "t" }];
  }
  // what a boss guide lists: [{ id, pct }]
  function byBoss(L, key) {
    const out = []; for (const [id, ss] of Object.entries((L || {}).items || {})) for (const s of ss) { const x = line(L, s); if (x.boss === key) { out.push({ id: Number(id), pct: typeof x.pct === "number" ? x.pct : null, who: x.who || "" }); break; } }
    return out;
  }
  // the first way to get it, on the page: a press on a raid boss opens its guide. all = every way, for the tooltip
  function link(L, items, id) {
    if (!L || !id) return ""; const l = of(L, items, id), x = l[0], more = l.length > 1 ? " <i>+" + (l.length - 1) + " more</i>" : "";
    return x.boss ? "<button type='button' class='srcl' data-goboss='" + U.esc(x.boss) + "' title='Open the boss guide'>" + U.esc(x.text) + more + "</button>" : "<small class='srct'>" + U.esc(x.text) + more + "</small>";
  }
  const all = (L, items, id) => L ? of(L, items, id).slice(0, 6).map(x => x.text) : [];
  const api = { of, byBoss, line, link, all };
  if (node) module.exports = api; else root.Loot = api;
})(typeof window !== "undefined" ? window : globalThis);
