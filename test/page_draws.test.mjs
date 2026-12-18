// The whole page, wired up (js/guide.js), without a browser: see test/helpers/page.mjs.
import test from "node:test";
import assert from "node:assert/strict";
import { open } from "./helpers/page.mjs";
const SECS = { gear: ["cols", "presets", "rank", "setups"], settings: ["settings"], talents: ["talents"], rotation: ["rotation"], results: ["results"], stats: ["stats"], fights: ["fights", "boss"], quiz: ["quiz"], guide: ["guide"], arms: ["arms"] };
const clean = (h, at) => { for (const w of ["undefined", "NaN", "[object"]) assert.ok(!h.includes(w), at + ": " + w + " in ..." + h.slice(Math.max(0, h.indexOf(w) - 100), h.indexOf(w) + 30)); };
test("page: every tab draws from the real data files, on a wide screen and on a phone", async () => {
  for (const phone of [false, true]) { const p = await open("", { phone });
    for (const tab of p.PAGES) { p.fire("click", "tab", tab); assert.deepEqual(p.shown(), [tab]); for (const s of SECS[tab]) { assert.ok(p.html(s).length > 40, tab + ": " + s + " is empty"); clean(p.html(s), tab + " " + s); } }
    clean(p.html("side"), "side"); assert.match(p.html("side"), /data-simrun/); }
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
