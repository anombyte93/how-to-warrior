// Numbers that follow the gear you wear (19 Dec 2026). Every item number was simmed alone on a ready-made kit, so a list could not see
// that a hit piece had gone. The fix prices each item's hit on a small baked curve (DPS against total hit) for the kit you are wearing.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const need = createRequire(import.meta.url), ROOT = new URL("../", import.meta.url), J = p => JSON.parse(readFileSync(new URL(p, ROOT), "utf8"));
const Sp = need("../js/spec.js"), M = need("../js/model.js"), P = need("../js/plan_runs.js");
const G = Sp.attach(J("data/guide.json")), I = J("data/items.json"), B = J("data/bake.json");
const ARMS = "|" + JSON.stringify({ t: "arms" }), SCENE = { st: "one", mt: "adds" };
// the ready-made kits the page sims, each with the fight its item list was measured on
const KITS = []; for (const p of G.presets) if (p.group !== "Tank" && !p.same) for (const sc of ["st", "mt"]) KITS.push({ key: p.key, sc, kit: M.kitOf(p, sc).kit, sg: p.spec === "arms" ? ARMS : "" });

test("hit curve: nine runs a kit, from 6% under its hit to 3% over", () => {
  assert.deepEqual(P.HIT, [-60, -50, -40, -30, -20, -10, 10, 20, 30]);
  const jobs = P.hit(KITS[0].kit, { scene: "one" }); assert.deepEqual(jobs.map(j => j.id), P.HIT.map(r => "h:" + r));
  jobs.forEach((j, n) => { assert.equal(j.opt.bonus.stats[17], P.HIT[n]); assert.equal(j.opt.bonus.stats.filter(Boolean).length, 1, "hit rating only"); assert.equal(j.opt.scene, "one"); assert.equal(j.kit, KITS[0].kit); });
});

test("hit curve: baked for every ready-made kit the page sims, on the fight its list was measured on, and it climbs to the kit's own hit", () => {
  assert.ok(KITS.length >= 8 && KITS.some(k => k.sg));
  for (const k of KITS) { const i = B.kits.indexOf(P.key(k.kit)), at = id => B.runs[i + "|" + SCENE[k.sc] + "|" + id + k.sg], name = k.key + " " + k.sc; assert.ok(i >= 0 && at("base"), name + ": its own run");
    const pts = [...P.HIT.filter(r => r < 0).map(r => at("h:" + r)), at("base")]; pts.forEach((p, n) => assert.ok(p && p[0] > 500, name + " h:" + (P.HIT[n] ?? 0)));
    for (let n = 1; n < pts.length; n++) assert.ok(pts[n][0] >= pts[n - 1][0] - 2 * Math.hypot(pts[n][1], pts[n - 1][1]), name + ": more hit is never worse below the kit's hit (" + pts[n - 1][0] + " -> " + pts[n][0] + ")");
    assert.ok(at("base")[0] - at("h:-60")[0] > 40, name + ": 6% hit is worth a lot"); for (const r of [10, 20, 30]) assert.ok(at("h:" + r), name + " h:" + r); }
});

// ---- the re-pricing (js/fit.js)
const Fit = need("../js/fit.js"), copy = o => JSON.parse(JSON.stringify(o));
const hitOf = i => ((I[String(i)] || {}).s || {})[17] / 10 || 0, HIDE = { pvp: true, exalted: true, gone: true, notsim: true, unseen: true };
const FURY = M.kitOf(G.presets.find(p => p.key === "phase1"), "st").kit, ARMSKIT = G.arms.kits.st.kit, WORN = Object.assign({}, G.arms.kits.st.kit, { mh: [G.arms.enemy.best.st[""], G.arms.kits.st.kit.mh[1]] });   // as the page wears it against any enemy
const opts = (key, kit, slot) => M.options(G, I, "st", slot, kit, HIDE, "", key, null).filter(o => typeof o.d === "number" && o.id !== M.id(kit, slot));
const noHit = (key, kit, slot) => opts(key, kit, slot).filter(o => !hitOf(o.id))[0].id, wear = (kit, slot, i) => { const k = copy(kit); k[slot] = [i, kit[slot][1]]; return k; };

test("fit: a curve is straight between its points and keeps its last slope beyond them", () => {
  const c = Fit.curve([[6, -30], [8, 0], [7, -14], [9, 5]]); assert.equal(c.at(8), 0); assert.equal(c.at(7.5), -7); assert.equal(c.at(10), 10); assert.equal(c.at(5), -46);
  for (const h of [0, -3, 14, 30]) assert.ok(Number.isFinite(c.at(h)), "finite at " + h);
});

test("fit: on the ready-made kit itself every number is the baked one", () => {
  for (const [key, kit] of [["phase1", FURY], [Sp.ARMS, ARMSKIT]]) { const f = Fit.from(G, I, B, key, "st"); assert.ok(f, key + " has a curve"); let n = 0;
    for (const s of M.SLOTS) for (const o of opts(key, kit, s)) { if (G.gear.swaps[key].st[s + "|" + o.id] === undefined) { assert.ok(Number.isFinite(f.delta(kit, s, o.id)), "a row read from the twin slot still has a number"); continue; }
      assert.ok(Math.abs(f.delta(kit, s, o.id) - o.d) <= 0.05, key + " " + s + " " + I[String(o.id)].n); n++; }
    for (const [a, b] of [["finger1", "finger2"], ["trinket1", "trinket2"]]) assert.ok(Math.abs(f.rest(a, M.id(kit, b)) + f.rest(b, M.id(kit, a))) < 1e-9, key + ": the two " + a.slice(0, -1) + "s changing places is worth nothing");
    assert.ok(n > 300); assert.equal(f.total(kit), 0, "the kit itself: nothing to add"); assert.ok(Math.abs(f.hit(kit) - M.gearStats(G, I, kit).hit) < 1e-9); }
});

test("fit: with a hit piece off, a piece with hit is worth more than its baked number and a piece without hit is worth the same", () => {
  for (const [key, kit] of [["phase1", FURY], [Sp.ARMS, ARMSKIT]]) { const f = Fit.from(G, I, B, key, "st"), k = wear(kit, "back", noHit(key, kit, "back")); assert.ok(f.hit(k) < f.hit(kit) - 0.9);
    const neck = opts(key, kit, "neck"), withHit = neck.filter(o => hitOf(o.id) >= 1), plain = neck.filter(o => !hitOf(o.id) && !hitOf(M.id(kit, "neck"))); assert.ok(withHit.length && plain.length > 5, key);
    for (const o of withHit) assert.ok(f.delta(k, "neck", o.id) > o.d + 3, key + ": " + I[String(o.id)].n + " gains with the cloak's hit gone (" + o.d + " -> " + f.delta(k, "neck", o.id) + ")");
    for (const o of plain) assert.ok(Math.abs(f.delta(k, "neck", o.id) - o.d) <= 0.05, key + ": " + I[String(o.id)].n + " has no hit, so it does not move");
    const before = neck.map(o => o.id), after = neck.map(o => [o.id, f.delta(k, "neck", o.id)]).sort((a, b) => b[1] - a[1]).map(x => x[0]); assert.notDeepEqual(after, before, key + ": the neck list is in another order"); }
});

test("fit: two hit pieces off cost more than their two baked numbers added, and the whole kit's number follows its hit", () => {
  for (const [key, kit] of [["phase1", FURY], [Sp.ARMS, ARMSKIT]]) { const f = Fit.from(G, I, B, key, "st"), a = noHit(key, kit, "back"), b = noHit(key, kit, "wrist");
    const ta = opts(key, kit, "back").find(o => o.id === a).d, tb = opts(key, kit, "wrist").find(o => o.id === b).d, both = wear(wear(kit, "back", a), "wrist", b);
    assert.ok(f.total(both) <= ta + tb - 0.5, key + ": " + f.total(both) + " against " + (ta + tb) + " added up"); assert.ok(Math.abs(f.total(wear(kit, "back", a)) - ta) <= 0.05, key + ": one swap is its baked number");
    const e = M.estimate(G, G.presets.find(p => p.key === key), "st", both, I, f), old = M.estimate(G, G.presets.find(p => p.key === key), "st", both, I);
    assert.ok(Math.abs(e.dps - (M.kitOf(G.presets.find(p => p.key === key), "st").dps + f.total(both))) <= 0.06 && e.dps <= old.dps - 0.5, key + ": the estimate uses it"); }
});

test("fit: no number is made up, and nothing breaks far from the curve", () => {
  const f = Fit.from(G, I, B, "phase1", "st"), odd = Object.keys(I).map(Number).find(i => (I[String(i)].sl || []).includes("neck") && M.gain(G, "st", "neck", i, "phase1") === null);
  assert.ok(odd, "control: a neck with no number exists"); assert.equal(f.delta(FURY, "neck", odd), null); const k = wear(FURY, "neck", odd), e = M.estimate(G, G.presets.find(p => p.key === "phase1"), "st", k, I, f); assert.equal(e.unknown, 1);
  const bare = copy(FURY); for (const s of M.SLOTS) if (hitOf(M.id(FURY, s))) bare[s] = [noHit("phase1", FURY, s), FURY[s][1]]; assert.ok(f.hit(bare) < 1.6 && Number.isFinite(f.total(bare)) && f.total(bare) < -50, "no hit gear: " + f.total(bare));
  assert.equal(Fit.from(G, I, B, "tank_main", "st"), null, "tank kits have no curve"); assert.equal(Fit.from(G, I, B, "mine", "st"), null, "an imported Fury kit keeps today's numbers");
  assert.equal(Fit.from(G, I, { n: 5000, kits: B.kits, runs: {} }, "phase1", "st"), null, "no baked curve, no fit");
  const fa = Fit.from(G, I, B, "mine@arms", "st"); assert.ok(fa, "imported gear as Arms reads the Arms kit's curve"); assert.equal(fa.total(ARMSKIT), 0); assert.ok(!M.id(ARMSKIT, "oh"), "Arms: no off hand in the sum");
});

// ---- the page: lists and the side number follow the kit you wear
import { open } from "./helpers/page.mjs";
const text = h => h.replace(/<[^>]+>/g, " ").replace(/&#39;/g, "'").replace(/&minus;/g, "-").replace(/&asymp;/g, "~").replace(/\s+/g, " ");
// "id number" per row, the number as the page shows it (+9.0, \u22122.5), or "worn" / "not simmed"
const listOf = h => h.split("data-item='").slice(1).map(c => { const at = c.search(/<span class='d[ ']/); return parseInt(c, 10) + " " + ((/[+\u2212]\d+(\.\d)?|worn|not simmed|sim to see/.exec(at < 0 ? "" : c.slice(at).replace(/<[^>]+>/g, " ")) || [""])[0]); }).join("|");
test("fit page: with a hit cloak off, the neck list is re-priced and says so; the side number is the fitted estimate", async () => {
  const p = await open("spec=arms"), f = Fit.from(G, I, B, Sp.ARMS, "st"), cloak = noHit(Sp.ARMS, WORN, "back");
  p.fire("click", "slot", "neck"); const before = p.html("#picker"); assert.ok(listOf(before).split("|").length > 10, "the neck list has rows"); assert.ok(!/Priced for your/.test(before), "on the ready-made kit nothing is re-priced"); p.fire("click", "close");
  p.fire("click", "slot", "back"); p.fire("click", "item", String(cloak)); assert.equal(M.unpack(p.opts().k).back[0], cloak);
  p.fire("click", "slot", "neck"); const after = p.html("#picker"); assert.notEqual(listOf(after), listOf(before), "the neck list moved"); assert.match(text(after), /Priced for your 7\.3% hit/);
  const k = wear(WORN, "back", cloak), hitNeck = opts(Sp.ARMS, WORN, "neck").find(o => hitOf(o.id) >= 1), want = f.delta(k, "neck", hitNeck.id);
  assert.ok(listOf(after).split("|").includes(hitNeck.id + " " + (want < 0 ? "\u2212" : "+") + Math.abs(want).toFixed(1)), I[String(hitNeck.id)].n + " shows " + want + ": " + listOf(after).slice(0, 120));
  p.fire("click", "close"); const base = B.runs[B.kits.indexOf(P.key(WORN)) + "|one|base" + ARMS][0];
  assert.match(text(p.html("side")), new RegExp("~" + (base + f.total(k) - f.total(WORN)).toFixed(1).replace(".", "\\.") + " DPS, one boss Estimate for your swaps"));
  p.fire("click", "reset"); assert.match(text(p.html("side")), new RegExp(base.toFixed(1).replace(".", "\\.") + " DPS, one boss Best in slot , already simmed"));
});
test("fit page: Fury lists re-price too, and a tank list is as it was", async () => {
  const p = await open("night=0"), worn = M.unpack(p.opts().k || "") , kit = worn && worn.back ? worn : FURY, cloak = noHit("phase1", FURY, "back");
  p.fire("click", "slot", "neck"); const before = p.html("#picker"); p.fire("click", "close"); p.fire("click", "slot", "back"); p.fire("click", "item", String(cloak));
  p.fire("click", "slot", "neck"); const after = p.html("#picker"); assert.notEqual(listOf(after), listOf(before)); assert.match(text(after), /Priced for your \d+\.\d% hit/); assert.ok(kit);
  const t = await open("spec=prot"); t.fire("click", "slot", "neck"); assert.ok(!/Priced for your/.test(t.html("#picker")));
});

// ---- exact numbers on demand: the shown items simmed on the kit worn now
const ids = q => q.raid.parties[0].players[0].equipment.items.map(x => x.id || 0), tick = () => new Promise(r => setTimeout(r, 30));
test("slot sim: runs one item at a time on the kit worn, a two-hander taking both hands", () => {
  const jobs = P.slot(FURY, "neck", [1, 2], { scene: "one" }, I); assert.deepEqual(jobs.map(j => j.id), ["i:neck:1", "i:neck:2"]); assert.deepEqual(jobs[0].kit.neck, [1, FURY.neck[1]]); assert.equal(jobs[0].kit.back[0], FURY.back[0]); assert.equal(jobs[0].opt.scene, "one");
  const two = G.arms.pool2h[0], j = P.slot(FURY, "mh", [two], {}, I)[0]; assert.deepEqual(j.kit.oh, [0, 0], "a two-hander empties the off hand"); assert.deepEqual(j.kit.mh, [two, FURY.mh[1]]); assert.ok(FURY.oh[0], "control: the Fury kit has an off hand");
});
test("slot sim page: the button sims the shown items on the kit worn; the list shows those answers until the kit changes", async () => {
  const p = await open("spec=arms"), sent = [], cloak = noHit(Sp.ARMS, WORN, "back");
  p.ctx.SimRun = { stop() {}, run: async () => ({}), many: async (qs, n) => { sent.push(...qs.map(q => JSON.parse(JSON.stringify(q)))); return qs.map((q, i) => ({ avg: 1000 + (i ? 10 - i : 0), se: 1, sd: 50, n })); } };
  p.fire("click", "slot", "back"); p.fire("click", "item", String(cloak)); p.fire("click", "slot", "neck"); assert.match(p.html("#picker"), /data-slotsim/); assert.ok(!/simmed on your gear/i.test(p.html("#picker")));
  p.fire("click", "slotsim", ""); await tick(); assert.ok(sent.length >= 12 && sent.length <= 21, sent.length + " runs: the kit and at most 20 items");
  const base = ids(sent[0]); assert.ok(base.includes(cloak) && base.includes(WORN.neck[0]), "the first run is the kit worn now, cloak swap and all");
  for (const q of sent.slice(1)) { const d = ids(q).filter((x, n) => x !== base[n]); assert.equal(d.length, 1, "one piece changed"); assert.ok((I[String(d[0])].sl || []).includes("neck"), "and it is a neck"); assert.ok(ids(q).includes(cloak)); }
  assert.equal(new Set(sent.slice(1).map(q => ids(q).join())).size, sent.length - 1, "each item once");
  const h = p.html("#picker .opts"), t = text(h); assert.equal((h.match(/>simmed on your gear</g) || []).length, sent.length - 1);
  // (the page redraws the list inside the open picker; the stand-in document keeps the two apart)
  assert.match(listOf(h).split("|")[0], / \+9\.0$/, "the best answer leads: " + listOf(h).slice(0, 80)); assert.match(h, /data-note='[^']*Simmed on your gear: a tie, inside sim noise/);
  p.fire("click", "close"); p.fire("click", "slot", "wrist"); p.fire("click", "item", String(noHit(Sp.ARMS, WORN, "wrist"))); p.fire("click", "slot", "neck"); assert.ok(!/simmed on your gear/i.test(p.html("#picker")), "another swap: those answers were for another kit");
  const tk = await open("spec=prot"); tk.fire("click", "slot", "neck"); assert.ok(!/data-slotsim/.test(tk.html("#picker")), "tank kits are not simmed in the page");
});

// ---- the best-kit finder: whole kits searched with the fitted numbers, then the finalists simmed
const RULE = { pvp: true, exalted: true, gone: true, notsim: true, unseen: true, nosrc: true, raid: false }, packed = k => M.pack(k);
const legal = (kit, arms) => { const ids = M.SLOTS.map(s => M.id(kit, s)).filter(Boolean), lcs = ids.map(i => (I[String(i)] || {}).lc).filter(Boolean);
  assert.ok(M.id(kit, "finger1") !== M.id(kit, "finger2") && M.id(kit, "trinket1") !== M.id(kit, "trinket2"), "no ring or trinket twice"); assert.equal(new Set(lcs).size, lcs.length, "one piece of a limited kind");
  for (const s of M.SLOTS) { const it = I[String(M.id(kit, s))]; if (it) assert.ok(it.sl.includes(s.replace(/[12]$/, "")), it.n + " fits " + s); }
  if (arms) { assert.equal(M.id(kit, "oh"), 0, "Arms: no off hand"); assert.ok(M.twoH(I[String(M.id(kit, "mh"))]), "Arms: a two-hander"); } else assert.ok(M.id(kit, "oh") && M.id(kit, "mh") !== M.id(kit, "oh")); };
test("finder: from a ready-made kit, with everything a kit may wear allowed, nothing the estimate finds beats it by much; every kit is legal and no two are the same", () => {
  for (const [key, kit, arms] of [["phase1", FURY, false], [Sp.ARMS, ARMSKIT, true]]) { const f = Fit.from(G, I, B, key, "st"), pool = Fit.pool(G, I, f, RULE, new Set(), null), ks = Fit.best(f, I, kit, pool, 6);
    assert.ok(ks.length >= 3 && ks.length <= 6, key + ": " + ks.length + " kits"); assert.equal(new Set(ks.map(k => packed(k.kit))).size, ks.length); for (let n = 1; n < ks.length; n++) assert.ok(ks[n].est <= ks[n - 1].est, "best first");
    for (const k of ks) { legal(k.kit, arms); assert.ok(Math.abs(k.est - f.total(k.kit)) < 0.06, "its number is the fit's"); for (const s of M.SLOTS) assert.ok(!unseenItem(M.id(k.kit, s)), "no unseen craft: " + s); }
    assert.ok(ks[0].est >= 0 && ks[0].est <= 8, key + ": the best the estimate finds is " + ks[0].est + " over the ready-made kit (picking the luckiest of many 3,000-fight numbers reads high; the page sims the finalists)"); }
});
const unseenItem = i => { const it = I[String(i)]; return !!(it && it.ah && it.ah.seen === false); };
test("finder: with pieces you cannot get it searches the whole kit again, never worse than swapping those slots alone", () => {
  for (const [key, kit, arms] of [["phase1", FURY, false], [Sp.ARMS, ARMSKIT, true]]) { const f = Fit.from(G, I, B, key, "st"), ring = ["finger1", "finger2"].find(s => hitOf(M.id(kit, s)) > 1), never = new Set([M.id(kit, "back"), M.id(kit, ring)]);
    const pool = Fit.pool(G, I, f, RULE, never, null), ks = Fit.best(f, I, kit, pool, 6, never), top = ks[0]; assert.ok(top, key); for (const k of ks) { legal(k.kit, arms); for (const s of M.SLOTS) assert.ok(!never.has(M.id(k.kit, s)), "a banned piece is not worn"); }
    let naive = M.copy(kit); for (const s of ["back", ring]) { const o = M.options(G, I, "st", s, naive, HIDE, "", key, null, f).filter(x => typeof x.d === "number" && !never.has(x.id) && x.id !== M.id(naive, M.TWIN[s] || ""))[0]; naive = wear(naive, s, o.id); }
    assert.ok(top.est >= f.total(naive) - 0.05, key + ": " + top.est + " against one slot at a time " + f.total(naive)); assert.ok(f.hit(top.kit) > f.h0 - 2.6, key + ": it finds hit elsewhere or does without, knowingly"); }
});
test("finder: only what you own, and a piece with no number stays where it is", () => {
  const f = Fit.from(G, I, B, "phase1", "st"), owned = new Set([M.id(FURY, "neck"), ...opts("phase1", FURY, "neck").slice(0, 2).map(o => o.id)]), ks = Fit.best(f, I, FURY, Fit.pool(G, I, f, RULE, new Set(), owned), 6);
  for (const k of ks) for (const s of M.SLOTS) assert.ok(M.id(k.kit, s) === M.id(FURY, s) || owned.has(M.id(k.kit, s)), s + ": only owned pieces come in");
  const odd = Object.keys(I).map(Number).find(i => (I[String(i)].sl || []).includes("neck") && M.gain(G, "st", "neck", i, "phase1") === null), mine = wear(FURY, "neck", odd);
  for (const k of Fit.best(f, I, mine, Fit.pool(G, I, f, RULE, new Set(), null), 6)) assert.equal(M.id(k.kit, "neck"), odd, "the piece without a number is kept");
});
test("finder page: the button finds kits, sims them and lists them best first; one press wears a kit; a piece can be ruled out", async () => {
  const p = await open("spec=arms"), sent = [], cloak = noHit(Sp.ARMS, WORN, "back");
  p.ctx.SimRun = { stop() {}, run: async () => ({}), many: async (qs, n) => { sent.push(...qs.map(q => JSON.parse(JSON.stringify(q)))); return qs.map((q, i) => ({ avg: 1100 + 3 * i, se: 0.5, sd: 50, n })); } };
  assert.match(p.html("find"), /data-find/); assert.ok(!/data-findown/.test(p.html("find")), "no owned list, no 'only what I own'"); assert.ok(!/data-findwear/.test(p.html("find")));
  p.fire("click", "slot", "back"); p.fire("click", "item", String(cloak)); p.fire("click", "close"); p.fire("click", "find", ""); await tick();
  assert.ok(sent.length >= 3 && sent.length <= 7, sent.length + " runs: the kit worn and the finalists"); assert.ok(sent.some(q => ids(q).includes(cloak)), "the kit worn is one of them");
  const h = p.html("find"), rows = [...h.matchAll(/data-findwear='(\d+)'/g)].map(m => Number(m[1])); assert.ok(rows.length >= 2); assert.match(text(h), /simmed/);
  const nums = [...text(h).matchAll(/([+-]\d+\.\d) DPS/g)].map(m => Number(m[1])); assert.ok(nums.length >= 2 && nums.every((x, n) => !n || x <= nums[n - 1]), "best first: " + nums.join(" "));
  const ban = Number((/data-findban='(\d+)'/.exec(h) || [])[1]); assert.ok(ban, "a piece of a found kit can be ruled out");
  p.fire("click", "findwear", String(rows[0])); const worn = M.unpack(p.opts().k); assert.notEqual(M.pack(worn), M.pack(wear(WORN, "back", cloak)), "the kit changed"); assert.equal(M.id(worn, "oh"), 0);
  p.fire("click", "findban", String(ban)); await tick(); const h2 = p.html("find"); assert.match(h2, new RegExp("data-findallow='" + ban + "'")); assert.ok(![...h2.matchAll(/data-findban='(\d+)'/g)].some(m => Number(m[1]) === ban), "the ruled-out piece is in no found kit");
  const t = await open("spec=prot"); assert.ok(!/data-find/.test(t.html("find")), "tank kits have no finder");
});
test("finder: a ready-made piece you took off can come back; nothing found is worse than the ready-made kit", () => {
  for (const [key, kit] of [["phase1", FURY], [Sp.ARMS, ARMSKIT]]) { const f = Fit.from(G, I, B, key, "st"), worn = wear(kit, "back", noHit(key, kit, "back")), cloak = M.id(kit, "back"), pool = Fit.pool(G, I, f, RULE, new Set(), null), ks = Fit.best(f, I, worn, pool, 6);
    assert.ok(pool("back").includes(cloak), key + ": the ready-made cloak is a choice again"); assert.ok(ks[0].est >= -0.05, key + ": the best kit found is " + ks[0].est + " against the ready-made kit's 0");
    for (const s of M.SLOTS) if (M.id(kit, s)) assert.ok(pool(s).includes(M.id(kit, s)), key + " " + s + ": the ready-made piece is in the pool");
    assert.ok(!Fit.pool(G, I, f, RULE, new Set([cloak]), null)("back").includes(cloak), key + ": unless it is ruled out"); assert.ok(!Fit.pool(G, I, f, RULE, new Set(), new Set([M.id(worn, "back")]))("back").includes(cloak), key + ": or not owned"); }
});

// ---- found by the review of this work
test("review: on gear of your own the side estimate is measured from that gear, not from the ready-made kit", () => {
  const f = Fit.from(G, I, B, "mine@arms", "st"), ring = ["finger1", "finger2"].find(s => hitOf(M.id(ARMSKIT, s)) > 1), k0 = wear(wear(ARMSKIT, "back", noHit(Sp.ARMS, ARMSKIT, "back")), ring, noHit(Sp.ARMS, ARMSKIT, ring));
  const mine = { key: "mine", group: "Yours", kits: { st: { kit: k0, dps: 1000 } } }, neck = opts(Sp.ARMS, ARMSKIT, "neck").find(o => hitOf(o.id) >= 1).id, k1 = wear(k0, "neck", neck);
  assert.equal(M.estimate(G, mine, "st", k0, I, f).dps, 1000, "nothing changed: the number it came with");
  const e = M.estimate(G, mine, "st", k1, I, f); assert.ok(Math.abs(e.dps - 1000 - f.delta(k0, "neck", neck)) < 0.06, "one swap moves it by that swap: " + (e.dps - 1000).toFixed(1) + " against " + f.delta(k0, "neck", neck)); assert.equal(e.unknown, 0);
  const home = M.preset(G, Sp.ARMS), b = M.kitOf(home, "st").dps; assert.ok(Math.abs(M.estimate(G, home, "st", k1, I, f).dps - b - f.total(k1)) < 0.06, "from the ready-made kit it is still that kit plus the fit");
});
test("review page: slot sim answers made at night are not shown by day when a simmed item reads the conditions", async () => {
  const p = await open("night=1"), sent = []; p.ctx.SimRun = { stop() {}, run: async () => ({}), many: async (qs, n) => { sent.push(...qs); return qs.map((q, i) => ({ avg: 1000 + (i ? 10 - i : 0), se: 1, sd: 50, n })); } };
  const other = Number(Object.keys(I).find(i => I[i].n === "Gorget of Remorse")); assert.ok(other && !I[String(other)].cond, "control: a plain neck");
  p.fire("click", "slot", "neck"); p.fire("click", "item", String(other)); p.fire("click", "slot", "neck"); p.fire("click", "slotsim", ""); await tick();
  const h = p.html("#picker .opts"), n = (h.match(/>simmed on your gear</g) || []).length; assert.ok(n >= 10, n + " answers by night"); assert.ok(sent.length > n, "control: the list was simmed");
  const cond = listOf(h).split("|").map(r => parseInt(r, 10)).filter(i => (I[String(i)] || {}).cond || (I[String(i)] || {}).set); assert.ok(cond.length, "control: an item of the list reads the conditions or is a set piece");
  p.fire("click", "close"); p.fire("click", "night", "0"); p.fire("click", "slot", "neck"); assert.equal((p.html("#picker").match(/Simmed on your gear/g) || []).length, 0, "by day those answers are gone");
  p.fire("click", "close"); p.fire("click", "night", "1"); p.fire("click", "slot", "neck"); assert.equal((p.html("#picker").match(/Simmed on your gear/g) || []).length, n, "back at night they are the night's answers again");
});
test("review page: a list on gear of your own builds its numbers once, not once a row", async () => {
  const F = need("../js/view_fights.js"), k0 = wear(ARMSKIT, "back", noHit(Sp.ARMS, ARMSKIT, "back")), p = await open("p=mine&spec=arms", { store: { "htw-import": F.csSet("mine", k0) } });
  assert.equal(p.opts().p, "mine"); let n = 0; const from = p.ctx.GuideFit.from; p.ctx.GuideFit.from = (...a) => { n++; return from(...a); };
  p.fire("click", "slot", "neck"); assert.match(p.html("#picker"), /data-item/); assert.ok(n <= 4, n + " builds to open one slot");
});

// ---- a kit the conditions changed (the night kit): numbers are measured from the kit worn, and a day number is not passed off as a night one
const sideOf = p => text(p.html("side")), num = r => Number(r.split(" ")[1].replace("\u2212", "-"));
test("night kit: a swap in a slot the conditions left alone moves the side number by what the list says", async () => {
  const p = await open("night=1"), was = Number((/([\d.]+) DPS, one boss/.exec(sideOf(p)) || [])[1]); assert.ok(was > 1000, "control: the night kit's own number shows: " + sideOf(p).slice(0, 60)); assert.match(text(p.html("cols")), /Changed for Night/);
  p.fire("click", "slot", "wrist"); const row = listOf(p.html("#picker")).split("|").find(r => /[+\u2212]\d/.test(r)), d = num(row); p.fire("click", "item", String(parseInt(row, 10)));
  assert.match(sideOf(p), new RegExp("~" + (was + d).toFixed(1).replace(".", "\\.") + " DPS, one boss Estimate"), "the side is the night kit plus that swap: " + sideOf(p).slice(0, 110)); assert.match(sideOf(p), new RegExp((d < 0 ? "-" : "\\+") + Math.abs(d).toFixed(1).replace(".", "\\.") + " vs Best in slot"));
});
test("night kit: in a slot the conditions changed, a day number is not shown as if it held; the list can be simmed; a swap there asks for Simulate", async () => {
  const p = await open("night=1"), sent = []; p.ctx.SimRun = { stop() {}, run: async () => ({}), many: async (qs, n) => { sent.push(...qs); return qs.map((q, i) => ({ avg: 1000 - i, se: 1, sd: 50, n })); } };
  p.fire("click", "slot", "neck"); const h = p.html("#picker"), rows = listOf(h).split("|"); assert.ok(rows.length > 10); assert.ok(!rows.some(r => /[+\u2212]\d/.test(r)), "no day number in the night kit's neck list: " + rows.slice(0, 3).join("|"));
  assert.match(text(h), /measured without them/); assert.match(h, /data-slotsim/, "the list can be simmed on the kit worn");
  p.fire("click", "slotsim", ""); await tick(); const h2 = p.html("#picker .opts"); assert.ok(sent.length >= 12, sent.length + " runs"); assert.ok((h2.match(/Simmed on your gear/g) || []).length >= 10); assert.ok(listOf(h2).split("|").some(r => /\u22121\.0$/.test(r)), "the simmed answers show: " + listOf(h2).slice(0, 90));
  const q = await open("night=1"); q.fire("click", "slot", "neck"); q.fire("click", "item", String(M.id(FURY, "neck"))); assert.match(sideOf(q), /Press Simulate to see the DPS of this setup/, "breaking the night set-up is not estimated");
  const d = await open("night=0"); d.fire("click", "slot", "neck"); assert.ok(listOf(d.html("#picker")).split("|").filter(r => /[+\u2212]\d/.test(r)).length > 10, "control: by day the neck list has its numbers"); assert.ok(!/measured without/.test(d.html("#picker")));
  const w = await open("night=1"); w.fire("click", "slot", "wrist"); assert.ok(listOf(w.html("#picker")).split("|").filter(r => /[+\u2212]\d/.test(r)).length > 10, "control: a slot the conditions left alone keeps its numbers"); assert.ok(!/measured without/.test(w.html("#picker")));
});

// ---- the curve bends at the hit cap: a kit whose own hit is off the cap gets a baked point on it
test("cap point: P.hit adds a run at the hit cap when the kit's hit is off it, and never a second one on the grid", () => {
  assert.equal(P.CAP, 8); assert.deepEqual(P.hit(FURY, {}, 8.3).map(j => j.id).filter(i => !P.HIT.includes(Number(i.slice(2)))), ["h:-3"]); assert.equal(P.hit(FURY, {}, 8.3).find(j => j.id === "h:-3").opt.bonus.stats[17], -3);
  for (const h of [8, 9, 7, 11]) assert.equal(P.hit(FURY, {}, h).length, P.HIT.length, h + "% is on the grid"); assert.equal(P.hit(FURY, {}, 1.5).length, P.HIT.length, "a cap beyond the grid is not asked for"); assert.equal(P.hit(FURY, {}).length, P.HIT.length, "no hit given: the grid alone");
  assert.equal(P.hit(FURY, {}, 8.1).length, P.HIT.length + 1); assert.equal(P.hit(FURY, {}, 14.7).length, P.HIT.length, "a cap further than the grid reaches is not asked for");
});
test("cap point: every sim-spec kit whose hit is off the cap has it baked, and the fit bends there", () => {
  let off = 0;
  for (const p of G.presets) { if (p.group === "Tank" || p.same) continue; const arms = p.spec === "arms";
    for (const [sc, scene] of [["st", "one"], ["mt", "adds"]]) { const kit = M.kitOf(p, sc).kit, n = B.kits.indexOf(P.key(kit)), h0 = M.gearStats(G, I, kit).hit, r = Math.round((P.CAP - h0) * 10), sg = arms ? ARMS : ""; if (!r || P.HIT.includes(r)) continue; off++;
      const run = B.runs[n + "|" + scene + "|h:" + r + sg], base = B.runs[n + "|" + scene + "|base" + sg]; assert.ok(run, p.key + " " + sc + ": a run at the cap (h:" + r + ")");
      const f = Fit.from(G, I, B, p.key, sc); assert.ok(Math.abs(f.curveAt(P.CAP) - (run[0] - base[0])) < 0.051, p.key + " " + sc + ": the curve passes through it");
      const below = (f.curveAt(P.CAP) - f.curveAt(P.CAP - 0.5)) / 0.5, above = (f.curveAt(h0 + 1) - f.curveAt(Math.max(h0, P.CAP))) / (h0 + 1 - Math.max(h0, P.CAP)); assert.ok(below > above + 3, p.key + " " + sc + ": steeper below the cap (" + below.toFixed(1) + ") than above (" + above.toFixed(1) + ")"); } }
  assert.ok(off >= 3, "control: " + off + " kits are off the cap");
});

// ---- found by the review of the night-kit fix
const numbered = h => listOf(h).split("|").filter(r => /[+\u2212]\d/.test(r)).length;
test("night kit review: a conditions kit that only swaps the two trinkets' slots changes nothing, so its lists keep their numbers", async () => {
  for (const hash of ["night=0", "night=1&scen=mt"]) { const p = await open(hash); for (const s of ["trinket1", "trinket2"]) { p.fire("click", "slot", s); const h = p.html("#picker"); assert.ok(numbered(h) > 10, hash + " " + s + ": " + numbered(h) + " numbered rows"); assert.ok(!/measured without/.test(h), hash + " " + s + ": no note"); p.fire("click", "close"); }
    p.fire("click", "slot", "trinket1"); const row = listOf(p.html("#picker")).split("|").find(r => /[+\u2212]\d/.test(r)); p.fire("click", "item", String(parseInt(row, 10))); assert.match(sideOf(p), /~[\d.]+ DPS/, hash + ": a trinket swap is estimated: " + sideOf(p).slice(0, 80)); }
});
test("night kit review: every piece of the conditions' set-up is held, also one the plain kit wears, and whatever is worn in its slot", async () => {
  const p = await open("night=1"); p.fire("click", "slot", "back"); const h = p.html("#picker"); assert.equal(numbered(h), 0, "the cloak is the third piece of the night set: no day number in its list"); assert.match(text(h), /measured without/);
  assert.match(text(h), /Eskhandar's Collar, Eskhandar's Pelt and Eskhandar's Left Claw|Eskhandar's Pelt/, "the note names the set-up"); assert.ok(!/are worn together|These numbers/.test(text(h)), "and claims nothing about what is worn or shown");
  const row = listOf(h).split("|").find(r => /sim to see/.test(r)); p.fire("click", "item", String(parseInt(row, 10))); assert.match(sideOf(p), /Press Simulate to see the DPS of this setup/, "breaking the set by the cloak is not estimated");
  const q = await open("night=1"); q.fire("click", "slot", "neck"); q.fire("click", "item", String(M.id(FURY, "neck"))); q.fire("click", "slot", "neck"); assert.equal(numbered(q.html("#picker")), 0, "with the Locket on, putting the Collar back is not priced by day either: " + listOf(q.html("#picker")).slice(0, 80));
});
test("night kit review: after a sim of a held list the note goes and the worn row is not sunk under the losses", async () => {
  const p = await open("night=1"); p.ctx.SimRun = { stop() {}, run: async () => ({}), many: async (qs, n) => qs.map((q, i) => ({ avg: 1000 - i, se: 0.1, sd: 50, n })) };
  p.fire("click", "slot", "neck"); p.fire("click", "slotsim", ""); await tick(); const h = p.html("#picker .opts"), rows = listOf(h).split("|"); assert.ok(!/measured without/.test(h), "the answers are in: the note is gone");
  const w = rows.findIndex(r => / worn$/.test(r)), neg = rows.findIndex(r => /\u2212\d/.test(r)); assert.ok(w >= 0 && neg >= 0 && w < neg, "the worn row sits above the losses: worn at " + w + ", first loss at " + neg);
});

// ---- finder polish (19 Dec, from the review's deferred list)
test("finder polish: a ring or trinket that only changes hand is not a move; a search that finds nothing says so", () => {
  const VG = need("../js/view_gear.js"), sw = copy(FURY); [sw.finger1, sw.finger2] = [FURY.finger2, FURY.finger1]; [sw.trinket1, sw.trinket2] = [FURY.trinket2, FURY.trinket1];
  assert.deepEqual(Fit.moves(FURY, sw), [], "the same two rings and trinkets on the other hands: nothing to do");
  const other = Number(Object.keys(I).find(n => (I[n].sl || []).includes("finger") && Number(n) !== FURY.finger1[0] && Number(n) !== FURY.finger2[0])), k2 = copy(sw); k2.finger2 = [other, 0];
  assert.deepEqual(Fit.moves(FURY, k2), [["finger1", other]], "one new ring, listed once, against the finger whose ring left (the kept ring moved hand)");
  const k3 = copy(FURY); k3.back = [other, 0]; k3.finger1 = [other, 0]; assert.deepEqual(Fit.moves(FURY, k3), [["back", other], ["finger1", other]], "plain slots and a ring that stays on its finger read as before");
  const none = VG.finder(I, { rows: [], never: [FURY.finger1[0]], canOwn: false, own: false, busy: false, mine: false, pct: 0 }); assert.match(none, /No kit found/); assert.match(none, /data-findallow=/, "and it still offers the ruled-out piece back");
  assert.ok(!/No kit found/.test(VG.finder(I, { rows: null, never: [], canOwn: false, own: false, busy: false, mine: false, pct: 0 })), "before a search it says nothing of the kind");
});
test("finder polish page: a list found for one fight is not shown for another, and the panel says which kinds it does not search", async () => {
  const p = await open("spec=arms"), cloak = noHit(Sp.ARMS, WORN, "back");
  p.ctx.SimRun = { stop() {}, run: async () => ({}), many: async (qs, n) => qs.map((q, i) => ({ avg: 1100 + 3 * i, se: 0.5, sd: 50, n })) };
  p.fire("click", "slot", "back"); p.fire("click", "item", String(cloak)); p.fire("click", "close"); p.fire("click", "find", ""); await tick();
  assert.match(p.html("find"), /data-findwear=/, "control: kits were found on one boss"); assert.match(text(p.html("find")), /Not searched: [^.]*PvP rank/, "it names the kinds the lists hide");
  p.fire("change", "simopt", "scene", { value: "adds" }); assert.equal(M.pack(M.unpack(p.opts().k)), M.pack(wear(WORN, "back", cloak)), "control: the changed kit is still worn on the other fight");
  assert.ok(!/data-findwear=/.test(p.html("find")), "the one-boss list is not shown for boss + adds");
});

// ---- from the review of 19 Dec
test("review: the finder says which kinds your filters keep out and which are never searched, each only where true", () => {
  const VG = need("../js/view_gear.js"), base = { rows: null, never: [], canOwn: false, own: false, busy: false, mine: false, pct: 0 };
  const a = text(VG.finder(I, Object.assign({}, base, { hidden: ["PvP rank", "Exalted"], forced: ["Not on AH yet", "Source unknown", "Not in game yet", "Not simmed"] })));
  assert.match(a, /Not searched: PvP rank, Exalted pieces, kept out by the item list filters\. Change the filters in any slot's list to let them in\./); assert.match(a, /Never searched: Not on AH yet, Source unknown, Not in game yet, Not simmed pieces\./);
  const b = text(VG.finder(I, Object.assign({}, base, { hidden: [], forced: ["Source unknown"] }))); assert.ok(!/Not searched:/.test(b) && /Never searched: Source unknown pieces\./.test(b));
});
test("review page: on a raid kit 'Not on AH yet' is named as never searched, not as a filter; a list found on one kit is not shown on its twin; a filter change redraws the line", async () => {
  const p = await open("spec=arms"), t = () => text(p.html("find")); assert.match(t(), /Never searched: [^.]*Not on AH yet/); assert.ok(!/Not searched: [^.]*Not on AH yet/.test(t()), "the raid kit's lists show unseen crafts, so it is not a filter there");
  const was = t(); p.fire("click", "slot", "neck"); p.fire("click", "hide", "pvp"); assert.notEqual(t(), was, "the line follows the filter at once"); p.fire("click", "hide", "pvp"); p.fire("click", "close"); assert.equal(t(), was);
  const u = await open("spec=arms&p=arms_pre_unseen"); assert.ok(!/Never searched: [^.]*Not on AH yet/.test(text(u.html("find"))), "the 'Not on AH yet' kit does search unseen crafts");
  const f = await open("p=pre_now"), twin = G.presets.find(x => x.key === "pre_crafted"), now = G.presets.find(x => x.key === "pre_now"); assert.equal(M.pack(M.kitOf(twin, "st").kit), M.pack(M.kitOf(now, "st").kit), "control: two ready-made kits that are the same kit");
  f.ctx.SimRun = { stop() {}, run: async () => ({}), many: async (qs, n) => qs.map((q, i) => ({ avg: 1050 + 3 * i, se: 0.5, sd: 50, n })) }; f.fire("click", "find", ""); await tick(); assert.match(f.html("find"), /data-findwear=/, "control: a list on Ready now");
  f.fire("click", "preset", "pre_crafted"); assert.equal(f.opts().p, "pre_crafted"); assert.ok(!/data-findwear=/.test(f.html("find")), "the list belongs to the kit it was found from");
});
test("review page: on a pre-raid kit the finder names the three kinds a filter keeps out, and the four it never searches whatever the filters say", async () => {
  const p = await open("p=pre_now"), t = text(p.html("find")); assert.match(t, /Not searched: Raid, PvP rank, Exalted pieces, kept out by the item list filters\./); assert.match(t, /Never searched: Not on AH yet, Source unknown, Not in game yet, Not simmed pieces\./);
});
