// Page wiring: one worn kit shared by every tab. Presets, rankings and boss kits put a kit on; the picker swaps one slot;
// the sidebar follows. Tab, fight, preset and swaps live in the URL, so any view can be shared.
(function () {
  "use strict";
  const C = window.GuideCustom, W = window.WowsimsLink, U = window.GuideUI, M = window.GuideModel, G = window.ViewGear, K = window.ViewRank,
    T = window.ViewTalents, V = window.ViewRotation, F = window.ViewFights, D = window.ViewGuide, X = window.ViewSim, Y = window.ViewWalk, C2 = window.SimCore;
  const STORE = "htw-import", PAGES = ["overview", "talents", "rotation", "sim", "stats", "gear", "settings", "races", "fights", "tips"];
  let g, items, study, walk, simData = null, imp = null, kit = null, slot = null;
  const opt = { tab: "overview", p: "phase1", scen: "st", pool: "raid", talents: "spec", rot: "st", raid: "Hyjal Summit", boss: "", k: "", w: "" };
  const ui = { tab: "item", q: "", shut: window.matchMedia("(max-width: 860px)").matches ? { attr: true, phys: true, def: true, sets: true, buy: true } : {}, hide: { raid: false, pvp: true, exalted: true, unseen: false } };
  const press = { stance: "zerk", rend: true, targets: 1, targetPct: 100, rage: 40, ready: { bloodthirst: true }, proc: {} };
  const walkSt = { i: 0, level: 4, guess: false, shown: false };
  const simOpt = Object.assign({}, C2.DEFAULTS), simSt = { res: null, base: null, busy: false };
  const $ = s => document.querySelector(s), put = (sec, html) => { $("[data-sec='" + sec + "']").innerHTML = html; };
  // what a tooltip adds from the kit on screen: the enchant on it, and how much of its set is worn
  function tipInfo(p) {
    const it = p.kind === "item" ? items[String(p.id)] || {} : {}, sid = p.kind === "set" ? p.id : it.set, worn = M.SLOTS.map(s => items[String(M.id(kit, s))]).filter(x => x && sid && String(x.set) === String(sid)).map(x => x.n);
    return { set: sid ? { count: worn.length, worn } : null };
  }
  const q = v => CSS.escape(String(v)), refocus = s => { const el = $(s); if (el) el.focus({ preventScroll: true }); };

  // a pre-raid list opens without raid pieces, and without crafts nobody has listed
  const hideFor = gr => { ui.hide.raid = !!POOL[gr]; ui.hide.unseen = gr === "Pre-raid"; };
  const POOL = { "Pre-raid": "pre", "Not on AH yet": "soon" };
  const preset = () => opt.p === "mine" && imp ? { key: "mine", group: "Yours", label: "My gear", kits: { st: mineKit("st"), mt: mineKit("mt") } } : M.preset(g, opt.p);
  function mineKit(sc) { const b = M.preset(g, "phase1"), e = M.estimate(g, b, sc, imp.kit, items); return { kit: imp.kit, dps: e.dps }; }
  const base = () => M.kitOf(preset(), opt.scen).kit;
  function save() {
    opt.k = M.same(kit, base()) ? "" : M.pack(kit);
    const h = new URLSearchParams(); for (const [k, v] of Object.entries(opt)) if (v) h.set(k, v);
    history.replaceState(null, "", "#" + h);
  }
  function drawKit() {
    const p = preset(), dirty = !M.same(kit, base());
    put("side", G.side(g, items, p, opt.scen, kit)); put("cols", G.columns(g, items, kit, base())); put("mid", G.mid(g, items, p, opt.scen, kit, dirty, ui.shut));
    put("presets", G.presets(g, opt.p, !!imp)); put("rank", K.render(g, items, opt.pool, opt.scen, kit, p)); drawSim(); save();
  }
  // the simulator: the kit on screen, the talents on screen, one change at a time
  function drawSim() { const p = preset(); put("sim", X.render(g, simOpt, simSt, M.same(kit, base()) ? p.label : "your swaps", p.group === "Tank")); }
  function drawOut() { const el = $("[data-sec='simout']"); if (el) el.innerHTML = X.result(g, simSt); }
  async function runSim() {
    if (simSt.busy) return;
    const worn = M.copy(kit), p = preset(), o = Object.assign({}, simOpt), t = g.talents.find(x => x.key === (opt.talents === "ibr" ? "ibr" : "spear"));
    Object.assign(simSt, { busy: true, done: 0, load: null, error: "" }); drawSim(); refocus("[data-simrun]");
    try {
      if (!simData) simData = await fetch("data/sim.json").then(r => { if (!r.ok) throw new Error("The sim did not download. Try again."); return r.json(); });
      const r = await window.SimRun.run(C2.request(simData, worn, o, t && t.string), Number(o.n), m => { Object.assign(simSt, m); drawOut(); });
      const name = M.same(worn, M.kitOf(p, opt.scen).kit) ? p.label : "your swaps"; Object.assign(r, { label: name + ", " + X.label(o) + (opt.talents === "ibr" ? ", old talents" : ""), scene: o.scene, secs: Number(o.secs) });
      simSt.res = r; if (!simSt.base || simSt.base.scene !== r.scene || simSt.base.secs !== r.secs) simSt.base = r;
    } catch (e) { simSt.error = e.message || "The sim stopped. Try again."; }
    simSt.busy = false; drawSim(); refocus("[data-simrun]");
  }
  const rotation = () => D.learn(g, study, opt.rot) + "<div data-sec='walk'>" + Y.render(g, walk, opt.rot, walkSt) + "</div>";
  const drawWalk = () => put("walk", Y.render(g, walk, opt.rot, walkSt));
  function drawRotation() { put("rotation", V.render(g, opt.rot, press, rotation()) + D.mistakes(study, opt.rot) + D.versus(study)); }
  function drawFights() { put("fights", F.tiles(g, opt.raid, opt.boss)); put("boss", opt.boss ? F.detail(g, items, opt.boss) : ""); }
  function drawTab() {
    if (!PAGES.includes(opt.tab)) opt.tab = "overview";
    document.querySelectorAll(".tabsbar [data-tab]").forEach(b => b.setAttribute("aria-selected", String(b.dataset.tab === opt.tab)));
  }
  // one page: a tab jumps to its part, and the bar follows the scroll
  const part = k => $("[data-page='" + k + "']");
  function jump(k, smooth) { opt.tab = k; drawTab(); save(); if (k === "overview") window.scrollTo({ top: 0, behavior: smooth ? "smooth" : "auto" }); else part(k).scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "start" }); }
  function spy() {
    const end = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
    const k = end ? PAGES[PAGES.length - 1] : PAGES.filter(x => part(x).getBoundingClientRect().top <= 140).pop() || "overview"; if (k !== opt.tab) { opt.tab = k; drawTab(); save(); }
  }
  function drawAll() {
    drawTab(); drawKit(); drawFights(); drawRotation(); put("talents", T.render(g, opt.talents));
    put("cons", D.worth(g, study) + F.typeChips(g, items));
    put("overview", D.overview(g, study)); put("stats", D.stats(g, study)); put("races", D.races(study)); put("tips", D.tips(g, study));
  }
  const wear = k => { kit = M.copy(k); drawKit(); };
  function openPicker(s) { slot = s; ui.q = ""; ui.tab = "item"; drawPicker(); if (!$("#picker").open) $("#picker").showModal(); }
  function drawPicker() { $("#picker").innerHTML = G.picker(g, items, opt.scen, slot, kit, ui, opt.p); }
  const close = () => { document.querySelectorAll("dialog[open]").forEach(d => d.close()); };

  async function simulate() {
    const tank = preset().group === "Tank", link = tank ? g.base_link_tank : g.base_link;
    const tab = window.open("", "_blank");            // opened on the click itself, so it is not blocked as a pop-up
    const dec = imp && imp.settings && !tank ? imp : await W.decodeLink(link);
    const url = dec.ok ? await W.encodeWithKit(dec, kit) : "https://wowsims.com/forever/warrior/dps/";
    if (tab) { tab.opener = null; tab.location.href = url; } else location.href = url;
  }
  document.addEventListener("toggle", e => { const k = e.target.dataset && e.target.dataset.grp; if (k) ui.shut[k] = !e.target.open; }, true);
  document.addEventListener("click", e => {
    const at = s => e.target.closest(s); let b;
    if (e.target.tagName === "DIALOG") return close();   // a click on the backdrop
    if (at("[data-close]")) return close();
    if ((b = at("button.yt[data-yt]"))) { const src = U.embed(b.dataset.yt, b.dataset.start); if (!src) return;
      const f = document.createElement("iframe"); f.className = "ytf"; f.src = src; f.title = b.getAttribute("aria-label") || "video";
      f.allow = "autoplay; encrypted-media; picture-in-picture"; f.allowFullscreen = true; f.referrerPolicy = "strict-origin-when-cross-origin"; b.replaceWith(f); f.focus(); return; }
    if ((b = at("[data-tab]"))) { jump(b.dataset.tab, true); return; }
    if ((b = at("[data-slot]"))) return openPicker(b.dataset.slot);
    if ((b = at("[data-item]"))) { const s = slot; kit[s] = [Number(b.dataset.item), (kit[s] || [0, 0])[1]]; close(); wear(kit); refocus("[data-slot='" + s + "']"); return; }
    if ((b = at("[data-ench]"))) { const s = slot; kit[s] = [M.id(kit, s), Number(b.dataset.ench)]; close(); wear(kit); refocus("[data-slot='" + s + "']"); return; }
    if ((b = at("[data-ptab]"))) { ui.tab = b.dataset.ptab; drawPicker(); refocus("[data-ptab='" + ui.tab + "']"); return; }
    if ((b = at("[data-hide]"))) { const k = b.dataset.hide; ui.hide[k] = !ui.hide[k]; drawPicker(); refocus("[data-hide='" + k + "']"); return; }
    if ((b = at("[data-preset]"))) { opt.p = b.dataset.preset; const gr = preset().group; if (gr === "Tank") opt.scen = "st"; else { opt.pool = POOL[gr] || "raid"; hideFor(gr); } wear(base()); refocus("[data-preset='" + q(opt.p) + "']"); return; }
    if ((b = at("[data-swap]"))) { const [s, i] = b.dataset.swap.split(":"); kit[s] = [Number(i), (kit[s] || [0, 0])[1]]; wear(kit); return; }
    if (at("[data-reset]")) { wear(base()); return; }
    if (at("[data-sim]")) { simulate(); return; }
    if (at("[data-simrun]")) { runSim(); return; }
    if (at("[data-simbase]")) { simSt.base = simSt.res; drawOut(); return; }
    if ((b = at("[data-simset]"))) { const [k, v] = b.dataset.simset.split(":"); simOpt[k] = v; drawSim(); refocus("[data-simset='" + q(b.dataset.simset) + "']"); return; }
    if ((b = at("[data-copy]"))) { navigator.clipboard.writeText(D.MACRO).then(() => { b.textContent = "Copied"; }, () => { b.textContent = "Select the text and copy it"; }); return; }
    if ((b = at("[data-rank]"))) { const r = K.rows(g, opt.pool, opt.scen)[Number(b.dataset.rank)]; if (!r) return;
      opt.p = { pre: "pre_crafted", soon: "pre_unseen" }[opt.pool] || "phase1"; wear(r.kit); refocus("[data-rank='" + q(b.dataset.rank) + "']"); return; }
    if ((b = at("[data-wear]"))) { const x = F.find(g, b.dataset.wear); if (x) { opt.p = "phase1"; opt.pool = "raid"; wear(x.kit); jump("gear", true); } return; }
    if ((b = at("[data-boss]"))) { const was = b.dataset.boss; opt.boss = opt.boss === was ? "" : was; drawFights(); save(); refocus("[data-boss='" + q(was) + "']");
      if (opt.boss) $("[data-sec='boss']").scrollIntoView({ behavior: "smooth", block: "nearest" }); return; }
    if ((b = at("[data-walk]"))) { Object.assign(walkSt, Y.move(walk, opt.rot, walkSt, Number(b.dataset.walk))); drawWalk(); refocus("[data-walk='" + b.dataset.walk + "']"); return; }
    if ((b = at("[data-walkto]"))) { Object.assign(walkSt, { i: Number(b.dataset.walkto), shown: false }); drawWalk(); refocus("[data-walkto='" + walkSt.i + "']"); return; }
    if ((b = at("[data-walklevel]"))) { Object.assign(walkSt, { level: Number(b.dataset.walklevel), i: 0, shown: false }); drawWalk(); refocus("[data-walklevel='" + walkSt.level + "']"); return; }
    if ((b = at("[data-stance]"))) { press.stance = b.dataset.stance; drawRotation(); refocus("[data-stance='" + press.stance + "']"); return; }
    if ((b = at("[data-opt]"))) { const o = b.dataset.opt, v = b.dataset.val, swapped = !M.same(kit, base()); opt[o] = v;
      if (o === "scen") { if (!swapped) kit = M.copy(base()); drawKit(); } else if (o === "pool") drawKit(); else if (o === "raid") { opt.boss = ""; drawFights(); }
      else if (o === "talents") put("talents", T.render(g, v)); else if (o === "rot") { Object.assign(walkSt, { i: 0, shown: false }); drawRotation(); }
      save(); refocus("[data-opt='" + q(o) + "'][data-val='" + q(v) + "']"); return; }
    if (at("[data-import]")) { $("#import").showModal(); $("#paste").focus(); return; }
    if (at("[data-about]")) { $("#about").innerHTML = F.about(g); $("#about").showModal(); }
  });
  document.addEventListener("input", e => {
    if (e.target.matches("[data-q]")) { ui.q = e.target.value; $("#picker .opts").innerHTML = G.pickerList(g, items, opt.scen, slot, kit, ui, opt.p); return; }
    if (e.target.matches("[data-walkguess]")) { Object.assign(walkSt, { guess: e.target.checked, shown: false }); drawWalk(); refocus("[data-walkguess]"); return; }
    const so = e.target.closest("[data-simopt]");
    if (so) { const k = so.dataset.simopt; simOpt[k] = so.type === "checkbox" ? so.checked : /^(hs|cleave|secs|n)$/.test(k) ? Number(so.value) : so.value; if (k === "secs") so.closest("label").querySelector("output").textContent = U.mmss(so.value); return; }
    const el = e.target.closest("[data-press]"); if (!el) return; const k = el.dataset.press;
    if (k === "rage") press.rage = Number(el.value); else if (k === "pct") press.targetPct = Number(el.value); else if (k === "targets") press.targets = Number(el.value);
    else if (k === "overpower") press.proc.overpower = el.checked; else if (k === "rend") press.rend = el.checked; else press.ready[k] = el.checked;
    const out = el.closest("label") && el.closest("label").querySelector("output"); if (out) out.textContent = k === "pct" ? el.value + "%" : el.value;
    const a = $(".answer"); if (a) a.outerHTML = V.answer(g, opt.rot, press);
  });

  async function readGear(text, remember) {
    const s = (text || "").trim(), r = s.startsWith("{") ? W.parseJsonExport(s) : await W.decodeLink(s);
    $("#why").textContent = r.ok ? "" : r.why; if (!r.ok) return false;
    imp = r; opt.w = !s.startsWith("{") && s.includes("#") ? s.slice(s.indexOf("#") + 1) : "";
    if (remember) { try { localStorage.setItem(STORE, s); } catch (_) {} opt.p = "mine"; opt.tab = "gear"; kit = M.copy(imp.kit); close(); }
    return true;
  }
  $("#read").addEventListener("click", async () => { if (await readGear($("#paste").value, true)) drawAll(); });
  $("#paste").addEventListener("keydown", e => { if (e.key === "Enter") $("#read").click(); });
  $("#forget").addEventListener("click", () => { imp = null; opt.w = ""; if (opt.p === "mine") opt.p = "phase1"; $("#paste").value = ""; try { localStorage.removeItem(STORE); } catch (_) {} kit = M.copy(base()); close(); drawAll(); });

  window.GuideTip.start(tipInfo);
  async function init() {
    const h = new URLSearchParams(location.hash.slice(1)); for (const k of Object.keys(opt)) if (h.get(k)) opt[k] = h.get(k);
    [g, items, study, walk] = await Promise.all(["guide", "items", "study", "walk"].map(n => fetch("data/" + n + ".json").then(r => r.json())));
    if (!g.fights.some(r => r.raid === opt.raid)) opt.raid = g.fights[0].raid;
    if (!M.SCENS.some(s => s[0] === opt.scen)) opt.scen = "st";
    let saved = opt.w ? "https://wowsims.com/forever/warrior/dps/#" + opt.w : null; if (!saved) try { saved = localStorage.getItem(STORE); } catch (_) {}
    if (saved) { $("#paste").value = saved; await readGear(saved, false); }
    if (opt.p === "mine" && !imp || opt.p !== "mine" && !g.presets.some(p => p.key === opt.p)) opt.p = "phase1";
    kit = M.unpack(opt.k) || M.copy(base()); const first = opt.tab; hideFor(preset().group); drawAll(); if (first !== "overview" && PAGES.includes(first)) jump(first);
    window.addEventListener("scroll", () => { if (!spy.t) spy.t = setTimeout(() => { spy.t = 0; spy(); }, 120); }, { passive: true });
  }
  init();
})();
