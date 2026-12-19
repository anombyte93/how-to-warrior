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
    const t = text(F.topLogs(ST[b.key], "arms")), f = text(F.topLogs(ST[b.key], "fury")); assert.match(t, /Presses: the \d+ top Arms warriors' kills of this boss, about \d+:\d\d, read 19 Dec 2026/); assert.match(t, /For the most damage as Arms/);
    assert.ok(t.includes(a.max_dps[0].text.replace(/'/g, "'")), b.key + ": the Arms opener is shown"); assert.ok(!/Death Wish/.test(t.split("What hits you")[1] ? t.split("For the most damage as Arms")[1].split("What hits you")[0] : t), b.key + ": no Death Wish line in the Arms presses");
    assert.ok(!/ChaseBoss plan/.test(t), "the ChaseBoss plan is a Fury plan"); assert.equal(F.topLogs(ST[b.key]), F.topLogs(ST[b.key], "fury"), "no spec = Fury"); assert.match(f, /logged Fury warriors on this boss/); assert.ok(!/as Arms/.test(f)); }
  const none = Object.keys(ST).find(k => !ST[k].arms && ST[k].logs); if (none) assert.match(text(F.topLogs(ST[none], "arms")), /No top Arms logs read for this boss yet/);
  assert.ok(!JSON.stringify(Object.values(ST).map(v => v.arms || {})).match(/[A-Za-z0-9]{16}/), "nothing that looks like a report code");
});
