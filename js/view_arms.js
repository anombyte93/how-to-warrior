// Arms (data/guide.json "arms"): the two-hander list on the Gear tab, the rotation as the sim plays it, and the Arms vs Fury page.
// The numbers here were made ahead of time and come from guide.json "arms" and from nowhere else; with Arms picked, Simulate plays Arms itself.
(function (root) {
  "use strict";
  const node = typeof module !== "undefined" && module.exports;
  const U = node ? require("./ui.js") : root.GuideUI, M = node ? require("./model.js") : root.GuideModel, Lo = node ? require("./loot.js") : root.Loot;
  const SLOTS = ["head", "neck", "shoulder", "back", "chest", "wrist", "hands", "waist", "legs", "feet", "finger1", "finger2", "trinket1", "trinket2", "mh", "ranged"];
  const LABEL = { head: "Head", neck: "Neck", shoulder: "Shoulders", back: "Back", chest: "Chest", wrist: "Wrists", hands: "Hands", waist: "Waist", legs: "Legs",
    feet: "Feet", finger1: "Ring", finger2: "Ring", trinket1: "Trinket", trinket2: "Trinket", mh: "Two-hander", ranged: "Ranged" };
  const FIGHT = { st: "One boss", mt: "Boss + adds" };
  const num = v => typeof v === "number" && isFinite(v);
  const dps = (sc, v) => "<b data-arms-dps='" + sc + "'>" + (num(v) ? U.fmt(v) : "not simmed") + "</b>";
  const sg = v => num(v) ? "<i class='gn " + (v >= 0 ? "up" : "down") + "'>" + (v >= 0 ? "+" : "&minus;") + U.fmt(Math.abs(v)) + "</i>" : "-";
  function label(m) {
    return "<div class='gc'><b>How these numbers were made</b><ul>" +
      "<li>Sim: " + U.esc(m.sim) + "</li><li>Talents: <code>" + U.esc(m.talents) + "</code> (" + U.esc(m.talents_note || "") + ")</li>" +
      "<li>Rotation: " + U.esc(m.rotation) + "</li><li>Fights: " + U.esc(m.fights) + "</li>" + (m.potion ? "<li>Potions: " + U.esc(m.potion) + "</li>" : "") +
      "<li>Simmed: " + U.esc(m.date) + "</li></ul></div>" +
      "<div class='gc weak'><b>Not verified</b><ul>" + (m.not_verified || []).map(x => "<li>" + U.esc(x) + "</li>").join("") + "</ul></div>";
  }
  function versus(a) {
    return "<table class='armsvs'><thead><tr><th>Fight</th><th>Arms</th><th>Fury</th><th>Arms vs Fury</th></tr></thead><tbody>" +
      ["st", "mt"].map(sc => { const v = U.own(a.versus || {}, sc) || {}, ar = U.own(v, "arms"), fu = U.own(v, "fury");
        return "<tr><td>" + FIGHT[sc] + "</td><td>" + dps(sc, ar) + "</td><td>" + (num(fu) ? U.fmt(fu) : "not simmed") + "</td><td>" + (num(ar) && num(fu) ? sg(ar - fu) : "-") + "</td></tr>"; }).join("") +
      "</tbody></table><p class='muted'>" + U.esc(a.versus_note || "") + "</p>" + versusPre(a);
  }
  // the same question in pre-raid gear: the gear most raiders wear in the first weeks
  function versusPre(a) {
    const vp = U.own(a, "versus_pre"); if (!vp || !["st", "mt"].every(sc => num((vp[sc] || {}).arms) && num((vp[sc] || {}).fury))) return "";
    return "<h4>In pre-raid gear</h4><table class='armsvs'><thead><tr><th>Fight</th><th>Arms</th><th>Fury</th><th>Arms vs Fury</th></tr></thead><tbody>" +
      ["st", "mt"].map(sc => "<tr><td>" + FIGHT[sc] + "</td><td><b>" + U.fmt(vp[sc].arms) + "</b></td><td>" + U.fmt(vp[sc].fury) + "</td><td>" + sg(vp[sc].arms - vp[sc].fury) + "</td></tr>").join("") +
      "</tbody></table><p class='muted'>" + U.esc(a.versus_pre_note || "") + "</p>";
  }
  function kits(a, items) {
    const k = sc => (U.own(a.kits || {}, sc) || {}).kit || {}, ench = (sc, s) => { const e = (k(sc)[s] || [0, 0])[1]; return e ? " <small class='muted'>" + U.esc(U.own(a.ench || {}, String(e)) || "enchant " + e) + "</small>" : ""; };
    return "<table class='armskit'><thead><tr><th>Slot</th><th>" + FIGHT.st + "</th><th>" + FIGHT.mt + "</th></tr></thead><tbody>" +
      SLOTS.map(s => "<tr><td>" + LABEL[s] + "</td>" + ["st", "mt"].map(sc => { const i = (k(sc)[s] || [0])[0];
        return "<td>" + (i ? U.itemLink(i, items, 20) + ench(sc, s) : "<span class='muted'>empty</span>") + "</td>"; }).join("") + "</tr>").join("") + "</tbody></table>" +
      "<p>" + ["st", "mt"].map(sc => { const u = U.own(a.links || {}, sc); return u && /^https:\/\/wowsims\.com\//.test(u) ? "<a href='" + U.esc(u) + "' target='_blank' rel='noopener'>Open the " + FIGHT[sc].toLowerCase() + " kit in wowsims</a>" : ""; }).filter(Boolean).join(" &middot; ") + "</p>";
  }
  // every two-hander against the one the kit wears, so a PvP rank weapon above it reads as what it is: better, and left out of the kit
  const pvp = w => /^PvP rank/.test(w.src || ""), ownOf = (a, sc) => ((((U.own(a.kits || {}, sc) || {}).kit || {}).mh) || [0])[0];
  const baseOf = (a, sc) => { const o = ownOf(a, sc), w = (U.own(a.weapons || {}, sc) || []).find(x => x.id === o); return w ? w.dps : null; };
  function weapons(a, items) {
    return ["st", "mt"].map(sc => { const ws = U.own(a.weapons || {}, sc) || []; if (!ws.length) return "";
      const own = ownOf(a, sc), base = baseOf(a, sc), dw = U.own(a.dual_wield || {}, sc), vs = v => base === null ? "-" : sg(v - base);
      // a second column where an enemy type moves the answer: the same rows on a Humanoid (Temerabor's Attack Power counts there)
      const me = ws.find(w => w.id === own), hum = !!me && num(me.hum) && ws.every(w => num(w.hum)), hv = w => w.id === own ? "In the kit" : sg(w.hum - me.hum);
      return "<h4>" + FIGHT[sc] + "</h4><table class='armsw'><thead><tr><th>Weapon</th><th>Where from</th><th>vs the kit's" + (hum ? ", any enemy" : "") + "</th>" + (hum ? "<th>On a Humanoid</th>" : "") + "</tr></thead><tbody>" +
        ws.map(w => "<tr><td>" + U.itemLink(w.id, items, 20) + "</td><td><small>" + U.esc(w.src || "") + (pvp(w) ? ": not in the kit" : "") + "</small></td><td>" + (w.id === own ? "In the kit" : vs(w.dps)) + "</td>" + (hum ? "<td>" + hv(w) + "</td>" : "") + "</tr>").join("") +
        (num(dw) ? "<tr><td>Two one-handers instead (Arms talents)</td><td><small>" + U.esc(a.dual_wield_note || "") + "</small></td><td>" + vs(dw) + "</td>" + (hum ? "<td></td>" : "") + "</tr>" : "") +
        "</tbody></table>"; }).join("");
  }
  // ---- the two-handers and the enemy picked (guide.json "arms".enemy, tools/bake_enemy.mjs): all of the Arms pool on the Arms raid kit, against
  // any enemy and each enemy type. A creature family ("Orc") has no weapon of its own, so it reads the any-enemy numbers.
  const FOE = { MobTypeBeast: "a Beast", MobTypeDemon: "a Demon", MobTypeDragonkin: "a Dragonkin", MobTypeElemental: "an Elemental", MobTypeGiant: "a Giant", MobTypeHumanoid: "a Humanoid", MobTypeMechanical: "a Mechanical", MobTypeUndead: "an Undead" };
  const foe = m => FOE[m] ? m : "", against = m => "against " + (FOE[m] || "any enemy"), scenOf = s => s === "mt" ? "mt" : "st";
  const enemy = (g, sc, m) => { const E = U.own(U.own(g, "arms") || {}, "enemy"); return E && U.own(U.own(E.rows || {}, sc) || {}, foe(m)) || null; };
  const noiseOf = (g, sc) => { const E = U.own(U.own(g, "arms") || {}, "enemy"); return E && num((E.noise || {})[sc]) ? E.noise[sc] : 2; };
  const isPvp = it => it.k === "pvp", unseen = it => it.k === "unseen" || !!(it.ah && !it.ah.seen);
  // each two-hander's DPS in this fight. A pre-raid kit has a run of its own (gear.swaps); how the enemy moves a weapon comes from the raid kit's
  function values(g, sc, mob, key) {
    const now = enemy(g, sc, mob), any = enemy(g, sc, ""), t = key && key !== "arms_raid" && (g.presets || []).some(p => p.key === key && p.spec === "arms") ? U.own(U.own(g.gear.swaps || {}, key) || {}, sc) : null;
    if (t) return i => { const v = t["mh|" + i]; return num(v) ? v + (now && any && num(now[i]) ? now[i] - any[i] : 0) : null; };
    if (now) return i => num(now[i]) ? now[i] : null; const l = U.own(U.own(U.own(g, "arms") || {}, "weapons") || {}, sc) || []; return i => { const w = l.find(x => x.id === i); return w ? w.dps : null; };
  }
  // the two-hander a ready-made kit should hold here. The raid kit takes the best one that is not a PvP rank reward or an unseen craft; a pre-raid
  // kit also leaves raid drops, and changes its own weapon only for a gap over the sim's noise
  function best2h(g, items, scen, mob, key, own) {
    const sc = scenOf(scen), A = U.own(g, "arms") || {}, pre = key && key !== "arms_raid", v = values(g, sc, mob, key); if (!A.enemy) return own;
    if (!pre) return U.own(U.own(A.enemy.best || {}, sc) || {}, foe(mob)) || own;
    let top = own; for (const i of A.pool2h || []) { const it = items[String(i)] || {}; if (isPvp(it) || unseen(it) || it.k === "raid" || it.k === "crafted" || v(i) === null) continue; if (v(i) > v(top) + (top === own ? noiseOf(g, sc) : 0)) top = i; } return top;
  }
  // a ready-made Arms kit as worn against this enemy: the same kit, with that two-hander (the weapon enchant stays on)
  function forEnemy(g, items, kit, scen, mob, key) { const own = M.id(kit, "mh"), b = best2h(g, items, scen, mob, key, own); if (!b || b === own) return kit; const k = M.copy(kit); k.mh = [b, (kit.mh || [0, 0])[1]]; k.oh = [0, 0]; return k; }
  // every two-hander, best first, against the one `own` (the kit's, or the one you wear): [{ id, d, no, tie, me, pvp, raid, owned }]
  function weaponRows(g, items, o) {
    const sc = scenOf(o.scen), v = values(g, sc, o.mob, o.key), noise = noiseOf(g, sc), pool = (U.own(g, "arms") || {}).pool2h || [], all = pool.map(id => ({ id, v: v(id) })).filter(x => x.v !== null).sort((x, y) => y.v - x.v); if (!all.length) return [];
    const ref = all.find(x => x.id === o.own) || all[0]; return all.map((x, i) => { const it = items[String(x.id)] || {}, d = Math.round((x.v - ref.v) * 10) / 10, me = x.id === ref.id; return { id: x.id, d, no: i + 1, me, tie: !me && Math.abs(d) <= noise, pvp: isPvp(it), raid: it.k === "raid" || it.k === "token", owned: !!(o.owned && o.owned.has(x.id)) }; });
  }
  // the enemies a two-hander gains on: its number there against any enemy, beside what the middle weapon of the list does (a type changes them all a little)
  function likes(g, sc, id) {
    const any = enemy(g, sc, ""); if (!any || !num(any[id])) return []; const pool = Object.keys(any), out = [];
    for (const m of Object.keys(FOE)) { const e = enemy(g, sc, m); if (!e || !num(e[id])) continue; const ds = pool.filter(i => num(e[i])).map(i => e[i] - any[i]).sort((x, y) => x - y), d = Math.round(e[id] - any[id] - ds[ds.length >> 1]); if (d >= 8) out.push([m, d]); }
    return out.sort((x, y) => y[1] - x[1]);
  }
  const nameOf = (items, i) => (items[String(i)] || {}).n || "item " + i;
  // why the kit holds this two-hander: the runner-up here, and the enemies another one is better against
  function whyWeapon(g, items, scen, mob, key, own) {
    const sc = scenOf(scen), A = U.own(g, "arms") || {}; if (!A.enemy) return [];
    const ok = r => !r.pvp && !unseen(items[String(r.id)] || {}) && (key === "arms_raid" || !key || !r.raid && (items[String(r.id)] || {}).k !== "crafted"), l = weaponRows(g, items, { scen, mob, key, own }), next = l.find(r => ok(r) && !r.me), out = [];
    if (next) out.push("Best two-hander found " + against(mob) + ": " + (next.tie ? "a tie with " + nameOf(items, next.id) + " (" + U.fmt(Math.abs(next.d)) + " DPS apart)." : next.d < 0 ? U.fmt(-next.d) + " DPS over " + nameOf(items, next.id) + "." : nameOf(items, next.id) + " reads " + U.fmt(next.d) + " higher alone."));
    const by = {}; for (const m of ["", ...Object.keys(FOE)]) { if (m === foe(mob)) continue; const b = best2h(g, items, scen, m, key, own); if (b === own) continue; const r = weaponRows(g, items, { scen, mob: m, key, own }).find(x => x.id === b); if (r && !r.tie && r.d > 0) (by[b] = by[b] || []).push([m, r.d]); }
    for (const [b, ms] of Object.entries(by)) out.push("Hold " + nameOf(items, b) + " " + ms.map(([m, d]) => against(m) + " (+" + U.fmt(d) + ")").join(", ") + "."); const p = l.find(r => r.pvp && r.d > noiseOf(g, sc)); if (p) out.push(nameOf(items, p.id) + " is " + U.fmt(p.d) + " DPS better, but it is a PvP rank reward, and the ready-made kits leave those out."); return out;
  }
  // the line over the gear: which two-hander this enemy asks for
  function enemyLine(g, items, scen, mob, own) { const r = foe(mob) && weaponRows(g, items, { scen, mob, own }).find(x => !x.me && !x.pvp && !unseen(items[String(x.id)] || {})); return !r ? "" : "<b>" + against(mob).replace(/^a/, "A") + ":</b> hold " + U.esc(nameOf(items, own)) + (r.tie ? ", level with " : r.d < 0 ? ", <b class='up'>+" + U.fmt(-r.d) + " DPS</b> over " : ", close to ") + U.esc(nameOf(items, r.id)) + "."; }
  // Gear tab, beside the kit: all of them, twelve at first; a search and three filters; one press wears it (the weapon enchant stays on)
  const TWOF = [["raid", "Raid"], ["pvp", "PvP rank"], ["owned", "Only mine"]], FIRST2 = 12;
  function twoList(g, items, o) {
    const rows = weaponRows(g, items, o), q = String(o.q || "").trim().toLowerCase(), f = o.filter || {}, it = id => items[String(id)] || {}; if (!rows.length) return "<p class='muted'>Not simmed yet.</p>";
    const hit = rows.filter(r => (!q || nameOf(items, r.id).toLowerCase().includes(q)) && !(f.raid && r.raid) && !(f.pvp && r.pvp) && !(f.owned && !r.owned)), top = o.more || q ? hit : hit.filter((r, i) => i < FIRST2 || r.me || r.id === o.worn);
    const li = r => { const why = [r.pvp ? "A PvP rank reward: left out of the ready-made kits." : "", r.tie ? "Inside the sim's noise (" + U.fmt(noiseOf(g, scenOf(o.scen))) + " DPS): call it a tie." : "", ...likes(g, scenOf(o.scen), r.id).map(([m, d]) => "Worth about " + d + " DPS more " + against(m) + ".")].filter(Boolean);
      return "<li><button type='button' class='rk" + (r.no === 1 ? " first" : "") + "' data-wpn='" + Number(r.id) + "'" + U.tip("item:" + r.id) + U.note(why) + " aria-pressed='" + (r.id === o.worn) + "'><span class='no'>" + r.no + "</span><span class='rd'><b>" + (r.me ? "0.0" : r.tie ? "<span class='tie'>tie</span>" : "<span class='" + (r.d > 0 ? "up" : "down") + "'>" + (r.d > 0 ? "+" : "&minus;") + U.fmt(Math.abs(r.d)) + "</span>") + "</b><small>" + (r.me ? o.yours ? "yours" : "this kit" : r.tie ? (r.d > 0 ? "+" : r.d < 0 ? "&minus;" : "") + U.fmt(Math.abs(r.d)) : "DPS") + "</small></span><span class='ri'>" +
        "<span class='ics'><span class='iw q" + (it(r.id).q || 0) + "'>" + U.ic(it(r.id).i, 28, "") + "</span>" + (r.pvp ? "<span class='tag bad'>PvP rank</span>" : r.raid ? "<span class='tag raid'>Raid</span>" : "") + (r.owned ? "<span class='tag ok'>yours</span>" : "") + "</span><span class='wn'>" + U.esc(nameOf(items, r.id)) + "</span></span></button>" + Lo.link(g.loot, items, r.id) + "</li>"; };
    return "<ol class='ladder wpl twoh'>" + top.map(li).join("") + "</ol><p class='muted wc'>" + (hit.length ? (top.length < hit.length ? "Showing " + top.length + " of " + hit.length + ". <button type='button' class='lnk' data-twomore>Show all " + hit.length + "</button>" : hit.length + " of " + rows.length + " two-handers.") : "None of the " + rows.length + " two-handers match.") + "</p>";
  }
  function rank(g, items, scen, kit, key, o) {   // o = { mob, own: the kit's own two-hander here, owned: Set, q, more, filter, yours }
    const x = o || {}, sc = scenOf(scen), A = U.own(g, "arms"); if (!A) return "<h3>Two-handers</h3><p class='muted'>Not simmed yet.</p>"; const left = Object.keys(items).filter(i => M.twoH(items[i])).length - (A.pool2h || []).length;
    const own = x.own || M.id(kit, "mh"), f = x.filter || {}, dw = U.own(A.dual_wield || {}, sc), base = foe(x.mob) || key && key !== "arms_raid" ? null : values(g, sc, "", key)(own);
    return "<h3>Two-handers <small class='muted'>" + FIGHT[sc].toLowerCase() + ", " + against(x.mob) + "</small></h3><p class='muted wnote'>Every one worth simming, against " + (x.yours ? "yours" : "this kit's own") + ", nothing else changed. Press one to wear it.</p>" +
      "<div class='twof'><input type='search' data-twoq placeholder='Find a two-hander' aria-label='Find a two-hander' value='" + U.esc(x.q || "") + "'>" + TWOF.filter(t => t[0] !== "owned" || x.owned).map(([k, l]) => "<button type='button' class='fchip' data-twof='" + k + "' aria-pressed='" + (k === "owned" ? !!f.owned : !f[k]) + "'>" + l + "</button>").join("") + "</div>" +
      "<div data-sec='twolist'>" + twoList(g, items, { scen, mob: x.mob, key, own, worn: M.id(kit, "mh"), owned: x.owned, q: x.q, more: x.more, filter: f, yours: x.yours }) + "</div>" +
      "<p class='muted wc'>" + left + " more two-handers are left out: low item level or quality, or no known source." + (num(dw) && num(base) ? " Two one-handers with Arms talents: " + U.fmt(Math.abs(dw - base)) + " DPS " + (dw < base ? "less" : "more") + "." : "") + "</p>";
  }
  // the rotation as the sim plays it: the pull, then the first line that is ready
  function rotation(g, mode) {
    const a = g && U.own(g, "arms"), r = a && U.own(a, "rotation"); if (!r) return "<p class='muted'>No Arms rotation yet.</p>";
    const ab = k => U.own(a.abilities || {}, k) || U.own(g.abilities || {}, k) || { name: k, icon: "ability_shockwave" }, mt = mode === "mt";
    const li = (x, t) => { const b = ab(x[0]); return "<li><span class='rs'" + (b.tip ? U.tip(b.tip) : "") + ">" + U.ic(b.icon, 40, b.name) + "</span><span><b>" + U.esc(b.name) + "</b><small>" + U.esc(x[1]) + "</small></span>" + (t ? "<i>" + U.esc(x[2]) + "</i>" : "") + "</li>"; };
    return U.tabs("rot", [["st", "One boss"], ["mt", "Boss + adds"]], mt ? "mt" : "st") + "<p class='lead'>" + U.esc(r.note || "") + "</p><h3>Before the pull</h3><ol class='arot pull'>" + (r.pull || []).map(x => li(x, true)).join("") + "</ol>" +
      "<h3>Then: the first one that is ready</h3><ol class='arot'>" + (U.own(r, mt ? "mt" : "st") || []).map(x => li(x)).join("") + "</ol>" + (!mt && r.counts ? "<p class='muted'>" + U.esc(r.counts) + "</p>" : "") +
      (study(g) ? learn(g, mode) + mistakes(g, mode) + logs(g, {}) : "") + "<p class='muted'>The pull and the cooldowns fight by fight are on each boss page under Fights, and the Quiz tab has an Arms quiz. The practice tool is written for Fury so far.</p>";
  }
  // "New to Arms?" (guide.json "arms".guide): a study on the Arms pre-raid kit, 20,000 fights a run, and what the top Arms warriors
  // press in Warcraft Logs. One boss, or the boss with adds (the two fights the Arms kits are made for).
  const study = g => { const a = g && U.own(g, "arms"), u = a && U.own(a, "guide"); return u && u.learn && u.rule && u.dps ? u : null; };
  const n0 = v => Number(v).toLocaleString("en-US"), sgn = v => (v > 0 ? "+" : v < 0 ? "&minus;" : "") + n0(Math.abs(v));
  const abi = (g, k, size) => { const a = U.own((U.own(g, "arms") || {}).abilities || {}, k) || U.own(g.abilities || {}, k) || { name: k, icon: "ability_shockwave" }; return U.ic(a.icon, size || 40, a.name, a.tip); };
  const card = (title, list, cls) => "<div class='gc " + (cls || "") + "'><b>" + title + "</b><ul>" + list.map(x => "<li>" + x + "</li>").join("") + "</ul></div>";
  const fight = mode => mode === "mt" ? "adds" : "one";
  function overview(g) {
    const u = study(g), a = g.arms, lost = Math.round(-100 * u.buff.one.solo / u.dps.one), wf = Math.round(-100 * u.buff.one.no_windfury / u.dps.one);
    const vp = U.own(a, "versus_pre"), lead = vp && vp.st && num(vp.st.arms) && num(vp.st.fury) ? Math.round(vp.st.arms - vp.st.fury) : null;   // both kits from the same night's sim, or nothing
    return "<p class='lead'>Arms swings one big two-hander. Mortal Strike, Overpower and Execute do the damage, and Windfury Totem makes it work. Start with three buttons. Add one habit at a time.</p>" +
      "<div class='jump'><button type='button' class='prime' data-tab='rotation'>Show me the rotation</button><button type='button' class='ghost' data-tab='gear'>Open the sim</button><button type='button' class='ghost' data-tab='arms'>Arms or Fury?</button><button type='button' class='ghost' data-import>Use my gear</button></div>" +
      "<div class='gcs'>" + card("Good at", ["Adds: " + n0(u.dps.adds) + " DPS with adds on the boss, " + n0(u.dps.one) + " on the boss alone", "The last 20%: Execute is worth " + n0(Math.round(-u.rule.one.no_exec)) + " DPS"].concat(lead > 0 ? ["Pre-raid gear: " + n0(lead) + " DPS over the Fury pre-raid kit on one boss"] : []), "ok") +
      card("Bad at", ["No Windfury Totem: " + sgn(u.buff.one.no_windfury) + " DPS, " + wf + "% of your damage", "Being alone: " + lost + "% less damage without raid buffs", "Moving: a real kill loses presses, and the filler goes first"], "weak") + "</div>" +
      "<p class='muted'>Numbers: the Arms pre-raid kit, full raid buffs, perfect play in our sim, " + U.esc(String((u.made || {}).date || "")) + ". Expect less in a real raid.</p>";
  }
  // four steps, each with what it adds; the bar is the share of the full rotation
  const STEPS = [
    { t: "Three buttons", ab: { st: ["mortal_strike", "execute", "heroic_strike"], mt: ["sweeping", "mortal_strike", "execute", "cleave"] },
      st: ["Stay in Battle Stance.", "Mortal Strike every time it is ready.", "Under 20% health: Execute.", "80 rage or more: queue Heroic Strike."],
      mt: ["Sweeping Strikes whenever 2 or more enemies are up.", "Mortal Strike every time it is ready.", "Under 20% health: Execute.", "40 rage or more: queue Cleave."] },
    { t: { st: "Slam", mt: "Whirlwind" }, ab: { st: ["slam"], mt: ["berserker_stance", "whirlwind", "battle_stance"] },
      st: ["Slam every time it is ready, ahead of Mortal Strike.", "It has a cooldown here and does not hold up your swing.", "Not under 20%: Execute there."],
      mt: ["Whirlwind ready and 25 to 40 rage: Berserker Stance, Whirlwind, back to Battle.", "With 4 or more enemies, at any rage."] },
    { t: { st: "The Battle Stance three", mt: "The single-target buttons" }, ab: { st: ["overpower", "rend", "spearing"], mt: ["slam", "overpower", "rend", "spearing"] },
      st: ["Overpower the moment it lights up.", "Keep Rend on the boss, not under 20%.", "Spearing Strike when ready: it gives rage."],
      mt: ["Slam when ready, ahead of Mortal Strike.", "Overpower the moment it lights up.", "Keep Rend up; Spearing Strike when ready."] },
    { t: "Fill the gaps", ab: ["hamstring"],
      st: ["Nothing ready? Hamstring: under Windfury Totem it can set off an extra swing.", "Top players fit in about a third of the sim's Hamstrings."], mt: ["Nothing ready? Hamstring, under Windfury Totem.", "Rage first for Cleave and Whirlwind."] }];
  function learn(g, mode) {
    const u = study(g); if (!u) return ""; const mt = mode === "mt", m = mt ? "mt" : "st", v = u.learn[fight(mode)], full = v[v.length - 1];
    return "<h3>Learn it in four steps</h3><p class='muted'>" + (mt ? "The boss with adds coming in." : "One boss.") + " Cooldowns and potions are in every step. Move on when a step feels automatic.</p><ol class='learn'>" + STEPS.map((x, i) => { const p = Math.round(100 * v[i] / full);
      return "<li><div class='lh'><i>" + (i + 1) + "</i><b>" + (typeof x.t === "string" ? x.t : x.t[m]) + "</b><em>" + (i ? sgn(v[i] - v[i - 1]) + " DPS" : n0(v[0]) + " DPS") + "</em></div><div class='ics'>" + (Array.isArray(x.ab) ? x.ab : x.ab[m]).map(k => abi(g, k)).join("") +
        "</div><ul>" + x[m].map(l => "<li>" + l + "</li>").join("") + "</ul><div class='rb'><i style='width:" + p + "%'></i></div><small>" + p + "% of the full rotation</small></li>"; }).join("") + "</ol>";
  }
  const COSTS = { no_exec: "Never using Execute", no_op: "Never using Overpower", no_ham: "No Hamstring in the gaps", no_rend: "Never using Rend", no_slam: "Never using Slam", no_spear: "Never using Spearing Strike", no_reck: "Never using Recklessness",
    no_hs: "Never using Heroic Strike", hs40: "Heroic Strike from 40 rage, not 80", ms_first: "Mortal Strike ahead of Slam", no_sweep: "Never using Sweeping Strikes", no_ww: "Never using Whirlwind", no_cleave: "Never using Cleave" };
  function mistakes(g, mode) {
    const u = study(g); if (!u) return ""; const r = u.rule[fight(mode)], L = Object.keys(COSTS).filter(k => typeof r[k] === "number" && r[k] < -0.5).map(k => [COSTS[k], r[k]]).sort((a, b) => a[1] - b[1]), top = Math.max(1, ...L.map(x => -x[1]));
    const tie = typeof r.hs60 === "number" && Math.abs(r.hs60) < 4 ? "<p class='muted'>Heroic Strike from 60 rage instead of 80: " + sgn(r.hs60) + " DPS, too little to matter.</p>" : "";
    return "<h3>What each mistake costs</h3><ul class='costs'>" + L.map(([t, v]) => "<li><span>" + t + "</span><span class='rb'><i style='width:" + Math.round(100 * -v / top) + "%'></i></span><b class='down'>" + sgn(Math.round(v)) + "</b></li>").join("") + "</ul>" + tie +
      "<p class='muted'>DPS lost against the full rotation on the Arms pre-raid kit, 20,000 fights each; differences under " + n0(Math.ceil(2 * (u.se || {})[fight(mode)] || 2)) + " DPS are luck.</p>";
  }
  function logs(g, items) {
    const u = study(g), L = u && u.logs; if (!L) return ""; const w = (L.weapons || [])[0], d = L.destiny || {}, nm = i => (items && items[String(i)] || {}).n || (i === 647 ? "Destiny" : "item " + i);
    return "<h3>What the top Arms warriors do</h3><p class='muted'>The " + n0(L.warriors) + " best-placed Arms warriors on Hyjal Summit in Warcraft Logs, " + n0(L.kills) + " boss kills, read on " + U.esc(L.date) + ". Presses in 3 minutes of a kill, next to the sim's on one boss.</p>" +
      "<table class='armsvs'><thead><tr><th>Button</th><th>Top players</th><th>Our sim</th></tr></thead><tbody>" + L.rows.map(([k, name, a, b]) => "<tr><td>" + abi(g, k, 22) + " " + U.esc(name) + "</td><td>" + U.fmt(a) + "</td><td>" + U.fmt(b) + "</td></tr>").join("") + "</tbody></table>" +
      "<ul class='tips'><li><span>Same buttons, same order of worth. A real kill has moving and mechanics in it: they fit in about four fifths of the sim's Mortal Strikes and Overpowers, and a third of its Hamstrings.</span></li>" +
      (w ? "<li><span>" + n0(w[1]) + " of the " + n0(L.warriors) + " wield " + U.esc(nm(w[0])) + ". Its Strength proc is up " + n0(d.up) + "% of a kill in the logs, " + U.fmt(d.per_min) + " times a minute; the sim gives " + n0(d.sim_up) + "% with a Hamstring in every gap and " + n0(d.sim_up_noham) + "% with none.</span></li>" : "") +
      "<li><span>" + n0(L.ranked) + " Arms warriors are ranked on every Hyjal boss, and the best of them are level with the best Fury warriors.</span></li>" +
      (L.reck && L.reck.bosses ? "<li><span>Recklessness: most of them use it on " + n0(L.reck.used_on) + " of the " + n0(L.reck.bosses) + " bosses only. The sim uses it every fight, where it is worth " + n0(Math.round(-u.rule.one.no_reck)) + " DPS.</span></li>" : "") +
      (L.also ? "<li><span>On bosses with adds they also press Whirlwind " + U.fmt(L.also.Whirlwind) + ", Cleave " + U.fmt(L.also.Cleave) + " and Sweeping Strikes " + U.fmt(L.also["Sweeping Strikes"]) + " times in 3 minutes.</span></li>" : "") + "</ul>";
  }
  function worth(g) {
    const u = study(g), c = (g.consumables || []).map(x => Object.assign({ one: u.cons.one[String(x.id)], adds: u.cons.adds[String(x.id)] }, x)).filter(x => typeof x.one === "number").sort((a, b) => b.one + b.adds - a.one - a.adds), top = Math.max(1, ...c.map(x => x.adds));
    return "<p class='lead'>Buy from the top down. Each line is the DPS you lose without it.</p><ul class='costs ci'>" + c.map(x => "<li>" + U.ic(x.icon, 34, "", "item:" + Number(x.id)) + "<span><a href='" + U.wh(x.id) + "' target='_blank' rel='noopener' data-tip='item:" + Number(x.id) + "'>" + U.esc(x.name) + "</a></span><span class='rb'><i style='width:" + Math.round(100 * Math.max(0, x.adds) / top) + "%'></i></span><b>" + n0(Math.max(0, x.one)) + " <small>boss</small></b><b>" + n0(Math.max(0, x.adds)) + " <small>adds</small></b></li>").join("") + "</ul>";
  }
  const RACE = [["Horde", [["WindshaperSkyborne", "Skyborne"], ["Undead", "Undead"], ["Orc", "Orc"], ["Troll", "Troll"], ["Tauren", "Tauren"]]], ["Alliance", [["HighOrderSkyborne", "Skyborne"], ["NightElf", "Night Elf"], ["Human", "Human"], ["Gnome", "Gnome"], ["Dwarf", "Dwarf"]]]];
  function races(g) {
    const u = study(g), s = u.race, all = Object.values(s.one).concat(Object.values(s.adds)), top = Math.max(0.1, ...all), pc = v => v > 0 ? "+" + v.toFixed(1) + "%" : v < 0 ? "&minus;" + (-v).toFixed(1) + "%" : "0%";
    return "<p class='lead'>Play the one you like. Best to worst is about " + (Math.max(...Object.values(s.one)) - Math.min(...Object.values(s.one))).toFixed(1) + "% on a boss.</p><div class='gcs'>" + RACE.map(([f, l]) => "<div class='gc'><b>" + f + "</b><ul class='costs rc'>" + l.slice().sort((a, b) => s.one[b[0]] - s.one[a[0]]).map(([k, t]) =>
      "<li><span>" + t + "</span><span class='rb'><i style='width:" + Math.max(0, Math.round(100 * s.one[k] / top)) + "%'></i></span><b>" + pc(s.one[k]) + " <small>boss</small></b><b>" + pc(s.adds[k]) + " <small>adds</small></b></li>").join("") + "</ul></div>").join("") + "</div><p class='muted'>Compared with Tauren, over 3 minutes. A tenth of a percent is about 1 DPS: under half a percent is luck.</p>";
  }
  function guide(g, items, mode) {
    if (!study(g)) return "<p class='muted'>The Arms guide is not written yet.</p>";
    return overview(g) + U.tabs("rot", [["st", "One boss"], ["mt", "Boss + adds"]], mode === "mt" ? "mt" : "st") + learn(g, mode) + mistakes(g, mode) + logs(g, items) + "<h3>Consumables, best first</h3>" + worth(g) + "<h3>Which race?</h3>" + races(g);
  }
  function render(g, items) {
    const a = g && U.own(g, "arms");
    if (!a || !a.meta) return "<h2>Arms</h2><p class='muted'>Arms kits are not simmed yet.</p>";
    return "<h2>Arms next to Fury, Phase 1 raid best in slot</h2><p class='lead'>" + U.esc(a.meta.lead || "") + "</p>" +
      "<h3>Arms next to Fury</h3>" + versus(a) + (a.study && a.study.note ? "<p class='muted'>" + U.esc(a.study.note) + "</p>" : "") + "<h3>The Arms kits</h3>" + kits(a, items) +
      "<h3>Two-handers, best first</h3><p class='muted'>" + U.esc(a.weapons_note || "") + "</p>" + weapons(a, items) + (a.temerabor ? "<p class='muted'>" + U.esc(a.temerabor) + "</p>" : "") +
      "<div class='gcs'>" + label(a.meta) + "</div>";
  }
  const api = { render, rank, twoList, weaponRows, best2h, forEnemy, whyWeapon, enemyLine, likes, rotation, guide, learn, mistakes, logs, STEPS };
  if (node) module.exports = api; else root.ViewArms = api;
})(typeof window !== "undefined" ? window : globalThis);
