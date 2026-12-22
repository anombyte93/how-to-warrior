// Loads the sim once, on the first run, then shares the fights out between background workers.
(function (root) {
  "use strict";
  const BATCH = 125, SEED = 20261217, QUIET = 90000; let up = false, tell = () => {}, mod = null, pool = null, busy = false, runNo = 0, cut = null;
  // the compiled sim is kept; the workers are thrown away after a stop or a fault, so the next run starts clean
  function drop() { const p = pool; pool = null; if (p) p.then(ws => ws.forEach(w => w.terminate()), () => {}); }
  async function compile(say) {
    if (typeof DecompressionStream === "undefined" || typeof WebAssembly === "undefined" || typeof Worker === "undefined") throw new Error("This browser is too old for the sim. Update it, or use another one.");
    const r = await fetch(root.Host.file("sim/howto.wasm.gz")); if (!r.ok) throw new Error("The sim did not download. Try again.");
    const total = Number(r.headers.get("content-length")) || 0; let got = 0; const rd = r.body.getReader(), parts = [];
    for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; say({ load: total ? Math.min(1, got / total) : 0 }); }
    let blob = new Blob(parts); const head = new Uint8Array(await blob.slice(0, 2).arrayBuffer());   // a host may have unpacked it already
    if (head[0] === 0x1f && head[1] === 0x8b) blob = await new Response(blob.stream().pipeThrough(new DecompressionStream("gzip"))).blob();
    return WebAssembly.compile(await blob.arrayBuffer());
  }
  async function load(say) {
    if (!mod) { mod = compile(m => tell(m)); mod.catch(() => { mod = null; }); }
    const m = await mod; up = true; const phone = matchMedia("(max-width: 860px)").matches;
    const n = Math.max(1, Math.min(phone ? 2 : 6, (navigator.hardwareConcurrency || 4) - 1));
    return Promise.all(Array.from({ length: n }, () => new Promise((ok, no) => { const w = new Worker(root.Host.file("js/sim_worker.js"));
      w.onmessage = e => e.data.ready ? ok(w) : no(new Error(e.data.failed || "The sim did not start.")); w.onerror = () => no(new Error("The sim did not start.")); w.postMessage({ module: m }); })));
  }
  // many requests, the same fights for each, shared out between the workers; answers come back in the same order. from = fights already made, so more of them are new ones
  async function many(reqs, n, say, from) {
    if (busy) throw new Error("Already running."); busy = true; const run = ++runNo, first = Math.ceil((from || 0) / BATCH); let clock = null, fail = null; tell = say;
    const stopped = new Promise((_, no) => { cut = fail = no; }); stopped.catch(() => {});
    const fights = async () => {
      if (!pool) { pool = load(say); pool.catch(() => { pool = null; }); }
      const ws = await pool; if (run !== runNo || !busy) throw new Error("Stopped.");   // stopped while the sim was downloading: no fights, and no watchdog left behind
      const per = Math.max(1, Math.ceil(n / BATCH)), total = per * reqs.length, parts = reqs.map(() => []); let next = 0, got = 0;
      const alive = () => { clearTimeout(clock); clock = setTimeout(() => fail(new Error("The sim stopped answering. Try again.")), QUIET); }; alive();
      await Promise.all(ws.map(w => new Promise((ok, no) => {
        const feed = () => { if (next >= total) return ok(); const t = next++, job = Math.floor(t / per); w.postMessage({ run, job, req: reqs[job], n: BATCH, seed: SEED + (first + t % per) * 7919 }); };
        w.onmessage = e => { const d = e.data; if (d.run !== run || !d.part) return; alive(); if (d.part.error) return no(new Error(d.part.error)); parts[d.job].push(d.part); got++; say({ done: got / total }); feed(); };
        w.onerror = () => no(new Error("The sim stopped. Try again.")); feed();
      })));
      return parts.map(p => root.SimCore.combine(p));
    };
    try { return await Promise.race([fights(), stopped]); } catch (e) { drop(); throw e; } finally { clearTimeout(clock); cut = null; busy = false; }
  }
  const run = async (req, n, say) => (await many([req], n, say))[0];
  const stop = () => { if (cut) cut(Object.assign(new Error("Stopped."), { stopped: true })); };
  root.SimRun = { run, many, stop, ready: () => up };
})(window);
