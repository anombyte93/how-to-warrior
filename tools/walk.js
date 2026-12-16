// Visual walkthrough: opens every state of the page at three sizes, saves a screenshot of each and lists layout faults
// (cut-off names, sideways scroll, broken images, text outside its box, script errors). Look at the pictures too.
// node tools/walk.js <chrome binary> <url> <output folder>
"use strict";
const { spawn } = require("child_process"), http = require("http"), fs = require("fs"), path = require("path");
const [, , CHROME, URL_, OUT] = process.argv; fs.mkdirSync(OUT, { recursive: true });
const prof = fs.mkdtempSync(path.join(OUT, "prof-")), PORT = 19400 + process.pid % 400;
const c = spawn(CHROME, ["--no-sandbox", "--headless", "--hide-scrollbars", "--remote-debugging-port=" + PORT, "--user-data-dir=" + prof, "about:blank"], { stdio: "ignore" });
const wait = ms => new Promise(r => setTimeout(r, ms));
const get = u => new Promise((r, j) => http.get(u, x => { let d = ""; x.on("data", a => d += a); x.on("end", () => r(JSON.parse(d))); }).on("error", j));
const CHECK = `(() => { const bad = [], vis = e => { const r = e.getBoundingClientRect(); return r.width && r.height && !e.closest("[hidden]"); };
  const W = document.documentElement.clientWidth; if (document.documentElement.scrollWidth > W + 1) bad.push("page scrolls sideways by " + (document.documentElement.scrollWidth - W));
  const scope = document.querySelector("dialog[open]") || document.body;
  for (const e of scope.querySelectorAll(".nm,.en,.st,.st b,.st span,button,.tag,.ref,h3,h4,summary,.big b")) { if (!vis(e)) continue; const r = e.getBoundingClientRect(), t = e.textContent.trim().slice(0, 40);
    if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline") bad.push("cut off: " + e.className + " '" + t + "'");
    if ((r.right > W + 1 || r.left < -1) && !(e.parentElement && /auto|scroll/.test(getComputedStyle(e.parentElement).overflowX))) bad.push("off screen: " + e.className + " '" + t + "'"); }
  for (const i of scope.querySelectorAll("img")) if (vis(i) && i.complete && !i.naturalWidth) bad.push("broken image: " + i.src);
  return [...new Set(bad)]; })()`;
(async () => {
  let t; for (let i = 0; i < 60 && !t; i++) { await wait(250); try { t = (await get("http://127.0.0.1:" + PORT + "/json/list")).find(x => x.type === "page"); } catch (e) { /* starting */ } }
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r); let n = 0, faults = 0; const P = {}, errs = [];
  ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id) P[d.id](d.result || {}); else if (d.method === "Runtime.exceptionThrown") errs.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text); };
  const S = (method, params = {}) => new Promise(r => { P[++n] = r; ws.send(JSON.stringify({ id: n, method, params })); });
  const E = async e => { const r = await S("Runtime.evaluate", { expression: e, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) errs.push("in walk: " + e.slice(0, 90) + " -> " + (r.exceptionDetails.exception?.description || "").split("\n")[0]); return r.result && r.result.value; };
  const click = s => E(`document.querySelector(${JSON.stringify(s)}).click()`), list = s => E(`[...document.querySelectorAll(${JSON.stringify(s)})].map(e => ({ ...e.dataset }))`);
  await S("Runtime.enable"); await S("Page.enable");
  for (const [size, w, h] of [["desktop", 1500, 950], ["laptop", 1260, 760], ["narrow", 1000, 800], ["phone", 390, 844]]) {
    await S("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: size === "phone" });
    await S("Page.navigate", { url: "about:blank" }); await S("Page.navigate", { url: URL_ }); await wait(4500);
    const look = async (name, shot = true, full = true) => {
      await wait(shot ? 450 : 60); const bad = await E(CHECK) || ["check failed"]; faults += bad.length; if (bad.length) console.log(size, name, "\n   " + bad.slice(0, 12).join("\n   "));
      if (!shot) return; const sec = /^(raid-|boss-)/.test(name) ? "fights" : /^rotation/.test(name) ? "rotation" : /^talents/.test(name) ? "talents" : name === "consumables" ? "settings" : name === "whole" ? "" : /^(overview|stats|races|tips|sim)/.test(name) ? name.split("-")[0] : "gear";
      const b = full ? await E(`(() => { const e = ${sec ? `document.querySelector("[data-page='${sec}']")` : "document.documentElement"}, r = e.getBoundingClientRect(); return { y: Math.max(0, r.top + scrollY - ${sec ? 16 : 0}), h: Math.min(9000, r.height + 32) }; })()`) : null;
      const r = await S("Page.captureScreenshot", full ? { captureBeyondViewport: true, clip: { x: 0, y: b.y, width: w, height: b.h, scale: 1 } } : {}); fs.writeFileSync(path.join(OUT, size + "-" + name + ".png"), Buffer.from(r.data, "base64")); };
    // a real mouse over an icon: the tooltip must open, name the thing, sit inside the window and above the dialog
    const hover = async (sel, name, shot) => { if (size === "phone") return;
      const r = await E(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; e.scrollIntoView({ block: "center" }); const b = e.getBoundingClientRect(); return { x: b.x + Math.min(30, b.width / 2), y: b.y + b.height / 2 }; })()`);
      if (!r) { faults++; console.log(size, "hover: nothing at", sel); return; }
      await S("Input.dispatchMouseEvent", { type: "mouseMoved", x: 2, y: h - 2 }); await S("Input.dispatchMouseEvent", { type: "mouseMoved", x: r.x, y: r.y });
      let t = null; for (let i = 0; i < 30 && !t; i++) { await wait(150); t = await E(`(() => { const t = document.querySelector("#tip"); if (!t || !t.matches(":popover-open")) return null; const b = t.getBoundingClientRect(); return { text: t.innerText, ok: b.left >= 0 && b.top >= 0 && b.right <= innerWidth && b.bottom <= innerHeight }; })()`); }
      if (!t || !t.ok || t.text.length < 25 || /No tooltip/.test(t.text)) { faults++; console.log(size, "tooltip " + name + ":", JSON.stringify(t)); }
      if (shot) { const p = await S("Page.captureScreenshot", {}); fs.writeFileSync(path.join(OUT, size + "-tip-" + name + ".png"), Buffer.from(p.data, "base64")); }
      await S("Input.dispatchMouseEvent", { type: "mouseMoved", x: 2, y: h - 2 }); await wait(80); if (await E(`document.querySelector("#tip").matches(":popover-open")`)) { faults++; console.log(size, "tooltip " + name + " stays open"); } };
    for (const s of await list(".slot[data-tip]")) await hover(`[data-slot='${s.slot}']`, "slot-" + s.slot, ["back", "trinket2"].includes(s.slot));
    await click("[data-slot='hands']"); await hover("#picker .opt:nth-of-type(1)", "picker", true); await click("[data-ptab='ench']"); await hover("#picker .opt[data-ench]", "enchant", true); await click("[data-ptab='item']"); await click("#picker [data-close]");
    await hover(".rk .iw", "rank"); await hover(".sx", "set", true); await click("[data-tab='rotation']"); await hover(".strip img", "spell"); await hover(".press .answer img", "answer", true);
    await click("[data-tab='talents']"); await hover(".tal", "talent"); await click("[data-tab='settings']"); await hover(".ci a", "consumable"); await click("[data-tab='gear']"); await E("window.scrollTo(0, 0)");
    for (const t of await list(".tabsbar [data-tab]")) { await click(`[data-tab='${t.tab}']`); await wait(2200); const got = await E(`(() => { const e = document.querySelector(".tabsbar [data-tab][aria-selected='true']"), r = document.querySelector("[data-page='${t.tab}']").getBoundingClientRect(); return [e && e.dataset.tab, r.top < innerHeight && r.bottom > 60]; })()`);
      if (got[0] !== t.tab || !got[1]) { faults++; console.log(size, "tab", t.tab, "did not land:", JSON.stringify(got)); } }
    await click("[data-tab='gear']"); await wait(900); await E("window.scrollTo(0, 0)"); await look("whole"); await look("gear"); await click("[data-opt='scen'][data-val='mt']"); await look("gear-adds", false); await click("[data-opt='scen'][data-val='st']");
    for (const p of await list("[data-preset]")) { await click(`[data-preset='${p.preset}']`); await look("preset-" + p.preset, ["pre_unseen", "tank_main"].includes(p.preset));
      if (p.preset.startsWith("tank")) for (const sl of ["hands", "oh"]) { await click(`[data-slot='${sl}']`); await look(p.preset + "-picker-" + sl, true, false); await click("#picker [data-close]"); } }
    await click("[data-preset='phase1']");
    for (const s of await list("[data-slot]")) { await click(`[data-slot='${s.slot}']`); await look("picker-" + s.slot, ["hands", "oh", "trinket1"].includes(s.slot), false);
      await click("[data-ptab='ench']"); await look("enchants-" + s.slot, s.slot === "hands", false); await click("#picker [data-close]"); }
    await click("[data-slot='hands']"); await E("(() => { const q = document.querySelector('#picker [data-q]'); q.value = 'zzzz'; q.dispatchEvent(new Event('input', { bubbles: true })); })()"); await look("picker-empty", true, false); await click("#picker [data-close]");
    await click("[data-slot='oh']"); await click("#picker .opt[aria-pressed='false']"); await look("swapped");
    await click("[data-reset]");
    for (const pool of ["raid", "pre"]) { await click(`[data-opt='pool'][data-val='${pool}']`); await look("rank-" + pool); } await E("document.querySelectorAll('[data-rank]')[1].click()"); await look("rank-worn", false);
    await click("[data-tab='gear']"); await look("gear-from-rank", size === "desktop"); await click("[data-tab='fights']");
    for (const r of await list("[data-opt='raid']")) { await click(`[data-opt='raid'][data-val="${r.val}"]`); await look("raid-" + r.val.replace(/\W+/g, "_")); let k = 0;
      for (const b of await list("[data-boss]")) { await click(`[data-boss="${b.boss}"]`); await E("document.querySelectorAll('[data-sec=boss] details').forEach(d => d.open = true)"); await look("boss-" + b.boss, k++ === 0); await click(`[data-boss="${b.boss}"]`); } }
    await click("[data-tab='rotation']"); await look("rotation");
    for (let i = 0; i < 9; i++) await click("[data-walk='1']"); await look("rotation-walk"); await click("[data-walkguess]"); await click("[data-walk='1']"); await look("rotation-guess"); await click("[data-walklevel='1']"); await look("rotation-level1", false); await click("[data-walkguess]");
    await click("[data-stance='battle']"); await look("rotation-battle"); await click("[data-press='spearing']"); await look("rotation-battle-spearing", false); await click("[data-stance='zerk']"); await look("rotation-swap"); await E("document.querySelectorAll('[data-page=rotation] details').forEach(d => d.open = true)"); await look("rotation-open", false);
    for (const r of await list("[data-opt='rot']")) { await click(`[data-opt='rot'][data-val='${r.val}']`); await look("rot-" + r.val, false); }
    await click("[data-tab='talents']"); for (const r of await list("[data-opt='talents']")) { await click(`[data-opt='talents'][data-val='${r.val}']`); await look("talents-" + r.val); }
    await click("[data-tab='settings']"); await look("consumables");
    for (const t of ["overview", "stats", "races", "tips"]) { await click(`[data-tab='${t}']`); await look(t); }
    // the simulator must really fight: a run, a change, a second run that says what the change did
    await click("[data-tab='sim']"); await look("sim-before", false);
    const fight = async name => { await click("[data-simrun]"); let d = null; for (let i = 0; i < 240 && !d; i++) { await wait(500); d = await E(`(() => { const e = document.querySelector("[data-sec='simout'] .big b"), p = document.querySelector("[data-sec='simout'] [role='alert']"); return p ? "ERR " + p.textContent : e ? e.textContent : null; })()`); }
      if (!d || /ERR/.test(d) || !(Number(d) > 300)) { faults++; console.log(size, "sim " + name + ":", d); } else console.log(size, "sim", name, d); await look("sim-" + name); return d; };
    await E("(() => { const s = document.querySelector('[data-simopt=n]'); s.value = '1000'; s.dispatchEvent(new Event('input', { bubbles: true })); })()");
    await fight("first"); await click("[data-simopt='op']"); await fight("no-overpower"); await click("[data-simset='scene:pack']"); await fight("pack"); await click("[data-simopt='op']");
    await click("[data-import]"); await look("import", true, false); await E("document.querySelector('#paste').value = 'not a link'"); await click("#read"); await look("import-error", true, false); await click("#import [data-close]");
    await click("[data-about]"); await look("about", true, false); await click("#about [data-close]");
  }
  console.log("layout faults", faults, "| script errors", errs.length, [...new Set(errs)].slice(0, 8)); c.kill(); try { fs.rmSync(prof, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } catch (_) { /* Chrome is still closing: a left-over temp profile is not a page fault */ } process.exit(faults || errs.length ? 1 : 0);
})().catch(e => { console.log("FAIL", e); c.kill(); process.exit(2); });
