// The sim window, laid out the way wowsims users know it: run and results on the left, Settings and Results as tabs.
(function (root) {
  "use strict";
  const node = typeof module !== "undefined" && module.exports;
  const U = node ? require("./ui.js") : root.GuideUI, C = node ? require("./sim_core.js") : root.SimCore, S = node ? require("./setup.js") : root.Setup;
  const SCENES = [["one", "One boss"], ["two", "2 enemies"], ["pack", "5-enemy pack"], ["adds", "Boss + adds"]];
  const RACES = [["Orc", "Orc"], ["Tauren", "Tauren"], ["Troll", "Troll"], ["Undead", "Undead"], ["WindshaperSkyborne", "Skyborne (Horde)"], ["Human", "Human"], ["Dwarf", "Dwarf"], ["Gnome", "Gnome"], ["NightElf", "Night Elf"], ["HighOrderSkyborne", "Skyborne (Alliance)"]];
  const COUNTS = [["1000", "Quick, 1,000"], ["3000", "Normal, 3,000"], ["10000", "Exact, 10,000"]], HS = [["smart", "Rage to spare"], ["30", "30 rage"], ["40", "40 rage"], ["50", "50 rage"], ["60", "60 rage"], ["80", "80 rage"]], CL = [["25", "25 rage"], ["30", "30 rage"], ["40", "40 rage"], ["50", "50 rage"], ["60", "60 rage"]];
  const TOGGLES = [["op", "overpower", "Swap for Overpower"], ["spear", "spearing", "Swap for Spearing"], ["rend", "rend", "Keep Rend up"], ["ham", "hamstring", "Hamstring filler"]];
  // ability behind each damage source; the rest are grouped by what they are
  const SPELL = { 21553: "mortal_strike", 11605: "slam", 12723: "sweeping", 12721: "deep_wounds", 23894: "bloodthirst", 1680: "whirlwind", 20662: "execute", 20647: "execute", 11567: "heroic_strike", 20569: "cleave", 11585: "overpower", 1310222: "spearing", 11574: "rend", 7373: "hamstring" };
  const OTHER = { "OtherActionAttack:14": ["White swings, main hand", "inv_sword_04"], "OtherActionAttack:15": ["White swings, off hand", "inv_axe_01"], "spell:10610": ["Windfury hits", "spell_nature_windfury"] };
  const ARMS = { mortal_strike: { name: "Mortal Strike", icon: "ability_warrior_savageblow", tip: "spell:21553" }, slam: { name: "Slam", icon: "ability_warrior_decisivestrike", tip: "spell:11605" },
    sweeping: { name: "Sweeping Strikes", icon: "ability_rogue_slicedice", tip: "spell:12723" }, deep_wounds: { name: "Deep Wounds", icon: "ability_backstab", tip: "spell:12721" } };
  function source(g, k) {
    const id = Number(k.split(":")[1]), ab = k.startsWith("spell:") && SPELL[id];
    if (ab) { const a = U.own(g.abilities, ab) || U.own(ARMS, ab) || { name: ab, icon: "ability_shockwave" }; return { key: ab, name: a.name, icon: a.icon, tip: a.tip }; }
    const o = U.own(OTHER, k); return o ? { key: k, name: o[0], icon: o[1] } : { key: "rest", name: "Weapon, trinket and bomb hits", icon: "inv_misc_gear_01" };
  }
  function rows(g, res) {
    const m = {}; for (const [k, v] of Object.entries(res.by)) { const s = source(g, k), r = m[s.key] || (m[s.key] = { s, dmg: 0, casts: 0 }); r.dmg += v.dmg; r.casts += v.casts; }
    return Object.values(m).sort((a, b) => b.dmg - a.dmg);
  }
  const pick = (k, label, list, cur) => "<label class='sel'>" + label + "<select data-simopt='" + k + "'>" + list.map(([v, l]) => "<option value='" + v + "'" + (String(cur) === v ? " selected" : "") + ">" + l + "</option>").join("") + "</select></label>";
  const gain = (v, e) => v === undefined || v === null ? "" : Math.abs(v) <= Math.max(1, e || 0) ? "<i class='gn'>tie</i>" : "<i class='gn " + (v > 0 ? "up'>+" : "down'>&minus;") + U.fmt(Math.abs(v)) + "</i>";
  // the settings as a short text for the link, and back; anything unknown in a link is ignored
  const KEEP = { secs: v => Number(v) >= 20 && Number(v) <= 600 ? Number(v) : undefined, race: v => RACES.some(r => r[0] === v) ? v : undefined, hs: v => HS.some(x => x[0] === String(v)) ? String(v) : undefined, cleave: v => CL.some(x => x[0] === String(v)) ? Number(v) : undefined };
  for (const t of TOGGLES) KEEP[t[0]] = v => typeof v === "boolean" ? v : undefined;
  function toLink(opt) {
    const d = {}, s = opt.set || {}; for (const k in KEEP) if (opt[k] !== undefined && String(opt[k]) !== String(C.DEFAULTS[k])) d[k] = opt[k];
    if (Object.keys(s.cons || {}).length) d.c = s.cons; if (Object.keys(s.buffs || {}).length) d.b = Object.keys(s.buffs); if (Object.keys(s.deb || {}).length) d.d = s.deb; if (s.mob) d.m = s.mob; return Object.keys(d).length ? JSON.stringify(d) : "";
  }
  function fromLink(text) {
    let d; try { d = JSON.parse(text); } catch (_) { return {}; } if (!d || typeof d !== "object" || Array.isArray(d)) return {}; const o = {}; let set = null;
    for (const k in KEEP) if (Object.prototype.hasOwnProperty.call(d, k)) { const v = KEEP[k](d[k]); if (v !== undefined) o[k] = v; }
    for (const [k, v] of Object.entries(d.c || {})) { const c = S.slot(k); if (c && (v === 0 || c.opts.some(x => x.id === v))) set = S.withCons(set, k, v); }
    for (const k of Array.isArray(d.b) ? d.b : []) if (S.BUFFS.some(b => b.key === k)) set = S.withBuff(set, k, false);
    for (const [k, v] of Object.entries(d.d && typeof d.d === "object" ? d.d : {})) { const x = S.debSlot(k); if (x && (v === "" || x.opts.some(o => o.key === v))) set = S.withDeb(set, k, v); }
    if (S.MOBS.some(m => m[0] && m[0] === d.m)) set = Object.assign({ cons: {}, buffs: {} }, set, { mob: d.m }); if (set && !S.isDefault(set)) o.set = set; return o;
  }
  // what was changed from the defaults, in a few words: the name of a run
  function label(o) {
    const d = C.DEFAULTS, arms = o.spec === "arms", off = TOGGLES.filter(t => !o[t[0]] && (!arms || t[0] === "ham")).map(t => "no " + t[2].replace(/^(Swap for|Keep) | up$| filler$/g, "")), s = o.set || {};
    if (!arms && String(o.hs) !== d.hs) off.push("Heroic Strike at " + o.hs); if (!arms && Number(o.cleave) !== d.cleave) off.push("Cleave at " + o.cleave); if (o.race !== d.race) off.push(RACES.find(r => r[0] === o.race)[1]);
    for (const [k, v] of Object.entries(s.cons || {})) { const c = S.slot(k); off.push(v ? c.opts.find(x => x.id === v).name : "no " + c.opts[0].name); } for (const k of Object.keys(s.buffs || {})) off.push("no " + S.BUFFS.find(b => b.key === k).name);
    for (const [k, v] of Object.entries(s.deb || {})) { const x = S.debSlot(k); off.push(v ? x.opts.find(o => o.key === v).name : "no " + x.label.toLowerCase() + " debuff"); }
    if (s.mob) off.push("vs " + S.MOBS.find(m => m[0] === s.mob)[1]); return off.length ? off.join(", ") : "our rotation";
  }
  function versus(st) {
    const r = st.res, b = st.base; if (!r || !b || b === r) return "";
    if (b.secs !== r.secs || b.scene !== r.scene) return "<p class='cmp muted'>Different fight from your reference.</p>";
    const v = C.verdict(b, r); return "<p class='cmp'>" + (v.tie ? "<b class='gold'>A tie</b>" : "<b class='" + (v.d > 0 ? "up'>+" : "down'>&minus;") + U.fmt(Math.abs(v.d)) + " DPS</b>") + " <small>vs " + U.esc(b.label) + " (" + U.fmt(b.avg) + ")</small></p>";
  }
  const busyBar = st => { const l = st.load != null && st.load < 1 && !st.done, p = Math.round(100 * (l ? st.load : st.done || 0)); return "<p>" + (l ? "Getting the sim, 7 MB, once" : U.esc(st.what || "Fighting")) + " <b>" + p + "%</b></p><div class='rb'><i style='width:" + p + "%'></i></div>"; };
  function out(g, st, now) {   // under the Simulate button; now = what is known before a run
    if (st.error) return "<p class='down' role='alert'>" + U.esc(st.error) + "</p>"; if (st.busy) return busyBar(st) + (st.many ? "<button type='button' class='ghost' data-simstop>Stop</button>" : "");
    const r = st.res; if (!r || st.stale) return (now || "") + (r ? "<p class='muted'>You changed something. Your last run: " + U.fmt(r.avg) + " DPS.</p>" : "");
    return "<div class='big'><b>" + U.fmt(r.avg) + "</b><small>DPS &plusmn;" + U.fmt(2 * r.se) + "</small></div><small class='muted'>" + U.esc(r.label) + "</small>" + versus(st) + "<div class='two2'><button type='button' class='ghost' data-tab='results'>Details</button><button type='button' class='ghost' data-simbase" + (st.base === r ? " disabled" : "") + ">Compare to this</button></div>";
  }
  const drawer = (html, shut) => "<details class='drawer' data-grp='drawer'" + (shut && shut.drawer ? "" : " open") + "><summary>Fight and stats</summary>" + html + "</details>";
  function side(g, opt, st, stats, tank, now, shut) {   // the drawer is always open on a wide screen, where its title is hidden
    const o = Object.assign({}, C.DEFAULTS, opt), set = o.set || {};
    if (tank) return "<p class='muted'>Our sim plays Arms and Fury. Tank numbers were simmed ahead of time.</p>" + (now || "") + drawer(stats, shut);
    return "<button type='button' class='prime wide' data-simrun" + (st.busy ? " disabled" : "") + ">Simulate</button><div data-sec='simout' aria-live='polite'>" + out(g, st, now) + "</div>" + drawer("<div class='sels quick'>" + pick("scene", "Fight", SCENES, o.scene) + pick("mob", "Enemy", S.MOBS, set.mob || "") + "</div>" + stats, shut);
  }
  function result(g, st) {   // the Results tab
    const r = st.res; if (!r) return "<p class='lead'>No run yet.</p><button type='button' class='prime' data-simrun>Simulate</button>";
    const list = rows(g, r), tot = list.reduce((a, x) => a + x.dmg, 0) || 1, top = list[0] ? list[0].dmg : 1;
    return "<div class='resg'><div><div class='big'><b>" + U.fmt(r.avg) + "</b><small>DPS &plusmn;" + U.fmt(2 * r.se) + "</small></div><p class='muted'>" + U.esc(r.label) + ", " + r.n.toLocaleString("en-US") + " fights of " + U.mmss(r.secs) + "</p>" + versus(st) + "<ol class='brk'>" +
      list.map(x => "<li>" + U.ic(x.s.icon, 30, "", x.s.tip) + "<span><span class='bl'>" + U.esc(x.s.name) + "</span><span class='rb'><i style='width:" + Math.round(100 * x.dmg / top) + "%'></i></span></span><b>" + Math.round(100 * x.dmg / tot) + "%</b><small>" + (x.s.key === "rest" || x.casts < 0.05 ? "" : (x.casts).toFixed(x.casts < 10 ? 1 : 0) + " x " + Math.round(x.dmg / (x.casts || 1)).toLocaleString("en-US")) + "</small></li>").join("") + "</ol></div>" +
      "<div><h3>Your runs</h3><ol class='runs'>" + (st.log || []).map((x, i) => "<li><button type='button' data-simlog='" + i + "' aria-pressed='" + (x === st.base) + "'><b>" + U.fmt(x.avg) + "</b><span>" + U.esc(x.label) + "</span>" + (x === st.base ? "<small>reference</small>" : "") + "</button></li>").join("") + "</ol><p class='muted'>Press one to compare against it.</p></div></div>";
  }
  // Settings: consumables and buffs as icons; green edge = on; the number is what it adds, or what the other choice would change
  function settings(g, opt, st, gains) {
    const o = Object.assign({}, C.DEFAULTS, opt), set = o.set || {}, G = gains || {}, one = o.scene === "one", arms = o.spec === "arms";
    const row = c => { const v = S.cur(set, c.key); return "<div class='conr'><span class='cl'>" + c.label + "</span><div class='cos'>" + c.opts.map(x => { const on = x.id === v, k = "c:" + c.key + ":" + (on ? 0 : x.id), gv = G[k], d = gv && (on ? -gv.d : gv.d);
      return "<button type='button' class='co' data-cons='" + c.key + ":" + x.id + "' aria-pressed='" + on + "' aria-label='" + U.esc(x.name) + (on ? ", on" : "") + "'" + (x.id === 12404 ? "" : U.tip("item:" + x.id)) + ">" + U.ic(x.icon, 40, "") + "<span><b>" + U.esc(x.name) + "</b>" + (x.note ? "<small>" + U.esc(x.note) + "</small>" : "") + "</span>" + (gv ? gain(d, gv.e) : "") + "</button>"; }).join("") + "</div></div>"; };
    const buff = x => { const on = S.buffOn(set, x.key), gv = G["b:" + x.key]; return "<button type='button' class='co' data-buff='" + x.key + "' aria-pressed='" + on + "'>" + U.ic(x.icon, 36, "") + "<span><b>" + x.name + "</b></span>" + (gv ? gain(on ? -gv.d : gv.d, gv.e) : "") + "</button>"; };
    // a pair that does not stack is one pick: pressing the one that is on leaves neither
    const deb = x => { const v = S.debOf(set, x.key); return "<div class='debr'><span class='cl'>" + x.label + ": pick one</span><div class='cos col'>" + x.opts.map(y => { const on = y.key === v, gv = G["d:" + x.key + ":" + (on ? "" : y.key)], dd = gv && (on ? -gv.d : gv.d);
      return "<button type='button' class='co' data-deb='" + x.key + ":" + y.key + "' aria-pressed='" + on + "' aria-label='" + y.name + (on ? ", on" : "") + "'>" + U.ic(y.icon, 36, "") + "<span><b>" + y.name + "</b><small>" + (x.note || "one or the other, they do not stack") + "</small></span>" + (gv ? gain(dd, gv.e) : "") + "</button>"; }).join("") + "</div></div>"; };
    return "<div class='setg'><div><h3>Encounter</h3><div class='sels'>" + pick("scene", "Fight", SCENES, o.scene) + pick("mob", "Enemy type", S.MOBS, set.mob || "") + "</div><label class='rng'>Fight length <output>" + U.mmss(o.secs) + "</output><input type='range' min='20' max='420' step='10' value='" + o.secs + "' data-simopt='secs'></label>" +
      "<h3>Player</h3><div class='sels'>" + pick("race", "Race", RACES, o.race) + pick("n", "Fights per run", COUNTS, o.n) + "</div><h3>Rotation</h3>" + (arms ? "<p class='muted'>wowsims' own Arms rotation, as it ships: stance dance for Overpower and Rend, Slam, Mortal Strike, Sweeping Strikes with adds.</p>" : "<div class='sels'>" + (one ? pick("hs", "Heroic Strike at", HS, o.hs) : pick("cleave", "Cleave at", CL, o.cleave)) + "</div>") + "<div class='togs'>" +
      TOGGLES.filter(t => !arms || t[0] === "ham").map(([k, a, l]) => { const gv = G["r:" + k]; return "<label class='tog'><input type='checkbox' data-simopt='" + k + "'" + (o[k] ? " checked" : "") + ">" + U.ic((U.own(g.abilities, a) || { icon: "ability_shockwave" }).icon, 26, "") + l + (gv ? gain(o[k] ? -gv.d : gv.d, gv.e) : "") + "</label>"; }).join("") + "</div></div>" +
      "<div><div class='hh'><h3>Consumables</h3></div>" + S.CONS.map(row).join("") + "</div><div><h3>Raid buffs and debuffs</h3><div class='cos col'>" + S.BUFFS.map(buff).join("") + "</div>" + S.DEBUFFS.map(deb).join("") + "</div></div>" +
      "<div class='gbar'><button type='button' class='prime' data-gains" + (st.busy ? " disabled" : "") + ">Work out every gain on my gear</button><span class='muted'>" + (G.note || "About a minute. The number is DPS: what it adds now, or what switching to it would change.") + "</span>" + (S.isDefault(set) ? "" : "<button type='button' class='ghost' data-setreset>Back to our defaults</button>") + "</div>";
  }
  const about = "<details class='more'><summary>What this sim is</summary><ul><li>Our own copy of the open-source wowsims Forever sim, kept in step with it (last synced 17 Dec), changed only where raid logs disagree with it.</li><li>Main change: an off-hand crit gives 2.5 times the base rage, not 3 times. Read from 124 dual-wielding warriors' Forever logs.</li><li>Second change: the raid's damage gives you rage, as it does in a real fight. About 80 rage a minute, and each boss its own, read from Fury warriors' kills. It adds about 30 DPS and changes no gear pick.</li><li>Third: Rumination's extra strike as 16 Fury warriors' logs show it. It comes on 46% of misses, and in the off hand it can set off Windfury Totem.</li><li>Fourth: Riftbite's proc at the rate the logs show, 14% of its hand's hits. Teebu's Blazing Longsword's proc is left out: the game gives no rate and nobody in the logs wields it.</li><li>It plays the rotation on this page, perfectly. You will be lower. Use it to compare, not to promise.</li></ul></details>";
  const api = { toLink, fromLink, side, out, result, settings, rows, label, gain, about, SCENES, RACES };
  if (node) module.exports = api; else root.ViewSim = api;
})(typeof window !== "undefined" ? window : globalThis);
