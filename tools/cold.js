// cold start: hold or fail data/items.json, press a tab early, check the page waits, opens that tab, and can try again. node tools/cold.js <chrome> <url>
const { spawn } = require("child_process"), http = require("http"), fs = require("fs"), os = require("os"), path = require("path"); const [, , CH, URL_] = process.argv;
const prof = fs.mkdtempSync(path.join(os.tmpdir(), "cold-")), PORT = 21000 + process.pid % 900, c = spawn(CH, ["--no-sandbox", "--headless", "--remote-debugging-port=" + PORT, "--user-data-dir=" + prof, "about:blank"], { stdio: "ignore" });
const wait = ms => new Promise(r => setTimeout(r, ms)), get = u => new Promise((r, j) => http.get(u, x => { let d = ""; x.on("data", a => d += a); x.on("end", () => r(JSON.parse(d))); }).on("error", j));
let bad = 0; const ok = (what, v) => { console.log((v ? "ok   " : "FAIL ") + what); if (!v) bad++; };
(async () => { let t; for (let i = 0; i < 40 && !t; i++) { await wait(250); try { t = (await get(`http://127.0.0.1:${PORT}/json`)).find(x => x.type === "page"); } catch (_) {} }
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r); let n = 0; const P = {}, held = [], errs = []; let mode = "hold";
  const S = (method, params = {}) => new Promise(r => { P[++n] = r; ws.send(JSON.stringify({ id: n, method, params })); });
  ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id) return P[d.id](d.result || d.error || {}); if (d.method === "Runtime.exceptionThrown") errs.push((d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text).slice(0, 200));
    if (d.method === "Fetch.requestPaused") { if (mode === "fail") S("Fetch.failRequest", { requestId: d.params.requestId, errorReason: "ConnectionRefused" }); else if (mode === "pass") S("Fetch.continueRequest", { requestId: d.params.requestId }); else held.push(d.params.requestId); } };
  const E = async js => (await S("Runtime.evaluate", { expression: js, returnByValue: true, awaitPromise: true })).result.value;
  await S("Runtime.enable"); await S("Page.enable"); await S("Network.enable"); await S("Network.setCacheDisabled", { cacheDisabled: true }); await S("Fetch.enable", { patterns: [{ urlPattern: "*data/items.json*" }] });
  for (const [w, h] of [[390, 664], [1440, 900]]) { await S("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: w < 500 });
    for (const tab of ["rotation", "gear", "fights", "quiz"]) {
      mode = "hold"; errs.length = 0; await S("Page.navigate", { url: "about:blank" }); await S("Page.navigate", { url: URL_ }); await wait(1500);
      ok(`${w} ${tab}: loading shown before the tap`, await E("!!document.querySelector('[role=status].load') && document.querySelector('[role=status].load').offsetWidth > 0"));
      await E(`document.querySelector(".tabsbar [data-tab='${tab}']").click(); document.querySelector('main').click(); 1`);
      ok(`${w} ${tab}: tapped tab is open and says loading`, await E(`!document.querySelector("[data-page='${tab}']").hidden && /Loading/.test(document.querySelector("[data-page='${tab}']").textContent) && document.querySelector(".tabsbar [data-tab='${tab}']").getAttribute('aria-selected') === 'true'`));
      mode = "pass"; while (held.length) await S("Fetch.continueRequest", { requestId: held.pop() }); await wait(2500);
      ok(`${w} ${tab}: after load the tab is drawn`, await E(`!document.querySelector("[data-page='${tab}']").hidden && !/Loading the sim and/.test(document.querySelector("main").textContent) && document.querySelector("[data-page='${tab}']").textContent.trim().length > 200`));
      ok(`${w} ${tab}: no script errors`, !errs.length); if (errs.length) console.log("   ", errs.join(" | "));
    }
    // the data does not come: a clear message, a retry, and the tab picked meanwhile survives the retry
    mode = "fail"; errs.length = 0; await S("Page.navigate", { url: "about:blank" }); await S("Page.navigate", { url: URL_ }); await wait(2000);
    ok(`${w} fail: message and Try again`, await E("/could not reach/.test(document.querySelector('main').textContent) && !!document.querySelector('[data-retry]')"));
    await E(`document.querySelector(".tabsbar [data-tab='fights']").click(); 1`); ok(`${w} fail: another tab shows the same message`, await E("!document.querySelector(\"[data-page='fights']\").hidden && !!document.querySelector(\"[data-page='fights'] [data-retry]\")"));
    mode = "pass"; await E("document.querySelector(\"[data-page='fights'] [data-retry]\").click(); 1"); await wait(2500);
    ok(`${w} fail: Try again loads the page on the tab you picked`, await E("!document.querySelector(\"[data-page='fights']\").hidden && !!document.querySelector('[data-boss]')"));
    ok(`${w} fail: no script errors`, !errs.length); if (errs.length) console.log("   ", errs.join(" | ")); }
  console.log(bad ? bad + " FAILED" : "all passed"); c.kill(); await wait(300); fs.rmSync(prof, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); process.exit(bad ? 1 : 0); })().catch(e => { console.log("CRASH", e); c.kill(); process.exit(2); });
