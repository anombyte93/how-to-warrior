// Reads and writes wowsims share links in the browser (nothing is sent anywhere).
// A link is https://wowsims.com/forever/<class>/<spec>/#<base64 of zlib(IndividualSimSettings protobuf)>.
// Field numbers from wowsims/forever proto (commit 484de46):
//   ui.proto     IndividualSimSettings.player = 3
//   api.proto    Player.class = 2, Player.equipment = 3, Player.talents_string = 39, spec oneof (dps_warrior = 37, ...)
//   common.proto EquipmentSpec.items = 1; ItemSpec.id = 1, random_suffix = 2, enchant = 3
// Fields this file does not change are kept byte for byte, so buffs, rotation and consumables survive a re-encode.
(function (root) {
  "use strict";
  const SLOTS = ["head", "neck", "shoulder", "back", "chest", "wrist", "hands", "waist", "legs", "feet",
    "finger1", "finger2", "trinket1", "trinket2", "mh", "oh", "ranged"];
  const F = { player: 3, cls: 2, equipment: 3, talents: 39, items: 1, id: 1, suffix: 2, enchant: 3 };
  const CLASSES = { 1: "Warrior", 2: "Paladin", 3: "Hunter", 4: "Rogue", 5: "Priest", 7: "Shaman", 8: "Mage", 9: "Warlock", 11: "Druid" };
  const SPECS = { 12: "balanceDruid", 13: "feralCatDruid", 53: "feralBearDruid", 14: "restorationDruid", 17: "hunter", 20: "mage",
    21: "holyPaladin", 22: "protectionPaladin", 23: "retributionPaladin", 24: "dpsPriest", 55: "healerPriest", 29: "rogue",
    30: "elementalShaman", 31: "enhancementShaman", 32: "restorationShaman", 35: "warlock", 37: "dpsWarrior", 38: "protectionWarrior" };
  const MAX_INFLATED = 256 * 1024, MAX_FIELDS = 50000;   // a real link inflates to about 5 KB; anything far bigger is refused
  const DEFAULT_PREFIX = "https://wowsims.com/forever/warrior/dps/#";
  const PREFIX_OK = /^https:\/\/(?:www\.)?wowsims\.(?:com|github\.io)\/[A-Za-z0-9\/._-]*#$/;
  const BAD = "This does not look like a wowsims link. In wowsims press Copy Link (or Export, JSON) and paste it here.";

  // ---- protobuf wire format: a message is a list of fields, each keeping its raw bytes ----
  function readVarint(b, p) {
    let v = 0n, shift = 0n;
    for (;;) {
      if (p >= b.length) throw new Error("truncated varint");
      const x = b[p++]; v |= BigInt(x & 0x7f) << shift; shift += 7n;
      if (!(x & 0x80)) return [v, p];
      if (shift > 70n) throw new Error("bad varint");
    }
  }
  function parse(b) {
    const out = []; let p = 0;
    while (p < b.length) {
      if (out.length >= MAX_FIELDS) throw new Error("too many fields");
      const start = p; let tag; [tag, p] = readVarint(b, p);
      const no = Number(tag >> 3n), wt = Number(tag & 7n); let val;
      if (no === 0) throw new Error("field 0");
      if (wt === 0) [val, p] = readVarint(b, p);
      else if (wt === 1) { if (p + 8 > b.length) throw new Error("truncated"); val = b.subarray(p, p + 8); p += 8; }
      else if (wt === 5) { if (p + 4 > b.length) throw new Error("truncated"); val = b.subarray(p, p + 4); p += 4; }
      else if (wt === 2) { let n; [n, p] = readVarint(b, p); n = Number(n); if (p + n > b.length) throw new Error("truncated"); val = b.subarray(p, p + n); p += n; }
      else throw new Error("wire type " + wt);
      out.push({ no, wt, val, raw: b.subarray(start, p) });
    }
    return out;
  }
  function varint(v) {
    let x = BigInt.asUintN(64, BigInt(v)); const o = [];
    do { let byte = Number(x & 0x7fn); x >>= 7n; if (x) byte |= 0x80; o.push(byte); } while (x);
    return o;
  }
  function concat(parts) {
    const n = parts.reduce((a, p) => a + p.length, 0), out = new Uint8Array(n); let i = 0;
    for (const p of parts) { out.set(p, i); i += p.length; }
    return out;
  }
  const fieldBytes = (no, bytes) => concat([Uint8Array.from(varint((no << 3) | 2)), Uint8Array.from(varint(bytes.length)), bytes]);
  const varintField = (no, v) => Uint8Array.from([...varint(no << 3), ...varint(v)]);
  const serialize = fields => concat(fields.map(f => f.raw));
  const first = (fields, no) => fields.find(f => f.no === no);
  const num = v => Number(BigInt.asIntN(32, v));

  // ---- base64 / zlib ----
  function b64decode(s) {
    const bin = atob(s); const b = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
    return b;
  }
  function b64encode(b) { let s = ""; for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return btoa(s); }
  async function pipe(bytes, stream) {
    const out = await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer();
    return new Uint8Array(out);
  }
  async function inflate(b) {
    const reader = new Blob([b]).stream().pipeThrough(new DecompressionStream("deflate")).getReader();
    const parts = []; let n = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      n += value.length;
      if (n > MAX_INFLATED) { await reader.cancel(); throw new Error("link too large"); }
      parts.push(value);
    }
    return concat(parts);
  }
  const deflate = b => pipe(b, new CompressionStream("deflate"));

  function readPlayer(playerBytes) {
    const pf = parse(playerBytes);
    const kit = {}; let suffix = false; SLOTS.forEach(s => { kit[s] = [0, 0]; });
    const eq = first(pf, F.equipment);
    if (eq) {
      const items = parse(eq.val).filter(f => f.no === F.items);
      items.forEach((it, i) => {
        if (i >= SLOTS.length) return;
        const f = parse(it.val), id = first(f, F.id), en = first(f, F.enchant);
        const sx = first(f, F.suffix); if (sx && num(sx.val)) suffix = true; kit[SLOTS[i]] = [id ? num(id.val) : 0, en ? num(en.val) : 0];
      });
    }
    const cls = first(pf, F.cls), tal = first(pf, F.talents);
    const spec = pf.find(f => SPECS[f.no]);
    return { fields: pf, kit, suffix, classId: cls ? num(cls.val) : 0, talents: tal ? new TextDecoder().decode(tal.val) : "",
      specField: spec ? SPECS[spec.no] : "" };
  }

  function result(base, prefix, player) {
    const className = CLASSES[player.classId] || "Unknown class";
    const fury = player.classId === 1 && player.specField === "dpsWarrior";
    return { ok: true, prefix, settings: base, player: player.fields, kit: player.kit, suffix: player.suffix, talents: player.talents,
      className, specField: player.specField,
      note: fury ? "" : "This link is for a " + className + (player.specField ? " (" + player.specField + ")" : "") +
        ". The guide is for Fury Warriors; your gear is shown, the advice assumes Fury." };
  }

  async function decodeLink(text) {
    try {
      const t = String(text || "").trim();
      const hash = (t.includes("#") ? t.slice(t.indexOf("#") + 1) : t).replace(/ /g, "+");   // "+" read back from a URL as a space
      const given = t.includes("#") ? t.slice(0, t.indexOf("#") + 1) : "";
      const prefix = PREFIX_OK.test(given) ? given : DEFAULT_PREFIX;   // never carry another address into the Try-it link
      if (!hash || !/^[A-Za-z0-9+/=%_-]+$/.test(hash)) return { ok: false, why: BAD };
      const raw = b64decode(decodeURIComponent(hash).replace(/-/g, "+").replace(/_/g, "/"));
      const bytes = await inflate(raw);
      const base = parse(bytes);
      const pl = first(base, F.player);
      if (!pl) return { ok: false, why: BAD };
      return result(base, prefix, readPlayer(pl.val));
    } catch (e) {
      return { ok: false, why: BAD + " (" + e.message + ")" };
    }
  }

  function parseJsonExport(text) {
    let j;
    try { j = JSON.parse(text); } catch (e) { return { ok: false, why: BAD }; }
    // the wowsims addon export (WowSimsExporter, ChaseScore): { class, race, talents, gear: { items: [17 rows] }, chasescore: { owned } }
    if (j && j.gear && Array.isArray(j.gear.items) && !j.player) j = { player: { class: /warrior/i.test(j.class || "warrior") ? "ClassWarrior" : "Class" + String(j.class || "").charAt(0).toUpperCase() + String(j.class || "").slice(1).toLowerCase(), dpsWarrior: {}, talentsString: j.talents || "",
      equipment: { items: j.gear.items.map(x => x || {}) }, race: j.race || "" }, chasescore: j.chasescore };
    const p = j && (j.player || j.settings && j.settings.player);
    if (!p || !p.equipment) return { ok: false, why: BAD };
    const kit = {}; SLOTS.forEach((s, i) => { const it = (p.equipment.items || [])[i] || {}; kit[s] = [it.id || 0, it.enchant || 0]; });
    const classId = { ClassWarrior: 1, ClassPaladin: 2, ClassHunter: 3, ClassRogue: 4, ClassPriest: 5, ClassShaman: 7, ClassMage: 8, ClassWarlock: 9, ClassDruid: 11 }[p.class] || 0;
    const specField = Object.values(SPECS).find(k => k in p) || "";
    const className = CLASSES[classId] || "Unknown class";
    // a save made while the game was closing has no worn gear in it (ChaseScore before 22 Dec 2026): taking it would throw your last good gear away
    if (!SLOTS.some(s => kit[s][0])) return { ok: false, why: "This export has no worn gear. In game type /reload, or /cs export, then import again." };
    if (classId !== 1 && (classId || p.class)) return { ok: false, why: "This export is for a " + className + ". This page plays Warriors so far." };
    const ownedRows = ((j.chasescore || {}).owned || []).map(x => typeof x === "object" && x ? { id: Number(x.id) || 0, enchant: Number(x.enchant) || 0, where: String(x.where || "") } : { id: Number(x) || 0, enchant: 0, where: "" }).filter(x => x.id);
    const owned = ((j.chasescore || {}).owned || []).map(x => Number(typeof x === "object" ? x.id : x)).filter(Boolean);
    const rc = String(p.race || "").replace(/^Race/, "").replace(/[^a-z]/gi, "").toLowerCase(), race = { tauren: "Tauren", orc: "Orc", troll: "Troll", undead: "Undead", scourge: "Undead", human: "Human", dwarf: "Dwarf", gnome: "Gnome", nightelf: "NightElf", windshaperskyborne: "WindshaperSkyborne", highorderskyborne: "HighOrderSkyborne" }[rc] || "";
    const tal = /^[0-5]{0,25}(-[0-5]{0,25}){0,2}$/.test(p.talentsString || "") && /[1-5]/.test(p.talentsString) ? p.talentsString : "";   // a wowsims talents string, three trees
    return { ok: true, json: j, kit, owned, ownedRows, race, tal, suffix: (p.equipment.items || []).some(x => x && x.randomSuffix), talents: p.talentsString || "", className, specField,
      note: classId === 1 && specField === "dpsWarrior" ? "" : "This export is for a " + className + ". The guide is for Fury Warriors." };
  }

  // The decoded link with its equipment replaced by kit; everything else kept byte for byte.
  async function encodeWithKit(decoded, kit) {
    const oldItems = (() => { const eq = first(decoded.player, F.equipment); return eq ? parse(eq.val).filter(f => f.no === F.items) : []; })();
    const items = SLOTS.map((s, i) => {
      const [id, en] = kit[s] || [0, 0];
      const parts = [];
      if (id) parts.push(varintField(F.id, id));
      const old = oldItems[i] ? parse(oldItems[i].val) : [];
      const suffix = first(old, F.suffix);
      const oldId = first(old, F.id);
      if (suffix && oldId && num(oldId.val) === id) parts.push(suffix.raw);
      if (en) parts.push(varintField(F.enchant, en));
      return fieldBytes(F.items, concat(parts));
    });
    const equipment = { no: F.equipment, raw: fieldBytes(F.equipment, concat(items)) };
    let replaced = false;
    const player = decoded.player.map(f => (f.no === F.equipment ? (replaced = true, equipment) : f));
    if (!replaced) player.push(equipment);
    const playerField = { no: F.player, raw: fieldBytes(F.player, serialize(player)) };
    const settings = decoded.settings.map(f => (f.no === F.player ? playerField : f));
    return (PREFIX_OK.test(decoded.prefix || "") ? decoded.prefix : DEFAULT_PREFIX) + b64encode(await deflate(serialize(settings)));
  }

  // The player message without its equipment, as base64, to prove a re-encode left everything else alone.
  function withoutEquipment(player) { return b64encode(serialize(player.filter(f => f.no !== F.equipment))); }

  // #imp=<payload>: base64url (no padding) of raw DEFLATE of the UTF-8 JSON, from the ChaseScore desktop watcher. Read in the
  // browser only: a fragment never reaches a server.
  async function decodeImp(payload) {
    const b = atob(String(payload).replace(/-/g, "+").replace(/_/g, "/") + "===".slice((String(payload).length + 3) % 4)), u = Uint8Array.from(b, c => c.charCodeAt(0));
    const s = new Blob([u]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    return await new Response(s).text();
  }
  const api = { SLOTS, decodeImp, decodeLink, parseJsonExport, encodeWithKit, withoutEquipment, _parse: parse };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.WowsimsLink = api;
})(typeof window !== "undefined" ? window : globalThis);
