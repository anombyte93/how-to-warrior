// Gear tab in the wowsims layout: two columns of slots, weapons under the left one, presets on the right, and an item
// picker that opens on a slot. The sidebar (DPS, stats, price) is here too because it reads the same kit.
(function (root) {
  "use strict";
  const node = typeof module !== "undefined" && module.exports;
  const U = node ? require("./ui.js") : root.GuideUI, C = node ? require("./custom.js") : root.GuideCustom, M = node ? require("./model.js") : root.GuideModel, Cn = node ? require("./cond.js") : root.Cond, Lo = node ? require("./loot.js") : root.Loot;
  const LEFT = ["head", "neck", "shoulder", "back", "chest", "wrist", "mh", "oh", "ranged"],
    RIGHT = ["hands", "waist", "legs", "feet", "finger1", "finger2", "trinket1", "trinket2"];
  const gold = n => Math.round(n).toLocaleString("en") + "g";
  function chips(it) {
    const f = M.flags(it), o = [];
    if (f.unseen) o.push("<span class='tag bad' title='No auction in 6 weeks of scans on one realm'>not on AH yet" + (it.ah.mats ? " · mats " + gold(it.ah.mats) : "") + "</span>");
    else if (it.ah && it.ah.ask) o.push("<span class='tag gold'>" + gold(it.ah.ask) + "</span>");
    if (f.raid) o.push("<span class='tag raid'>raid</span>");
    if (it.rep) o.push("<span class='tag" + (f.exalted ? " bad" : "") + "'>" + U.esc(it.rep) + "</span>");
    if (f.honor) o.push("<span class='tag'>PvP vendor</span>");
    if (f.pvp) o.push("<span class='tag bad'>PvP rank</span>");
    return o.join("");
  }
  const enchName = (g, it, en) => { if (!en) return ""; const e = (U.own(g.enchants, String(it.t)) || []).find(x => x.id === en); return e ? e.text || e.name.replace(/^Enchant [^-]+- /, "") : ""; };   // the in-game line, "Strength +8"
  function slotBtn(g, items, kit, base, s, cond, why) {
    const [iid, en] = kit[s] || [0, 0], it = items[String(iid)] || {}, changed = M.id(base, s) !== iid;
    if (s === "oh" && !iid && M.twoH(items[String(M.id(kit, "mh"))])) return "<div class='slot none' data-noslot='oh' aria-label='Off hand: none, a two-hander takes both hands'><span class='iw q0'></span><span class='tx'><span class='nm'>Off hand</span><span class='en'>None: a two-hander takes both hands</span></span></div>";
    return "<button type='button' class='slot" + (changed ? " changed" : "") + (cond ? " cond" : "") + "' data-slot='" + s + "'" + U.tip("item:" + iid + (en ? ":" + en : "")) + U.note(why) + " aria-label='" + U.esc(M.LABEL[s] + ": " + (it.n || "empty")) + "'>" +
      "<span class='iw q" + (it.q || 0) + "'>" + U.ic(it.i, 52, "") + (it.l ? "<i>" + it.l + "</i>" : "") + "</span>" +
      "<span class='tx'><span class='nm q" + (it.q || 0) + "'>" + U.esc(it.n || M.LABEL[s]) + "</span><span class='en'>" + U.esc(enchName(g, it, en)) + "</span><span class='tg'>" + (it.n ? chips(it) : "") + "</span></span></button>";
  }
  // marks = { slot: key } where our pre-raid pick differs from another guide
  // notes: { slot: one line } why the ready-made kit wears this item (guide.json kit_notes), shown while it is unchanged
  // cond: { slot: true } where the kit was changed for the conditions in the bar; such a slot says so in place of the kit's own note
  // next: { slot: { id, d } } the runner-up there (model.js nextBest). Every reason is in the tooltip and behind the "why" mark, never a line on the page
  // (22 Dec: notes are mouseover words, not lines on the page); the line under a slot is where the piece comes from.
  function columns(g, items, kit, base, marks, notes, cond, next) {
    const nx = (s, nt) => { const n = U.own(next || {}, s); if (!n || /Next best/.test(nt || "")) return ""; const nm = (items[String(n.id)] || {}).n; return !nm || n.d > 3 ? "" : n.d > -0.5 ? "Next best: " + nm + ", a tie on this kit." : "Next best: " + nm + ", " + U.fmt(-n.d) + " DPS less."; };
    const one = s => { const m = U.own(marks || {}, s), cs = !!U.own(cond || {}, s), nt = cs ? "Worn for these conditions." : U.own(notes || {}, s), iid = M.id(kit, s);
      const why = [nt, nx(s, nt), s === "feet" && (kit.feet || [])[1] === 1887 ? "Run speed on the boots instead costs about 4 DPS. Worth it, we think, on fights with a lot of walking." : ""].filter(Boolean);
      return "<div class='slotw'>" + slotBtn(g, items, kit, base, s, cs, why) + (iid ? "<div class='sl2'>" + Lo.link(g.loot, items, iid) + U.whyBtn(why, "this " + M.LABEL[s].toLowerCase()) + "</div>" : "") + (m ? "<button type='button' class='whyb' data-why='" + U.esc(m) + "' aria-label='Why our " + M.LABEL[s].toLowerCase() + " is different'>Why this is different</button>" : "") + "</div>"; };
    return "<div class='cols'><div class='gmain'><div class='g2'><div class='gcol'>" + LEFT.map(one).join("") + "</div><div class='gcol right'>" + RIGHT.map(one).join("") + "</div></div><div data-sec='why'></div><div data-sec='types'></div></div><aside class='rank' aria-label='Kits'><h3 id='kits'>Our kits <small class='muted'>on one boss</small></h3><div data-sec='presets' class='presets'></div><div data-sec='find'></div><div data-sec='rank'></div></aside></div>";
  }
  function presets(g, cur, mine, dps, list, sims) {   // mine: gear of yours is in; sims: the picked spec is one our sim plays   // dps = { preset key: DPS on one boss in our own sim }; list = the picked spec's kits (all of them when not given)
    const groups = []; for (const p of list || g.presets) { let x = groups.find(y => y[0] === p.group); if (!x) groups.push(x = [p.group, []]); x[1].push(p); }
    return (mine ? "<h4>Yours</h4><button type='button' class='pill' data-preset='mine' aria-pressed='" + (cur === "mine") + "'>My gear</button><button type='button' class='pill' data-preset='ready' title='The best kit from what you own: worn, bags, bank and mail' aria-pressed='" + (cur === "ready") + "'>Ready now<b><small>from what you own</small></b></button>"
      : sims ? "<h4>Yours</h4><button type='button' class='pill' data-import title='Import your gear and this builds the best kit from what you own'>Ready now<b><small>import my gear</small></b></button>" : "") +
      groups.map(([n, ps]) => "<h4>" + U.esc(n) + "</h4>" + ps.map(p => "<button type='button' class='pill' data-preset='" + p.key + "' title='" + U.esc(p.note || "") +
        "' aria-pressed='" + (p.key === cur) + "'>" + U.esc(p.label) + "<b>" + (p.same ? "<small>same kit</small>" : n0(p.group === "Tank" ? p.kits.st.tps : U.own(dps || {}, p.key) || p.kits.st.dps) + " <small>" + (p.group === "Tank" ? "threat/s" : "DPS") + "</small>") + "</b></button>").join("")).join("");
  }
  // with your own gear on: the three swaps toward best in slot that gain the most, one tap each
  function next(g, items, p, scen, kit) {
    if (p.key !== "mine") return "";
    const ups = C.upgrades(kit, g, items, "phase1", scen).filter(u => u.gain > 0).slice(0, 3);
    return ups.length ? "<h4>Biggest upgrades</h4>" + ups.map(u => { const it = items[String(u.to)]; return "<button type='button' class='nx' data-swap='" + u.slot + ":" + u.to + "'" + U.tip("item:" + u.to) + "><span class='iw q" + it.q + "'>" + U.ic(it.i, 34, "") +
      "</span><span class='nm q" + it.q + "'>" + U.esc(it.n) + "</span><b class='up'>+" + U.fmt(u.gain) + "</b></button>"; }).join("") : "";
  }
  const stat = (k, v, cls) => "<div class='st'><span>" + k + "</span><b" + (cls ? " class='" + cls + "'" : "") + ">" + v + "</b></div>";
  const grp = (key, label, html, shut) => "<details class='grp' data-grp='" + key + "'" + (shut && shut[key] ? "" : " open") + "><summary>" + label + "</summary>" + html + "</details>";
  const n0 = v => Math.round(v).toLocaleString("en"), pc = v => (Math.abs(v) < 0.005 ? 0 : v).toFixed(2) + "%";
  // what this kit was simmed at ahead of time, before anybody presses Simulate; a tank kit shows threat and health
  function now(g, items, p, scen, kit, dirty, run) {
    const b = M.kitOf(p, scen), undo = dirty ? "<button type='button' class='ghost' data-reset>Undo my swaps</button>" : "";
    if (p.group === "Tank") return "<div class='now'><div class='big'><b>" + n0(b.tps) + "</b><small>threat a second</small></div><div class='big two'><b>" + n0(b.ehp) + "</b><small>effective health</small></div><small class='muted'>" + U.esc(p.label) + (dirty ? ", before your swaps" : "") + "</small>" + undo + "</div>";
    // known = this exact kit in our own sim; base = the preset in our own sim, so swaps can be estimated from it
    const k = run || {}, e = M.estimate(g, p, scen, kit, items, k.fit, k.hold), avg = k.known || (k.base ? k.base + e.dps - b.dps : 0), d = k.base ? avg - k.base : 0;
    if (!avg || !k.known && e.unknown) return "<div class='now'><p class='muted' role='status'>" + (k.auto === "run" ? "Working out the DPS for these choices..." : "Press Simulate to see the DPS of this setup.") + "</p>" + undo + "</div>";
    return "<div class='now'><div class='big'><b>" + (k.known ? "" : "&asymp;") + avg.toFixed(1) + "</b><small>DPS, " + U.esc(k.fight || "one boss") + "</small></div><small class='muted'>" + (k.known ? (dirty ? "Your swaps" : "<button type='button' class='kitj' data-tokits aria-label='Kit: " + U.esc(p.label) + ". Show all kits'>" + U.esc(p.label) + "</button>") + (k.quick ? ", quick sim, &plusmn;" + U.fmt(k.quick) : ", already simmed") : k.auto === "run" ? "Estimate for your swaps. The sim is on its way." : "Estimate for your swaps. Press Simulate.") + "</small>" +
      (dirty && Math.abs(d) > 0.05 ? "<span class='ref " + (d > 0 ? "up" : "down") + "'>" + (d >= 0 ? "+" : "&minus;") + Math.abs(d).toFixed(1) + " vs " + U.esc(p.label) + "</span>" : "") + undo + "</div>";
  }
  function stats(g, items, p, scen, kit, shut, plain) {   // plain: no "Biggest upgrades" (they are toward the Fury raid kit)
    const c = M.cost(kit, items), b = M.kitOf(p, scen), v = M.sheet(g, items, kit);
    const body = p.group === "Tank"
      ? stat("Health", n0(b.hp)) + stat("Armour", n0(b.armor)) + grp("def", "Defence", stat("Defence", n0(b.def)) + stat("Dodge", pc(b.dodge)) + stat("Parry", pc(b.parry)) + stat("Block", pc(b.block)) + stat("Block Value", n0(b.bv)), shut) +
        grp("phys", "Physical", stat("Melee Hit", pc(b.hit)) + stat("Expertise", pc(b.exp)), shut)
      : stat("Health", n0(v.hp)) + grp("attr", "Attributes", stat("Strength", n0(v.str)) + stat("Agility", n0(v.agi)) + stat("Stamina", n0(v.sta)), shut) +
        grp("phys", "Physical", stat("Attack Power", n0(v.ap)) + stat("Melee Hit", M.id(kit, "oh") ? "<i>MH</i> " + pc(v.hit) + "<br><i>OH</i> " + pc(v.hitOh) : pc(v.hit), C.yellowCapped(v.hit) ? "" : "down") + stat("Melee Crit", pc(v.crit)) +
          stat("Melee Crit Cap", (v.over > 0 ? "Over by " : "Under by ") + pc(Math.abs(v.over)), v.over > 0 ? "down" : "up") + stat("Melee Haste", pc(v.haste)) + stat("Expertise", pc(v.exp)) + stat("Armor Penetration", n0(v.arp)), shut);
    return "<div class='stats'><h4>Stats</h4>" + body + (c.gold ? grp("buy", "To buy", stat("Auction + crafts", gold(c.gold), "gold") + (c.unseen.length ? stat("Not on AH yet", c.unseen.length, "down") : ""), shut) : "") +
      (v.sets.length ? grp("sets", "Set bonuses", v.sets.map(x => "<div class='set'>" + U.esc(x) + "</div>").join(""), shut) : "") + "</div>" + (plain ? "" : next(g, items, p, scen, kit));
  }
  const sg = (v, unit) => { const r = unit ? Math.round(v) : v; return "<span class='d " + (r > 0 ? "up" : r < 0 ? "down" : "") + "'>" + (r > 0 ? "+" : r < 0 ? "−" : "") + (unit ? n0(Math.abs(r)) + " <small>" + unit + "</small>" : U.fmt(Math.abs(r))) + "</span>"; };
  // health and armour change beside a DPS change; with Staying alive on, what the swap is worth to you
  const signed = (v, unit) => "<i class='" + (v > 0 ? "up" : v < 0 ? "down" : "") + "'>" + (v > 0 ? "+" : v < 0 ? "−" : "±") + (unit === "%" ? Math.abs(v).toFixed(1) + "%" : unit === "d" ? U.fmt(Math.abs(v)) : n0(Math.abs(v))) + "</i>";
  // health, then armour as physical damage cut and effective health, then each resistance that moves (17 Dec: "Armour counts too. how much???")
  const tough = o => o.hp === undefined ? "" : "<small class='tgh'>" + signed(o.hp) + " health · " + (o.armor ? signed(o.armor) + " armour = " + signed(o.ehPct, "%") + " physical eff. health" : "same armour") +
    (o.res || []).map(r => " · " + signed(r.to - r.from) + " " + r.school + " res = " + signed(r.eh, "%") + " " + r.school.toLowerCase() + " eff. health").join("") +
    (o.fight !== undefined ? " · <b>this fight: " + signed(o.fight, "%") + " eff. health</b>" : "") + "</small>";
  const dps = (o, a) => o.hp === undefined ? sg(o.d) : "<span class='d two'>" + sg(o.d) + tough(o) + (a && a.n ? "<small class='tgh'>worth " + signed(M.worth(o, a), "d") + " to you</small>" : "") + "</span>";
  function row(g, items, o, cur, kind, alive, cond) {
    if (kind === "ench") return "<li><button type='button' class='opt' data-ench='" + o.id + "'" + U.tip(o.on ? "item:" + o.on + ":" + o.id : "") + " aria-pressed='" + (o.id === cur) + "'>" + U.ic(o.icon, 40, "") + "<span class='tx'><span class='nm q2'>" + U.esc(o.text || o.name) +
      "</span><span class='src'>" + U.esc([o.text && o.text !== o.name ? o.name : "", o.source || ""].filter(Boolean).join(", ")) + "</span></span>" + (o.id === cur ? "<span class='d'>worn</span>" : o.d === null ? "<span class='d'></span>" : sg(o.d)) + "</button></li>";
    const it = items[String(o.id)], conds = Cn.lines(it, cond, M.SLOTS.some(s => M.id(M.kitOf(M.preset(g, "phase1"), "st").kit, s) === o.id));
    const why = [o.pre ? "The ready-made kit's pick." : "", o.how === "exact" ? "Simmed on your gear" + (Math.abs(o.d) <= (o.e || 0) ? ": a tie, inside sim noise." : ".") : "", it.pm ? "Its proc is not simmed: " + it.pm : "", ...conds.map(l => l.text), o.why ? "Not simmed: " + o.why : o.how === "general" ? "This number is from the general sim, not this kit's own." : ""].filter(Boolean);
    const marks = (o.pre ? "<span class='tag gold'>our pick</span>" : "") + (o.how === "exact" ? "<span class='tag ok'>simmed on your gear</span>" : "") + (it.pm ? "<span class='tag bad'>proc not simmed</span>" : "") + conds.map(l => "<span class='tag cd" + (l.met === true ? " ok'>works here" : l.met === false ? " bad'>not here" : "'>depends on the fight") + "</span>").join("");
    return "<li><button type='button' class='opt' data-item='" + o.id + "'" + U.tip("item:" + o.id) + U.note(why) + " aria-pressed='" + (o.id === cur) + "'><span class='iw q" + (it.q || 0) + "'>" + U.ic(it.i, 40, "") + (it.l ? "<i>" + it.l + "</i>" : "") +
      "</span><span class='tx'><span class='nm q" + (it.q || 0) + "'>" + U.esc(it.n) + "</span>" + (g.loot && !(Lo.of(g.loot, items, o.id)[0] || {}).boss ? "<span class='src'>" + U.esc(Lo.of(g.loot, items, o.id)[0].text) + "</span>" : g.loot ? "" : "<span class='src'>" + U.esc(it.src || "source not known") + "</span>") + "<span class='tg'>" + marks + chips(it) + "</span></span>" +
      (o.id === cur ? "<span class='d'>worn</span>" : o.d === null ? "<span class='d ns'>" + (o.day !== undefined ? "sim to see" : "not simmed") + "</span>" : Array.isArray(o.d) ? "<span class='d two'>" + sg(o.d[1], "eff. health") + sg(o.d[0], "threat") + "</span>" : dps(o, alive)) + "</button>" + ((Lo.of(g.loot || {}, items, o.id)[0] || {}).boss ? Lo.link(g.loot, items, o.id) : "") + "</li>";
  }
  // the most DPS against the pick within 3 DPS of it that gives the most health, when that is 150 health or more
  function costly(items, os) {
    const ok = os.filter(o => typeof o.d === "number" && o.hp !== undefined); if (!ok.length) return ""; const top = ok.reduce((a, b) => b.d > a.d ? b : a);
    const alt = ok.filter(o => o !== top && o.d >= top.d - 3 && o.hp - top.hp >= 150).sort((a, b) => b.hp - a.hp)[0]; if (!alt) return "";
    return "<li class='hpnote'>" + U.ic("spell_holy_wordfortitude", 28, "") + "<span>Most DPS: <b>" + U.esc(items[String(top.id)].n) + "</b>, " + U.fmt(Math.round((top.d - alt.d) * 10) / 10) + " DPS more than " + U.esc(items[String(alt.id)].n) + " but " + n0(alt.hp - top.hp) + " less health.</span></li>";
  }
  // "Showing 40 of 212. Hidden by the filters above: PvP rank 14, Not simmed 431" (17 Dec: never hide an option without saying so)
  const PAGE = 40;
  function count(g, items, slot, kit, ui, all, os, scen, key) {
    const h = M.hiddenBy(g, items, slot, kit, ui.hide, ui.q, key, scen), lab = Object.fromEntries(M.KIND), hs = Object.keys(h).map(k => lab[k] + " " + h[k]);
    return "<li class='cnt muted'>Showing " + os.length + " of " + all.length + (hs.length ? ". Hidden by the filters above: " + U.esc(hs.join(", ")) + "." : ". Nothing hidden.") + "</li>";
  }
  // Best kit from here (19 Dec): whole kits searched with the fitted numbers (fit.js "best"), the best few simmed on the settings on
  // screen. st: null = no finder for this kit; rows: [{ n, moves: [[slot, id]], est, sim: { d, e } | null }] against the kit worn.
  function finder(items, st) {
    if (!st) return ""; const nm = i => (items[String(i)] || {}).n || "nothing", sgn = d => (d >= 0 ? "+" : "&minus;") + Math.abs(d).toFixed(1);
    const never = st.never.length ? "<p class='fnever muted'>Left out: " + st.never.map(i => "<button type='button' class='lnk' data-findallow='" + Number(i) + "' title='Allow it again'>" + U.esc(nm(i)) + " &times;</button>").join(" ") + "</p>" : "";
    const own = st.canOwn ? "<label class='fown'><input type='checkbox' data-findown" + (st.own ? " checked" : "") + "> Only what I own</label>" : "";
    const head = "<h3>Best kit from here</h3><p class='muted wnote'>Searches whole kits, not one slot at a time, so a hit piece you lack can be made up elsewhere. The best few are then simmed on your settings.</p>" +
      "<button type='button' class='prime' data-find" + (st.busy ? " disabled" : "") + ">" + (st.busy && st.mine ? "Simming the best kits: " + st.pct + "%" : "Find the best kit") + "</button>" + own + never +
      (st.hidden && st.hidden.length ? "<p class='muted fhid'>Not searched: " + st.hidden.map(U.esc).join(", ") + " pieces, kept out by the item list filters. Change the filters in any slot's list to let them in.</p>" : "") +
      (st.forced && st.forced.length ? "<p class='muted fhid'>Never searched: " + st.forced.map(U.esc).join(", ") + " pieces.</p>" : "");
    if (!st.rows) return "<section class='find'>" + head + "</section>";
    if (!st.rows.length) return "<section class='find'>" + head + "<p class='muted' role='status'>No kit found with what is allowed here." + (st.never.length ? " Allow a piece again above." : "") + (st.own ? " Or untick 'Only what I own'." : "") + "</p></section>";
    const row = r => { const v = r.sim ? r.sim.d : r.est, tie = r.sim && Math.abs(r.sim.d) <= r.sim.e, same = !r.moves.length;
      return "<li><div class='fd'><b class='" + (same || tie ? "" : v > 0 ? "up" : "down") + "'>" + sgn(v) + " DPS</b> <small class='muted'>" + (r.sim ? "simmed" + (same ? "" : tie ? ", a tie with your kit" : "") : "estimate") + "</small></div>" +
        (same ? "<small class='muted'>The kit you are wearing.</small>" : "<ul>" + r.moves.map(([s, i]) => "<li><span class='fs'>" + U.esc(M.LABEL[s] || s) + "</span> <span class='q" + ((items[String(i)] || {}).q || 0) + "'" + (i ? U.tip("item:" + i) : "") + ">" + U.esc(nm(i)) + "</span>" +
          (i ? " <button type='button' class='lnk' data-findban='" + Number(i) + "' title='Leave it out and search again'>can&#39;t get</button>" : "") + "</li>").join("") + "</ul><button type='button' class='ghost' data-findwear='" + r.n + "'" + (st.busy ? " disabled" : "") + ">Wear this kit</button>") + "</li>"; };
    return "<section class='find'>" + head + "<ol class='fkits'>" + st.rows.map(row).join("") + "</ol></section>";
  }
  // Exact numbers on demand (19 Dec): the items of the list simmed one at a time on the kit worn now. ui.exactFor(slot) gives id -> an
  // answer when this exact kit, fight, settings and conditions have one; it then stands in for the estimate, best answer first.
  const SLOTN = 20, simList = (all, worn) => all.filter(o => (typeof o.d === "number" || o.day !== undefined) && o.id !== worn).slice(0, SLOTN).map(o => o.id);
  // A slot whose worn piece the conditions put there (ui.held: { slots, note }): every number of its list was measured without those
  // conditions, on the plain kit, so it is not shown as if it held here. The rows keep their order and can be simmed on the kit worn.
  function held(all, slot, ui, worn) {
    const c = ui.held; if (!c || !c.slots[slot]) return all;
    for (const o of all) if (typeof o.d === "number" && o.id !== worn) { o.day = o.d; o.d = null; }
    return all;
  }
  const heldNote = (ui, slot, all) => ui.held && ui.held.slots[slot] && !all.some(o => o.how === "exact") ? "<li class='muted fitn'>No numbers here: this slot is part of what these conditions recommend (" + U.esc(ui.held.note) + "), and this list was measured without them. Sim this list on your gear to see what each piece is worth now.</li>" : "";
  function exact(all, slot, ui, alive) {
    const ex = ui.exactFor && ui.exactFor(slot); if (!ex) return all; let any = false;
    for (const o of all) { const x = typeof o.d === "number" || o.d === null && !o.why ? ex(o.id) : null; if (x) { o.d = Math.round(x.d * 10) / 10; o.e = x.e; o.how = "exact"; any = true; } }
    if (!any) return all; const v = o => typeof o.d !== "number" ? -1e9 : alive && alive.n ? M.worth(o, alive) : o.d;
    return all.map((o, n) => [o, n]).sort((x, y) => v(y[0]) - v(x[0]) || x[1] - y[1]).map(x => x[0]);
  }
  function simBtn(ui, all, worn) {
    const st = ui.slotsim, n = simList(all, worn).length; if (!st || !n) return "";
    return "<li class='slotsim'><button type='button' class='ghost' data-slotsim" + (st.busy ? " disabled" : "") + ">" + (st.busy && st.mine ? "Simming on your gear: " + st.pct + "%" : "Sim " + (n === 1 ? "this one" : "the first " + n) + " on my gear") + "</button><small class='muted'>Exact numbers for the kit you are wearing, in place of the estimates. About half a minute.</small></li>";
  }
  // the list says when its numbers are not the ready-made kit's: the kit worn has another hit total, so each item's hit is priced for that (fit.js)
  function priced(g, items, kit, fit) {
    if (!fit) return ""; const d = fit.hit(kit) - fit.h0; if (Math.abs(d) < 0.05) return "";
    return "<li class='muted fitn'>Priced for your " + M.sheet(g, items, kit).hit.toFixed(1) + "% hit: " + Math.abs(d).toFixed(1) + "% " + (d < 0 ? "less" : "more") + " than the ready-made kit, so hit is worth " + (d < 0 ? "more" : "less") + " here. An estimate; Simulate is exact.</li>";
  }
  function pickerList(g, items, scen, slot, kit, ui, key) {
    if (ui.tab === "ench") {
      const on = M.id(kit, slot), it = items[String(on)] || {}, cur = (kit[slot] || [0, 0])[1], all = U.own(g.enchants, String(it.t)) || [], me = all.find(e => e.id === cur), tank = M.tankKey(g, key) || M.armsKey(g, key);
      const seen = new Set(me ? [me.text || me.name] : []), d = e => tank ? null : M.enchDelta(g, scen, it.t, cur, e.id);      // a Fury gain says nothing to a tank, or to Arms
      const es = (me ? [me] : []).concat(all.filter(e => e.dmg && !seen.has(e.text || e.name) && seen.add(e.text || e.name)).slice(0, 12))
        .map(e => Object.assign({ icon: U.own(g.enchant_icon, it.t + "|" + e.id), on, d: d(e) }, e)).sort((a, b) => b.d - a.d);
      return es.length ? es.map(e => row(g, items, e, (kit[slot] || [0, 0])[1], "ench")).join("") : "<li class='muted'>No damage enchant for this slot.</li>";
    }
    const a = M.tankKey(g, key) || !ui.danger ? null : alive(g, items, kit, ui), all = exact(held(M.options(g, items, scen, slot, kit, ui.hide, ui.q, key, a, ui.fit), slot, ui, M.id(kit, slot)), slot, ui, a), os = ui.more ? all : all.slice(0, PAGE);
    ui.shown = simList(all, M.id(kit, slot));   // what a press on "Sim ... on my gear" runs: the list as it is on screen
    return all.length ? simBtn(ui, all, M.id(kit, slot)) + (heldNote(ui, slot, all) || (ui.held && ui.held.slots[slot] ? "" : priced(g, items, kit, ui.fit))) + count(g, items, slot, kit, ui, all, os, scen, key) + costly(items, os) + os.map(o => row(g, items, o, M.id(kit, slot), "", a, ui.cond)).join("") + (os.length < all.length ? "<li class='more'><button type='button' class='ghost' data-more>Show all " + all.length + "</button></li>" : "") : M.tankKey(g, key) && !Object.keys(M.table(g, scen, key)).length ? "<li class='muted'>Tank swaps are still being simmed.</li>" : "<li class='muted'>Nothing matches.</li>";
  }
  // Staying alive: dead is 0 DPS. The player says how much DPS they would give up for the 2-set PvP bonus's Stamina;
  // a boss's danger in the logs gives the recommendation (a proposal: low 1, medium 2, high 3, the deadliest 4)
  const recOf = d => !d ? 2 : d.rate >= 3.5 ? 4 : { low: 1, medium: 2, high: 3 }[d.tier] || 2;
  function alive(g, items, kit, ui) { const d = (ui.danger || {})[ui.surv], rec = recOf(d); return { n: ui.alive == null ? rec : ui.alive, rec, d, ref: M.twoSet(g, items, kit), mix: U.own(g.school_mix || {}, ui.surv || "") || null }; }
  const aliveText = a => "<b>Dead is 0 DPS.</b> " + (a.n ? "You would give up " + a.n + " DPS for 20 Stamina (" + n0(M.TWO) + " health), what a PvP 2-set bonus gives. That is a yardstick: no PvP set is in this kit. Armour and resistances count as effective health: health divided by the share of damage that still lands. Each swap shows both; pick a boss to weigh them by what hits you there." : "Off: swaps are ranked by DPS alone.");
  function aliveRec(g, ui, a) {
    const b = ui.surv && g.fights.flatMap(r => r.bosses).find(x => x.key === ui.surv), nm = b ? b.name.replace(/ \(.*/, "") : "";
    return "Recommended " + (a.d ? "for " + U.esc(nm) + ": " + a.rec + ". " + a.d.deaths + "% of Fury warriors died there in the logs" + (a.d.low ? " (few logs)" : "") + "." : "when you do not know the boss: " + a.rec + ".") + (a.n !== a.rec ? " <button type='button' class='lnk' data-aliverec>Use " + a.rec + "</button>" : "");
  }
  function aliveCtl(g, items, kit, ui, key) {
    if (M.tankKey(g, key) || !ui.danger) return ""; const a = alive(g, items, kit, ui), bs = g.fights.flatMap(r => r.bosses).filter(b => !b.trash);
    return "<div class='alive'><div class='ar'>" + U.ic("spell_holy_wordfortitude", 26, "") + "<b>Staying alive</b><select data-surv aria-label='Boss'><option value=''>Any boss</option>" + bs.map(b => "<option value='" + b.key + "'" + (b.key === ui.surv ? " selected" : "") + ">" + U.esc(b.name.replace(/ \(.*/, "")) + "</option>").join("") + "</select>" +
      "<label class='rng'><span>How much it matters</span><input type='range' min='0' max='8' step='1' value='" + a.n + "' data-alive aria-label='DPS you would give up for the 2-set PvP Stamina'><output data-aliven>" + a.n + "</output></label></div><p data-alivetext>" + aliveText(a) + "</p><p class='muted' data-aliverecs>" + aliveRec(g, ui, a) + "</p></div>";
  }
  function picker(g, items, scen, slot, kit, ui, key) {
    if (!U.own(M.LABEL, slot)) return "";
    return "<div class='mh'><b>" + M.LABEL[slot] + "</b><div class='mt'><button type='button' data-ptab='item' aria-pressed='" + (ui.tab !== "ench") + "'>Items</button><button type='button' data-ptab='ench' aria-pressed='" + (ui.tab === "ench") + "'>Enchants</button></div>" +
      "<button type='button' class='x' data-close aria-label='Close'>&times;</button></div>" +
      (ui.tab === "ench" ? "" : "<div class='mf'><input type='search' data-q placeholder='Search' aria-label='Search items' value='" + U.esc(ui.q || "") + "'>" +
        M.KIND.map(([k, l]) => "<button type='button' class='fchip' data-hide='" + k + "' aria-pressed='" + !ui.hide[k] + "'>" + l + "</button>").join("") + "</div>" + aliveCtl(g, items, kit, ui, key)) +
      "<ol class='opts'>" + pickerList(g, items, scen, slot, kit, ui, key) + "</ol>";
  }
  const api = { columns, presets, now, stats, picker, pickerList, simList, finder, costly, aliveCtl, aliveText, aliveRec, alive, chips, gold, LEFT, RIGHT };
  if (node) module.exports = api; else root.ViewGear = api;
})(typeof window !== "undefined" ? window : globalThis);
