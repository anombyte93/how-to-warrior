// One copy of the sim in the background, so the page never freezes. It answers one batch of fights at a time.
"use strict";
console.log = () => {};                     // the sim's own log lines
importScripts("../sim/wasm_exec.js", "setup.js", "sim_core.js");
self.onmessage = async e => {
  const m = e.data;
  if (m.module) { const go = new Go(); self.wasmready = () => postMessage({ ready: true });
    try { go.run(await WebAssembly.instantiate(m.module, go.importObject)); } catch (x) { postMessage({ failed: String(x && x.message || x) }); } return; }
  // run and job go back with the answer, so a batch left over from a stopped run is never counted in the next one
  try { const q = m.req; q.simOptions = { iterations: m.n, randomSeed: String(m.seed) }; postMessage({ run: m.run, job: m.job, part: SimCore.reduce(JSON.parse(raidSimJson(JSON.stringify(q))), m.n) }); }
  catch (x) { postMessage({ run: m.run, job: m.job, part: { error: String(x && x.message || x) } }); }
};
