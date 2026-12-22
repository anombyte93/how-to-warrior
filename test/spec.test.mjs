// The spec switch (19 Dec 2026): Arms, Fury or Protection at the top of the page, the way wowsims has it. Arms and Fury are played by the
// page's own sim, each with its own talents and rotation; Protection kits were simmed ahead of time. An Arms number never comes from Fury.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { open } from "./helpers/page.mjs";
const need = createRequire(import.meta.url), ROOT = new URL("../", import.meta.url), J = p => JSON.parse(readFileSync(new URL(p, ROOT), "utf8"));
const Sp = need("../js/spec.js"), C = need("../js/sim_core.js"), M = need("../js/model.js"), P = need("../js/plan_runs.js"), AR = need("../js/view_arms.js"), T = need("../js/view_talents.js");
const G = J("data/guide.json"), I = J("data/items.json"), S = J("data/sim.json");
const copy = o => JSON.parse(JSON.stringify(o)), text = h => h.replace(/<[^>]+>/g, " ").replace(/&#39;/g, "'").replace(/&minus;/g, "-").replace(/\s+/g, " ");
const sum = s => s.replace(/-/g, "").split("").reduce((a, c) => a + Number(c), 0), player = q => q.raid.parties[0].players[0];
const FURY = G.talents.find(t => t.key === "spear").string, AK = sc => G.arms.kits[sc].kit;

test("spec: the data holds what each spec needs", () => {
  assert.equal(S.arms.talents, G.arms.meta.talents); assert.equal(sum(S.arms.talents), 51, "Arms build: 51 points"); assert.equal(sum(G.prot.talents), 51, "tank build: 51 points");
  assert.equal(Sp.ofTalents(S.arms.talents), "arms"); assert.equal(Sp.ofTalents(FURY), "fury"); assert.equal(Sp.ofTalents(""), "");
  const pl = S.arms.rotation.priorityList; assert.ok(pl.length > 30 && S.arms.rotation.groups.some(x => x.name === "Stance Dance ON/OFF"), "wowsims' Arms rotation");
  assert.ok(!pl[0].hide && pl[0].action.groupReference.groupName === "Recklessness ON/OFF", "Recklessness is switched on, as the Arms kits were simmed");
  assert.ok(JSON.stringify(S.arms.rotation).includes('"spellId":21553'), "Mortal Strike is in it");
  assert.ok(G.arms.pool2h.length > 100); for (const i of G.arms.pool2h) { const it = I[String(i)]; assert.ok(M.twoH(it), i + " is a two-hander"); assert.ok([12404, 12643].includes(S.stones[String(i)]), i + " has a stone"); assert.ok(it.src && it.k && it.k !== "unknown", i + " has a source"); }
  for (const sc of ["st", "mt"]) { assert.ok(G.arms.pool2h.includes(AK(sc).mh[0]), sc + ": the kit's own two-hander is in the pool"); assert.equal(G.arms.versus[sc].fury, G.presets.find(p => p.key === "phase1").kits[sc].dps, sc + ": the Fury number is the Gear tab's"); }
  const v = G.arms.sheet.v; assert.ok(v.ap > 1000 && v.hitOh === 0 && v.critCap > v.crit, "the Arms sheet is a two-hander's");
  for (const m of ["st", "mt"]) for (const x of G.arms.rotation[m]) assert.ok(G.abilities[x[0]] || G.arms.abilities[x[0]], "rotation ability " + x[0]);
});

test("spec: the three specs, their kits and their tabs", () => {
  const g = Sp.attach(copy(G)); assert.deepEqual(Sp.LIST.map(s => s.key), ["arms", "fury", "prot"]);
  assert.deepEqual(Sp.presets(g, "arms").map(p => p.key), ["arms_pre_now", "arms_pre_unseen", "arms_raid"]); assert.deepEqual(Sp.presets(g, "prot").map(p => p.key), ["tank_main", "tank_threat"]);
  assert.deepEqual(Sp.presets(g, "fury").map(p => p.key), ["pre_now", "pre_crafted", "pre_unseen", "phase1"]);
  assert.equal(Sp.attach(g).presets.length, G.presets.length + 3, "attached once"); assert.equal(Sp.of("nonsense"), "fury"); assert.equal(Sp.of("__proto__"), "fury");
  assert.ok(!Sp.tabs("fury").includes("arms") && Sp.tabs("arms").includes("arms") && Sp.tabs("arms").includes("quiz")); assert.deepEqual(Sp.tabs("prot"), ["gear", "talents", "fights"]);
  assert.ok(Sp.sims("arms") && Sp.sims("fury") && !Sp.sims("prot"));
  const b = Sp.bar("arms"); assert.equal((b.match(/data-spec=/g) || []).length, 3); assert.match(b, /data-spec='arms' aria-pressed='true'/); assert.match(b, /data-spec='fury' aria-pressed='false'/);
});

test("spec: the sim plays Arms with Arms talents and wowsims' Arms rotation, and Fury exactly as before", () => {
  const a = C.request(S, AK("st"), { scene: "one", spec: "arms" }, S.arms.talents), f = C.request(S, AK("st"), { scene: "one" }, FURY), pa = player(a), pf = player(f);
  assert.deepEqual(pa.rotation, S.arms.rotation); assert.equal(pa.talentsString, S.arms.talents);
  assert.deepEqual(pf.rotation, player(S.scenes.one).rotation, "Fury keeps the template's rotation"); assert.deepEqual(C.request(S, AK("st"), { scene: "one", spec: "fury" }, FURY), f, "naming Fury changes nothing");
  assert.deepEqual(pa.equipment.items[15], {}, "no off hand"); assert.equal(pa.equipment.items[14].id, AK("st").mh[0]); assert.equal(pa.consumables.mhImbueId, S.stones[String(AK("st").mh[0])]); assert.equal(pa.consumables.ohImbueId, 0);
  assert.deepEqual(a.encounter, f.encounter, "the same fight"); assert.deepEqual(a.raid.buffs, f.raid.buffs); assert.deepEqual(a.raid.debuffs, f.raid.debuffs);
  // the Fury switches name parts of the Fury rotation: on Arms they change nothing; the Hamstring filler exists in both
  for (const o of [{ op: false }, { spear: false }, { rend: false }, { hs: "40" }, { cleave: 40 }]) assert.deepEqual(player(C.request(S, AK("st"), Object.assign({ scene: "one", spec: "arms" }, o), S.arms.talents)).rotation, S.arms.rotation, JSON.stringify(o));
  const noHam = player(C.request(S, AK("st"), { scene: "one", spec: "arms", ham: false }, S.arms.talents)).rotation.priorityList;
  assert.equal(noHam.length, S.arms.rotation.priorityList.length - 1); assert.ok(!noHam.some(x => (x.action.groupReference || {}).groupName === "Hamstring Weave ON/OFF"));
  assert.deepEqual(P.gains(AK("st"), { spec: "arms" }).filter(j => j.id.startsWith("r:")).map(j => j.id), ["r:ham"]); assert.equal(P.gains(AK("st"), {}).filter(j => j.id.startsWith("r:")).length, 4);
  assert.ok(!P.weights(AK("st"), {}).some(j => j.id === "w:oh") && P.weights(G.presets[0].kits.st.kit, {}).some(j => j.id === "w:oh"), "no off-hand weight without an off hand");
  assert.ok(!C.pawn({ ap: 1, str: 2, mh: 3 }, "x").includes("OffHandDps"));
});

test("spec: an Arms number never comes from a Fury number", () => {
  const g = Sp.attach(copy(G)); g.gear.gains.st["head|12640"] = 999; g.gear.swaps.phase1.st["head|12640"] = 888; delete g.gear.swaps.arms_raid;
  for (const key of ["arms_raid", "mine@arms"]) { const os = M.options(g, I, "st", "head", AK("st"), {}, "", key, null);
    assert.ok(os.length > 50); for (const o of os) assert.ok(o.id === AK("st").head[0] ? o.d === 0 : o.d === null && /Arms/.test(o.why || "") || I[String(o.id)].x, key + ": " + o.id + " has a number with no Arms run behind it"); }
  assert.equal(M.options(g, I, "st", "head", g.presets.find(p => p.key === "phase1").kits.st.kit, {}, "", "phase1", null).find(o => o.id === 12640).d !== null, true, "control: Fury reads its own run");
  g.gear.swaps.arms_raid = { st: { ["head|" + AK("st").head[0]]: 0, "head|12640": -7.5 } };
  for (const key of ["arms_raid", "mine@arms"]) assert.equal(M.options(g, I, "st", "head", AK("st"), {}, "", key, null).find(o => o.id === 12640).d, -7.5, key + " reads the Arms run");
  const e = M.estimate(g, g.presets.find(p => p.key === "arms_raid"), "st", Object.assign({}, AK("st"), { head: [12640, 1506] }), I); assert.equal(e.dps, Math.round((G.arms.kits.st.dps - 7.5) * 10) / 10);
});

test("spec: for Arms a two-hander is the weapon; outside the Arms pool it says why; with one worn there is no off hand", () => {
  const g = Sp.attach(copy(G)), hide = { notsim: true }, arms = M.options(g, I, "st", "mh", AK("st"), hide, "", "arms_raid", null), fury = M.options(g, I, "st", "mh", g.presets[3].kits.st.kit, hide, "", "phase1", null);
  for (const i of G.arms.pool2h) assert.ok(arms.some(o => o.id === i), i + " is offered to Arms"); assert.ok(!fury.some(o => M.twoH(I[String(o.id)])), "Fury's list hides two-handers as before");
  const outside = Object.keys(I).map(Number).find(i => M.twoH(I[String(i)]) && !G.arms.pool2h.includes(i)); assert.ok(outside && !arms.some(o => o.id === outside));
  assert.match(M.options(g, I, "st", "mh", AK("st"), {}, "", "arms_raid", null).find(o => o.id === outside).why, /outside the Arms pool/);
  const sh = M.sheet(g, I, AK("st")); assert.equal(Math.round(sh.ap), G.arms.sheet.v.ap, "the Arms kit reads the Arms sheet"); assert.equal(Math.round(M.sheet(g, I, g.sheet.kit).ap), G.sheet.v.ap, "the Fury kit reads the Fury sheet");
});

test("spec: the two-hander list measures against the kit's own weapon and says why a PvP rank weapon is not in the kit", () => {
  const g = Sp.attach(copy(G));
  for (const sc of ["st", "mt"]) { const h = AR.rank(g, I, sc, AK(sc)), own = AK(sc).mh[0], ws = G.arms.weapons[sc], base = ws.find(w => w.id === own).dps;
    const all = AR.rank(g, I, sc, AK(sc), "arms_raid", { more: true }); assert.equal((all.match(/data-wpn=/g) || []).length, G.arms.pool2h.length, "every two-hander worth simming"); assert.match(text(h), /Showing 1\d of 139/); assert.match(h, new RegExp("data-wpn='" + own + "'[^>]*aria-pressed='true'[^]*?<b>0\\.0</b><small>this kit</small>"));
    for (const w of ws.filter(x => /^PvP rank/.test(x.src))) { const row = all.slice(all.indexOf("data-wpn='" + w.id + "'"), all.indexOf("</li>", all.indexOf("data-wpn='" + w.id + "'")));
      assert.match(row, /class='tag bad'>PvP rank</); assert.match(row, /data-note='[^']*left out of the ready-made kit/); if (w.dps > base + 5) assert.match(text(row), /\+\d/, sc + " " + w.id); }
    assert.ok(!text(h).includes(String(ws[0].dps)), "no total from the study on the Gear tab, only gaps"); }
  const tab = AR.render(g, I); assert.ok(!/vs best|>Best</.test(tab), "the Arms tab no longer calls a weapon outside the kit Best"); assert.match(tab, /In the kit/); assert.match(tab, /not in the kit/);
  assert.ok(AR.rotation(g, "st").includes("Mortal Strike") && AR.rotation(g, "mt").includes("Sweeping Strikes")); assert.match(T.render(g, "spec", "arms"), /Mortal Strike 1\/1/); assert.match(T.render(g, "spec", "prot"), /Last Stand 1\/1/);
  assert.match(T.render(g, "spec", "fury"), /Spearing Strike \(recommended\)/);
});

test("spec page: Fury by default; pressing Arms or Protection changes the kits, the lists and what the sim plays", async () => {
  for (const phone of [false, true]) {
    const p = await open("", { phone }); assert.equal(p.opts().spec, "fury"); assert.match(p.html("spec"), /data-spec='fury' aria-pressed='true'/); assert.ok(!p.html("presets").includes("data-preset='arms_raid'") && !p.html("presets").includes("data-preset='tank_main'"), "Fury lists only Fury kits");
    p.fire("click", "spec", "arms"); assert.equal(p.opts().spec, "arms"); assert.equal(p.opts().p, "arms_raid"); assert.match(p.html("spec"), /data-spec='arms' aria-pressed='true'/);
    assert.deepEqual((p.html("presets").match(/data-preset='(\w+)'/g) || []), ["data-preset='arms_pre_now'", "data-preset='arms_pre_unseen'", "data-preset='arms_raid'"]); assert.match(p.html("presets"), /data-preset='arms_raid'[^>]*aria-pressed='true'/, "the raid kit is the one worn"); assert.match(p.html("rank"), /Two-handers/); assert.match(p.html("cols"), /data-noslot='oh'/); assert.ok(p.html("cols").includes(I[String(AK("st").mh[0])].n));
    assert.match(p.html("side"), /data-simrun/); assert.ok(!p.html("cols").includes("data-condwear"), "no Fury conditions kit offered to Arms");
    p.fire("click", "tab", "quiz"); assert.deepEqual(p.shown(), ["quiz"]); assert.match(p.html("quiz"), /data-quizkind='weapon'/); p.fire("click", "tab", "rotation"); assert.match(p.html("rotation"), /Mortal Strike/); p.fire("click", "tab", "talents"); assert.match(p.html("talents"), /Mortal Strike 1\/1/);
    p.fire("click", "tab", "settings"); assert.ok(p.html("settings").includes("data-simopt='ham'") && !p.html("settings").includes("data-simopt='spear'") && !p.html("settings").includes("data-simopt='hs'"), "only the switch the Arms rotation has");
    p.fire("click", "tab", "arms"); assert.deepEqual(p.shown(), ["arms"]);
    p.fire("click", "spec", "prot"); assert.equal(p.opts().p, "tank_main"); assert.deepEqual(p.shown(), ["gear"]); assert.ok(!/data-simrun/.test(p.html("side"))); assert.match(p.html("side"), /threat a second/);
    assert.deepEqual((p.html("presets").match(/data-preset='(\w+)'/g) || []), ["data-preset='tank_main'", "data-preset='tank_threat'"]);
    p.fire("click", "spec", "fury"); assert.equal(p.opts().p, "phase1"); assert.match(p.html("rank"), /Ranking/); assert.match(p.html("cols"), /data-slot='oh'/);
  }
});

test("spec page: a link from before the switch opens the spec its kit or tab belongs to, and the address keeps the spec", async () => {
  assert.equal((await open("p=tank_threat")).opts().spec, "prot"); assert.equal((await open("tab=arms")).opts().spec, "arms"); assert.equal((await open("tab=gear&p=phase1&scen=st")).opts().spec, "fury");
  const a = await open("spec=arms&p=phase1"); assert.equal(a.opts().p, "arms_raid", "a Fury kit in an Arms address: the Arms kit"); const b = await open(a.hash()); assert.equal(b.opts().spec, "arms"); assert.equal(b.hash(), a.hash());
  const c = await open("spec=__proto__&tab=constructor"); assert.equal(c.opts().spec, "fury"); assert.deepEqual(c.shown(), ["gear"]);
  const d = await open(""); d.fire("click", "preset", "tank_main"); assert.equal(d.opts().spec, "prot", "a kit brings its spec with it");
});

test("spec page: one press on a two-hander wears it with Crusader and no off hand; a two-hander picked for Fury empties the off hand too", async () => {
  const p = await open("spec=arms"), other = G.arms.weapons.st.find(w => w.id !== AK("st").mh[0]).id; p.fire("click", "wpn", String(other));
  let k = M.unpack(p.opts().k); assert.deepEqual(k.mh, [other, 1900]); assert.deepEqual(k.oh, [0, 0]); assert.match(p.html("rank"), new RegExp("data-wpn='" + other + "'[^>]*aria-pressed='true'")); assert.match(p.html("cols"), /data-noslot='oh'/);
  p.fire("click", "wpn", "999999999"); assert.deepEqual(M.unpack(p.opts().k).mh, [other, 1900], "an id that is not an item is ignored");
  const f = await open(""); f.fire("click", "slot", "mh"); f.fire("click", "item", String(AK("st").mh[0])); k = M.unpack(f.opts().k); assert.equal(k.mh[0], AK("st").mh[0]); assert.deepEqual(k.oh, [0, 0]);
});

test("spec page: Simulate sends the picked spec's talents and rotation", async () => {
  for (const [hash, want] of [["spec=arms", "arms"], ["", "fury"]]) {
    const p = await open(hash), seen = []; p.ctx.SimRun.run = async req => { seen.push(req); return { avg: 1000, se: 1, sd: 50, n: 3000, by: {} }; };
    p.fire("click", "simrun"); await new Promise(r => setTimeout(r, 20)); assert.equal(seen.length, 1, want + ": one run");
    const pl = player(seen[0]); assert.equal(pl.talentsString, want === "arms" ? S.arms.talents : FURY); assert.equal(JSON.stringify(pl.rotation) === JSON.stringify(S.arms.rotation), want === "arms", want + " rotation");
    assert.match(p.html("side") + p.html("simout"), /1000\.0/);
  }
  const t = await open("spec=prot"), seen = []; t.ctx.SimRun.run = async req => { seen.push(req); return { avg: 1, se: 1, sd: 1, n: 1, by: {} }; }; t.fire("click", "simrun"); await new Promise(r => setTimeout(r, 20)); assert.equal(seen.length, 0, "Protection is not simmed in the page");
});

// 19 Dec: a craft nobody has listed or linked cannot be assumed. Only the kits under "Not on AH yet" may count on one.
const unseen = i => { const it = I[String(i)]; return !!(it && it.ah && it.ah.seen === false); };
test("kits: a ready-made kit never counts on a craft nobody has listed, outside the 'Not on AH yet' kits", () => {
  const bad = [], look = (name, kit) => { for (const [s, v] of Object.entries(kit)) if (unseen(v[0])) bad.push(name + " " + s + " " + I[String(v[0])].n); };
  for (const p of G.presets) if (p.group !== "Not on AH yet") for (const [sc, k] of Object.entries(p.kits || {})) look(p.key + " " + sc, k.kit);
  for (const sc of ["st", "mt"]) { look("arms " + sc, AK(sc)); }
  for (const m of G.arms.more) if (m.group !== "Not on AH yet") for (const [sc, k] of Object.entries(m.kits)) look(m.key + " " + sc, k.kit);
  look("arms sheet", G.arms.sheet.kit); assert.deepEqual(bad, [], "no open fault: the tank kit's crafted boots went on 19 Dec");
  assert.ok(G.presets.some(p => p.group === "Not on AH yet" && Object.values(p.kits.st.kit).some(v => unseen(v[0]))), "control: the check does find an unseen craft where one is allowed");
  for (const sc of ["st", "mt"]) assert.match(G.kit_notes.arms_raid[sc].legs, /Titanic Leggings[^.]*not[^.]*seen/, sc + ": the legs slot says why Titanic Leggings are not in the kit");
});

// 19 Dec: Destiny reads level with Temerabor against any enemy. Temerabor's +60 Attack Power counts on Humanoids, 8 of Hyjal's 13 bosses.
test("spec: the one-boss two-handers carry their number on a Humanoid, and a weapon that leads only off Humanoids says so", () => {
  const g = Sp.attach(copy(G)), ws = G.arms.weapons.st, own = AK("st").mh[0], me = ws.find(w => w.id === own);
  for (const w of ws) assert.equal(typeof w.hum, "number", w.id + " has a Humanoid number"); assert.ok(me.hum - me.dps > 10, "the kit's sword gains on a Humanoid");
  for (const w of ws) if (w.id !== own && !/^PvP rank/.test(w.src)) { assert.ok(w.hum < me.hum, I[String(w.id)].n + " is behind the kit's sword on a Humanoid");
    if (w.dps > me.dps + 0.5) assert.match(w.note || "", /Humanoid/, I[String(w.id)].n + " leads against any enemy, so its row says where it does not"); }
  const tab = AR.render(g, I); assert.match(tab, /On a Humanoid/); assert.ok(text(tab).includes((Math.round((ws.find(w => w.id === 647).hum - me.hum) * 10) / 10).toFixed(1).replace("-", "")), "Destiny's gap on a Humanoid is on the Arms tab");
});

test("spec: the Arms item lists are measured on the Arms kits, and nothing a player can farm beats a kit by more than sim noise", () => {
  const sw = G.gear.swaps.arms_raid, B = J("data/bake.json");
  for (const sc of ["st", "mt"]) { const t = sw[sc]; assert.ok(Object.keys(t).length > 1400, sc + ": every slot's list");
    for (const s of M.SLOTS) { const i = AK(sc)[s][0]; if (i) assert.equal(t[s + "|" + i], 0, sc + " " + s + ": the kit's own piece is the zero"); }
    for (const i of G.arms.pool2h) if (i !== AK(sc).mh[0]) assert.equal(typeof t["mh|" + i], "number", sc + ": two-hander " + i + " has its number");
    for (const w of G.arms.weapons[sc]) assert.equal(t["mh|" + w.id], w.id === AK(sc).mh[0] ? 0 : Math.round((w.dps - G.arms.kits[sc].dps) * 10) / 10, sc + ": the list and the picker agree on " + w.id);
    for (const [k, d] of Object.entries(t)) { const it = I[k.split("|")[1]]; if (it.k === "pvp" || it.rep || it.k === "unseen" || it.k === "unknown" || unseen(k.split("|")[1])) continue; if (G.arms.weapons[sc].some(w => w.note && k === "mh|" + w.id)) continue; assert.ok(d <= 3, sc + " " + k + " " + it.n + " beats the Arms kit by " + d); } }
  // what the page shows before anybody presses Simulate: the Arms kits' own runs, filed under the Arms talents
  const sig = JSON.stringify({ t: "arms" }), at = (kit, scene) => B.runs[B.kits.indexOf(P.key(kit)) + "|" + scene + "|base|" + sig];
  for (const [sc, scene] of [["st", "one"], ["st", "two"], ["mt", "pack"], ["mt", "adds"]]) assert.ok(at(AK(sc), scene) && at(AK(sc), scene)[0] > 1000, sc + " " + scene + " is baked");
  assert.ok(Math.abs(at(AK("st"), "one")[0] - G.arms.kits.st.dps) < 4 && Math.abs(at(AK("mt"), "adds")[0] - G.arms.kits.mt.dps) < 4, "the baked runs and the kit numbers are the same sim");
  const armsKits = new Set(Sp.presets(Sp.attach(copy(G)), "arms").flatMap(p => ["st", "mt"].flatMap(sc => [P.key(p.kits[sc].kit), ...["", ...Object.keys(G.arms.enemy.rows.st)].map(m => P.key(AR.forEnemy(G, I, p.kits[sc].kit, sc, m, p.key)))])));   // and the same kits with the two-hander their enemy asks for
  assert.ok(!Object.keys(B.runs).some(k => k.endsWith(sig) && !armsKits.has(B.kits[Number(k.split("|")[0])])), "Arms runs only on Arms kits");
});

test("spec page: Arms shows its number before a run, and its picker shows Arms numbers, never 'not simmed' for a pooled piece", async () => {
  const p = await open("spec=arms"); assert.match(text(p.html("side")), /\d{4}\.\d DPS, one boss Best in slot , already simmed/);
  p.fire("click", "slot", "head"); const h = p.html("#picker"); assert.ok((h.match(/class='d ns'>not simmed/g) || []).length === 0, "a head piece in the list has no Arms number"); assert.match(h, /data-item=/);
  p.fire("click", "close"); p.fire("click", "slot", "mh"); const m = text(p.html("#picker")); assert.match(m, /Destiny/); assert.ok(!/Persuader/.test(m), "one-handers are out of the Arms weapon list by default"); assert.match(m, /PvP rank \d+/);
  p.fire("change", "simopt", "scene", { value: "adds" }); assert.match(text(p.html("side")), /1426\.1 DPS, boss \+ adds/); assert.ok(text(p.html("cols")).includes(I[String(AK("mt").mh[0])].n), "boss + adds wears the adds kit");
  const f = await open(""); assert.match(text(f.html("side")), /DPS, one boss Best in slot , already simmed/); assert.notEqual(/(\d{4}\.\d) DPS/.exec(text(f.html("side")))[1], /(\d{4}\.\d) DPS/.exec(text(p.html("side")))[1], "Fury has its own number");
});

// 19 Dec: the tank "Best in slot" kit, searched again with the raid's Protection tier tokens (the 16 Dec search never saw them)
test("tank kit: Best in slot wears the tier tokens it can get, has far more effective health than the 16 Dec kit with threat over the floor, and no row of its table beats it", () => {
  const p = G.presets.find(x => x.key === "tank_main"), k = p.kits.st, t = G.gear.swaps.tank_main.st, name = s => I[String(k.kit[s][0])].n;
  assert.equal(name("feet"), "Sabatons of Glory"); assert.equal(k.kit.feet[0], 280906, "the raid token boots, not the crafted pair nobody has listed"); assert.equal(I["280906"].k, "token");
  const floor = 1155.88;   // the tank search's own threat floor; 110% of the rebuilt Fury raid kit's threat on the page's sim is 1146.0
  assert.ok(k.tps >= floor && k.ehp > 85449 + 5000, "threat over the floor and far more effective health than the kit it replaces (1178 / 85449): " + k.tps + " / " + k.ehp); assert.equal(k.leather, 0);
  assert.equal(Object.values(k.kit).filter(v => (I[String(v[0])] || {}).set === 2103).length, 4, "four pieces of the Protection tier set");
  for (const f of ["dps", "tps", "hp", "armor", "ehp", "def", "dodge", "parry", "block", "bv", "hit", "exp"]) assert.equal(typeof k[f], "number", f);
  for (const [s, v] of Object.entries(k.kit)) if (v[0]) assert.deepEqual(t[s + "|" + v[0]], [0, 0], s + ": the kit's own piece is the table's zero");
  const old = { head: 278315, shoulder: 278297, chest: 278207, feet: 273951 }; for (const [s, i] of Object.entries(old)) if (k.kit[s][0] !== i) { assert.ok(Array.isArray(t[s + "|" + i]), "the piece it replaced has a row: " + s); assert.ok(t[s + "|" + i][1] < 0, s + ": going back costs effective health"); }
  assert.ok(Object.keys(t).length > 240, "the whole table was measured again: " + Object.keys(t).length + " rows"); for (const v of Object.values(t)) assert.ok(Array.isArray(v) && v.length === 2 && v.every(Number.isFinite));
  // the table's zero is the kit's own 20,000-fight number, so a row over zero with threat over the floor would be a better kit
  for (const [key, v] of Object.entries(t)) assert.ok(!(v[1] > 0 && k.tps + v[0] >= floor), key + " would be more effective health with threat over the floor: " + v);
  assert.ok(Object.values(t).some(v => v[1] > 0), "control: some swaps do add effective health, under the floor"); assert.ok(t["legs|273948"] && t["legs|273948"][1] > 0 && k.tps + t["legs|273948"][0] < floor, "the crafted tier legs that have been seen: more health, threat under the floor");
  assert.match(G.kit_notes.tank_main.st.feet, /crafted[^.]*not[^.]*listed/);
});

// 19 Dec 2026: Arms gets the pre-raid kits Fury has. Each is its own ready-made kit: its own search, its own item list, its own baked runs.
test("arms pre-raid: two more Arms kits, each legal for its group, with its own list, runs and hit curve", () => {
  const g = Sp.attach(copy(G)), B = J("data/bake.json"), Fit = need("../js/fit.js"), sig = JSON.stringify({ t: "arms" }), more = G.arms.more;
  assert.deepEqual(more.map(m => [m.key, m.group]), [["arms_pre_now", "Pre-raid"], ["arms_pre_unseen", "Not on AH yet"]]);
  for (const m of more) { const p = g.presets.find(x => x.key === m.key); assert.equal(p.spec, "arms"); assert.ok(m.label && m.note, m.key + " says what it is");
    for (const [sc, scene] of [["st", "one"], ["mt", "adds"]]) { const k = m.kits[sc], kit = k.kit, t = G.gear.swaps[m.key][sc], w = m.key + " " + sc;
      assert.ok(k.dps > 1000 && k.dps < G.arms.kits[sc].dps, w + ": a pre-raid kit sims under the raid kit"); assert.ok(k.se > 0 && k.se < 2, w + ": its error is given");
      assert.ok(M.twoH(I[String(kit.mh[0])]) && kit.oh[0] === 0, w + ": a two-hander and no off hand");
      for (const s of M.SLOTS) { const i = kit[s][0]; if (!i) { assert.equal(s, "oh", w + ": only the off hand is empty"); continue; } const it = I[String(i)];
        assert.ok(!["raid", "token", "pvp", "unseen", "unknown"].includes(it.k), w + " " + s + ": " + it.n + " is not pre-raid (" + it.k + ")");
        if (s !== "mh") assert.equal(it.tier, "pre_raid", w + " " + s + ": " + it.n + " is in the pre-raid tier");
        if (m.group !== "Not on AH yet") assert.ok(!unseen(i), w + " " + s + ": " + it.n + " was never listed");
        assert.equal(t[s + "|" + i], 0, w + " " + s + ": the kit's own piece is the zero of its list"); }
      const lc = M.SLOTS.map(s => (I[String(kit[s][0])] || {}).lc).filter(Boolean); assert.equal(new Set(lc).size, lc.length, w + ": no limited piece twice");
      assert.ok(Object.keys(t).length > 1400, w + ": every slot's list"); assert.ok(typeof t["mh|" + AK("st").mh[0]] === "number", w + ": the raid sword has a number here too");
      // nothing its own group may wear beats the kit by more than sim noise
      for (const [key, d] of Object.entries(t)) { const [s, n] = key.split("|"), it = I[n]; if (typeof d !== "number" || d <= 3) continue; const pre = s === "mh" ? !["raid", "pvp", "token"].includes(it.k) && (it.k !== "crafted" || (it.ah && it.ah.seen)) : it.tier === "pre_raid" && !["pvp", "unseen", "unknown"].includes(it.k);
        assert.ok(!pre || (m.group !== "Not on AH yet" && unseen(n)) || it.lc, w + ": " + it.n + " (" + key + ") is allowed and beats the kit by " + d); }
      const n = B.kits.indexOf(P.key(kit)), at = id => B.runs[n + "|" + scene + "|" + id + "|" + sig]; assert.ok(n >= 0 && at("base"), w + ": its own baked run");
      assert.ok(Math.abs(at("base")[0] - k.dps) < 5, w + ": the baked run and the kit's number are the same sim (" + at("base")[0] + " and " + k.dps + ")");
      for (const r of P.HIT) assert.ok(at("h:" + r), w + ": hit curve point " + r);
      const f = Fit.from(g, I, B, m.key, sc); assert.ok(f, w + ": a fit"); assert.equal(f.key, m.key, w + ": the fit reads this kit's own list, not the raid kit's"); assert.equal(f.total(kit), 0); } }
  assert.ok(more[1].kits.st.dps > more[0].kits.st.dps && more[1].kits.mt.dps > more[0].kits.mt.dps, "the unlisted crafts add DPS, or the kit would not exist");
  assert.ok(Object.values(more[1].kits.st.kit).some(v => unseen(v[0])), "the 'Not on AH yet' kit does wear a craft nobody has listed");
});

test("arms pre-raid page: the Arms kit list shows the three kits, a press wears one, and its lists are its own", async () => {
  const p = await open("spec=arms"), pre = G.arms.more[0], h = text(p.html("presets")); assert.match(h, /Pre-raid/); assert.match(h, /Pre-raid best/); assert.match(h, /Ready now import my gear/, "Ready now is built from your gear, so it asks for it"); assert.match(h, /Not on AH yet/); assert.match(h, /Best in slot/);
  p.fire("click", "preset", "arms_pre_now"); assert.ok(text(p.html("cols")).includes(I[String(pre.kits.st.kit.mh[0])].n), "the pre-raid two-hander is worn");
  assert.match(text(p.html("side")), new RegExp(String(Math.floor(pre.kits.st.dps)).slice(0, 3) + "\\d\\.\\d DPS, one boss"), "the side shows the pre-raid kit's number");
  assert.ok(!/Why this is different/.test(p.html("cols")), "the other guides' picks are Fury picks: no comparison on an Arms kit");
  const r = text(p.html("rank")), own = I[String(pre.kits.st.kit.mh[0])].n; assert.ok(new RegExp("0\\.0 this kit " + own).test(r), "the two-hander list is measured against this kit's own two-hander: " + r.slice(0, 200));
  assert.match(p.html("rank"), /class='tag raid'>Raid</, "a raid two-hander is listed and tagged");
  assert.ok(!/0\.0 this kit Temerabor/.test(r), "the raid kit's sword is not this kit's zero");
  const f = await open("p=pre_now"); assert.match(f.html("cols"), /Why this is different/, "control: the Fury pre-raid kit keeps its comparison");
  p.fire("click", "slot", "head"); const m = p.html("#picker"); assert.ok((m.match(/class='d ns'>not simmed/g) || []).length === 0, "no 'not simmed' in the pre-raid head list"); assert.match(text(m), new RegExp(I[String(pre.kits.st.kit.head[0])].n.replace(/'/g, ".")));
});

test("fury pre-raid, built in on 19 Dec: each kit is one kit for both fights, tops its own ranking on today's sim, and has its own lists and baked numbers", () => {
  const raw = J("data/guide.json"), B = J("data/bake.json"), Pl = need("../js/plan_runs.js"), by = k => raw.presets.find(p => p.key === k), pre = by("pre_now"), twin = by("pre_crafted"), un = by("pre_unseen"), nm = (kit, s) => I[String(kit[s][0])].n;
  assert.equal(M.pack(pre.kits.st.kit), M.pack(pre.kits.mt.kit), "Ready now: one kit"); assert.equal(nm(pre.kits.st.kit, "feet"), "Furbolg Berserker's Boots"); assert.equal(nm(pre.kits.st.kit, "finger2"), "Engraved Band"); assert.equal(nm(pre.kits.st.kit, "finger1"), "Don Julio's Band");
  assert.deepEqual([pre.kits.st.dps, pre.kits.mt.dps], [1062.9, 1223.5]); assert.deepEqual(twin.kits, pre.kits, "its twin is the same kit"); assert.equal(M.pack(un.kits.st.kit), M.pack(un.kits.mt.kit), "Not on AH yet: one kit"); assert.deepEqual([un.kits.st.dps, un.kits.mt.dps], [1081, 1245.3]);
  for (const [pool, p] of [["pre", pre], ["soon", un]]) for (const sc of ["st", "mt"]) { const L = raw.ladder[pool][sc]; assert.ok(L.length >= 5 && L.length <= 10, pool + " " + sc + ": " + L.length + " kits"); assert.ok(L.every((r, i) => !i || r.dps <= L[i - 1].dps), pool + " " + sc + " best first");
    assert.equal(M.pack(L[0].kit), M.pack(p.kits[sc].kit), pool + " " + sc + ": the ready-made kit is the top of its ranking"); assert.equal(L[0].dps, p.kits[sc].dps); assert.equal(new Set(L.map(r => M.pack(r.kit))).size, L.length, "all different kits"); }
  const T = raw.gear.swaps.pre_now; assert.equal(T.st["feet|287033"], 0); assert.ok(T.st["feet|226857"] < 0 && T.st["feet|226857"] > -8, "the old boots are now a small loss: " + T.st["feet|226857"]); assert.equal(T.mt["finger2|260219"], 0); assert.ok(T.mt["finger2|272408"] < 0, "the old ring is now a loss with adds");
  assert.ok(!("finger1|260219" in T.st) && !("finger2|19325" in T.st), "no row for a ring worn on the other hand"); assert.ok("finger1|272408" in T.mt, "the ring that left the kit has a row on both fingers");
  for (const sc of ["st", "mt"]) { assert.ok(Object.keys(T[sc]).length > 1700); for (const s of M.SLOTS) { const i = M.id(pre.kits[sc].kit, s); if (i) assert.equal(T[sc][s + "|" + i], 0, sc + " " + s + ": the worn piece is the zero"); } }
  assert.deepEqual(raw.gear.swaps.pre_crafted, T); assert.equal(raw.gear.swaps.pre_unseen.st["trinket2|" + un.kits.st.kit.trinket2[0]], 0); assert.equal(nm(un.kits.st.kit, "trinket2"), "Darkmoon Card: Maelstrom");
  const ix = B.kits.indexOf(Pl.key(pre.kits.st.kit)); assert.ok(ix >= 0, "the new kit has numbers made ahead of time"); assert.ok(Math.abs(B.runs[ix + "|one|base"][0] - 1062.9) < 3 && Math.abs(B.runs[ix + "|adds|base"][0] - 1223.5) < 4, "and they agree with its 20,000-fight numbers");
  for (const id of ["two|base", "pack|base", "boss:hyjal_bandalar|base"]) assert.ok(B.runs[ix + "|" + id], "baked: " + id); const iu = B.kits.indexOf(Pl.key(un.kits.st.kit)); assert.ok(B.runs[iu + "|one|base"] && Math.abs(B.runs[iu + "|one|base"][0] - 1081) < 3);
  const kn = raw.kit_notes; assert.ok(!JSON.stringify([kn.pre_now, kn.pre_crafted, kn.pre_unseen]).includes("Checked again"), "the swaps are in the kit, not in a note"); for (const k of ["pre_now", "pre_unseen"]) for (const sc of ["st", "mt"]) assert.match(kn[k][sc].hands, /If you cannot buy it, use Strength \+10: this kit then sims \d\.\d DPS lower\./);
  for (const s of M.SLOTS) { const it = I[String(pre.kits.st.kit[s][0])]; assert.ok(!(it.ah && it.ah.seen === false), it.n + " is not an unseen craft"); if (!["mh", "oh", "ranged"].includes(s)) assert.equal(it.tier, "pre_raid", it.n); }
  assert.deepEqual(raw.arms.versus_pre, { st: { arms: raw.arms.more[0].kits.st.dps, fury: 1062.9 }, mt: { arms: raw.arms.more[0].kits.mt.dps, fury: 1223.5 } }); assert.ok(!/16 Dec/.test(raw.arms.versus_pre_note));
});
test("review: the Fury pre-raid weapon pairs, set pairs and ranking are measured on the kits as they are now", () => {
  const raw = J("data/guide.json"), K = need("../js/view_rank.js"), by = k => raw.presets.find(p => p.key === k), sum = o => Object.values(o).reduce((a, b) => a + b, 0);
  for (const [key, sc] of [["pre_now", "st"], ["pre_now", "mt"], ["pre_unseen", "st"]]) { const kit = by(key).kits[sc].kit, T = raw.gear.swaps[key][sc], mh = kit.mh[0], oh = kit.oh[0], W = raw.weapon_pairs[key][sc];
    const one = W.filter(r => (r[0] === mh) !== (r[1] === oh)).map(r => ({ r, t: r[0] === mh ? T["oh|" + r[1]] : T["mh|" + r[0]] })).filter(x => x.t !== undefined);
    assert.ok(one.length >= 8, key + " " + sc + ": pairs that change one hand, " + one.length); const own = W.filter(r => r[0] === mh && r[1] === oh).map(r => r[2]); assert.ok(own.length <= 1 && own.every(v => v === 0) && (own.length === 1 || sc === "mt"), key + " " + sc + ": the kit's own pair, where listed, is the zero");
    for (const x of one) assert.ok(Math.abs(x.r[2] - x.t) < 7, key + " " + sc + ": pair " + x.r.join(" + ") + " against the same weapon in the item list, " + x.t);
    assert.ok(W.every((r, i) => !i || r[2] <= W[i - 1][2]), "best pair first");
    for (const e of raw.pairs[key][sc]) { assert.ok(Math.abs(e.dps - sum(e.parts) - e.bonus) < 0.11, e.name + ": together = parts + bonus");
      for (const [s, i] of Object.entries(e.items)) { const t = kit[s][0] === i ? 0 : T[s + "|" + i]; if (t !== undefined) assert.ok(Math.abs(e.parts[s] - t) < 5, key + " " + sc + " " + e.name + " " + s + ": " + e.parts[s] + " against the item list's " + t); } } }
  assert.deepEqual(raw.weapon_pairs.pre_crafted, raw.weapon_pairs.pre_now); assert.deepEqual(raw.pairs.pre_crafted, raw.pairs.pre_now);
  for (const pool of ["pre", "soon"]) for (const sc of ["st", "mt"]) { const L = raw.ladder[pool][sc]; L.slice(1).forEach((r, i) => assert.ok(K.diff(L[0].kit, r.kit).length >= 2, pool + " " + sc + " row " + (i + 2) + " is two pieces or more from the top kit")); }
  for (const sc of ["st", "mt"]) { const L = raw.ladder.pre[sc]; assert.equal(L.length, 10); assert.ok(L[0].dps - L[1].dps < 3, sc + ": the second kit is the next best two-piece change, not " + (L[0].dps - L[1].dps).toFixed(1) + " behind"); assert.ok(L.every(r => !r.kit.finger1[0] || r.kit.finger1[0] !== r.kit.finger2[0]), "no ring twice"); }
});
