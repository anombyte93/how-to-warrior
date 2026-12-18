// Conditions: the time of day, the enemy type and the area. Which sim made ahead of time answers them (guide.json cond_kits,
// one entry per boss or per fight and enemy, each by Day and by Night) and what it found. No DOM.
// A condition is { night, mob, area, boss }: mob is an enemy type as the page words it ("Humanoid"), area is area types joined
// by "." ("Haunted.Cavernous"), boss is the boss they were taken from, "" once one is changed by hand.
// Three answers, never a guess: a kit, "simmed, no change" ({ same: true }, or a time of day left out of an entry that exists),
// and "not simmed yet" (no entry, and the sim's own list of what it ran, cond_meta.ran, does not name it).
(function (root) {
  "use strict";
  const node = typeof module !== "undefined" && module.exports;
  const U = node ? require("./ui.js") : root.GuideUI, S = node ? require("./setup.js") : root.Setup;
  // area types as the sim names them, in plain words, and how an item's own line names them
  const AREAS = [["ForestGrassland", "Forest and Grassland", /forest|grassland/i], ["Mountainous", "Mountainous", /mountain/i], ["Haunted", "Haunted", /haunted/i], ["Cavernous", "Cavernous", /cavern/i], ["Volcanic", "Volcanic", /volcan/i],
    ["Desert", "Desert", /desert/i], ["Snowy", "Snowy", /snow/i], ["StrongholdsCities", "Strongholds and Cities", /stronghold|cities|city/i], ["Swamp", "Swamp", /swamp|marsh/i], ["Water", "Water", /water/i]];
  // the raids' areas, for when the sim's fights are not at hand (they say the same: data/sim.json bosses[].areaTypes, copied to each boss by PlanRuns.enemies)
  const RAID_AREAS = { "Hyjal Summit": ["ForestGrassland", "Mountainous"], "The Barrow Deeps": ["Haunted", "Cavernous"], "Onyxia's Lair": ["Cavernous", "Volcanic"] };
  const MOBS = S.MOBS.filter(m => m[0]).map(([key, label]) => ({ key, label, family: key.startsWith("CreatureFamily") }));
  const mobOf = l => MOBS.find(m => m.label === l) || null, areaOf = k => AREAS.find(a => a[0] === k) || null;
  const mobKey = l => (mobOf(l) || { key: "" }).key, mobLabel = k => (MOBS.find(m => m.key === k) || { label: "" }).label;      // the sim's name for an enemy type, and back
  const split = a => typeof a === "string" && a ? a.split(".") : [], areaWords = a => split(a).map(k => (areaOf(k) || ["", k])[1]).join(" + ");
  const boss = (g, key) => { if (typeof key !== "string") return null; for (const r of g.fights) for (const b of r.bosses) if (b.key === key) return { b, r }; return null; };
  const short = b => b.name.replace(/,.*| \(.*/, "");
  const raidAreas = (g, r, b) => { const a = b && Array.isArray(b.areas) && b.areas.length ? b.areas : (r.bosses.find(x => Array.isArray(x.areas) && x.areas.length) || {}).areas || U.own(RAID_AREAS, r.raid) || []; return a.filter(areaOf).join("."); };
  const DEFAULT = { night: true, mob: "", area: "", boss: "" };
  function ofBoss(g, key, night) { const x = boss(g, key); if (!x) return null; const t = (x.b.types || [])[0]; return { night: night !== false, mob: mobOf(t) ? t : "", area: raidAreas(g, x.r, x.b), boss: key }; }
  // anything from an address or a store, made safe: unknown words fall back to "any", and a boss stays only while its own enemy type and area do
  function clean(g, o) {
    o = o || {}; const parts = split(o.area), c = { night: !(o.night === false || o.night === "0" || o.night === 0), mob: mobOf(o.mob) ? o.mob : "", area: parts.length && parts.every(areaOf) && new Set(parts).size === parts.length ? parts.join(".") : "", boss: "" };
    const f = ofBoss(g, o.boss, c.night); if (f && f.mob === c.mob && f.area === c.area) c.boss = o.boss; return c;
  }
  const fromOpt = (g, o) => clean(g, { night: (o || {}).night, mob: (o || {}).mob, area: (o || {}).area, boss: (o || {}).cb });
  const toOpt = c => ({ night: c.night ? "1" : "0", mob: c.mob, area: c.area, cb: c.boss });
  // one change by hand: day and night keep the boss (it is fought at both), another enemy type or area is nobody's fight in particular
  const change = (g, c, k, v) => clean(g, k === "night" ? Object.assign({}, c, { night: !!v }) : Object.assign({}, c, { [k]: v, boss: "" }));
  const custom = c => !c.boss && !!(c.mob || c.area), tod = c => c.night ? "Night" : "Day";
  const words = (g, c) => [c.mob || "Any enemy", areaWords(c.area) || "any area", tod(c)].join(", ");
  // "Bandalar + Night", "Humanoid + Night": what a kit line is for
  const tag = (g, c) => { const x = boss(g, c.boss); return [x ? short(x.b) : c.mob, x ? "" : areaWords(c.area), tod(c)].filter(Boolean).join(" + "); };
  function areaOptions(g, cur) {
    const o = [["", "Any"]]; for (const r of g.fights) { const a = raidAreas(g, r); if (a && !o.some(x => x[0] === a)) o.push([a, areaWords(a) + " (" + r.raid + ")"]); }
    for (const a of AREAS) o.push([a[0], a[1]]); if (cur && !o.some(x => x[0] === cur)) o.push([cur, areaWords(cur)]); return o;
  }
  // ---- the sims made ahead of time
  const slug = r => ((r.bosses.find(b => b.trash) || {}).key || "").replace(/^trash_/, "") || String((r.bosses[0] || {}).key || "").split("_")[0];
  const keys = g => [...new Set(Object.keys(g.cond_kits || {}).concat(((g.cond_meta || {}).ran || []).filter(k => typeof k === "string")))];
  // what a key is about. "boss:<boss>" is that fight; the rest are read word by word ("st", "mt_hum", "zone:barrow:mt"): the fight
  // (st = one boss, mt = boss + adds), a raid's short name for its areas, an area, and the start of an enemy type's name
  function desc(g, key) {
    if (key.startsWith("boss:")) { const c = ofBoss(g, key.slice(5)); return c ? Object.assign({ key, kind: "boss", scen: "", raid: boss(g, c.boss).r.raid }, c) : { key, kind: "other" }; }
    const d = { key, kind: "generic", scen: "", mob: "", area: "", raid: "" };
    for (const t of key.toLowerCase().split(/[:_]/)) {
      if (!t || t === "zone") continue; if (t === "st" || t === "mt") { d.scen = t; continue; }
      const r = g.fights.find(x => slug(x) === t); if (r) { d.raid = r.raid; d.area = raidAreas(g, r); continue; }
      const a = AREAS.find(x => x[0].toLowerCase() === t); if (a) { d.area = a[0]; continue; }
      const ms = t.length >= 3 ? MOBS.filter(m => m.label.toLowerCase().startsWith(t)) : []; if (ms.length === 1) { d.mob = ms[0].label; continue; }
      return { key, kind: "other" };
    }
    return d.scen ? d : { key, kind: "other" };
  }
  const sameAreas = (a, b) => split(a).slice().sort().join(".") === split(b).slice().sort().join(".");
  // the key that answers these conditions exactly, or "": a boss has its own; otherwise the fight, enemy type and area must all match
  function find(g, c, scen) {
    if (c.boss) return "boss:" + c.boss;
    const d = keys(g).map(k => desc(g, k)).find(x => x.kind === "generic" && x.scen === scen && x.mob === c.mob && sameAreas(x.area, c.area)); return d ? d.key : "";
  }
  const NONE = { state: "none" }, SAME = { state: "same" };
  function at(g, key, t) {
    const e = U.own(g.cond_kits || {}, key), ran = ((g.cond_meta || {}).ran || []).includes(key);
    if (!e || typeof e !== "object") return ran ? SAME : NONE; if (e.same) return SAME;
    const v = U.own(e, t) || U.own(e, "any"); return v && !v.same && Array.isArray(v.steps) && v.steps.length ? { state: "kit", v } : SAME;
  }
  const now = (g, c, scen) => { const key = find(g, c, scen); return Object.assign({ key }, key ? at(g, key, tod(c)) : NONE); };
  const name = (items, i) => (items[String(i)] || {}).n || "an item we have no name for";
  // "Eskhandar's Collar + Eskhandar's Pelt (+22.5), then Shoulders of Glory (+15.9)": the changes in the order the sim took them
  const stepWords = (items, v) => v.steps.map(s => s[0].map(i => name(items, i)).join(" + ") + " (+" + U.fmt(s[1]) + ")").join(", then ");
  // every row of the Conditions table: each raid's bosses and trash, then every other key the sims have
  function table(g) {
    const cells = key => ({ Day: at(g, key, "Day"), Night: at(g, key, "Night") }), order = d => (d.kind === "other" ? 4 : 0) + (d.scen === "mt" ? 2 : 0) + (d.raid ? 1 : 0);
    const raids = g.fights.map(r => ({ raid: r.raid, area: raidAreas(g, r), rows: r.bosses.map(b => Object.assign({ name: short(b), trash: !!b.trash }, desc(g, "boss:" + b.key), cells("boss:" + b.key))) }));
    const rest = keys(g).map(k => desc(g, k)).filter(d => d.kind !== "boss").sort((a, b) => order(a) - order(b) || (a.mob || "").localeCompare(b.mob || "")).map(d => Object.assign({}, d, cells(d.key)));
    return { raids, rest };
  }
  const api = { AREAS, MOBS, DEFAULT, mobKey, mobLabel, areaWords, areaOptions, boss, short, ofBoss, clean, fromOpt, toOpt, change, custom, tod, words, tag, keys, desc, find, at, now, stepWords, table, name };
  if (node) module.exports = api; else root.Cond = api;
})(typeof window !== "undefined" ? window : globalThis);
