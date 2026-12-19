// The whole page, wired up (js/guide.js), without a browser: see test/helpers/page.mjs.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { open } from "./helpers/page.mjs";
const Sp = createRequire(import.meta.url)("../js/spec.js");
const SECS = { gear: ["cols", "presets", "rank", "setups"], settings: ["settings"], talents: ["talents"], rotation: ["rotation"], results: ["results"], stats: ["stats"], fights: ["fights", "boss"], quiz: ["quiz"], guide: ["guide"], arms: ["arms"] };
const clean = (h, at) => { for (const w of ["undefined", "NaN", "[object"]) assert.ok(!h.includes(w), at + ": " + w + " in ..." + h.slice(Math.max(0, h.indexOf(w) - 100), h.indexOf(w) + 30)); };
test("page: every tab of every spec draws from the real data files, on a wide screen and on a phone", async () => {
  for (const phone of [false, true]) for (const sp of Sp.LIST.map(s => s.key)) { const p = await open(sp === "fury" ? "" : "spec=" + sp, { phone }); assert.equal(p.opts().spec, sp);
    for (const tab of Sp.tabs(sp)) { p.fire("click", "tab", tab); assert.deepEqual(p.shown(), [tab], sp); for (const s of SECS[tab]) { assert.ok(p.html(s).length > 40, sp + " " + tab + ": " + s + " is empty"); clean(p.html(s), sp + " " + tab + " " + s); } }
    for (const tab of p.PAGES.filter(t => !Sp.tabs(sp).includes(t))) { p.fire("click", "tab", tab); assert.deepEqual(p.shown(), ["gear"], sp + " has no " + tab + " tab"); }
    clean(p.html("side"), sp + " side"); assert.equal(/data-simrun/.test(p.html("side")), sp !== "prot", sp + ": Simulate"); }
});
test("page: every ready-made kit, both fights, every slot's picker and every boss draw", async () => {
  const p = await open(""), g = JSON.parse(JSON.stringify(await (await p.ctx.fetch("data/guide.json")).json()));
  for (const k of g.presets.map(x => x.key)) { p.fire("click", "preset", k); clean(p.html("cols") + p.html("side") + p.html("rank"), "kit " + k); p.fire("click", "tab", "settings"); clean(p.html("settings"), "settings " + k); p.fire("click", "tab", "gear"); }
  p.fire("click", "preset", "phase1");
  for (const scene of ["two", "pack", "adds", "one"]) { p.fire("change", "simopt", "scene", { value: scene }); clean(p.html("cols") + p.html("side"), scene); }
  for (const s of ["head", "neck", "back", "finger1", "trinket2", "mh", "oh", "ranged"]) { p.fire("click", "slot", s); assert.match(p.html("#picker"), /data-item=/, s); clean(p.html("#picker"), "picker " + s); p.fire("click", "ptab", "ench"); clean(p.html("#picker"), "enchants " + s); p.fire("click", "close"); }
  p.fire("click", "tab", "fights");
  for (const r of g.fights) for (const b of r.bosses) { p.fire("click", "boss", b.key); assert.match(p.html("boss"), new RegExp("data-wear='" + b.key + "'")); clean(p.html("boss"), b.key); }
  for (const tab of p.PAGES) { p.fire("click", "tab", tab); for (const s of SECS[tab]) clean(p.html(s), "after: " + tab + " " + s); }
});
test("page: an address with odd values still opens", async () => {
  const p = await open("tab=constructor&p=__proto__&boss=__proto__&raid=x&night=maybe&mob=__proto__&area=constructor.x&cb=__proto__&k=zz&s=%7Bbad");
  assert.deepEqual(p.shown(), ["gear"]); assert.ok(p.html("cols").length > 40); for (const tab of p.PAGES) p.fire("click", "tab", tab);
});
