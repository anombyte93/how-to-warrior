import test from "node:test"; import assert from "node:assert/strict"; import { createRequire } from "node:module"; import { readFileSync } from "node:fs"; import { open } from "./helpers/page.mjs";
const require = createRequire(import.meta.url), J = n => JSON.parse(readFileSync(new URL("../data/" + n + ".json", import.meta.url), "utf8"));
const W = require("../js/wowsims_link.js"), M = require("../js/model.js"), Sp = require("../js/spec.js"), g = Sp.attach(J("guide")), I = J("items"), ORDER = ["head", "neck", "shoulder", "back", "chest", "wrist", "hands", "waist", "legs", "feet", "finger1", "finger2", "trinket1", "trinket2", "mh", "oh", "ranged"];
const DESTINY = 647, raid = Sp.presets(g, "arms").find(p => p.key === "arms_raid").kits.st.kit, pre = Sp.presets(g, "arms").find(p => p.key === "arms_pre_now").kits.st.kit;
// a made-up export: the pre-raid kit worn with a one-hander, Destiny in the mail, one raid ring in the bank
const worn = Object.assign({}, pre, { mh: [Object.keys(I).map(Number).find(i => (I[i].sl || []).includes("mh") && !M.twoH(I[i]) && I[i].q === 3), 0], oh: [0, 0] });
const exp = (kit, owned, more) => JSON.stringify(Object.assign({ class: "warrior", gear: { items: ORDER.map(s => M.id(kit, s) ? { id: M.id(kit, s) } : null) }, chasescore: { owned } }, more));
const OWN = [{ id: DESTINY, enchant: 1900, where: "mail" }, { id: M.id(raid, "neck"), where: "bank" }, { id: 7005, where: "bag" }];
test("import: an export with no worn gear, or another class's, is refused with what to do", () => {
  const r = W.parseJsonExport(exp({}, OWN)); assert.equal(r.ok, false); assert.match(r.why, /no worn gear.*\/reload/); const m = W.parseJsonExport(exp(worn, OWN, { class: "mage" })); assert.equal(m.ok, false); assert.match(m.why, /Mage/);
  const ok = W.parseJsonExport(exp(worn, OWN)); assert.equal(ok.ok, true, ok.why); assert.deepEqual(ok.ownedRows[0], { id: DESTINY, enchant: 1900, where: "mail" });
});
test("ready now page: every piece is one you own, Destiny comes out of the mail for Arms, and the panel says where each move is", async () => {
  const p = await open("spec=arms"); assert.match(p.html("presets"), /data-import[^>]*>Ready now/, "without gear it asks for it");
  const q = await open("spec=arms&p=mine", { store: { "htw-import": exp(worn, OWN) } }); q.fire("click", "spec", "arms"); q.fire("click", "preset", "ready");
  const h = q.html("cols"), ids = [...h.matchAll(/data-slot='(\w+)'[^>]*data-tip='item:(\d+)/g)].map(m => Number(m[2])), mine = new Set(OWN.map(x => x.id).concat(ORDER.map(s => M.id(worn, s))));
  assert.ok(ids.length >= 14, ids.length + " slots filled"); for (const i of ids) assert.ok(mine.has(i), (I[i] || {}).n + " is not yours"); assert.ok(ids.includes(DESTINY), "Destiny in hand"); assert.match(h, /Destiny<\/span> <small class='muted'>in the mail/); assert.match(h, /1 of your pieces/);
});
test("ready now: with no two-hander owned the Arms kit says so and never invents one", async () => {
  const q = await open("spec=arms&p=mine", { store: { "htw-import": exp(worn, []) } }); q.fire("click", "spec", "arms"); q.fire("click", "preset", "ready"); const h = q.html("cols"); assert.doesNotMatch(h, /undefined|NaN/); assert.match(h, /Nothing you own fits: [^<]*Main hand/i);
});
// ---- found by the review of 23 Dec 2026
const later = ms => new Promise(r => setTimeout(r, ms)), mhOf = p => Number(/data-slot='mh'[^>]*data-tip='item:(\d+)/.exec(p.html("cols"))[1]);
function engine(p, score) { p.ctx.Worker = function () {}; p.ctx.WebAssembly = {}; const s = { n: 0, stopped: false }; const ans = (q, n) => ({ avg: score(q), se: 1, sd: 50, n });
  p.ctx.SimRun = { ready: () => true, stop() { s.stopped = true; if (s.no) s.no(Object.assign(new Error("x"), { stopped: true })); }, run: async (q, n) => ans(q, n), many: (qs, n) => { s.n++; return new Promise((ok, no) => { s.no = no; setTimeout(() => ok(qs.map(q => ans(q, n))), s.wait || 5); }); } }; return s; }
const mhIn = q => JSON.stringify(q).match(/"id":\d+/g), TWO = g.arms.pool2h.filter(i => i !== DESTINY && I[i].k !== "pvp");
test("ready now: a swap you make while its sims run stays; without one it follows the best kit and is never called your swap", async () => {
  const other = TWO[5], own = OWN.concat([{ id: other, where: "bag" }]), p = await open("spec=arms&p=mine", { store: { "htw-import": exp(worn, own) } }), s = engine(p, q => 1000 + (JSON.stringify(q).includes('"id":' + other) ? 50 : 0)); s.wait = 300;
  p.fire("click", "preset", "ready"); await later(750); p.fire("click", "slot", "head"); p.fire("click", "close"); const extra = TWO[9]; p.fire("click", "wpn", String(extra)); await later(700); assert.equal(mhOf(p), extra, "your own press is kept");
  const q = await open("spec=arms&p=mine", { store: { "htw-import": exp(worn, own) } }); engine(q, r => 1000 + (JSON.stringify(r).includes('"id":' + other) ? 50 : 0)); q.fire("click", "preset", "ready"); assert.equal(mhOf(q), DESTINY); await later(1700); assert.ok(!q.opts().k, "nothing counts as swapped"); assert.doesNotMatch(q.html("side"), /Your swaps|vs Ready now/);
});
test("ready now: an item marked Never is left out, and the race is known", async () => {
  const neck = M.id(raid, "neck"), A = exp(worn, OWN), store = { "htw-import": A }, p = await open("spec=arms&p=mine", { store }); p.fire("click", "preset", "ready"); const ids = () => [...p.html("cols").matchAll(/data-slot='\w+'[^>]*data-tip='item:(\d+)/g)].map(m => Number(m[1])); assert.ok(ids().includes(neck));
  const q = await open("spec=arms&p=mine", { store: { "htw-import": A, "htw-marks": JSON.stringify({ [neck]: "never" }) } }); q.fire("click", "preset", "ready"); assert.ok(!q.html("cols").includes("item:" + neck + "'") && !q.html("cols").includes("item:" + neck + ":"), "marked Never");
  assert.equal(W.parseJsonExport(exp(worn, [], { race: "Night Elf" })).race, "NightElf"); assert.equal(W.parseJsonExport(exp(worn, [], { race: "Human" })).race, "Human"); assert.equal(W.parseJsonExport(exp(worn, [], { talents: "-05-5" })).tal, "-05-5"); assert.equal(W.parseJsonExport(exp(worn, [], { talents: "" })).tal, "");
});
test("ready now: a press on Simulate that cuts its sims short does not leave it on an estimate", async () => {
  const p = await open("spec=arms&p=mine", { store: { "htw-import": exp(worn, OWN.concat(TWO.slice(3, 6).map(id => ({ id, where: "bag" })))) } }), s = engine(p, () => 1000); s.wait = 400; p.fire("click", "preset", "ready"); await later(700); assert.equal(s.n, 1); p.fire("click", "simrun"); await later(1500); assert.equal(s.stopped, true); assert.ok(s.n >= 2, "picked up again"); assert.match(p.html("cols"), /simmed\./);
});
