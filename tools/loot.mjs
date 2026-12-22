// data/loot.json: where every item on the page comes from. node tools/loot.mjs DB.json
// DB.json is wowsims/forever assets/database/db.json (COMMIT below). Drop rates come from our own items.json "src" lines, which were
// counted from logs. A raid item whose two sources name different bosses stops the build unless it is in SETTLED with the reason.
import { readFileSync, writeFileSync } from "node:fs";
const F = n => new URL("../data/" + n + ".json", import.meta.url), J = n => JSON.parse(readFileSync(F(n), "utf8"));
const COMMIT = "f0e3d26", db = JSON.parse(readFileSync(process.argv[2], "utf8")), items = J("items"), g = J("guide");
// npc -> boss guide. Vaelorian, Basaltus and Astraea are the Time-Lost Battalion and Mave, Sendariel and Starsong the Council of Thorns in our
// own boss pages (read from kill logs); Valdrus Blackthorne is The Wild King.
const BOSS = { 249790: "hyjal_bandalar", 250076: "hyjal_ancient_of_decay", 250081: "hyjal_time_lost_battalion", 257638: "hyjal_sylvestris", 250070: "hyjal_old_gloomlurker", 250075: "hyjal_gharalis", 250077: "hyjal_kathris",
  249787: "hyjal_anara", 253861: "hyjal_elder_minderel", 250074: "hyjal_tracker_stillwind", 250078: "hyjal_nythus", 250079: "hyjal_wild_king", 259867: "barrow_chillhowl", 259907: "barrow_amethrax", 259904: "barrow_elder_tangleclaw",
  259902: "barrow_khalith_arrax", 259866: "barrow_well_of_sorrow", 10184: "onyxia" };
const RAID = { 16597: ["Hyjal Summit", "trash_hyjal"], 16871: ["The Barrow Deeps", "trash_barrow"], 2159: ["Onyxia's Lair", "trash_onyxia"] };
const NAMES = { "Bandalar": 249790, "Ancient of Decay": 250076, "Vaelorian": 250081, "Sylvestris Dusksong": 257638, "Old Gloomlurker": 250070, "Gharalis the Abyssal": 250075, "Kathris": 250077, "Anara Chillwind": 249787, "Elder Minderel": 253861,
  "Tracker Stillwind": 250074, "Nythus the Dreambound": 250078, "Valdrus Blackthorne": 250079, "The Wild King": 250079, "Chillhowl": 259867, "Amethrax": 259907, "Elder Tangleclaw": 259904, "Khalith the Dreadspinner": 259902, "Well of Sorrow": 259866, "Onyxia": 10184,
  "Umbrinoth": 259913, "Darlissa": 259906 };
const COUNCIL = ["Mave Whisperwind", "Elder Sendariel", "Lady Starsong", "Council of Thorns"];
const SETTLED = { 278411: "ours was an older listing (\"raid boss\", no logged rate); wowsims now files it under the Council of Thorns" };
const keys = new Set(g.fights.flatMap(r => r.bosses.map(b => b.key))); for (const k of [...Object.values(BOSS), ...Object.values(RAID).map(x => x[1])]) if (!keys.has(k)) throw new Error("no boss guide " + k);
const byId = new Map(db.items.map(i => [i.id, i])), npcName = new Map(db.npcs.map(n => [n.id, n.name])), zoneName = new Map(db.zones.map(z => [z.id, z.name])), facName = new Map(db.factions.map(f => [f.id, f.name]));
const out = { made: "23 Dec 2026", from: "wowsims/forever " + COMMIT, npcs: {}, zones: {}, factions: {}, groups: { "16597|Council of Thorns": "hyjal_council_of_thorns" }, items: {} }, clash = [];
for (const [z, [, t]] of Object.entries(RAID)) out.groups[z + "|Trash"] = t;
const zone = z => { if (z) out.zones[z] = (RAID[z] || [zoneName.get(z)])[0] || ""; return z || 0; }, npc = n => { if (n) out.npcs[n] = BOSS[n] ? [npcName.get(n) || "", BOSS[n]] : [npcName.get(n) || ""]; return n || 0; };
const own = src => { const m = /^(?:drop: )?([^;,(]+?)(?:, Summit Guardian)?(?:, (?:Hyjal Summit|The Barrow Deeps|Onyxia's Lair)[^\d]*?([\d.]+)%|, (?:Hyjal Summit|The Barrow Deeps|Onyxia's Lair)| \(raid boss\)|$)/.exec(src || ""); return m ? { who: m[1].trim(), pct: m[2] ? Number(m[2]) : null } : null; };
for (const [id, it] of Object.entries(items)) {
  const rows = [], add = r => { const k = JSON.stringify(r); if (!rows.some(x => JSON.stringify(x) === k)) rows.push(r); }, o = own(it.src), who = o && (NAMES[o.who] || (COUNCIL.includes(o.who) ? "council" : 0));
  for (const s of (byId.get(Number(id)) || {}).sources || []) {
    if (s.drop) { const d = s.drop, raid = RAID[d.zoneId], r = ["d", npc(d.npcId), zone(d.zoneId), d.npcId ? "" : d.otherName || ""]; if (raid && who) { const same = who === "council" ? d.otherName === "Council of Thorns" : who === d.npcId; if (same && o.pct !== null) r.push(o.pct); else if (!same && !SETTLED[id]) clash.push(id + " " + it.n + ": ours says " + o.who + ", the database " + (npcName.get(d.npcId) || d.otherName)); } add(r); }
    else if (s.quest) add(["q", s.quest.id, s.quest.name]); else if (s.soldBy) add(["v", npc(s.soldBy.npcId), s.soldBy.npcName, zone(s.soldBy.zoneId)]);
    else if (s.crafted) add(["c", s.crafted.profession]); else if (s.pvp) add(["p", s.pvp.rankGear ? 1 : 0]);
    else if (s.rep) { out.factions[s.rep.repFactionId] = facName.get(s.rep.repFactionId) || ""; add(["r", s.rep.repFactionId, s.rep.repLevel]); }
  }
  if (!rows.length && it.src) add(who && who !== "council" ? ["d", npc(who), zone(Number(Object.keys(RAID).find(z => (BOSS[who] || "").startsWith(RAID[z][1].replace("trash_", ""))) || (who === 259913 || who === 259906 ? 16871 : 0))), "", ...(o.pct !== null ? [o.pct] : [])] : ["t", it.src, ""]);
  if (rows.length) out.items[id] = rows;
}
if (clash.length) { console.log(clash.length + " items with two different bosses:\n" + clash.join("\n")); process.exitCode = 1; }
else { writeFileSync(F("loot"), JSON.stringify(out)); console.log(Object.keys(out.items).length, "of", Object.keys(items).length, "items,", JSON.stringify(out).length, "bytes"); }
