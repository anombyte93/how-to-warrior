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
