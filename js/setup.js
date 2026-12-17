// What you can set beside the gear: consumables with their alternatives, raid buffs, and the kind of enemy. No DOM.
// A choice is { cons: { slot: item id or 0 }, buffs: { key: false }, mob: "MobTypeUndead" | "CreatureFamilyOrc" | "" }; anything missing is the default.
(function (root) {
  "use strict";
  const i = (id, name, icon, note) => ({ id, name, icon, note: note || "" });
  // the first option is our default; "where" says which part of the sim's request it fills
  const CONS = [
    { key: "flask", label: "Flask", where: "flaskId", opts: [i(274274, "Flask of Natural Aggression", "inv_potionc_1"), i(13510, "Flask of the Titans", "inv_potion_62", "health only")] },
    { key: "str", label: "Strength", where: "mixed", opts: [i(12451, "Juju Power", "inv_misc_monsterscales_11"), i(9206, "Elixir of Greater Strength", "inv_potion_59"), i(250350, "Elixir of Ferocity", "inv_potion_161")] },
    { key: "crit", label: "Crit and Agility", where: "elixir", opts: [i(13452, "Elixir of the Mongoose", "inv_potion_32"), i(250351, "Elixir of the Grizzly", "inv_potion_160"), i(9187, "Elixir of Greater Agility", "inv_potion_94")] },
    { key: "ap", label: "Attack Power", where: "mixed", opts: [i(12460, "Juju Might", "inv_misc_monsterscales_07"), i(12820, "Winterfall Firewater", "inv_potion_92")] },
    { key: "zanza", label: "Blasted Lands", where: "extra", opts: [i(8410, "R.O.I.D.S.", "inv_stone_15"), i(8412, "Ground Scorpok Assay", "inv_misc_dust_02")] },
    { key: "food", label: "Food", where: "foodId", opts: [i(20452, "Smoked Desert Dumplings", "inv_misc_food_64"), i(13934, "Mightfish Steak", "inv_misc_food_47"), i(13928, "Grilled Squid", "inv_misc_fish_13"), i(250072, "Swiftstrike Steak", "inv_misc_food_49")] },
    { key: "chili", label: "Second food", where: "extra", opts: [i(12217, "Dragonbreath Chili", "inv_drink_17", "eat it after Well Fed")] },
    { key: "arcane", label: "Spell damage", where: "elixir", opts: [i(13454, "Greater Arcane Elixir", "inv_potion_109", "for the Chili")] },
    { key: "fire", label: "Fire damage", where: "elixir", opts: [i(6373, "Elixir of Fire Power", "inv_potion_55", "for the Chili")] },
    { key: "root", label: "Root", where: "extra", opts: [i(5206, "Bogling Root", "inv_misc_herb_07")] },
    { key: "potion", label: "Potion", where: "resourcePotId", opts: [i(13442, "Mighty Rage Potion", "inv_potion_41"), i(5633, "Great Rage Potion", "inv_potion_21")] },
    { key: "bomb", label: "Explosive", where: "explosiveId", opts: [i(260814, "SAF-T Clever Dynamite", "inv_misc_bomb_06"), i(18641, "Dense Dynamite", "inv_misc_bomb_06", "needs Engineering"), i(16005, "Dark Iron Bomb", "inv_misc_bomb_05", "needs Engineering")] },
    { key: "sapper", label: "Sapper", where: "extra", opts: [i(10646, "Goblin Sapper Charge", "spell_fire_selfdestruct", "needs Engineering")] },
    { key: "stone", label: "Weapon stones", where: "stone", opts: [i(12404, "Dense stones, both weapons", "inv_stone_sharpeningstone_05"), i(18262, "Elemental Sharpening Stone, both", "inv_stone_02")] }];
  const JUJU = { 12451: 1, 12460: 1 };
  const b = (key, name, icon, at, on) => ({ key, name, icon, at, on });
  const BUFFS = [b("windfuryTotem", "Windfury Totem", "spell_nature_windfury", "raid"), b("greaterBlessingOfKings", "Blessing of Kings", "spell_magic_greaterblessingofkings", "self"), b("greaterBlessingOfMight", "Blessing of Might", "spell_holy_greaterblessingofkings", "self"),
    b("strengthOfEarthTotem", "Strength of Earth", "spell_nature_earthbindtotem", "raid"), b("graceOfAirTotem", "Grace of Air", "spell_nature_invisibilitytotem", "raid"), b("leaderOfThePack", "Leader of the Pack", "spell_nature_unyeildingstamina", "raid"),
    b("markOfTheWild", "Mark of the Wild", "spell_nature_regeneration", "raid"), b("giftOfArthas", "Gift of Arthas", "spell_nature_nullifydisease", "debuff")];
  // debuffs that do not stack: each pair is one pick, the first one is our default, "" is neither
  const d = (key, name, icon) => ({ key, name, icon });
  const DEBUFFS = [{ key: "major", label: "Armour", opts: [d("sunderArmor", "Sunder Armor", "ability_warrior_sunder"), d("exposeArmor", "Expose Armor", "ability_warrior_riposte")] },
    { key: "minor", label: "Armour curse", opts: [d("curseOfRecklessness", "Curse of Recklessness", "spell_shadow_unholystrength"), d("faerieFire", "Faerie Fire", "spell_nature_faeriefire")] },
    { key: "demo", label: "Boss attack power", note: "lowers the boss's hits, not your DPS", opts: [d("demoralizingShout", "Demoralizing Shout", "ability_warrior_warcry"), d("demoralizingRoar", "Demoralizing Roar", "ability_druid_demoralizingroar")] }];
  const MOBS = [["", "Any"], ["MobTypeBeast", "Beast"], ["MobTypeDemon", "Demon"], ["MobTypeDragonkin", "Dragonkin"], ["MobTypeElemental", "Elemental"], ["MobTypeGiant", "Giant"], ["MobTypeHumanoid", "Humanoid"], ["MobTypeMechanical", "Mechanical"], ["MobTypeUndead", "Undead"],
    ["CreatureFamilyAquatic", "Aquatic"], ["CreatureFamilyDinosaur", "Dinosaur"], ["CreatureFamilyDwarf", "Dwarf"], ["CreatureFamilyElf", "Elf"], ["CreatureFamilyOgre", "Ogre"], ["CreatureFamilyOrc", "Orc"], ["CreatureFamilyTroll", "Troll"]];
  const slot = k => CONS.find(c => c.key === k), cur = (set, k) => { const v = ((set || {}).cons || {})[k]; return v === undefined ? slot(k).opts[0].id : v; }, buffOn = (set, k) => ((set || {}).buffs || {})[k] !== false;
  const debSlot = k => DEBUFFS.find(x => x.key === k), debOf = (set, k) => { const v = ((set || {}).deb || {})[k]; return v === undefined ? debSlot(k).opts[0].key : v; };
  const clean = o => { for (const k of Object.keys(o)) if (o[k] === undefined) delete o[k]; return o; };
  const copy = set => ({ cons: Object.assign({}, (set || {}).cons), buffs: Object.assign({}, (set || {}).buffs), deb: Object.assign({}, (set || {}).deb), mob: (set || {}).mob || "" });
  const tidy = s => { clean(s.cons); clean(s.buffs); clean(s.deb); if (!Object.keys(s.deb).length) delete s.deb; return s; };
  // one change, as a new choice; the default is stored as "missing", so two equal setups are equal objects
  function withCons(set, k, id) { const s = copy(set); s.cons[k] = id === slot(k).opts[0].id ? undefined : id; return tidy(s); }
  function withBuff(set, k, on) { const s = copy(set); s.buffs[k] = on ? undefined : false; return tidy(s); }
  function withDeb(set, k, key) { const s = copy(set); s.deb[k] = key === debSlot(k).opts[0].key ? undefined : key; return tidy(s); }
  const isDefault = s => !s || !Object.keys(s.cons || {}).length && !Object.keys(s.buffs || {}).length && !Object.keys(s.deb || {}).length && !s.mob;
  function apply(q, set, stones, kit) {
    const p = q.raid.parties[0].players[0], c = p.consumables, ex = [], el = [];
    for (const s of CONS) { const v = cur(set, s.key);
      if (s.where === "extra" || s.where === "mixed" && JUJU[v]) { if (v) ex.push(v); } else if (s.where === "elixir" || s.where === "mixed") { if (v) el.push(v); }
      else if (s.where === "stone") { const one = w => !v || !kit[w] || !stones[String(kit[w][0])] ? 0 : v === 18262 ? 18262 : stones[String(kit[w][0])]; c.mhImbueId = one("mh"); c.ohImbueId = one("oh"); }
      else if (v) c[s.where] = v; else delete c[s.where]; }
    c.extraIds = ex; c.elixirIds = el;
    const at = { raid: q.raid.buffs, debuff: q.raid.debuffs, self: p.buffs };
    for (const x of BUFFS) if (!buffOn(set, x.key) && at[x.at]) delete at[x.at][x.key];
    if (q.raid.debuffs) for (const x of DEBUFFS) { const v = debOf(set, x.key); for (const o of x.opts) delete q.raid.debuffs[o.key]; if (v) q.raid.debuffs[v] = true; }
    const mob = (set || {}).mob || ""; if (mob) for (const t of q.encounter.targets) { delete t.mobType; delete t.creatureFamily; t[mob.startsWith("MobType") ? "mobType" : "creatureFamily"] = mob; }
    return q;
  }
  const api = { CONS, BUFFS, DEBUFFS, MOBS, slot, cur, buffOn, debSlot, debOf, withCons, withBuff, withDeb, isDefault, apply };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.Setup = api;
})(typeof window !== "undefined" ? window : globalThis);
