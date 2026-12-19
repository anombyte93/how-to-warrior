// The Arms vs Fury tab (19 Dec 2026): the Arms raid kits next to Fury. It is there when Arms is picked at the top (test/spec.test.mjs);
// a number on it comes from data/guide.json "arms", never from a Fury number.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { open } from "./helpers/page.mjs";
const ROOT = new URL("../", import.meta.url), J = p => JSON.parse(readFileSync(new URL(p, ROOT), "utf8"));
const G = J("data/guide.json"), I = J("data/items.json");
const FURY_TABS = { gear: ["cols", "presets", "rank", "setups"], settings: ["settings"], talents: ["talents"], rotation: ["rotation"], results: ["results"], stats: ["stats"], fights: ["fights", "boss"], quiz: ["quiz"], guide: ["guide"] };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const n1 = v => (Math.round(v * 10) / 10).toFixed(1);
const copy = o => JSON.parse(JSON.stringify(o));

test("arms: the data carries both Arms kits, their own numbers and the label of how they were made", () => {
  const a = G.arms; assert.ok(a, "guide.json has no arms block");
  for (const k of ["sim", "talents", "rotation", "fights", "date"]) assert.ok(a.meta[k], "meta." + k);
  assert.ok(Array.isArray(a.meta.not_verified) && a.meta.not_verified.length, "meta.not_verified");
  for (const sc of ["st", "mt"]) {
    const x = a.kits[sc]; assert.ok(x.dps > 0, sc + " dps");
    assert.ok(x.kit.mh[0] && !(x.kit.oh || [0])[0], sc + ": a two-hander and no off hand");
    for (const [s, v] of Object.entries(x.kit)) if (v[0]) assert.ok(I[String(v[0])], sc + " " + s + ": item " + v[0] + " is in items.json");
    assert.ok(a.versus[sc].arms === x.dps && a.versus[sc].fury > 0, sc + " versus");
  }
});

test("arms: the Arms tab shows each Arms kit, item by item, with its own DPS and its label", async () => {
  for (const phone of [false, true]) {
    const p = await open("spec=arms", { phone }); p.fire("click", "tab", "arms"); assert.deepEqual(p.shown(), ["arms"]);
    const h = p.html("arms");
    for (const sc of ["st", "mt"]) {
      const x = G.arms.kits[sc]; assert.ok(h.includes("data-arms-dps='" + sc + "'>" + n1(x.dps) + "<"), sc + " DPS");
      for (const [s, v] of Object.entries(x.kit)) if (v[0]) assert.ok(h.includes(esc(I[String(v[0])].n)), sc + " " + s);
    }
    for (const w of [G.arms.meta.talents, G.arms.meta.date, G.arms.meta.fights]) assert.ok(h.includes(esc(w)), "label: " + w);
    assert.match(h, /Not verified/);
    for (const w of ["undefined", "NaN", "[object"]) assert.ok(!h.includes(w), w);
  }
});

test("arms: an Arms number never comes from a Fury number", async () => {
  const g = copy(G), ph = g.presets.find(x => x.key === "phase1");
  ph.kits.st.dps = 1234.5; ph.kits.mt.dps = 1357.9;                   // unmistakable Fury numbers on the Gear tab
  g.arms.kits.st.dps = g.arms.versus.st.arms = 777.7; g.arms.kits.mt.dps = g.arms.versus.mt.arms = 888.8;
  let h = (await open("tab=arms", { data: { guide: g } })).html("arms");
  assert.ok(h.includes("data-arms-dps='st'>777.7<") && h.includes("data-arms-dps='mt'>888.8<"));
  assert.ok(!h.includes("1234.5") && !h.includes("1357.9"), "a Fury preset number is on the Arms tab");
  for (const sc of ["st", "mt"]) { delete g.arms.kits[sc].dps; delete g.arms.versus[sc].arms; }
  h = (await open("tab=arms", { data: { guide: g } })).html("arms");
  assert.ok(!h.includes("1234.5") && !h.includes("1357.9") && !h.includes("777.7"), "a missing Arms number was filled in");
  assert.match(h, /data-arms-dps='st'>not simmed</);
});

test("arms: the Fury pages draw exactly as they do with no Arms data at all", async () => {
  const g = copy(G); delete g.arms;
  for (const phone of [false, true]) {
    const a = await open("", { phone }), b = await open("", { phone, data: { guide: g } });
    assert.equal(a.html("side"), b.html("side"), "side");
    for (const [tab, secs] of Object.entries(FURY_TABS)) {
      a.fire("click", "tab", tab); b.fire("click", "tab", tab);
      for (const s of secs) assert.equal(a.html(s), b.html(s), tab + " " + s);
    }
    const p = await open("tab=arms", { phone, data: { guide: g } }); assert.deepEqual(p.shown(), ["gear"]); assert.equal(p.opts().spec, "fury", "no Arms data: the page stays Fury"); assert.match(p.html("arms"), /not simmed yet/);
  }
});

// every row of both Arms tables draws its item's icon through the page's own icon code (GuideUI.ic), never the empty box
const iconMisses = (h, g, items) => {
  const rows = ["st", "mt"].flatMap(sc => Object.values(g.arms.kits[sc].kit).map(v => v[0]).filter(Boolean).concat(g.arms.weapons[sc].map(w => w.id)));
  return [...new Set(rows)].filter(i => { const it = items[String(i)] || {}; return !it.i || !h.includes("alt='" + esc(it.n) + "' src='https://wow.zamimg.com/images/wow/icons/medium/" + String(it.i).toLowerCase() + ".jpg'"); });
};
test("arms: every kit row and every two-hander row shows its item's icon", async () => {
  const h = (await open("tab=arms")).html("arms");
  assert.deepEqual(iconMisses(h, G, I), [], "rows drawn without an icon");
  const it = copy(I), id = String(G.arms.kits.st.kit.head[0]); delete it[id].i;              // a row with no icon source must be caught
  const h2 = (await open("tab=arms", { data: { items: it } })).html("arms");
  assert.deepEqual(iconMisses(h2, G, it), [Number(id)]);
});

// 19 Dec 2026: "New to Arms?", the Arms twin of the Fury guide tab. Its numbers are guide.json "arms".guide: a study on the Arms
// pre-raid kit (learning steps, what each mistake costs, buffs, races, consumables) and what the top Arms warriors press in the logs.
import { createRequire } from "node:module";
const need = createRequire(import.meta.url), AR = need("../js/view_arms.js"), Sp = need("../js/spec.js");
const text = h => h.replace(/<[^>]+>/g, " ").replace(/&#39;/g, "'").replace(/&minus;/g, "-").replace(/&middot;/g, ".").replace(/\s+/g, " ");

test("arms guide: no note says the same thing twice", () => {
  const m = G.arms.meta; for (const t of [m.rotation, m.talents_note || "", ...m.not_verified, G.arms.rotation.note]) { const parts = String(t).split(/[;.] /).map(x => x.trim()).filter(x => x.length > 12); assert.equal(new Set(parts).size, parts.length, "a repeated phrase in: " + t); }
  assert.equal((m.rotation.match(/checked against top Arms logs/g) || []).length, 1);
});
test("arms guide: the study and the log totals are in the data, and they hang together", () => {
  const a = G.arms, u = a.guide; assert.equal(u.kit, "arms_pre_now"); assert.equal(u.dps.one, Math.round(a.more[0].kits.st.dps)); assert.equal(u.dps.adds, Math.round(a.more[0].kits.mt.dps));
  for (const sc of ["one", "adds"]) { const l = u.learn[sc]; assert.equal(l.length, 4); assert.ok(l[0] < l[1] && l[1] < l[2] && l[2] < l[3], sc + ": each step adds DPS"); assert.equal(l[3], u.dps[sc], sc + ": the last step is the full rotation");
    for (const k of ["no_exec", "no_slam", "no_op", "no_rend", "no_spear", "no_ham", "no_reck"]) assert.ok(u.rule[sc][k] < -10, sc + " " + k + " costs DPS");
    assert.ok(u.buff[sc].no_windfury < -100 && u.buff[sc].solo < u.buff[sc].no_windfury, sc + ": Windfury Totem is worth a lot, all buffs more");
    assert.equal(u.race[sc].Tauren, 0); assert.equal(Object.keys(u.race[sc]).length, 10); assert.ok(Object.values(u.race[sc]).every(v => Math.abs(v) < 3), sc + ": races are within a few percent");
    for (const c of G.consumables) assert.equal(typeof u.cons[sc][String(c.id)], "number", sc + ": " + c.name + " has its worth for Arms"); }
  assert.ok(u.rule.one.no_hs < 0 && u.rule.adds.no_sweep < -10 && u.rule.adds.no_ww < -10 && u.rule.adds.no_cleave < 0);
  const L = u.logs; assert.ok(L.warriors >= 8 && L.kills > 100 && L.rows.length >= 8); for (const [k, name, logs, sim] of L.rows) { assert.ok(G.abilities[k] || a.abilities[k], "ability " + k); assert.ok(logs > 0 && sim > 0, name); }
  assert.equal(L.weapons[0][0], 647, "Destiny is the weapon most of them wield"); assert.ok(L.weapons[0][1] * 2 > L.warriors); assert.ok(L.destiny.per_min > 2 && L.destiny.sim_per_min >= L.destiny.sim_per_min_noham);
  assert.match(a.rotation.note, /Checked on 19 Dec against the 10 top Arms warriors/); assert.ok(!a.meta.not_verified.some(x => /has not been checked against real Arms logs|not been checked against logs/.test(x)), "the 'not checked against logs' lines are gone");
  for (const v of JSON.stringify(u).match(/"[A-Za-z][^"]{3,}"/g)) assert.ok(!/report|code/i.test(v) || /Recklessness/.test(v), "no report code in the public data: " + v);
});

test("arms guide: the page for it says what to press, in steps, what each mistake costs and what top players do", () => {
  const g = Sp.attach(copy(G)), u = G.arms.guide;
  for (const [mode, sc] of [["st", "one"], ["mt", "adds"]]) { const t = text(AR.guide(g, I, mode));
    assert.match(t, /Learn it in four steps/); assert.match(t, /What each mistake costs/); assert.match(t, /What the top Arms warriors do/); assert.match(t, /Consumables, best first/); assert.match(t, /Which race\?/);
    assert.ok(t.includes(u.learn[sc][0].toLocaleString("en-US") + " DPS"), mode + ": the first step's DPS"); assert.ok(t.includes("Never using Execute"), mode);
    assert.ok(t.includes(String(Math.round(-u.rule[sc].no_exec))), mode + ": the cost of never using Execute is the study's"); }
  const st = text(AR.guide(g, I, "st")), mt = text(AR.guide(g, I, "mt"));
  assert.match(st, /Windfury Totem/); assert.match(st, /Mortal Strike 21\.1 25\.8/, "a row of presses: logs then sim"); assert.match(st, /8 of the 10/); assert.match(st, /Destiny/);
  assert.match(st, new RegExp("Recklessness: most of them use it on " + u.logs.reck.used_on + " of the 13 bosses only")); assert.ok(u.logs.reck.used_on < 7, "control: the logs do show Recklessness on few bosses");
  assert.match(mt, /Sweeping Strikes/); assert.match(mt, /Never using Whirlwind/); assert.ok(!/Never using Whirlwind/.test(st), "Whirlwind is the adds page's mistake");
  // the costs are listed worst first
  const cost = h => [...h.matchAll(/class='down'>&minus;([\d,.]+)/g)].map(m => Number(m[1].replace(/,/g, ""))); const c = cost(AR.mistakes(g, "st")); assert.ok(c.length >= 8 && c.every((v, i) => !i || v <= c[i - 1]), "worst first: " + c);
  assert.equal(AR.guide({ arms: { meta: {} }, abilities: {} }, I, "st"), "<p class='muted'>The Arms guide is not written yet.</p>", "no study, no made-up page");
  const r = text(AR.rotation(g, "st")); assert.match(r, /Checked on 19 Dec/); assert.ok(!/has not been checked/.test(r)); assert.match(r, /Learn it in four steps/); assert.match(r, /What each mistake costs/);
});

test("arms guide page: Arms has the tab, named for Arms; Fury's tab still says Fury and draws Fury", async () => {
  assert.ok(Sp.tabs("arms").includes("guide") && !Sp.tabs("prot").includes("guide"));
  const p = await open("spec=arms&tab=guide"), t = text(p.html("guide")); assert.match(t, /Arms swings one big two-hander/); assert.match(t, /Learn it in four steps/); assert.ok(!/Fury hits hard/.test(t));
  assert.equal(Sp.tabLabel("arms", "guide"), "New to Arms?"); assert.match(p.html("guide"), /^<h2>Arms Warrior<\/h2>/);
  const f = await open("tab=guide"), ft = text(f.html("guide")); assert.match(ft, /Fury hits hard/); assert.ok(!/Arms swings/.test(ft)); assert.equal(Sp.tabLabel("fury", "guide"), "New to Fury?"); assert.match(f.html("guide"), /^<h2>Fury Warrior<\/h2>/); assert.equal(Sp.tabLabel("arms", "gear"), "");
});

test("arms guide: Arms next to Fury in pre-raid gear, both from the same night's sim", () => {
  const a = G.arms, vp = a.versus_pre, g = Sp.attach(copy(G)); for (const sc of ["st", "mt"]) { assert.equal(vp[sc].arms, a.more[0].kits[sc].dps, sc + ": the Arms pre-raid kit's own number");
    const pub = G.presets.find(p => p.key === "pre_now").kits[sc].dps; assert.ok(vp[sc].fury >= pub && vp[sc].fury - pub < 8, sc + ": the Fury pre-raid kit re-simmed is within a few DPS of its Gear tab number (" + vp[sc].fury + " and " + pub + ")"); }
  const t = text(AR.render(g, I)); assert.match(t, /In pre-raid gear/); assert.ok(t.includes(n1(vp.st.arms)) && t.includes(n1(vp.st.fury)) && t.includes("+" + n1(vp.st.arms - vp.st.fury)), "the pre-raid row shows both numbers and the gap");
  const bare = copy(G); delete bare.arms.versus_pre; assert.ok(!/In pre-raid gear/.test(AR.render(Sp.attach(bare), I)), "no numbers, no table");
});

test("arms boss guides: each Hyjal boss says what the top Arms warriors press there; Fury's block is as it was", () => {
  const F = need("../js/view_fights.js"), ST = J("data/strategy.json"), hy = G.fights.find(r => r.raid === "Hyjal Summit").bosses.filter(b => !b.trash); assert.equal(hy.length, 13);
  for (const b of hy) { const a = ST[b.key].arms; assert.ok(a && a.logs.arms_kills >= 5 && a.max_dps.length >= 5, b.key + " has its Arms block"); assert.ok(a.max_dps.some(x => /^Open with /.test(x.text)) && a.max_dps.some(x => /Mortal Strike/.test(x.text)), b.key);
    const t = text(F.topLogs(ST[b.key], "arms")), f = text(F.topLogs(ST[b.key], "fury")); assert.match(t, /Presses: from the top Arms warriors' \d+ kills of this boss \(kills of about \d+:\d\d\), read 19 Dec 2026/); assert.match(t, /For the most damage as Arms/);
    assert.ok(t.includes(a.max_dps[0].text.replace(/'/g, "'")), b.key + ": the Arms opener is shown"); assert.ok(!/Death Wish/.test(t.split("What hits you")[1] ? t.split("For the most damage as Arms")[1].split("What hits you")[0] : t), b.key + ": no Death Wish line in the Arms presses");
    assert.ok(!/ChaseBoss plan/.test(t), "the ChaseBoss plan is a Fury plan"); assert.equal(F.topLogs(ST[b.key]), F.topLogs(ST[b.key], "fury"), "no spec = Fury"); assert.match(f, /logged Fury warriors on this boss/); assert.ok(!/as Arms/.test(f)); }
  const none = Object.keys(ST).find(k => !ST[k].arms && ST[k].logs); if (none) assert.match(text(F.topLogs(ST[none], "arms")), /No top Arms logs read for this boss yet/);
  assert.ok(!JSON.stringify(Object.values(ST).map(v => v.arms || {})).match(/[A-Za-z0-9]{16}/), "nothing that looks like a report code");
});

test("arms boss two-handers: each boss shows the Arms raid kit's two-handers on its own fight, and names the one to hold", () => {
  const F = need("../js/view_fights.js"), W = G.arms.boss_weapons; assert.ok(W && W.fights === 20000 && W.made === "19 Dec 2026", "the data is there");
  const worn = [G.arms.kits.st.kit.mh[0], G.arms.kits.mt.kit.mh[0]]; let clear = 0;
  for (const r of G.fights) for (const b of r.bosses.filter(b => !b.trash)) { const w = W.by[b.key]; assert.ok(w, b.key + " has its two-handers"); assert.ok(w.base > 900 && w.base < 2400 && w.rows.length === 2 && w.noise > 0 && w.noise < 9, b.key + " " + JSON.stringify(w));
    assert.ok(worn.includes(w.kit) && !w.rows.some(x => x[0] === w.kit), b.key + ": measured against the two-hander the Arms raid kit wears"); assert.ok(w.rows[0][1] >= w.rows[1][1], "best first");
    const t = text(F.guide(G, I, b.key, { spec: "arms" })), best = w.rows[0]; assert.match(t, /Two-handers on this boss/); assert.ok(t.includes(I[String(w.kit)].n) && w.rows.every(x => t.includes(I[String(x[0])].n)), b.key + ": all three are named");
    for (const i of [w.kit, ...w.rows.map(x => x[0])]) assert.ok(t.includes(W.why[String(i)]), b.key + ": why each one moves from boss to boss");
    const bar = Math.max(w.noise, 3); if (best[1] >= bar) { clear++; assert.ok(t.includes("Hold " + I[String(best[0])].n + " here"), b.key + ": a clear winner is named"); } else assert.ok(!/Hold [^.]* here/.test(t) && (best[1] > -bar ? /too close to call/ : /is the one to hold here/).test(t), b.key + ": no winner named without a gap of 3 DPS and over the noise");
    assert.ok(!/Two-handers on this boss/.test(text(F.guide(G, I, b.key, {}))), "Fury's boss guide has no Arms two-handers"); assert.ok(!/Two-handers on this boss/.test(text(F.guide(G, I, b.key, { spec: "prot", tank: true }))), "nor the tank's"); }
  const g0 = Object.assign({}, G, { arms: Object.assign({}, G.arms, { boss_weapons: undefined }) }), t0 = text(F.guide(g0, I, "hyjal_bandalar", { spec: "arms" }));
  assert.ok(!/Two-handers on this boss/.test(t0) && /Gear swaps boss by boss are worked out for Fury so far/.test(t0), "no data: the line as it was");
  assert.ok(clear >= 4 && clear < 19, "control: some bosses name a swap and some do not: " + clear); assert.match(text(F.guide(G, I, "hyjal_gharalis", { spec: "arms" })), /Hold Wyr'raendor, the Rotcleaver here: \+29\.0 DPS over Temerabor/);
  assert.match(text(F.guide(G, I, "hyjal_council_of_thorns", { spec: "arms" })), /too close to call here \(\+1\.9 DPS\)/, "a gap over the noise but under 3 DPS names no swap");
});

// ---- from the review of 19 Dec
test("review: a two-hander far down a pre-raid kit's list keeps its real place number when worn", () => {
  const AR2 = need("../js/view_arms.js"), Sp2 = need("../js/spec.js"), M2 = need("../js/model.js"), g = Sp2.attach(copy(G)), t = g.gear.swaps.arms_pre_now.st;
  const rows = g.arms.pool2h.filter(i => typeof t["mh|" + i] === "number").map(i => ({ id: i, d: t["mh|" + i] })).sort((x, y) => y.d - x.d); assert.ok(rows.length > 30, "control: a long list");
  const far = rows[29], kit = copy(g.arms.more[0].kits.st.kit); kit.mh = [far.id, kit.mh[1]];
  const h = AR2.rank(g, I, "st", kit, "arms_pre_now"), row = h.split("<li>").find(x => x.includes("data-wpn='" + far.id + "'")); assert.ok(row && /aria-pressed='true'/.test(row), "the worn two-hander is listed");
  assert.equal((/<span class='no'>(\d+)<\/span>/.exec(row) || [])[1], "30", "numbered by its place in the whole list"); assert.match(h, /<span class='no'>1<\/span>/);
});
test("review: an Arms boss guide page draws the Arms presses and no ChaseBoss plan; Fury's keeps both of its own", () => {
  const F = need("../js/view_fights.js"), ST = J("data/strategy.json"), k = "hyjal_bandalar", arms = text(F.guide(G, I, k, { spec: "arms", strat: ST[k] })), fury = text(F.guide(G, I, k, { spec: "fury", strat: ST[k] })), prot = text(F.guide(G, I, k, { spec: "prot", tank: true, strat: ST[k] }));
  assert.match(arms, /For the most damage as Arms/); assert.ok(arms.includes(ST[k].arms.max_dps[0].text)); assert.ok(!/ChaseBoss plan/.test(arms)); assert.match(arms, /from the top Arms warriors' \d+ kills of this boss \(kills of about \d+:\d\d\)/);
  assert.match(fury, /ChaseBoss plan/); assert.ok(!/as Arms/.test(fury) && fury.includes(ST[k].max_dps[0].text)); assert.match(prot, /ChaseBoss plan/); assert.ok(!/as Arms/.test(prot), "Protection reads Fury's block");
});
test("review: the Arms data holds nothing shaped like a report code, and no opener names a press that is not a warrior's", () => {
  const coded = s => /(?=[A-Za-z0-9]*\d)(?=[A-Za-z0-9]*[a-z])(?=[A-Za-z0-9]*[A-Z])[A-Za-z0-9]{16}/.test(s); assert.ok(coded("aBcD1234EfGh5678"), "control: the check sees a code");
  for (const v of JSON.stringify([G.arms.guide, G.arms.boss_weapons || {}, G.arms.versus_pre_note, G.arms.more.map(m => [m.label, m.group, m.note || ""])]).match(/"[^"]{8,}"/g) || []) assert.ok(!coded(v), "looks like a code: " + v);
  const OK = new Set(["Rend", "Sunder Armor", "Mortal Strike", "Charge", "Spearing Strike", "Overpower", "Slam", "Heroic Strike", "Hamstring", "Whirlwind", "Cleave", "Execute", "Sweeping Strikes", "Recklessness", "Berserker Stance", "Intercept", "Battle Shout", "Death Wish", "Pummel", "Mighty Rage", "Goblin Sapper Charge", "Thunder Clap", "Demoralizing Shout"]);
  const ST = J("data/strategy.json"); let seen = 0; for (const [k, v] of Object.entries(ST)) if (v.arms) for (const x of v.arms.max_dps.filter(x => /^Open with /.test(x.text))) for (const n of x.text.replace(/^Open with /, "").replace(/ into the first six presses$/, "").split(/, |; some also fit /)) { seen++; assert.ok(OK.has(n), k + ": '" + n + "' is not a warrior's press"); }
  assert.ok(seen > 40); for (const v of Object.values(ST)) if (v.arms) for (const x of v.arms.max_dps) assert.ok(!(/few use it here/.test(x.text) && /^0 of/.test(x.from)), "nobody is not 'few': " + x.text);
});
test("review: the Arms tab no longer says Fury drinks a potion before the pull; a consumable never shows a negative loss", () => {
  assert.ok(!/still drinks a potion/.test(G.arms.versus_note) && /Neither drinks a potion before the pull/.test(G.arms.versus_note), G.arms.versus_note); assert.match(G.arms.meta.potion, /no pre-potion/);
  const AR2 = need("../js/view_arms.js"), Sp2 = need("../js/spec.js"), g = Sp2.attach(copy(G)), h = AR2.guide(g, I, "st"); assert.ok(Object.values(g.arms.guide.cons.one).concat(Object.values(g.arms.guide.cons.adds)).some(v => v < 0), "control: a consumable measured under zero");
  const costs = h.slice(h.indexOf("Consumables"), h.indexOf("Which race")); assert.ok(costs.length > 500); assert.ok(!/>\s*[-\u2212]\d/.test(costs.replace(/&minus;/g, "\u2212")), "no negative number in the consumables list");
});
test("review page: on the Arms guide tab the fight switch redraws the guide and puts the keyboard back on the switch in view", async () => {
  const p = await open("spec=arms&tab=guide"), asked = [], real = p.ctx.document.querySelector; p.ctx.document.querySelector = s => { asked.push(s); return real(s); };
  assert.match(text(p.html("guide")), /Learn it in four steps One boss/); p.fire("click", "opt", "rot", { dataset: { val: "mt" } });
  assert.match(text(p.html("guide")), /Sweeping Strikes/, "the guide is now the one for adds"); const f = asked.filter(s => /data-opt='rot'/.test(s))[0]; assert.ok(f && /^main section:not\(\[hidden\]\) /.test(f), "refocus looks in the section on screen first, asked: " + f);
});
test("arms boss plan: each boss page has the Arms pull, the top logs' cooldowns and the order, and no 'written for Fury so far'", () => {
  const F = need("../js/view_fights.js"), ST = J("data/strategy.json"), R = G.arms.rotation; let withLogs = 0;
  for (const b of G.fights.flatMap(r => r.bosses)) { const h = F.guide(G, I, b.key, { spec: "arms", strat: ST[b.key] }), t = text(h), A = (ST[b.key] || {}).arms, quick = t.slice(t.indexOf("Quick plan"), t.indexOf("From the top logs") > 0 ? t.indexOf("From the top logs") : t.indexOf("Mechanics and strategy"));
    assert.ok(!/written for Fury so far/.test(t), b.key + ": no Fury-only line"); assert.match(quick, /Your pull as Arms/, b.key); for (const p of R.pull) assert.ok(quick.includes(p[1]), b.key + ": the pull names " + p[1]);
    assert.match(quick, /Your order as Arms/); const many = b.trash || (b.steady && (b.n || 1) >= 3), want = (many ? R.mt : R.st)[2][1]; assert.ok(quick.includes(want), b.key + ": the order is the " + (many ? "pack" : "one boss") + " one: " + want);
    assert.match(h, /data-gorot='/, "a button to the whole order");
    if (A && A.max_dps.length) { withLogs++; const open = A.max_dps.find(x => /^Open with/.test(x.text)), cds = A.max_dps.filter(x => /^(Recklessness|Mighty Rage Potion|Goblin Sapper Charge|Sweeping Strikes)/.test(x.text));
      assert.match(quick, /Your cooldowns as Arms/, b.key); if (open) assert.ok(quick.includes(open.text), b.key + ": the opener from the logs is in the plan"); for (const c of cds) assert.ok(quick.includes(c.text), b.key + ": " + c.text);
      const logs = t.slice(t.indexOf("From the top logs")); for (const c of cds.concat(open ? [open] : [])) assert.ok(!logs.includes(c.text), b.key + ": a plan line is not said twice: " + c.text);
      const rest = A.max_dps.filter(x => !cds.includes(x) && x !== open); for (const x of rest) assert.ok(logs.includes(x.text), b.key + ": the other log lines stay under the logs: " + x.text); }
    else assert.ok(!/Your cooldowns as Arms/.test(quick), b.key + ": no logs, no cooldown lines made up"); }
  assert.ok(withLogs >= 13, "the 13 Hyjal bosses have Arms logs: " + withLogs);
  const k = "hyjal_bandalar", fury = F.guide(G, I, k, { spec: "fury", strat: ST[k] }), prot = text(F.guide(G, I, k, { spec: "prot", tank: true, strat: ST[k] }));
  assert.ok(!/as Arms/.test(text(fury).slice(text(fury).indexOf("Quick plan"), text(fury).indexOf("From the top logs"))), "Fury's quick plan is its own"); assert.ok(!/Your pull as Arms/.test(prot), "Protection gets no Arms plan");
  const g0 = Object.assign({}, G, { arms: Object.assign({}, G.arms, { rotation: undefined }) }); assert.doesNotThrow(() => F.guide(g0, I, k, { spec: "arms", strat: ST[k] }), "no rotation data: the page still draws");
});
test("arms boss swaps: each boss page says which other swaps were tried and names only the ones measured over 3 DPS and the sim's noise", () => {
  const F = need("../js/view_fights.js"), S = G.arms.boss_swaps, bosses = G.fights.flatMap(r => r.bosses).filter(b => !b.trash); assert.ok(S && S.rule === 3 && S.fights === 20000 && S.seeds === 2); let withRows = 0, none = 0;
  assert.deepEqual(Object.keys(S.by).sort(), bosses.map(b => b.key).sort(), "every boss, no other key");
  for (const b of bosses) { const v = S.by[b.key], kit = G.arms.kits[v.kit].kit, t = text(F.guide(G, I, b.key, { spec: "arms" })), at = t.indexOf("Other swaps on this boss"); assert.ok(at > t.indexOf("Two-handers on this boss"), b.key + ": the block, after the two-handers");
    assert.ok(!/worked out for Fury so far/.test(t), b.key); const blk = t.slice(at); assert.ok(blk.includes("each of " + v.tried + " allowed items in turn") && blk.includes(v.kit === "mt" ? "boss + adds kit" : "one boss kit"), b.key + ": says what was tried");
    assert.ok(Math.abs(v.base - G.arms.boss_weapons.by[b.key].base) < 2.5, b.key + ": the same kit on the same fight as the two-hander table");
    for (const [s, i, d] of v.rows) { assert.ok(d >= Math.max(3, v.noise), b.key + " " + i + " " + d); assert.ok(kit[s] && kit[s][0] !== i && s !== "mh" && s !== "oh"); assert.ok(!(I[String(i)].ah && I[String(i)].ah.seen === false), "no unseen craft"); assert.ok(blk.includes(I[String(i)].n.replace(/'/g, "&#39;")) || blk.includes(I[String(i)].n), b.key + ": names " + I[String(i)].n); assert.ok(blk.includes("+" + d.toFixed(1))); }
    assert.equal(new Set(v.rows.map(r => r[1])).size, v.rows.length, "an item once");
    if (v.rows.length) { withRows++; assert.ok(!/No other swap is worth making here/.test(blk)); assert.ok(F.guide(G, I, b.key, { spec: "arms" }).includes("data-swap='" + v.rows[0][0] + ":" + v.rows[0][1] + "'"), "a Wear button"); }
    else { none++; assert.match(blk, new RegExp("No other swap is worth making here: of the " + v.tried + " items tried, none gains 3 DPS or more")); }
    if (v.all) { assert.ok(v.rows.length >= 2 && v.all.gain > 0); assert.ok(blk.includes("All of them together: +" + v.all.gain.toFixed(1))); } else assert.ok(!/All of them together/.test(blk), b.key);
    assert.ok(!/Other swaps on this boss/.test(text(F.guide(G, I, b.key, {}))) && !/Other swaps on this boss/.test(text(F.guide(G, I, b.key, { spec: "prot", tank: true }))), "Fury and Protection pages are as they were"); }
  assert.ok(withRows >= 1 && none >= 1, "control: some bosses have a swap and some have none: " + withRows + " / " + none);
  const g0 = Object.assign({}, G, { arms: Object.assign({}, G.arms, { boss_swaps: undefined }) }); assert.match(text(F.guide(g0, I, "hyjal_bandalar", { spec: "arms" })), /Other swaps boss by boss are worked out for Fury so far/, "no data: the line as it was");
  const bad = Object.assign({}, G, { arms: Object.assign({}, G.arms, { boss_swaps: { rule: 3, fights: 20000, by: { hyjal_bandalar: { kit: "mt", base: 1, noise: 1, tried: 5, rows: "x" } } } }) }); assert.doesNotThrow(() => F.guide(bad, I, "hyjal_bandalar", { spec: "arms" }), "odd data draws no block and does not throw");
});
