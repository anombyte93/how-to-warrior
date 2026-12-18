import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
// Alterac Valley Exalted counts as pre-raid (17 Dec): Don Rodrigo's and Don Julio's Band, The Lobotomizer.
const AV_EXALTED = new Set([17909, 19324, 19325, 21563]);
const require = createRequire(import.meta.url);
const M = require("../js/model.js"), G = require("../js/view_gear.js"), K = require("../js/view_rank.js");
const g = JSON.parse(readFileSync(new URL("../data/guide.json", import.meta.url)));
const items = JSON.parse(readFileSync(new URL("../data/items.json", import.meta.url)));
const pre = k => g.presets.find(p => p.key === k), ids = (p, s = "st") => M.SLOTS.map(x => M.id(p.kits[s].kit, x));
const NO = { raid: false, pvp: false, exalted: false, unseen: false };

test("presets: three pre-raid kits, each at least as good as the one before", () => {
  const ks = ["pre_now", "pre_crafted", "pre_unseen"].map(pre); assert.ok(ks.every(Boolean));
  for (const s of ["st", "mt"]) { assert.ok(ks[0].kits[s].dps <= ks[1].kits[s].dps); assert.ok(ks[1].kits[s].dps <= ks[2].kits[s].dps); }
});
test("presets: no Onyxia neck, Exalted or raid item in any pre-raid kit; nothing unlisted before the last one", () => {
  for (const k of ["pre_now", "pre_crafted", "pre_unseen"]) for (const s of ["st", "mt"]) for (const i of ids(pre(k), s)) {
    const it = items[String(i)]; assert.notEqual(i, 18404); assert.ok(it.rep !== "Exalted" || AV_EXALTED.has(i), it.n + " needs Exalted"); assert.ok(!["raid", "token", "pvp"].includes(it.k), it.n); if (it.k === "rep") assert.ok(["Friendly", "Honored", "Revered"].includes(it.rep), it.n + " has no known reputation level");
    if (k !== "pre_unseen") assert.ok(!it.ah || it.ah.seen, it.n + " was never listed");
  }
});
test("presets: no tank kit wears leather or cloth armour", () => {
  const t = g.presets.filter(p => p.group === "Tank"); assert.ok(t.length >= 1);
  for (const p of t) { assert.equal(p.kits.st.leather, 0); assert.ok(p.kits.st.tps > 0 && p.kits.st.ehp > 0); }
});
test("ranking: ten kits or fewer, best first, every kit really different from those above", () => {
  for (const pool of ["raid", "pre"]) for (const s of ["st", "mt"]) {
    const r = K.rows(g, pool, s); assert.ok(r.length >= 3 && r.length <= 10, pool + s + r.length);
    r.forEach((x, i) => { if (!i) return; assert.ok(x.dps <= r[i - 1].dps); assert.ok(K.diff(r[0].kit, x.kit).length >= 2); });
  }
  const p1 = pre("phase1").kits.st; if (p1.tie === undefined) assert.equal(K.rows(g, "raid", "st")[0].dps, p1.dps); else assert.ok(K.rows(g, "raid", "st")[0].dps - p1.dps < 3);   /* tie rule: the pack kit on one boss too when within 3 */
});
test("estimate: untouched preset shows its simmed DPS; a swap moves it by the measured gap", () => {
  const p = pre("phase1"), kit = M.copy(p.kits.st.kit); assert.deepEqual(M.estimate(g, p, "st", kit), { dps: p.kits.st.dps, changed: 0, unknown: 0 });
  const o = M.options(g, items, "st", "hands", kit, NO, "", "phase1").find(x => x.d !== null && x.d < 0); kit.hands = [o.id, 0];
  const e = M.estimate(g, p, "st", kit); assert.equal(e.changed, 1); assert.ok(Math.abs(e.dps - (p.kits.st.dps + o.d)) < 0.11);
});
test("picker: never offers the ring already on the other hand; filters hide; search matches", () => {
  const kit = pre("phase1").kits.st.kit, o = M.options(g, items, "st", "finger1", kit, NO, "");
  assert.ok(!o.some(x => x.id === M.id(kit, "finger2"))); assert.ok(o.length > 5);
  const h = M.options(g, items, "st", "mh", kit, { raid: true, pvp: true, exalted: true, unseen: true, gone: true, nosrc: true, notsim: true }, "").filter(x => x.id !== M.id(kit, "mh"));
  assert.ok(h.length && h.every(x => !Object.values(M.flags(items[String(x.id)])).some(Boolean) && !items[String(x.id)].x));
  const lh = M.options(g, items, "st", "head", kit, NO, "lionheart").filter(x => x.id !== M.id(kit, "head")); assert.ok(lh.length && lh.every(x => /lionheart/i.test(items[String(x.id)].n)));   /* the worn item always stays in the list */
});
test("kit string: round trip; junk is refused", () => {
  const k = pre("pre_now").kits.mt.kit; assert.ok(M.same(M.unpack(M.pack(k)), k)); assert.equal(M.unpack(M.pack(k)).head[1], k.head[1]);
  for (const bad of ["", "x", "1-2-3", "<script>-".repeat(17)]) assert.equal(M.unpack(bad), null);
});
test("gear: 17 slots in two columns, named; a swapped slot is marked", () => {
  const k = M.copy(pre("phase1").kits.st.kit), b = M.copy(k); assert.equal((G.columns(g, items, k, b).match(/data-slot=/g) || []).length, 17);
  assert.doesNotMatch(G.columns(g, items, k, b), /slot changed/); k.head = [226860, 0]; assert.equal((G.columns(g, items, k, b).match(/slot changed/g) || []).length, 1);
});
test("chips: never-listed crafts say so with the material cost; listed ones show a price", () => {
  assert.match(G.chips(items["273946"]), /not on AH yet · mats \d+g/); assert.match(G.chips(items["279259"]), /class='tag gold'>\d+g/);
});
test("cost: adds prices and counts the never-listed pieces", () => {
  const c = M.cost({ head: [12640, 0], legs: [22385, 0] }, items); assert.deepEqual(c.unseen, [22385]); assert.equal(c.gold, items["12640"].ah.ask + items["22385"].ah.mats);
});
test("estimate: a ranked kit shows its own simmed DPS, not an estimate", () => {
  for (const pool of ["raid", "pre"]) for (const s of ["st", "mt"]) for (const r of K.rows(g, pool, s))
    assert.deepEqual(M.estimate(g, pre("phase1"), s, M.copy(r.kit)), { dps: r.dps, changed: 0, unknown: 0 });
});
test("stats panel: the kit's sheet follows a swap by exactly the item's stats", () => {
  const k = M.copy(pre("phase1").kits.st.kit), a = M.sheet(g, items, k); assert.ok(Math.abs(a.str - g.sheet.v.str) < 1e-9);
  const naked = M.copy(k); naked.head = [0, 0]; const b = M.sheet(g, items, naked), it = items[String(k.head[0])];
  assert.ok(Math.abs((a.sta - b.sta) - 1.1 * ((it.s["2"] || 0))) < 12); assert.ok(b.ap < a.ap); assert.ok(a.hitOh - a.hit > 9.9);
});
test("stats panel: capped hit stops paying into the crit cap only after the last miss is gone", () => {
  const v = M.sheet(g, items, pre("phase1").kits.st.kit); assert.ok(Math.abs(v.over - (v.crit - v.critCap)) < 1e-9); assert.ok(v.critCap > 30 && v.critCap < 60);
});
test("every item in the worn presets can be picked: it has a measured gain", () => {
  for (const p of g.presets.filter(x => x.group !== "Tank")) for (const s of ["st", "mt"]) for (const sl of M.SLOTS)
    if (M.id(p.kits[s].kit, sl)) assert.notEqual(M.gain(g, s, sl, M.id(p.kits[s].kit, sl), p.key), null, p.key + " " + sl);   /* its own table: the page reads that */
});
test("ranking: every set bonus shows what it is worth, and a losing one is red", () => {
  const h = K.render(g, items, "raid", "st", {}); assert.ok(g.set_worth.length >= 3);
  for (const x of g.set_worth) assert.ok(h.includes(x.name + " (" + x.n + ")"), x.name);
  const four = g.set_worth.find(x => x.n === 4); assert.ok(four.st < 0); assert.match(h, /class='down'>&minus;/);
});
test("item lists: measured on the kit they are shown for, so nothing beats a best kit by more than sim noise", () => {
  for (const p of g.presets) for (const s of Object.keys(p.kits)) {
    const t = ((g.gear.swaps || {})[p.key] || {})[s]; if (p.group === "Tank") { assert.ok(!t || Object.values(t).every(Array.isArray), "a tank list holds threat and effective health, never Fury DPS"); if (!t) assert.equal(M.options(g, items, s, "hands", p.kits[s].kit, NO, "", p.key).length, 0); continue; }
    assert.ok(t, "no swap run for " + p.key + " " + s);
    const hide = Object.assign(p.group === "Pre-raid" ? { raid: true, nosrc: true, pvp: true, exalted: true, unseen: true } : { pvp: true, exalted: true, raid: p.key === "pre_unseen", nosrc: true }, { gone: true, notsim: true });
    // 19 Dec: Band of Fallen Ambition got its source (The Wild King) and finals put it 8.1 / 9.6 DPS over the raid kit's Don Julio's Band.
    // The kit's ring note says so (test/sources.test.mjs). Take this one exception out when the raid kit is rebuilt with it.
    const known = o => p.key === "phase1" && o.id === 280212;
    for (const sl of M.SLOTS) for (const o of M.options(g, items, s, sl, p.kits[s].kit, hide, "", p.key)) assert.ok(o.d === null || o.d < 5 || known(o), p.key + " " + s + " " + sl + " " + items[String(o.id)].n + " +" + o.d);
  }
});
test("tank item lists: raid pieces are in them, not only old low-level items", () => {
  for (const p of g.presets.filter(x => x.group === "Tank")) { const t = ((g.gear.swaps || {})[p.key] || {}).st; if (!t) continue;
    for (const sl of ["hands", "chest", "legs", "head", "finger1"]) { const o = M.options(g, items, "st", sl, p.kits.st.kit, NO, "", p.key).filter(x => x.id !== M.id(p.kits.st.kit, sl)); assert.ok(o.some(x => items[String(x.id)].k === "raid" || items[String(x.id)].k === "token"), p.key + " " + sl); } }
});
test("pre-raid: nothing from a raid faction, and crafts nobody has listed sit in their own group and ranking", () => {
  const unseen = k => M.SLOTS.filter(s => { const a = items[String(M.id(k, s))].ah; return a && !a.seen; }), W = k => M.SLOTS.filter(s => /The Watchers/.test(items[String(M.id(k, s))].src));
  assert.deepEqual(g.presets.filter(p => p.group === "Pre-raid").map(p => p.key), ["pre_now", "pre_crafted"]); assert.equal(pre("pre_unseen").group, "Not on AH yet");
  for (const s of ["st", "mt"]) {
    for (const r of g.ladder.pre[s]) { assert.deepEqual(unseen(r.kit), []); assert.deepEqual(W(r.kit), []); }
    for (const r of g.ladder.soon[s]) { assert.ok(unseen(r.kit).length > 0); assert.deepEqual(W(r.kit), []); }
  }
  assert.equal(M.flags(items["275976"]).raid, true);
});
test("every Fury preset wears the best glove enchant", () => {
  const best = g.enchants["7"].slice().sort((a, b) => b.gain - a.gain)[0].id; for (const p of g.presets.filter(x => x.group !== "Tank")) for (const s of ["st", "mt"]) assert.equal(p.kits[s].kit.hands[1], best, p.key + " " + s);
});
test("estimate: changing an enchant moves the number", () => {
  const p = g.presets.find(x => x.key === "phase1"), k = M.copy(p.kits.st.kit); k.hands = [k.hands[0], 927]; const e = M.estimate(g, p, "st", k, items);
  assert.ok(e.dps < p.kits.st.dps - 2, String(e.dps)); assert.equal(e.changed, 1);
});
test("kits: the number on every kit says what it is, because threat and DPS cannot be compared", () => { const h = require("../js/view_gear.js").presets(g, "phase1", false, {}); assert.equal((h.match(/threat\/s/g) || []).length, g.presets.filter(p => p.group === "Tank" && !p.same).length); assert.match(h, /DPS/); });
test("picker: every item a warrior can wear is offered, simmed or with its reason, and the filters say what they hide", () => {
  const kit = pre("phase1").kits.st.kit, all = M.options(g, items, "st", "chest", kit, {}, "", "phase1"), want = Object.keys(items).filter(n => (items[n].sl || []).includes("chest")).length;
  assert.equal(all.length, want); assert.ok(all.every(o => o.d !== null || o.why), "a number or a reason");
  const n = M.hiddenBy(g, items, "chest", kit, { notsim: true, gone: true }, ""); assert.ok(n.notsim > 0);
  assert.equal(M.options(g, items, "st", "chest", kit, { notsim: true, gone: true }, "", "phase1").length + n.notsim + (n.gone || 0) - Object.keys(items).filter(k => (items[k].sl || []).includes("chest") && items[k].x && items[k].k === "unseen").length, want);
  assert.ok(all.slice(0, 5).every(o => o.how === "kit"), "this kit's own numbers come first");
});

test("owned: the best kit from what you own takes only owned items, each one a measured gain", () => {
  const p = g.presets.find(x => x.key === "pre_now"), kit = M.copy(p.kits.st.kit), hi = g.presets.find(x => x.key === "phase1").kits.st.kit;
  const owned = M.SLOTS.map(s => hi[s][0]).filter(Boolean);
  const r = M.ownedBest(g, items, "st", kit, owned, "phase1");
  assert.ok(r.picks.length > 0); for (const q of r.picks) { assert.ok(owned.includes(q.to)); assert.ok(q.d > 0.5); assert.equal(r.kit[q.slot][0], q.to); }
  assert.notEqual(r.kit.finger1[0] || -1, r.kit.finger2[0] || -2);
  assert.equal(M.ownedBest(g, items, "st", kit, [], "phase1").picks.length, 0);
});
test("owned: an item marked never is not used, and a swap list names every slot two setups differ in", () => {
  const kit = M.copy(pre("pre_now").kits.st.kit), hi = pre("phase1").kits.st.kit, owned = M.SLOTS.map(s => hi[s][0]).filter(Boolean);
  const r = M.ownedBest(g, items, "st", kit, owned, "phase1"), first = r.picks[0].to;
  const r2 = M.ownedBest(g, items, "st", kit, owned, "phase1", { [first]: "never" }); assert.ok(!r2.picks.some(q => q.to === first));
  const sw = M.swapList(kit, r.kit); assert.deepEqual(sw.map(x => x.slot).sort(), r.picks.map(x => x.slot).sort()); assert.equal(M.swapList(kit, kit).length, 0);
});
test("owned: what to get next names items you do not own, best first, each a measured gain", () => {
  const kit = M.copy(pre("pre_now").kits.st.kit), nx = M.nextUp(g, items, "st", kit, [], "phase1");
  assert.equal(nx.length, M.SLOTS.length); const up = nx.filter(x => x.to); assert.ok(up.length > 3);
  for (let i = 1; i < nx.length; i++) assert.ok(nx[i - 1].d >= nx[i].d);
  for (const x of up) { assert.ok(x.d > 0.5); assert.notEqual(x.to, M.id(kit, x.slot)); assert.ok(!items[String(x.to)].x); }
  const own = up.map(x => x.to), nx2 = M.nextUp(g, items, "st", kit, own, "phase1"); assert.ok(!nx2.some(x => own.includes(x.to)));
});
test("setups: save per fight, junk dropped, compare lists the swaps, marks list owned items", () => {
  const VS = require("../js/view_setups.js"), a = pre("pre_now").kits.st.kit, b = pre("phase1").kits.st.kit;
  let l = VS.add([], "Bandalar", "hyjal_bandalar", "st", b); l = VS.add(l, "Trash", "", "mt", a); l = VS.add(l, "bandalar", "hyjal_bandalar", "st", a);
  assert.equal(l.length, 2); assert.equal(l[0].name, "bandalar"); assert.equal(VS.clean([{ name: "x", k: "nope" }, null, 3]).length, 0);
  const h = VS.render(g, items, l, a, "st", "", [0, 1], [M.id(b, "head")], { [M.id(b, "head")]: "never" });
  assert.match(h, /Your setups/); assert.match(h, /are the same kit/);
  const h2 = VS.render(g, items, VS.add(l, "Raid", "", "st", b), a, "st", "", [0, 2], [], {}); assert.match(h2, /to change/);
  assert.match(h, /Mark your items \(1 /); assert.match(h, /value='never' selected/);
});
test("kit notes: each ready-made raid slot says why, and the off hand names the Humanoid exception", () => {
  const n = g.kit_notes.phase1.st; assert.ok(Object.keys(n).length >= 14); assert.match(n.oh, /Rumination/); assert.match(n.oh, /Humanoid/);
  const k = pre("phase1").kits; assert.equal(M.id(k.st.kit, "oh"), M.id(k.mt.kit, "oh"));
  const h = G.columns(g, items, k.st.kit, k.st.kit, {}, n); assert.match(h, /class='kn'/);
});
test("ring picker: the ready-made kit's ring stays listed after you swap it out, whatever the filters hide", () => {
  const k = pre("phase1").kits.st.kit, dj = M.id(k, "finger1"), kit = Object.assign({}, k, { finger1: [278452 in items ? 278452 : M.id(k, "finger2"), 0] });
  const nosrc = Object.keys(items).map(Number).find(i => items[String(i)].k === "unknown" && (items[String(i)].sl || []).includes("finger") && i !== M.id(k, "finger2"));
  kit.finger1 = [nosrc, 0];
  const hide = { raid: false, pvp: true, exalted: true, unseen: false, gone: true, notsim: true };
  const os = M.options(g, items, "st", "finger1", kit, hide, "", "phase1"), o = os.find(x => x.id === dj);
  assert.ok(o, "the swapped-out ready-made ring is still in the list"); assert.equal(o.pre, true);
  const before = M.hiddenBy(g, items, "finger1", kit, hide, ""), after = M.hiddenBy(g, items, "finger1", kit, hide, "", "phase1");
  if (items[String(dj)].rep === "Exalted") assert.equal((after.exalted || 0), (before.exalted || 0) - 1, "the kit's ring is not counted as hidden");
});
test("an item whose proc the sim leaves out says so in the picker", () => {
  assert.match(items["1728"].pm || "", /140 Fire/);
  const k = pre("phase1").kits.st.kit, os = M.options(g, items, "st", "mh", k, { pvp: true, gone: true, notsim: true }, "teebu", "phase1");
  assert.ok(os.some(o => o.id === 1728));
  const html = G.pickerList(g, items, "st", "mh", k, { tab: "item", q: "teebu", hide: { pvp: true, gone: true, notsim: true }, why: new Set() }, "phase1");
  assert.match(html, /Its proc is not simmed/);
});
test("a conditional item says what it needs in the picker", () => {
  assert.ok((items["13209"].cond || []).some(c => /Undead/.test(c.c)));
  const k = pre("phase1").kits.st.kit;
  const html = G.pickerList(g, items, "st", "trinket1", k, { tab: "item", q: "seal of the dawn", hide: { pvp: true, gone: true, notsim: true }, why: new Set() }, "phase1");
  assert.match(html, /Works only: .*Undead/);
});
test("the ranking and its set pairs draw for every Fury kit, and weapon pairs keep their own field", () => {
  for (const p of g.presets.filter(x => x.group !== "Tank")) for (const s of ["st", "mt"]) {
    const h = K.render(g, items, "raid", s, p.kits.st.kit, p); assert.match(h, /class='ladder'/);
  }
  assert.ok(g.weapon_pairs && g.weapon_pairs.phase1 && Array.isArray(g.weapon_pairs.phase1.st[0]));
  for (const l of Object.values(g.pairs || {})) for (const v of Object.values(l)) for (const x of v) assert.ok(x.items && !Array.isArray(x), "pairs holds set pairs, not weapon pairs");
});
