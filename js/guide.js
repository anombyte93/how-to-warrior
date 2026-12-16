// Page wiring: loads the data, keeps the options in the URL hash, renders each view, and handles the doll popover,
// the boss panel, the "what do I press?" widget, click-to-play videos and an imported wowsims link.
(function () {
  "use strict";
  const R = window.GuideRender, C = window.GuideCustom, W = window.WowsimsLink, U = window.GuideUI;
  const D = window.ViewDoll, T = window.ViewTalents, V = window.ViewRotation, F = window.ViewFights;
  const STORE = "htw-import";
  let g, items, imp = null, slot = null;
  const opt = { tier: "phase1", scen: "st", talents: "spec", rot: "st", raid: "Hyjal Summit", boss: "" };
  const press = { targets: 1, targetPct: 100, rage: 40, ready: { bloodthirst: true }, proc: {} };
  let shared = "";   // the imported link's data part, kept in the URL as w= so a personalised view can be shared

  function readHash() {
    const h = new URLSearchParams(location.hash.slice(1));
    for (const k of Object.keys(opt)) if (h.get(k)) opt[k] = h.get(k);
    shared = h.get("w") || "";
  }
  function writeHash() {
    const h = new URLSearchParams(); for (const [k, v] of Object.entries(opt)) if (v) h.set(k, v);
    if (shared) h.set("w", shared);
    history.replaceState(null, "", "#" + h.toString());
  }
  const $ = sel => document.querySelector(sel);
  const put = (sec, html) => { const el = $("[data-sec='" + sec + "']"); if (el) el.innerHTML = html; };
  const refreshTips = () => { if (window.$WowheadPower && window.$WowheadPower.refreshLinks) window.$WowheadPower.refreshLinks(); };

  function renderGear() {
    put("gear-tabs", U.tabs("tier", R.TIERS, opt.tier) + U.tabs("scen", R.SCENS, opt.scen));
    put("doll", D.render(g, items, opt.tier, opt.scen, imp));
    put("pop", slot ? D.popover(g, items, opt.tier, opt.scen, imp, slot) : "");
    document.querySelectorAll("[data-slot]").forEach(b => b.setAttribute("aria-expanded", String(b.dataset.slot === slot)));
    put("yours", imp && !imp.ok ? R.yourGear(imp, g, items, C, opt.tier, opt.scen)
      : imp ? "<details class='more'><summary>Your upgrade list</summary>" + R.yourGear(imp, g, items, C, opt.tier, opt.scen) + "</details>" : "");
    put("tables", R.gear(g, items, opt.tier, opt.scen) + "<h3>Enchants</h3>" + R.enchants(g));
  }
  function renderFights() {
    put("fights", F.tiles(g, opt.raid)); put("boss", opt.boss ? F.detail(g, items, opt.boss) : "");
    document.querySelectorAll("[data-boss]").forEach(b => b.setAttribute("aria-expanded", String(b.dataset.boss === opt.boss)));
  }
  function render() {
    put("overview", R.overview(g)); renderGear();
    put("talents", T.render(g, opt.talents)); put("rotation", V.render(g, opt.rot, press)); renderFights();
    put("types", F.typeChips(g, items)); put("consumables", R.consumables(g)); put("r14", R.r14(g)); put("method", R.method(g));
    refreshTips();
  }

  // a re-render replaces the clicked button; put keyboard focus back on its replacement
  const refocus = sel => { const el = sel && $(sel); if (el) el.focus({ preventScroll: true }); };
  const q = v => (window.CSS && CSS.escape) ? CSS.escape(v) : String(v).replace(/["'\\\]\[]/g, "\\$&");
  document.addEventListener("click", async e => {
    const nav = e.target.closest(".navtiles a");   // scroll without replacing the hash: options and an imported kit stay in the URL
    if (nav) { e.preventDefault(); const el = $(nav.getAttribute("href")); if (el) el.scrollIntoView({ behavior: "smooth" }); return; }
    const y = e.target.closest("button.yt[data-yt]");
    if (y) { const src = U.embed(y.dataset.yt, y.dataset.start); if (!src) return;
      const f = document.createElement("iframe"); f.className = "ytf"; f.src = src; f.title = y.getAttribute("aria-label") || "video";
      f.allow = "autoplay; encrypted-media; picture-in-picture"; f.allowFullscreen = true; f.referrerPolicy = "strict-origin-when-cross-origin";
      y.replaceWith(f); f.focus(); return; }
    const b = e.target.closest("button[data-opt]");
    if (b) { opt[b.dataset.opt] = b.dataset.val; if (b.dataset.opt === "raid") opt.boss = "";
      writeHash(); if (["tier", "scen"].includes(b.dataset.opt)) renderGear(); else if (b.dataset.opt === "raid") renderFights();
      else if (b.dataset.opt === "talents") put("talents", T.render(g, opt.talents)); else if (b.dataset.opt === "rot") put("rotation", V.render(g, opt.rot, press));
      refreshTips(); refocus("button[data-opt='" + q(b.dataset.opt) + "'][data-val='" + q(b.dataset.val) + "']"); return; }
    const s = e.target.closest("button[data-slot]");
    if (s) { const was = s.dataset.slot; slot = slot === was ? null : was; renderGear(); refreshTips(); refocus("[data-slot='" + q(was) + "']");
      if (slot) { const p = $(".pop"); if (p && window.innerWidth < 900) p.scrollIntoView({ behavior: "smooth", block: "nearest" }); }
      return; }
    if (e.target.closest("[data-close]")) { const back = slot; slot = null; renderGear(); const f = $("[data-slot='" + back + "']"); if (f) f.focus(); return; }
    const k = e.target.closest("button[data-boss]");
    if (k) { const was = k.dataset.boss; opt.boss = opt.boss === was ? "" : was; writeHash(); renderFights(); refreshTips(); refocus("[data-boss='" + q(was) + "']");
      const d = $(".bd"); if (d) d.scrollIntoView({ behavior: "smooth", block: "nearest" }); return; }
    const t = e.target.closest("button[data-try]");
    if (t && imp && imp.ok && imp.settings) {
      const u = C.upgrades(imp.kit, g, items, opt.tier, opt.scen)[Number(t.dataset.try)];
      if (!u) return;
      const kit = JSON.parse(JSON.stringify(imp.kit)); kit[u.slot] = [u.to, (kit[u.slot] || [0, 0])[1]];
      t.disabled = true; window.open(await W.encodeWithKit(imp, kit), "_blank", "noopener"); t.disabled = false;
    } else if (t && imp && imp.json) t.textContent = "Needs a Copy Link link, not JSON";
  });

  document.addEventListener("keydown", e => {
    if (e.key !== "Escape") return;
    if (slot) { const back = slot; slot = null; renderGear(); const f = $("[data-slot='" + back + "']"); if (f) f.focus(); return; }
    if (opt.boss) { const back = opt.boss; opt.boss = ""; writeHash(); renderFights(); const f = $("[data-boss='" + q(back) + "']"); if (f) f.focus(); }
  });

  document.addEventListener("input", e => {
    const el = e.target.closest("[data-press]"); if (!el) return;
    const k = el.dataset.press;
    if (k === "rage") press.rage = Number(el.value); else if (k === "pct") press.targetPct = Number(el.value);
    else if (k === "targets") press.targets = Number(el.value);
    else if (k === "overpower") press.proc.overpower = el.checked; else press.ready[k] = el.checked;
    const out = el.closest("label") && el.closest("label").querySelector("output");
    if (out) out.textContent = k === "pct" ? el.value + "%" : el.value;
    const a = $(".answer"); if (a) a.outerHTML = V.answer(g, press.targets >= 2 ? "mt" : opt.rot, press);
  });

  async function readGear(text, remember) {
    const s = (text || "").trim();
    imp = s.startsWith("{") ? W.parseJsonExport(s) : await W.decodeLink(s);
    if (imp.ok && remember) try { localStorage.setItem(STORE, s); } catch (_) {}
    shared = imp.ok && !s.startsWith("{") && s.includes("#") ? s.slice(s.indexOf("#") + 1) : ""; writeHash();
    renderGear(); refreshTips();
  }
  $("#read").addEventListener("click", () => readGear($("#paste").value, true));
  $("#paste").addEventListener("keydown", e => { if (e.key === "Enter") readGear($("#paste").value, true); });
  $("#forget").addEventListener("click", () => {
    imp = null; shared = ""; writeHash(); $("#paste").value = ""; try { localStorage.removeItem(STORE); } catch (_) {} renderGear();
  });

  async function init() {
    readHash();
    [g, items] = await Promise.all([fetch("data/guide.json").then(r => r.json()), fetch("data/items.json").then(r => r.json())]);
    if (!g.fights.some(r => r.raid === opt.raid)) opt.raid = g.fights[0].raid;
    render();
    let saved = shared ? "https://wowsims.com/forever/warrior/dps/#" + shared : null;
    if (!saved) try { saved = localStorage.getItem(STORE); } catch (_) {}
    if (saved) { $("#paste").value = saved; await readGear(saved, false); }
  }
  init();
})();
