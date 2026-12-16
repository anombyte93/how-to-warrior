// Loads the sim once, on the first run, then shares the fights out between background workers.
(function (root) {
  "use strict";
  const BATCH = 125, SEED = 20261217; let pool = null, busy = false;
  async function load(say) {
    if (typeof DecompressionStream === "undefined" || typeof WebAssembly === "undefined" || typeof Worker === "undefined") throw new Error("This browser is too old for the sim. Update it, or use another one.");
    const r = await fetch("sim/howto.wasm.gz"); if (!r.ok) throw new Error("The sim did not download. Try again.");
    const total = Number(r.headers.get("content-length")) || 0; let got = 0; const rd = r.body.getReader(), parts = [];
    for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; say({ load: total ? Math.min(1, got / total) : 0 }); }
    let blob = new Blob(parts); const head = new Uint8Array(await blob.slice(0, 2).arrayBuffer());   // a host may have unpacked it already
    if (head[0] === 0x1f && head[1] === 0x8b) blob = await new Response(blob.stream().pipeThrough(new DecompressionStream("gzip"))).blob();
    const mod = await WebAssembly.compile(await blob.arrayBuffer()), phone = matchMedia("(max-width: 860px)").matches;
    const n = Math.max(1, Math.min(phone ? 2 : 6, (navigator.hardwareConcurrency || 4) - 1));
    return Promise.all(Array.from({ length: n }, () => new Promise((ok, no) => { const w = new Worker("js/sim_worker.js");
      w.onmessage = e => e.data.ready ? ok(w) : no(new Error(e.data.failed || "The sim did not start.")); w.onerror = () => no(new Error("The sim did not start.")); w.postMessage({ module: mod }); })));
  }
  async function run(req, n, say) {
    if (busy) throw new Error("Already running."); busy = true;
    try {
      if (!pool) { pool = load(say); pool.catch(() => { pool = null; }); }
      const ws = await pool, batches = Math.max(1, Math.ceil(n / BATCH)), parts = []; let next = 0;
      await Promise.all(ws.map(w => new Promise((ok, no) => {
        const feed = () => { if (next >= batches) return ok(); const i = next++; w.postMessage({ req, n: BATCH, seed: SEED + i * 7919 }); };
        w.onmessage = e => { const p = e.data.part; if (!p) return; if (p.error) { next = batches; return no(new Error(p.error)); } parts.push(p); say({ done: parts.length / batches }); feed(); };
        w.onerror = () => { pool = null; no(new Error("The sim stopped. Try again.")); }; feed();
      })));
      return root.SimCore.combine(parts);
    } finally { busy = false; }
  }
  root.SimRun = { run };
})(window);
