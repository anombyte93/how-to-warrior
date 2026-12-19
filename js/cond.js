// Conditions: the time of day, the enemy type and the area. Which sim made ahead of time answers them (guide.json cond_kits,
// one entry per boss or per fight and enemy, each by Day and by Night) and what it found. No DOM.
// A condition is { night, mob, area, boss }: mob is an enemy type as the page words it ("Humanoid"), area is area types joined
// by "." ("Haunted.Cavernous"), boss is the boss they were taken from, "" once one is changed by hand.
// Three answers, never a guess: a kit, "simmed, no change" ({ same: true }, or a time of day left out of an entry that exists),
// and "not simmed yet" (no entry, and the sim's own list of what it ran, cond_meta.ran, does not name it).
(function (root) {
  "use strict";
  const node = typeof module !== "undefined" && module.exports;
  const U = node ? require("./ui.js") : root.GuideUI, S = node ? require("./setup.js") : root.Setup, M = node ? require("./model.js") : root.GuideModel;
  // area types as the sim names them, in plain words, and how an item's own line names them
  const AREAS = [["ForestGrassland", "Forest and Grassland", /forest|grassland/i], ["Mountainous", "Mountainous", /mountain/i], ["Haunted", "Haunted", /haunted/i], ["Cavernous", "Cavernous", /cavern/i], ["Volcanic", "Volcanic", /volcan/i],
    ["Desert", "Desert", /desert/i], ["Snowy", "Snowy", /snow/i], ["StrongholdsCities", "Strongholds and Cities", /stronghold|cities|city/i], ["Swamp", "Swamp", /swamp|marsh/i], ["Water", "Water", /water/i], ["Wasteland", "Wasteland", /wasteland/i]];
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
  const tag = (g, c, any) => { const x = boss(g, c.boss); return [x ? short(x.b) : c.mob, x ? "" : areaWords(c.area), any ? "" : tod(c)].filter(Boolean).join(" + ") || "any time of day"; };
  function areaOptions(g, cur) {
    const o = [["", "Any"]]; for (const r of g.fights) { const a = raidAreas(g, r); if (a && !o.some(x => x[0] === a)) o.push([a, areaWords(a) + " (" + r.raid + ")"]); }
    for (const a of AREAS) o.push([a[0], a[1]]); if (cur && !o.some(x => x[0] === cur)) o.push([cur, areaWords(cur)]); return o;
  }
  // ---- the sims made ahead of time
  const slug = r => ((r.bosses.find(b => b.trash) || {}).key || "").replace(/^trash_/, "") || String((r.bosses[0] || {}).key || "").split("_")[0];
  const keys = g => [...new Set(Object.keys(g.cond_kits || {}).concat(((g.cond_meta || {}).ran || []).filter(k => typeof k === "string")))];
  // what a key is about. "boss:<boss>" is that fight; the rest are read word by word ("st", "mt_hum", "st_undead", "zone:barrow:mt",
  // "zone:barrow:beast:st"): the fight (st = one boss, mt = boss + adds), a raid's short name for its areas, an area, and the start
  // of an enemy type's name. A key that names no raid or area was simmed in the sim's own zone, Hyjal Summit (home), and shows its areas.
  const HOME = "Hyjal Summit", homeAreas = g => { const r = g.fights.find(x => x.raid === HOME) || g.fights[0]; return r ? raidAreas(g, r) : ""; };
  function desc(g, key) {
    if (key.startsWith("boss:")) { const c = ofBoss(g, key.slice(5)); return c ? Object.assign({ key, kind: "boss", scen: "", raid: boss(g, c.boss).r.raid }, c) : { key, kind: "other" }; }
    const d = { key, kind: "generic", scen: "", mob: "", area: "", raid: "", home: false };
    for (const t of key.toLowerCase().split(/[:_]/)) {
      if (!t || t === "zone") continue; if (t === "st" || t === "mt") { d.scen = t; continue; }
      const r = g.fights.find(x => slug(x) === t); if (r) { d.raid = r.raid; d.area = raidAreas(g, r); continue; }
      const a = AREAS.find(x => x[0].toLowerCase() === t); if (a) { d.area = a[0]; continue; }
      const ms = t.length >= 3 ? MOBS.filter(m => m.label.toLowerCase().startsWith(t)) : []; if (ms.length === 1) { d.mob = ms[0].label; continue; }
      return { key, kind: "other" };
    }
    if (!d.scen) return { key, kind: "other" }; if (!d.area) { d.area = homeAreas(g); d.home = true; } return d;
  }
  const sameAreas = (a, b) => split(a).slice().sort().join(".") === split(b).slice().sort().join(".");
  // the key that answers these conditions exactly, or "": a boss has its own; otherwise the fight, enemy type and area must all match.
  // No area picked is the sim's own zone, so it reads the home keys. Where two keys fit, the one with this time of day's own entry wins.
  function find(g, c, scen) {
    if (c.boss) return "boss:" + c.boss;
    const ds = keys(g).map(k => desc(g, k)).filter(x => x.kind === "generic" && x.scen === scen && x.mob === c.mob && (c.area ? sameAreas(x.area, c.area) : x.home));
    const d = ds.find(x => U.own(U.own(g.cond_kits || {}, x.key) || {}, tod(c))) || ds[0]; return d ? d.key : "";
  }
  // A sim's "kit" that is the raid kit with its own two rings or trinkets on the other hands is no change: slot order does nothing in the
  // game, and a gain measured between the two is sim noise. It reads as "simmed, the kit stays as it is" (19 Dec).
  function swapOnly(g, scen, v) {
    const p = M.preset(g, "phase1"), base = p && (M.kitOf(p, scen) || {}).kit, set = v && v.set; if (!base || !set || typeof set !== "object") return false;
    const ks = Object.keys(set).filter(s => Array.isArray(set[s]) && set[s][0]); if (!ks.length || !ks.every(s => U.own(M.TWIN, s))) return false;
    const on = s => ks.includes(s) ? Number(set[s][0]) : M.id(base, s), pair = (x, y) => [on(x), on(y)].sort().join() === [M.id(base, x), M.id(base, y)].sort().join();
    return pair("finger1", "finger2") && pair("trinket1", "trinket2");
  }
  const NONE = { state: "none" }, SAME = { state: "same" };
  function at(g, key, t) {
    const e = U.own(g.cond_kits || {}, key), ran = ((g.cond_meta || {}).ran || []).includes(key);
    if (!e || typeof e !== "object") return ran ? SAME : NONE; if (e.same) return SAME;
    const own = U.own(e, t), v = own || U.own(e, "any"); if (!v || v.same || !Array.isArray(v.steps) || !v.steps.length) return SAME;
    if (swapOnly(g, desc(g, key).scen || "st", v)) return SAME;
    return own ? { state: "kit", v } : { state: "kit", v, any: true };   // any: simmed with no time of day set
  }
  const now = (g, c, scen) => { const key = find(g, c, scen); return Object.assign({ key }, key ? at(g, key, tod(c)) : NONE); };
  const name = (items, i) => (items[String(i)] || {}).n || "an item we have no name for";
  // "Eskhandar's Collar + Eskhandar's Pelt (+22.5), then Shoulders of Glory (+15.9)": the changes in the order the sim took them
  const stepWords = (items, v) => v.steps.map(s => s[0].map(i => name(items, i)).join(" + ") + " (+" + U.fmt(s[1]) + ")").join(", then ");
  // The raid kit with a sim's changes worn. The entry's own "set" says which slot each item and enchant goes in; without it only
  // an item that fits one slot is placed, and a ring, trinket or one-hand weapon is not put on by guess: null, and the page shows words only.
  function apply(items, base, v) {
    const k = M.copy(base), put = (s, x) => { const tw = M.TWIN[s]; if (tw && M.id(k, tw) === x[0]) k[tw] = k[s] || [0, 0]; k[s] = x; };
    if (v.set && typeof v.set === "object") { for (const s of M.SLOTS) { const x = U.own(v.set, s); if (Array.isArray(x) && x[0]) put(s, [Number(x[0]), Number(x[1]) || 0]); } return k; }
    for (const i of v.steps.flatMap(s => s[0])) { if (M.SLOTS.some(s => M.id(k, s) === i)) continue; const sl = (items[String(i)] || {}).sl || []; if (sl.length !== 1 || !M.SLOTS.includes(sl[0])) return null; put(sl[0], [i, (k[sl[0]] || [0, 0])[1]]); }
    return k;
  }
  // the items a kit wears that another does not, in slot order: what "changed" means on the Gear tab
  const changes = (items, from, to) => M.SLOTS.filter(s => M.id(from, s) !== M.id(to, s) && M.id(to, s)).map(s => ({ slot: s, id: M.id(to, s), name: name(items, M.id(to, s)) }));
  // ---- an item's own conditions (items.json cond: [{ t, c, m, gain }]) against the bar: met true, false, or null when the bar cannot say
  const FAMILY = { Dwarf: /dwar(f|ves)/i, Elf: /\bel(f|ves)\b/i }, has = (text, m) => (U.own(FAMILY, m.label) || new RegExp(m.label, "i")).test(text);
  const LATER = { health_threshold: "it depends on health in the fight", when_struck: "it depends on being hit", stance_form: "it depends on your stance or form" };
  function meets(x, c) {
    const text = String(x.c || ""), m = MOBS.find(y => y.label === c.mob) || null, no = why => [false, why], later = why => [null, why];
    if (x.t === "mob_type") return !m ? no("no enemy type is picked") : m.family ? later(m.label + " is a family of enemy, and this asks for a type") : has(text, m) ? [true, "the enemy is " + m.label] : no("the enemy is " + m.label);
    if (x.t === "creature_family") return !m ? no("no enemy family is picked") : !m.family ? no("the enemy is " + m.label + ", with no family picked") : has(text, m) ? [true, "the enemy is " + m.label] : no("the enemy is " + m.label);
    if (x.t === "area") return !c.area ? no("no area is picked") : [split(c.area).some(k => areaOf(k)[2].test(text)), "the area is " + areaWords(c.area)];
    if (x.t === "time_of_day") { const n = /night/i.test(text), d = /\bday/i.test(text); return n === d ? later("it depends on the fight") : [n === c.night, c.night ? "it is night" : "it is day"]; }
    return later(U.own(LATER, x.t) || "it depends on the fight");
  }
  const dps = n => (n < 0 ? "\u2212" : "+") + U.fmt(Math.abs(n)) + " DPS", num = n => typeof n === "number" && isFinite(n);
  // one line per condition: "Works only: against Undead. Met: the enemy is Undead. Against the raid kit: +14.2 DPS when met, +1.1 DPS when not."
  // The numbers are the item on the raid one-boss kit; worn = that kit wears it already, so it has none (never "+0").
  function lines(it, c, worn) {
    return ((it || {}).cond || []).map(x => { const [met, why] = meets(x, c || DEFAULT), gn = x.gain && num(x.gain.on) && num(x.gain.off);
      return { met, text: "Works only: " + String(x.c || "").replace(/\.+$/, "") + ". " + (met === true ? "Met" : met === false ? "Not met" : "Not decided here") + ": " + why + "." + (!gn ? "" : worn ? " Worn in the raid kit, so it has no number against it." : " Against the raid kit: " + dps(x.gain.on) + " when met, " + dps(x.gain.off) + " when not.") + (x.m === false ? " The sim does not model it." : "") }; });
  }
  // ---- numbers made ahead of time (data/bake.json) were made with no time of day and in the fight's own area. They still stand
  // for a kit with no item that reads either (items.json cond, the ones the sim models): the bar cannot change its result.
  function reads(items, kit) {
    const cs = M.SLOTS.map(s => items[String(M.id(kit, s))]).filter(Boolean).flatMap(it => (it.cond || []).filter(x => x.m !== false).map(x => ({ x, set: it.set }))), tod = cs.filter(y => y.x.t === "time_of_day");
    const time = tod.some(y => { const m = /(\d+)-piece/.exec(String(y.x.c)); return !m || tod.filter(z => z.set === y.set && z.x.c === y.x.c).length >= Number(m[1]); });   // "Night (3-piece set bonus)" needs its three
    return { time, day: time && tod.some(y => !/night/i.test(String(y.x.c)) || /\bday/i.test(String(y.x.c))), area: cs.some(y => y.x.t === "area") };   // day: something other than "at Night"
  }
  // The default scenes use Hyjal. The flask also depends on the zone even when no item reads an area.
  // A named boss keeps its own location. Keep all other zone selections separate.
  // By day a bonus that only works at Night is off, exactly as with no time of day set, so day adds nothing for such a kit.
  function sig(items, c, kits, scene) {
    const r = (kits || []).map(k => reads(items, k)), own = String(scene || "").startsWith("boss:");
    const zone = c.area && !sameAreas(c.area, RAID_AREAS[HOME].join("."));
    return (r.some(x => x.time) ? c.night ? "N" : r.some(x => x.day) ? "D" : "" : "") + (!own && c.area && (zone || r.some(x => x.area)) ? "@" + split(c.area).slice().sort().join(".") : "");
  }
  // every row of the Conditions table: each raid's bosses and trash, then every other key the sims have
  function table(g) {
    const cells = key => ({ Day: at(g, key, "Day"), Night: at(g, key, "Night") }), order = d => (d.kind === "other" ? 4 : 0) + (d.scen === "mt" ? 2 : 0) + (d.raid ? 1 : 0);
    const raids = g.fights.map(r => ({ raid: r.raid, area: raidAreas(g, r), rows: r.bosses.map(b => Object.assign({ name: short(b), trash: !!b.trash }, desc(g, "boss:" + b.key), cells("boss:" + b.key))) }));
    const rest = keys(g).map(k => desc(g, k)).filter(d => d.kind !== "boss").sort((a, b) => order(a) - order(b) || (a.mob || "").localeCompare(b.mob || "")).map(d => Object.assign({}, d, cells(d.key)));
    return { raids, rest };
  }
  const api = { AREAS, MOBS, DEFAULT, mobKey, mobLabel, areaWords, areaOptions, boss, short, ofBoss, clean, fromOpt, toOpt, change, custom, tod, words, tag, keys, desc, find, at, now, stepWords, table, name, apply, changes, lines, reads, sig, sameKit: (a, b) => M.same(a, b) };
  if (node) module.exports = api; else root.Cond = api;
})(typeof window !== "undefined" ? window : globalThis);
