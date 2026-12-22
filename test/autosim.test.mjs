import test from "node:test"; import assert from "node:assert/strict"; import { createRequire } from "node:module"; import { open } from "./helpers/page.mjs";
const A = createRequire(import.meta.url)("../js/autosim.js"), on = { known: false, busy: false, tank: false, can: true, hidden: false, phone: false, saveData: false, engine: false, failed: false };
test("auto sim: runs for an unknown number, asks on a phone or data saver before the download, never twice after a fault", () => {
  assert.equal(A.want(on), "run"); for (const k of ["known", "busy", "tank", "hidden"]) assert.equal(A.want({ ...on, [k]: true }), "no", k); assert.equal(A.want({ ...on, can: false }), "no");
  assert.equal(A.want({ ...on, phone: true }), "ask"); assert.equal(A.want({ ...on, saveData: true }), "ask"); assert.equal(A.want({ ...on, phone: true, engine: true }), "run"); assert.equal(A.want({ ...on, failed: true }), "ask");
});
const sims = p => { const sent = []; p.ctx.Worker = function () {}; p.ctx.WebAssembly = {}; p.ctx.SimRun = { ready: () => true, stop() {}, run: async () => ({}), many: async (qs, n) => { sent.push(...qs); return qs.map(() => ({ avg: 1111.1, se: 1, sd: 50, n })); } }; return sent; };
test("auto sim page: a swap nobody simmed gets its number a moment later, marked quick; two quick changes make one run", async () => {
  const p = await open("spec=arms"), sent = sims(p); p.fire("click", "night", "0"); await new Promise(r => setTimeout(r, 900)); assert.equal(sent.length, 0, "a number that is known already runs nothing");
  p.fire("change", "cond", "area", { value: "Desert" }); p.fire("change", "cond", "area", { value: "Snowy" }); await new Promise(r => setTimeout(r, 900));
  assert.equal(sent.length, 1, "one run, for the last choice"); assert.match(p.html("side"), /1111\.1/); assert.match(p.html("side"), /quick sim/);
});
test("auto sim: nothing starts once you have left the guide for another page of the site", async () => {
  const p = await open("spec=arms", { host: { base: "/guides-app/", data: "data/warrior/" } }), sent = sims(p); p.fire("change", "cond", "area", { value: "Desert" }); p.ctx.document.host.isConnected = false; await new Promise(r => setTimeout(r, 900)); assert.equal(sent.length, 0);
});
test("sim runner: a run stopped while the sim downloads leaves no watchdog to fail the next one", async () => {
  const { readFileSync } = await import("node:fs"), vm = await import("node:vm"); let go; const gate = new Promise(r => { go = r; });
  const src = readFileSync(new URL("../js/sim_run.js", import.meta.url), "utf8").replace("QUIET = 90000", "QUIET = 300"), ctx = { console, setTimeout, clearTimeout, Promise, navigator: { hardwareConcurrency: 2 }, matchMedia: () => ({ matches: false }), Blob, Uint8Array, Response, DecompressionStream, WebAssembly: { compile: async () => ({}) }, SimCore: { combine: p => p.length } };
  ctx.Host = { file: x => x }; ctx.fetch = async () => { await gate; return { ok: true, headers: { get: () => null }, body: new Blob([new Uint8Array([0, 1, 2])]).stream() }; };
  ctx.Worker = class { postMessage(m) { setTimeout(() => this.onmessage({ data: m.module ? { ready: true } : { run: m.run, job: m.job, part: {} } }), m.module ? 1 : 60); } terminate() {} }; ctx.window = ctx; vm.createContext(ctx); vm.runInContext(src, ctx);
  const first = ctx.SimRun.many([{}], 125, () => {}).catch(e => e.stopped); await new Promise(r => setTimeout(r, 10)); ctx.SimRun.stop(); assert.equal(await first, true); const second = ctx.SimRun.many([{}], 125 * 12, () => {}); go(); assert.deepEqual([...(await second)], [12]);
});
