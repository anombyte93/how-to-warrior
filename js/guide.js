// Page wiring: loads the data, keeps the options in the URL hash, renders each section, reads an imported wowsims link.
(function () {
  "use strict";
  const R = window.GuideRender, C = window.GuideCustom, W = window.WowsimsLink;
  const STORE = "htw-import";
  let g, items, imp = null;
  const opt = { tier: "phase1", scen: "st", talents: "spear", rot: "st", raid: "Hyjal Summit" };
  let shared = "";   // the imported link's data part, kept in the URL as w= so a personalised view can be shared

  function readHash() {
    const h = new URLSearchParams(location.hash.slice(1));
    for (const k of Object.keys(opt)) if (h.get(k)) opt[k] = h.get(k);
    shared = h.get("w") || "";
  }
  function writeHash() {
    const h = new URLSearchParams(); for (const [k, v] of Object.entries(opt)) h.set(k, v);
    if (shared) h.set("w", shared);
    history.replaceState(null, "", "#" + h.toString());
  }
  const put = (sec, html) => { document.querySelector("[data-sec='" + sec + "']").innerHTML = html; };

  function render() {
    put("overview", R.overview(g)); put("talents", R.talents(g, opt.talents)); put("rotation", R.rotation(g, opt.rot));
    put("stats", R.stats(g)); put("gear", R.gear(g, items, opt.tier, opt.scen)); put("enchants", R.enchants(g));
    put("consumables", R.consumables(g)); put("fights", R.fights(g, items, opt.raid)); put("types", R.types(g, items));
    put("r14", R.r14(g)); put("method", R.method(g)); renderYours();
    if (window.$WowheadPower && window.$WowheadPower.refreshLinks) window.$WowheadPower.refreshLinks();
  }
  function renderYours() {
    const tierTabs = imp && imp.ok ? "<p class='muted'>Compare against:</p>" + tabsHtml("tier", R.TIERS, opt.tier) + tabsHtml("scen", R.SCENS, opt.scen) : "";
    put("yours", tierTabs + R.yourGear(imp, g, items, C, opt.tier, opt.scen));
  }
  function tabsHtml(group, opts, cur) {
    return "<div class='tabs'>" + opts.map(([k, l]) => "<button type='button' data-opt='" + group + "' data-val='" + k + "' aria-pressed='" +
      (k === cur) + "'>" + R.esc(l) + "</button>").join("") + "</div>";
  }

  document.addEventListener("click", async e => {
    const nav = e.target.closest(".toc a");   // scroll without replacing the hash, so options and an imported kit stay in the URL
    if (nav) { e.preventDefault(); const el = document.querySelector(nav.getAttribute("href")); if (el) el.scrollIntoView({ behavior: "smooth" }); return; }
    const b = e.target.closest("button[data-opt]");
    if (b) { opt[b.dataset.opt] = b.dataset.val; writeHash(); render(); return; }
    const t = e.target.closest("button[data-try]");
    if (t && imp && imp.ok && imp.settings) {
      const u = C.upgrades(imp.kit, g, items, opt.tier, opt.scen)[Number(t.dataset.try)];
      const kit = JSON.parse(JSON.stringify(imp.kit)); kit[u.slot] = [u.to, kit[u.slot][1]];
      t.disabled = true; window.open(await W.encodeWithKit(imp, kit), "_blank", "noopener"); t.disabled = false;
    } else if (t && imp && imp.json) {
      t.textContent = "Needs a Copy Link link, not JSON";
    }
  });

  async function readGear(text, remember) {
    const s = (text || "").trim();
    imp = s.startsWith("{") ? W.parseJsonExport(s) : await W.decodeLink(s);
    if (imp.ok && remember) try { localStorage.setItem(STORE, s); } catch (_) {}
    shared = imp.ok && !s.startsWith("{") && s.includes("#") ? s.slice(s.indexOf("#") + 1) : ""; writeHash();
    renderYours();
  }
  document.getElementById("read").addEventListener("click", () => readGear(document.getElementById("paste").value, true));
  document.getElementById("forget").addEventListener("click", () => {
    imp = null; shared = ""; writeHash(); document.getElementById("paste").value = ""; try { localStorage.removeItem(STORE); } catch (_) {} renderYours();
  });

  async function init() {
    readHash();
    [g, items] = await Promise.all([fetch("data/guide.json").then(r => r.json()), fetch("data/items.json").then(r => r.json())]);
    if (!g.fights.some(r => r.raid === opt.raid)) opt.raid = g.fights[0].raid;
    render();
    let saved = shared ? "https://wowsims.com/forever/warrior/dps/#" + shared : null;
    if (!saved) try { saved = localStorage.getItem(STORE); } catch (_) {}
    if (saved) { document.getElementById("paste").value = saved; await readGear(saved, false); }
  }
  init();
})();
