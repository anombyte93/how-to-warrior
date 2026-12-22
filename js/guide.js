// Page wiring: one worn kit and one set of sim settings, shared by every tab. The left side runs our sim on them; each tab shows
// what a change would give. Numbers come from runs already in this page, else from data/bake.json, and only for exactly this kit and these settings.
(function () {
  "use strict";
  const H = window.Host, W = window.WowsimsLink, U = window.GuideUI, M = window.GuideModel, G = window.ViewGear, K = window.ViewRank, T = window.ViewTalents, V = window.ViewRotation, F = window.ViewFights, VS = window.ViewSetups,
    D = window.ViewGuide, X = window.ViewSim, Y = window.ViewWalk, C2 = window.SimCore, S = window.Setup, P = window.PlanRuns, Why = window.Why, N = window.ViewWhy, Q = window.Quiz, AQ = window.ArmsQuiz, Z = window.ViewQuiz, RW = window.RotationWords, C = window.Cond, VC = window.ViewCond, AR = window.ViewArms, Sp = window.GuideSpec, Fit = window.GuideFit, Lo = window.Loot, Rd = window.Ready, Au = window.AutoSim;
  const STORE = "htw-import", PAGES = ["gear", "settings", "talents", "rotation", "results", "stats", "fights", "quiz", "guide", "arms"];
  const OLD = { overview: "guide", sim: "gear", races: "guide", tips: "rotation" };             // tabs that moved, so old links still open
  const phone = window.matchMedia("(max-width: 860px)").matches;
  let ready = false, g, items, study, walk, quizData, danger, simData, refs, bake, strategy = {}, imp = null, kit = null, slot = null;
  const opt = { spec: "fury", tab: "gear", p: "phase1", scen: "st", scene: "", pool: "raid", talents: "spec", rot: "st", raid: "Hyjal Summit", boss: "", rb: "", pull: "intercept", quiz: "", s: "", k: "", w: "", night: "1", mob: "", area: "", cb: "" };   // night, mob, area: the Conditions bar; cb: the boss they were taken from
  const ui = { tab: "item", q: "", shut: phone ? { drawer: true, attr: true, phys: true, def: true, sets: true, buy: true, cond: true } : {}, hide: { raid: false, pvp: true, exalted: true, unseen: false, gone: true, notsim: true }, why: new Set(), surv: "", alive: null, danger: null, wq: "", wmore: false, twoq: "", twomore: false, twof: {} };
  const press = { stance: "zerk", rend: true, targets: 1, targetPct: 100, rage: 40, ready: { bloodthirst: true, reckless_swings: false }, proc: {} };
  const walkSt = { mode: "fight", i: 0, level: 4, guess: false, shown: false }, quizSt = { n: 20, kinds: [], qs: null };
  const simOpt = Object.assign({}, C2.DEFAULTS), simSt = { res: null, base: null, busy: false, log: [] };
  const store = new Map();                                                                      // every run made in this page: state|id -> { avg, se, n }
  const $ = s => H.one(s), put = (sec, html) => { const e = $("[data-sec='" + sec + "']"); if (e) e.innerHTML = html; };
  function tipInfo(p) {
    if (!ready) return { set: null };
    const it = p.kind === "item" ? items[String(p.id)] || {} : {}, sid = p.kind === "set" ? p.id : it.set, worn = M.SLOTS.map(s => items[String(M.id(kit, s))]).filter(x => x && sid && String(x.set) === String(sid)).map(x => x.n);
    return { set: sid ? { count: worn.length, worn } : null, src: p.kind === "item" ? Lo.all(g.loot, items, p.id) : [] };
  }
  const q = v => CSS.escape(String(v)), refocus = s => { const el = $(s); if (el) el.focus({ preventScroll: true }); };
  const hideFor = gr => { ui.hide.raid = !!POOL[gr]; ui.hide.nosrc = !!POOL[gr]; ui.hide.unseen = gr === "Pre-raid"; };
  const POOL = { "Pre-raid": "pre", "Not on AH yet": "soon" };
  // the spec picked at the top: Arms and Fury are played by the sim, Protection was simmed ahead of time (spec.js)
  const arms = () => opt.spec === "arms", fury = () => opt.spec === "fury", home = () => Sp.home(g, opt.spec), yours = () => (opt.p === "mine" || opt.p === "ready") && !!imp, pkey = () => yours() ? arms() ? "mine@arms" : "mine" : opt.p, mobKey = () => C.mobKey(cond.mob);
  const preset = () => opt.p === "ready" && imp ? { key: "ready", group: "Yours", label: "Ready now", kits: { st: { kit: readyKit("st"), dps: 0 }, mt: { kit: readyKit("mt"), dps: 0 } } } : opt.p === "mine" && imp ? { key: "mine", group: "Yours", label: "My gear", kits: { st: mineKit("st"), mt: mineKit("mt") } } : M.preset(g, opt.p);
  function mineKit(sc) { const b = M.preset(g, home()), e = M.estimate(g, b, sc, imp.kit, items, fitOf(arms() ? "mine@arms" : "mine", sc)); return { kit: imp.kit, dps: e.dps }; }
  // Ready now (ready.js): the best few kits from what you own, found once per import, spec, fight and enemy; the best simmed one is the kit
  const readies = new Map(), ownIds = () => imp ? Rd.ownedSet(imp) : null;
  function readyList(sc) { const k = [M.pack(imp.kit), (imp.ownedRows || []).length, opt.spec, sc, mobKey()].join("|"); if (!readies.has(k)) readies.set(k, Rd.kits(g, items, fitOf(arms() ? Sp.ARMS : "phase1", sc), imp, { arms: arms(), twoh: arms() ? AR.weaponRows(g, items, { scen: sc, mob: mobKey(), key: Sp.ARMS }).map(x => x.id) : [], never: new Set(Object.entries(marks()).filter(x => x[1] === "never").map(x => Number(x[0]))) })); return readies.get(k); }
  const readySims = sc => readyList(sc).map(x => got(skOf(x.kit), "base")), readyDone = sc => { return readySims(sc).every(Boolean); };
  function readyKit(sc) { const l = readyList(sc); if (!l.length) return imp.kit; const a = readySims(sc); if (sc !== opt.scen || !a.every(Boolean)) return l[0].kit; return l[a.reduce((b, x, i) => x.avg > a[b].avg ? i : b, 0)].kit; }
  // one set of fitted numbers per ready-made kit and fight: the data never changes after load, and a list asks for it once a row
  const fits = new Map(), fitOf = (k, sc) => { const c = k + "|" + sc; if (!fits.has(c)) fits.set(c, Fit.from(g, items, bake, k, sc)); return fits.get(c); };
  // the kit a ready-made choice stands for: the raid kit follows the Conditions bar when a sim made ahead of time has a kit for it (rec)
  // and data/bake.json has that kit's numbers for the fight on screen (auto). Without them it is offered, not worn, so the page keeps the numbers it has.
  const plain = () => M.kitOf(preset(), opt.scen).kit, raidKit = () => M.kitOf(M.preset(g, "phase1"), opt.scen).kit;
  const baked = k => { const s = sig(simOpt, null, [k]), i = bake.kits.indexOf(P.key(k)); return i >= 0 && !!U.own(bake.runs, i + "|" + simOpt.scene + "|base" + (s ? "|" + s : "")); };   // made for this fight, these settings and the bar's conditions
  function rec() { const n = C.now(g, cond, opt.scen); n.rec = n.state === "kit" ? C.apply(items, raidKit(), n.v) : null; n.auto = !!n.rec && baked(n.rec); return n; }
  // an Arms ready-made kit holds the two-hander its enemy asks for (view_arms.js, simmed ahead of time for every enemy type)
  const base = () => { if (arms() && !yours()) return AR.forEnemy(g, items, plain(), opt.scen, mobKey(), opt.p); const r = opt.p === "phase1" ? rec() : null; return r && r.auto ? r.rec : plain(); }, tank = () => preset().group === "Tank" || !Sp.sims(opt.spec), dirty = () => { const k = M.pack(kit); return !(opt.p === "ready" && imp && k === readyOn) && k !== M.pack(base()); };
  // put the picked kit on. Ready now may find a better one as its sims come in: while you have changed nothing it follows, a swap of yours stays
  let readyOn = "";
  const useBase = () => { kit = M.copy(base()); readyOn = opt.p === "ready" ? M.pack(kit) : ""; };
  function follow() { if (!ready || opt.p !== "ready" || !imp || dirty() || M.pack(kit) === M.pack(base())) return false; useBase(); simSt.stale = !!simSt.res; return true; }
  const who = () => (dirty() ? "your swaps on " : "") + preset().label;
  // ---- conditions: day or night, enemy type, area (cond.js). The enemy type is the sim's own "Enemy" too, so one list sets both.
  let cond = C.DEFAULT;
  function setCond(next) { const was = !kit || dirty(); cond = next; ui.cond = cond; simOpt.set = Object.assign({ cons: {}, buffs: {} }, simOpt.set, { mob: C.mobKey(cond.mob) }); if (S.isDefault(simOpt.set)) simOpt.set = null; if (!was) useBase(); }
  function pickBoss(k, night) { const c = C.ofBoss(g, k, night === undefined ? cond.night : night); if (!c) return false; setCond(c); opt.boss = k; opt.raid = C.boss(g, k).r.raid; return true; }
  const drawBars = () => H.all("[data-condbar]").forEach(x => { x.innerHTML = x.closest("section").dataset.page === opt.tab ? VC.bar(g, cond) : ""; });   // one bar, on the open tab
  function save() {
    if (!H.live()) return;   // another page of the site is open: its address is not ours to write
    Object.assign(opt, C.toOpt(cond)); opt.k = dirty() ? M.pack(kit) : ""; opt.scene = simOpt.scene === "one" ? "" : simOpt.scene; opt.s = X.toLink(simOpt);
    const h = new URLSearchParams(); for (const [k, v] of Object.entries(opt)) if (v) h.set(k, v);
    history.replaceState(null, "", "#" + h);
  }
  const jsonOf = n => fetch(H.data(n)).catch(() => { throw new Error("The page could not reach its data. Check your connection, then try again."); }).then(r => { if (!r.ok) throw new Error("This page did not load fully. Reload it."); return r.json(); });

  // ---- numbers: one answer per kit, fight, settings and change
  const spec = () => arms() ? "arms" : opt.talents === "ibr" ? "ibr" : "spear";   // the talents the runs are made with: the Arms build, or one of the two Fury ones
  // ks = the kits of the runs this names: the bar's time of day and area count only when one of them has an item that reads them (cond.js)
  function sig(o, skip, ks) {                                                                    // what differs from the defaults the baked numbers were made with
    const d = {}; for (const k of Object.keys(C2.DEFAULTS)) if (!["n", "scene", "set"].concat(skip || []).includes(k) && String(o[k]) !== String(C2.DEFAULTS[k])) d[k] = o[k];
    const s = o.set || {}; if (Object.keys(s.cons || {}).length) d.c = s.cons; if (Object.keys(s.buffs || {}).length) d.b = s.buffs; if (Object.keys(s.deb || {}).length) d.d = s.deb; if (s.mob && !(skip || []).includes("mob")) d.m = s.mob;
    const cs = (skip || []).includes("cond") ? "" : C.sig(items, cond, ks || [kit], o.scene); if (cs) d.cd = cs;
    if (spec() !== "spear") d.t = spec(); const tl = ownTal(); if (tl && tl !== specTal()) d.tl = tl; return Object.keys(d).length ? JSON.stringify(d) : "";
  }
  const stateKey = (k, scene, sg) => P.key(k) + "|" + scene + "|" + sg;
  function got(sk, id) {
    const a = store.get(sk + "|" + id); if (a) return a; const [pk, scene, ...sg] = sk.split("|"), s = sg.join("|");
    // bake.json: "kit|fight|run" is a run with our defaults; "kit|fight|run|<what differs>" is one made for other settings or conditions (the text sig() gives)
    const i = bake.kits.indexOf(pk), b = i < 0 ? null : U.own(bake.runs, i + "|" + scene + "|" + id + (s ? "|" + s : "")); return b ? { avg: b[0], se: b[1], n: bake.n } : null;
  }
  function diff(sk, id, from) { const a = got(sk, id), b = got(sk, from || "base"); return a && b ? { d: a.avg - b.avg, e: 2 * Math.hypot(a.se, b.se), n: Math.min(a.n, b.n) } : undefined; }
  const here = skip => stateKey(kit, simOpt.scene, sig(simOpt, skip));
  const specTal = () => { const t = arms() ? simData.arms : g.talents.find(x => x.key === spec()); return t && (t.string || t.talents); }, ownTal = () => yours() && Sp.ofTalents(imp.tal) === opt.spec ? imp.tal : "";
  const request = (k, o) => C2.request(simData, k, Object.assign({}, o, { spec: opt.spec }), ownTal() || specTal());   // an imported kit sims with its own talents when they are the picked spec's; Arms with the Arms rotation
  const addRuns = (a, b) => { if (!a) return b; const n = a.n + b.n; return { n, avg: (a.avg * a.n + b.avg * b.n) / n, se: Math.sqrt(a.se * a.se * a.n * a.n + b.se * b.se * b.n * b.n) / n }; };
  // run what is still missing; when nothing is missing, run as many again and add them. Answers are filed under the kit they were made with, so a change in the meantime cannot mix them up
  async function work(what, sets, n) {
    if (simSt.busy) return; await stopAuto(); if (simSt.busy) return; const all = sets.flatMap(({ sk, jobs }) => jobs.map(j => ({ sk, j, have: store.get(sk + "|" + j.id) }))), miss = all.filter(x => !(x.have && x.have.n >= n)), todo = miss.length ? miss : all, from = miss.length ? 0 : Math.max(...all.map(x => x.have.n));
    Object.assign(simSt, { busy: true, many: true, done: 0, load: null, error: "", what }); busyButtons(); keep(drawSide); showInline(trigger); trigger = null;
    try { const rs = await window.SimRun.many(todo.map(x => request(x.j.kit, x.j.opt)), n, m => { Object.assign(simSt, m); drawOut(); }, from); rs.forEach((r, i) => { const k = todo[i].sk + "|" + todo[i].j.id; store.set(k, addRuns(miss.length ? null : todo[i].have, { avg: r.avg, se: r.se, n: r.n })); }); }
    catch (e) { if (!e.stopped) simSt.error = e.message || "The sim stopped. Try again."; }
    simSt.busy = simSt.many = false; if (inline) inline.remove(); inline = null; refresh(); busyButtons();
  }
  // progress beside the button you pressed, so it is in view on a phone, where the side panel is far above
  let inline = null, trigger = null;
  function showInline(btn) { if (inline) inline.remove(); inline = null; if (!btn || !btn.isConnected || !btn.closest("main")) return; inline = document.createElement("span"); inline.className = "inl"; inline.setAttribute("role", "status"); btn.after(inline); drawInline(); inline.scrollIntoView({ block: "nearest" }); }
  function drawInline() { if (!inline || !inline.isConnected) return; const l = simSt.load != null && simSt.load < 1 && !simSt.done, p = Math.round(100 * (l ? simSt.load : simSt.done || 0));
    inline.innerHTML = simSt.busy ? U.esc(l ? "Getting the sim" : simSt.what || "Fighting") + " <b>" + p + "%</b><span class='rb'><i style='width:" + p + "%'></i></span><button type='button' class='lnk' data-simstop>Stop</button>" : ""; }
  const busyButtons = () => H.all("main [data-gains], main [data-weights], main [data-simboss], main [data-types], main [data-whyrun], main [data-simrun]").forEach(b => { b.disabled = simSt.busy; });
  // redraw without losing your place: the same thing has focus afterwards, and what was open stays open
  function keep(draw) {
    const a = H.active(), d = a && !H.idle() ? Object.entries(a.dataset || {})[0] : null, at = d && "[data-" + d[0].replace(/[A-Z]/g, c => "-" + c.toLowerCase()) + "='" + q(d[1]) + "']", side = a && a.closest && a.closest(".side"), name = x => x.querySelector("summary").textContent;
    const open = new Set([...H.all("main details[open]")].filter(x => x.querySelector("summary")).map(name)); draw();
    H.all("main details:not([open]):not([data-whyd])").forEach(x => { if (x.querySelector("summary") && open.has(name(x))) x.open = true; });
    if (at && H.active() !== a) refocus((side ? ".side " : "main ") + at);
  }
  const withBase = (k, o, jobs) => [{ id: "base", kit: k, opt: o }].concat(jobs), O = x => Object.assign({}, simOpt, { night: cond.night, area: cond.area, spec: opt.spec }, x);   // every run fights under the bar's conditions, as the picked spec

  // ---- drawing
  function gains() { const sk = here(), o = {}; for (const r of P.gains(kit, O())) { const v = diff(sk, r.id); if (v) o[r.id] = v; } if (Object.keys(o).length) o.note = "The number is DPS on " + U.esc(who()) + ": what it adds now, or what switching to it would change."; return o; }
  const FIGHT = { one: "one boss", two: "2 enemies", pack: "5-enemy pack", adds: "boss + adds" };
  // the conditions' own sim for the raid kit, when it is the fight and settings on screen (one boss or boss + adds, our defaults); a boss's number is on its own fight, so it stays on its page
  function condDps() { if (tank() || opt.p !== "phase1" || cond.boss || simOpt.scene !== (opt.scen === "mt" ? "adds" : "one") || sig(simOpt, ["mob", "cond"])) return 0; const r = rec(); return r.rec && M.pack(kit) === M.pack(r.rec) ? r.v.dps : 0; }
  function now() { const a = v => v ? v.avg : 0, gr = got(here(), "base"), own = a(gr), cd = own ? 0 : condDps(); return G.now(g, items, worn(), opt.scen, kit, dirty(), { fit: ui.fit, hold: ui.held && ui.held.all, known: own || cd, quick: gr && gr.n < 3000 ? 2 * gr.se : 0, auto: auto || autoWant() === "run" ? "run" : "", base: a(got(stateKey(base(), simOpt.scene, sig(simOpt, null, [base()])), "base")), fight: FIGHT[simOpt.scene] + (cd ? cond.night ? ", at night" : ", by day" : "") }) + (opt.p === "mine" && imp ? "<p class='muted'>" + U.esc(imp.said) + "</p>" + (imp.owned && imp.owned.length ? "<button type='button' class='ghost' data-preset='ready'>Best kit from what I own</button>" : "") : ""); }
  // The kit the side number counts swaps from: base(), which by the Conditions bar may be the conditions' kit and not the preset's
  // plain one (19 Dec: counted from the plain kit, the night pieces themselves were charged as swaps: -20.2 for a -6.7 wrist).
  const worn = () => { const p = preset(), b = base(); if (tank() || M.pack(b) === M.pack(plain())) return p; return Object.assign({}, p, { kits: Object.assign({}, p.kits, { [opt.scen]: Object.assign({}, M.kitOf(p, opt.scen), { kit: b }) }) }); };
  // The conditions' set-up: every slot of the kit they recommend that holds one of their pieces (cond_kits "steps": the items worn
  // together, also one the plain kit wears already, like the night set's cloak) or differs from the plain kit. A swap there cannot
  // be estimated, and the slot's list was measured without the set-up, whatever is worn in it now. A kit that only has the two
  // trinkets or rings in each other's slots is the plain kit: nothing is held.
  Object.defineProperty(ui, "held", { get: () => { if (!ready || tank() || opt.p !== "phase1") return null; const r = rec(), pl = plain(); if (!r.auto || P.key(r.rec) === P.key(pl)) return null;
    const ids = new Set(((r.v && r.v.steps) || []).flatMap(st => st[0])), all = {}, names = [];
    for (const s of M.SLOTS) { const i = M.id(r.rec, s), tw = M.TWIN[s]; if (i && (ids.has(i) || i !== M.id(pl, s) && !(tw && i === M.id(pl, tw)))) { all[s] = true; names.push((items[String(i)] || {}).n || "a piece"); } }
    return names.length ? { all, slots: all, note: names.length > 1 ? names.slice(0, -1).join(", ") + " and " + names[names.length - 1] : names[0] } : null; } });
  // exact numbers for a slot's list: the shown items simmed on the kit worn now, filed under this kit, fight and settings like every run
  const SLOTSIM = "Simming this slot on your gear", drawOpts = () => { if ($("#picker").open && ui.tab !== "ench") $("#picker .opts").innerHTML = G.pickerList(g, items, opt.scen, slot, kit, ui, pkey()); };
  // Filed under the kit worn, the fight, the settings and the conditions as every kit of the run reads them (a set piece or a night
  // item in the list reads the bar where the worn kit may not), so a change of day, place or enemy never shows another's answers.
  const slotSk = (s, ids) => stateKey(kit, simOpt.scene, sig(simOpt, null, [kit].concat(P.slot(kit, s, ids, {}, items).map(j => j.kit))));
  ui.exactFor = s => { const r = ui.simmed; if (!ready || tank() || !r || r.from !== M.pack(kit) || !r.ids[s]) return null; const sk = slotSk(s, r.ids[s]); return i => diff(sk, "i:" + s + ":" + i); };
  Object.defineProperty(ui, "slotsim", { get: () => !ready || tank() || !Sp.sims(opt.spec) ? null : { busy: !!simSt.busy, mine: simSt.what === SLOTSIM, pct: Math.round(100 * (simSt.done || 0)) } });
  // Best kit from here: the search is instant (fit.js); its finalists and the kit worn are then simmed, each filed under its own kit
  const FINDW = "Simming the best kits", skOf = k => stateKey(k, simOpt.scene, sig(simOpt, null, [k])); ui.never = new Set();
  const findKey = () => M.pack(kit) + "|" + opt.scen + "|" + pkey();   // a found list belongs to the kit worn, the fight and the kit its numbers come from
  const findHide = () => Object.assign({}, ui.hide, { notsim: true, gone: true, nosrc: true, unseen: preset().group !== "Not on AH yet" });   // a kit never counts on a piece nobody has seen or sourced
  function findState() {
    const f = ui.fit; if (!f || !Sp.sims(opt.spec)) return null; const r = ui.find && ui.find.from === findKey() ? ui.find : null, b = got(skOf(kit), "base"), own0 = f.total(kit);
    const rows = r && r.kits.map((k, n) => { const a = got(skOf(k.kit), "base"); return { n, moves: Fit.moves(kit, k.kit), est: Math.round((k.est - own0) * 10) / 10, sim: a && b ? { d: a.avg - b.avg, e: 2 * Math.hypot(a.se, b.se) } : null }; });
    if (rows) { const all = rows.every(x => x.sim); rows.sort((x, y) => all ? y.sim.d - x.sim.d : y.est - x.est); }
    const hd = findHide(), always = k => ["notsim", "gone", "nosrc"].includes(k) || (k === "unseen" && preset().group !== "Not on AH yet");   // what findHide() keeps out whatever the list filters say
    const hidden = M.KIND.filter(([k]) => hd[k] && !always(k)).map(x => x[1]), forced = M.KIND.filter(([k]) => hd[k] && always(k)).map(x => x[1]);
    return { rows, hidden, forced, never: [...ui.never], canOwn: !!(imp && imp.owned && imp.owned.length), own: !!ui.findOwn, busy: !!simSt.busy, mine: simSt.what === FINDW, pct: Math.round(100 * (simSt.done || 0)) };
  }
  const drawFind = () => put("find", G.finder(items, findState()));
  function find() {
    const f = ui.fit; if (!f || simSt.busy) return; const hide = findHide();
    const owned = ui.findOwn && imp && imp.owned ? new Set(imp.owned.map(Number).concat(M.SLOTS.map(s => M.id(kit, s)))) : null;
    const kits = Fit.best(f, items, kit, Fit.pool(g, items, f, hide, ui.never, owned), 6, ui.never), seen = new Set(); ui.find = { from: findKey(), kits }; drawFind();
    const sets = [kit].concat(kits.map(k => k.kit)).filter(k => { const sk = skOf(k); return !seen.has(sk) && seen.add(sk); }).map(k => ({ sk: skOf(k), jobs: [{ id: "base", kit: k, opt: O() }] }));
    return work(FINDW, sets, 3000).then(drawFind);
  }
  // the numbers for the kit worn now (fit.js): read by the item lists and the side estimate each time they draw
  Object.defineProperty(ui, "fit", { get: () => ready && bake && !tank() ? fitOf(pkey(), opt.scen) : null });
  // ---- a number by itself (autosim.js): a moment after the last change, for choices nobody simmed ahead of time. It never holds the Simulate button:
  // a run you ask for stops it. Its answer is filed under the kit, fight and conditions it was made with, so a change meanwhile cannot mix them up.
  let auto = null, autoT = 0, autoOff = false;
  const autoWant = () => Au.want({ known: !ready || (opt.p === "ready" && imp ? readyDone(opt.scen) : true) && (!!got(here(), "base") || !!condDps()), busy: simSt.busy, tank: tank(), phone, failed: autoOff, hidden: !!document.hidden || !H.live(),
    saveData: !!(navigator.connection && navigator.connection.saveData), engine: !!(window.SimRun && window.SimRun.ready && window.SimRun.ready()), can: typeof Worker !== "undefined" && typeof WebAssembly !== "undefined" });
  const stopAuto = async () => { clearTimeout(autoT); if (auto) { window.SimRun.stop(); await auto; } };
  function autoSim() { clearTimeout(autoT); if (!ready || auto || autoWant() !== "run") return; autoT = setTimeout(goAuto, Au.WAIT); }
  function goAuto() {
    if (auto || autoWant() !== "run") return; const ks = opt.p === "ready" && imp && !readyDone(opt.scen) ? readyList(opt.scen).map(x => x.kit) : [], todo = [], seen = new Set();
    for (const k of [...ks, kit]) { const sk = skOf(k); if (!seen.has(sk) && !got(sk, "base")) { seen.add(sk); todo.push([sk, request(k, O())]); } }
    if (!todo.length) return;
    auto = window.SimRun.many(todo.map(x => x[1]), Au.FIGHTS, () => {}).then(rs => { rs.forEach((x, n) => { if (!got(todo[n][0], "base")) store.set(todo[n][0] + "|base", { avg: x.avg, se: x.se, n: x.n }); }); }, e => { if (!e || !e.stopped) autoOff = true; })
      .then(() => { auto = null; if (!simSt.busy) refresh(); });
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden) autoSim(); }); window.addEventListener("guide-shown", autoSim);   // the site it is mounted in says when you are back on the page
  const kitDps = () => Object.fromEntries(Sp.presets(g, opt.spec).filter(p => p.group !== "Tank").map(p => [p.key, (got(stateKey(arms() ? AR.forEnemy(g, items, M.kitOf(p, "st").kit, "st", "", p.key) : M.kitOf(p, "st").kit, "one", arms() ? JSON.stringify({ t: "arms" }) : ""), "base") || {}).avg]));
  const drawSide = () => put("side", X.side(g, simOpt, simSt, G.stats(g, items, preset(), opt.scen, kit, ui.shut, !fury()), tank(), now(), ui.shut));
  function drawOut() { put("simout", X.out(g, simSt, now())); drawInline(); if (simSt.busy && simSt.what === SLOTSIM) drawOpts(); if (simSt.busy && simSt.what === FINDW) drawFind(); }
  const FURY = "<p class='lead'>Our sim plays Arms and Fury. Pick one at the top.</p>";
  const drawSettings = () => put("settings", tank() ? FURY : (fury() ? VC.section(g, items, cond, opt.scen, ui.shut) : "") + X.settings(g, O(), simSt, gains()) + X.about);
  const drawResults = () => put("results", tank() && !simSt.res ? FURY : X.result(g, simSt));
  const diffs = () => fury() && preset().group === "Pre-raid" ? P.why(kit, refs, items) : [];   // the other guides' lists are Fury lists
  function drawWhy() {
    const ds = diffs(), sk = whyKey(ds), ans = {}; for (const d of ds) ans[d.diff.key] = diff(sk, d.id);
    put("why", N.render(ds.map(d => d.diff), refs, items, ans, { open: ui.why, busy: simSt.busy, scene: simOpt.scene })); return ds;
  }
  const whyKey = ds => stateKey(kit, simOpt.scene, sig(simOpt, null, [kit].concat(ds.map(d => d.kit)))), typesKey = plan => stateKey(kit, "one", sig(simOpt, ["mob"], [kit].concat(plan.map(p => p.job.kit))));
  function drawTypes() {
    if (tank() || !fury()) return put("types", ""); const plan = P.types(g, kit, O({ scene: "one" })), sk = typesKey(plan), o = {};
    for (const p of plan) { const v = diff(sk, p.job.id, p.base.id); if (v) o[p.mob + ":" + p.swap.to] = v; } put("types", F.typeChips(g, items, plan, o, simSt.busy));
  }
  const aliveBar = () => tank() ? "" : G.aliveCtl(g, items, kit, ui, pkey());
  // the Staying alive slider moved: change its words and the picker's order, never the slider being dragged
  function aliveRedraw(keep) {
    const a = G.alive(g, items, kit, ui); H.all("[data-alive]").forEach(x => { if (x !== keep) x.value = a.n; }); H.all("[data-aliven]").forEach(x => x.textContent = a.n);
    H.all("[data-alivetext]").forEach(x => x.innerHTML = G.aliveText(a)); H.all("[data-aliverecs]").forEach(x => x.innerHTML = G.aliveRec(g, ui, a));
    if ($("#picker").open && ui.tab !== "ench") $("#picker .opts").innerHTML = G.pickerList(g, items, opt.scen, slot, kit, ui, pkey());
  }
  function drawGear() {
    const ds = diffs(), marks = {}; for (const d of ds) for (const s of d.diff.slots) marks[s] = marks[s] || d.diff.key;
    const r = tank() || !fury() ? null : rec(), on = !!r && r.auto && opt.p === "phase1" && !dirty(), cs = {}; if (on) for (const x of C.changes(items, plain(), kit)) cs[x.slot] = true;
    const line = r ? VC.gearLine(g, items, cond, { state: r.state, v: r.v, rec: r.rec, plain: raidKit(), worn: kit, shown: on, any: r.any, other: opt.p !== "phase1" && !yours(), unbaked: !r.auto }) : "";
    const own2 = arms() ? yours() ? M.id(kit, "mh") : M.id(base(), "mh") : 0, pre = !!POOL[preset().group], hideN = { pvp: true, gone: true, nosrc: true, notsim: true, unseen: preset().group !== "Not on AH yet", raid: pre, exalted: pre }, nx = {};
    const notes = dirty() || yours() ? null : Object.assign({}, U.own(U.own(g.kit_notes || {}, opt.p) || {}, opt.scen)); if (notes) { if (!on) for (const s of M.SLOTS) { const n = arms() && s === "mh" ? null : M.nextBest(g, items, opt.scen, s, kit, opt.p, hideN); if (n) nx[s] = n; } if (arms()) notes.mh = AR.whyWeapon(g, items, opt.scen, mobKey(), opt.p, own2).join("\n"); }
    const says = [arms() && !yours() && !dirty() ? AR.enemyLine(g, items, opt.scen, mobKey(), own2) : "", !tank() && !line && !C.reads(items, kit).time ? "<span class='muted'>Day or night makes no difference to this kit.</span>" : ""].filter(Boolean).join(" ");
    const mineBox = opt.p === "ready" && imp ? Rd.panel(g, items, imp, kit, { busy: !!auto || autoWant() === "run", simmed: readyDone(opt.scen), n: readyList(opt.scen).length }) : "";
    put("cols", mineBox + line + (says ? "<div class='condl' aria-live='polite'>" + says + "</div>" : "") + aliveBar() + G.columns(g, items, kit, base(), marks, notes, cs, nx)); put("presets", G.presets(g, opt.p, !!imp && Sp.sims(opt.spec), kitDps(), Sp.presets(g, opt.spec), Sp.sims(opt.spec))); put("rank", arms() ? AR.rank(g, items, opt.scen, kit, yours() ? Sp.ARMS : opt.p, twoOpt(own2)) : K.render(g, items, opt.pool, opt.scen, kit, preset(), { q: ui.wq, more: ui.wmore })); drawTypes(); drawWhy(); drawSetups(); drawFind();
  }
  const twoOpt = own => ({ mob: mobKey(), own, worn: M.id(kit, "mh"), owned: ownIds(), q: ui.twoq, more: ui.twomore, filter: ui.twof, yours: yours() });
  const drawTwo = () => put("twolist", AR.twoList(g, items, Object.assign({ scen: opt.scen, key: yours() ? Sp.ARMS : opt.p }, twoOpt(yours() ? M.id(kit, "mh") : M.id(base(), "mh")))));
  // your setups and item marks, kept in this browser (view_setups.js)
  const SETS = "htw-setups", MARKS = "htw-marks", load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (_) { return d; } };
  const saveTo = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} };
  const setups = () => VS.clean(load(SETS, [])), marks = () => { const m = load(MARKS, {}); return m && typeof m === "object" && !Array.isArray(m) ? m : {}; };
  function drawSetups() { put("setups", VS.render(g, items, setups(), kit, opt.scen, opt.boss, ui.cmp || [], imp && imp.owned, marks())); }
  // stat weights on a preset use its boss kit and its pack kit; on your own swaps the kit on screen
  function weightSets() {
    const k = sc => dirty() ? kit : M.kitOf(preset(), sc).kit;
    return [["one", "st"], ["pack", "mt"]].map(([scene, sc]) => { const o = O({ scene, secs: simOpt.secs }); return { scene, sk: stateKey(k(sc), scene, sig(o, null, [k(sc)])), jobs: withBase(k(sc), o, P.weights(k(sc), o)) }; });
  }
  function drawStats() {
    if (tank()) return put("stats", FURY); let w = { who: who() };
    for (const s of weightSets()) { const o = {}; for (const x of P.stats(kit)) { const v = diff(s.sk, "w:" + x[0]); if (!v) { w = null; break; } o[x[0]] = v.d / x[3]; } if (!w) break; w[s.scene] = o; }
    put("stats", D.stats(g, w, simSt));
  }
  // a boss's swaps, grouped by the run they belong to: a swap that makes the kit read the bar (a third Eskhandar piece at night) is compared
  // under the bar's conditions, the rest under none, so they keep the numbers made ahead of time. sk = the worn kit's own run.
  function bossSets(b) {
    const o = O({ scene: "boss:" + b.key }), by = new Map(), at = ks => { const sk = stateKey(kit, o.scene, sig(o, ["secs"], ks)); if (!by.has(sk)) by.set(sk, { sk, jobs: withBase(kit, o, []) }); return by.get(sk); }, own = at([kit]);
    for (const j of fury() ? P.boss(b, kit, o) : []) at([kit, j.kit]).jobs.push(j); return { sk: own.sk, sets: [...by.values()] };   // the boss's swaps are Fury pieces
  }
  // the boss strip scrolls sideways on a phone: keep where it was, and bring the picked face into view without moving the page up or down
  function faceInView(left) { const f = $(".faces"), b = f && f.querySelector("[aria-pressed='true']"); if (!f) return; f.scrollLeft = left || 0; if (!b) return;
    const l = b.offsetLeft - f.offsetLeft, r = l + b.offsetWidth; if (l < f.scrollLeft) f.scrollLeft = l - 8; else if (r > f.scrollLeft + f.clientWidth) f.scrollLeft = r - f.clientWidth + 8; }
  // the boss's drops, each with what it would give in its best slot on the gear on screen (the item list's own numbers)
  function bossLoot(b) {
    if (!g.loot) return null; const have = ownIds(), key = pkey(), f = ui.fit;
    return Lo.byBoss(g.loot, b.key).map(x => { const it = items[String(x.id)] || {}, lo = tank() || !!M.leftOut(g, it, arms(), x.id); let best = null;
      if (!lo) for (const s of M.SLOTS) { if (!(it.sl || []).includes(s.replace(/[12]$/, "")) || M.TWIN[s] && M.id(kit, M.TWIN[s]) === x.id) continue; const d0 = M.delta(g, opt.scen, s, M.id(kit, s), x.id, key), d1 = f && typeof d0 === "number" ? f.delta(kit, s, x.id) : null, d = d1 === null ? d0 : d1; if (typeof d === "number" && (!best || d > best.d)) best = { slot: s, d }; }
      return { id: x.id, pct: x.pct, slot: best ? best.slot : ((it.sl || [])[0] || "").replace(/^(finger|trinket)$/, "$11"), d: best ? best.d : null, own: !!(have && have.has(x.id)), worn: M.SLOTS.some(s => M.id(kit, s) === x.id) }; });
  }
  let shownBoss = "";
  function drawBoss() {
    const b = F.find(g, opt.boss) || g.fights.find(r => r.raid === opt.raid).bosses[0]; opt.boss = b.key; opt.raid = g.fights.find(r => r.bosses.includes(b)).raid;
    const s = tank() ? null : bossSets(b), a = s && got(s.sk, "base"), gn = {}; if (a) for (const x of s.sets) for (const j of x.jobs.slice(1)) { const v = diff(x.sk, j.id); if (v) gn[j.id.slice(2)] = M.same(j.kit, kit) ? "worn" : v; }
    const html = F.guide(g, items, opt.boss, { dps: a && a.avg, gains: gn, busy: simSt.busy, who: who(), tank: tank(), spec: opt.spec, danger: danger.bosses[b.key], strat: strategy && strategy[b.key], night: cond.night, loot: bossLoot(b) }), was = $("#g-gear");
    if (was && shownBoss === opt.boss) { const t = document.createElement("template"); t.innerHTML = html; was.replaceWith(t.content.querySelector("#g-gear")); return; }      // same boss: only its numbers change, so a video keeps playing
    shownBoss = opt.boss; const was0 = $(".faces"), left = was0 ? was0.scrollLeft : 0; put("fights", F.strip(g, opt.raid, opt.boss)); put("boss", html); faceInView(left);
  }
  const drawWalk = () => put("walk", Y.render(g, walk, opt.rot, walkSt, press));
  let killT = 0;                                                                                // the kill time slider; 0 = the boss's usual time
  const drawFight = () => put("rfight", V.fight(g, opt.rb, opt.pull, opt.rot, killT));
  function drawRotation() {
    if (!fury()) return put("rotation", arms() ? AR.rotation(g, opt.rot) : "<p class='lead'>No tank rotation is written here yet.</p>");
    put("rotation", V.render(g, opt.rot, opt.rb, opt.pull, "<div data-sec='walk'>" + Y.render(g, walk, opt.rot, walkSt, press) + "</div>", D.rendBox(study) + D.learn(g, study, opt.rot) + D.mistakes(study, opt.rot) + D.tips(g, study) + D.versus(study), killT));
  }
  const quizUrl = () => location.origin + location.pathname + "#tab=quiz" + (arms() ? "&spec=arms" : "") + "&quiz=" + opt.quiz;
  // a quiz belongs to the spec it was started in: when the spec has changed by any road (the switch, a kit, an import), it starts over
  const quizFor = () => { const sp = arms() ? "arms" : "fury"; if (quizSt.spec && quizSt.spec !== sp) { Object.assign(quizSt, { qs: null, kinds: [], shared: null }); opt.quiz = ""; } quizSt.spec = sp; return quizSt; };
  const drawQuiz = () => put("quiz", Z.render(g, quizFor(), k => { const b = F.find(g, k); return b && Object.assign({}, b, { icon: F.bossIcon(b) }); }, quizUrl()));
  const drawGuide = () => put("guide", arms() ? "<h2>Arms Warrior</h2>" + AR.guide(g, items, opt.rot) : "<h2>Fury Warrior</h2>" + D.overview(g, study) + "<h3>Consumables, best first</h3>" + D.worth(g, study) + "<h3>Which race?</h3>" + D.races(study));
  const DRAW = { gear: drawGear, settings: drawSettings, results: drawResults, stats: drawStats, fights: drawBoss };
  function refresh() { follow(); keep(() => { drawSide(); drawBars(); if (DRAW[opt.tab]) DRAW[opt.tab](); }); save(); autoSim(); }                   // the side and the open tab; other tabs draw when opened
  const tabOf = tab => { const t = PAGES.includes(tab) ? tab : OLD[tab] || "gear"; return Sp.tabs(opt.spec).includes(t) ? t : "gear"; };   // a tab the picked spec does not have opens Gear
  function show(tab, top) {
    opt.tab = tabOf(tab); H.all("main > section").forEach(s => { s.hidden = s.dataset.page !== opt.tab; });
    H.all(".tabsbar [data-tab]").forEach(b => b.setAttribute("aria-selected", String(b.dataset.tab === opt.tab)));
    drawBars(); if (DRAW[opt.tab]) DRAW[opt.tab](); save(); const b = $(".tabsbar [aria-selected='true']"); 
    if (top) { const y = $(".tabsbar").parentElement.getBoundingClientRect().top + window.scrollY; window.scrollTo({ top: y < 40 ? 0 : y }); }
  }
  function changed() { simSt.stale = !!simSt.res; refresh(); }                                     // gear or settings moved: the big number is no longer about them
  const wear = k => { kit = M.copy(k); changed(); };
  function setScene(v) { const was = dirty(); simOpt.scene = X.SCENES.some(s => s[0] === v) ? v : "one"; opt.scen = simOpt.scene === "pack" || simOpt.scene === "adds" ? "mt" : "st"; if (tank()) opt.scen = "st"; if (!was) useBase(); }
  // the switch at the top, and what follows from it: which tabs there are and what the page is called
  function drawSpec() {
    put("spec", Sp.bar(opt.spec)); const s = Sp.get(opt.spec), ph = $(".brand .ph"); if (ph) ph.textContent = s.label + ", Phase 1";
    H.all(".tabsbar [data-tab]").forEach(b => { b.hidden = !Sp.tabs(opt.spec).includes(b.dataset.tab); const l = Sp.tabLabel(opt.spec, b.dataset.tab); if (l) b.textContent = l; });
  }
  function setSpec(v) {
    v = Sp.of(v); if (v === opt.spec || !Sp.presets(g, v).length) return; opt.spec = v; opt.p = yours() && Sp.sims(v) ? opt.p : home(); const gr = preset().group;
    if (gr === "Tank") { simOpt.scene = "one"; opt.scen = "st"; } else { opt.pool = POOL[gr] || "raid"; hideFor(gr); }
    ui.why.clear(); useBase(); simSt.stale = !!simSt.res; opt.tab = tabOf(opt.tab); Object.assign(quizSt, { qs: null, kinds: [], shared: null }); opt.quiz = "";   // a quiz belongs to its spec
    drawAll(); refocus("[data-spec='" + v + "']");
  }
  function drawAll() { drawSpec(); drawSide(); drawRotation(); put("talents", T.render(g, opt.talents, opt.spec)); drawQuiz(); drawGuide(); put("arms", AR.render(g, items)); put("credits", D.credits + D.made(study)); show(opt.tab); autoSim(); }

  async function runSim() {
    if (simSt.busy || tank()) return; await stopAuto(); if (simSt.busy) return; const sk = here(), worn = M.copy(kit), o = O(), name = (arms() ? "Arms, " : "") + (dirty() ? "Your swaps" : preset().label) + ", " + X.label(o) + (spec() === "ibr" ? ", old talents" : "");
    Object.assign(simSt, { busy: true, many: true, done: 0, load: null, error: "", what: "" }); busyButtons(); keep(drawSide);
    try {
      const r = await window.SimRun.run(request(worn, o), Number(o.n), m => { Object.assign(simSt, m); drawOut(); }); Object.assign(r, { label: name, scene: o.scene, secs: Number(o.secs) });
      store.set(sk + "|base", { avg: r.avg, se: r.se, n: r.n }); simSt.res = r; simSt.stale = here() !== sk; simSt.log.unshift(r); simSt.log.length = Math.min(12, simSt.log.length); if (!simSt.base || simSt.base.scene !== r.scene || simSt.base.secs !== r.secs) simSt.base = r;
    } catch (e) { if (!e.stopped) simSt.error = e.message || "The sim stopped. Try again."; }
    simSt.busy = simSt.many = false; keep(() => { drawSide(); if (opt.tab === "results") drawResults(); }); busyButtons(); if (H.idle()) refocus("[data-simrun]"); if (follow()) refresh(); else autoSim();   // what a press on Simulate cut short is picked up again
  }
  // ---- quiz
  function quizCtx() { const bosses = g.fights.flatMap(r => r.bosses).map(b => ({ key: b.key, name: b.name, kill_s: b.kill_s, trash: b.trash, icon: b.icon, n: b.n, steady: b.steady, spear: b.spear_bonus, type: (b.types || [])[0] })); return { quiz: quizData, bosses, spear: bosses.filter(b => b.spear), spec: arms() ? "arms" : "fury", arms: arms() ? AQ.data(g, items, bosses) : null }; }
  function place(k, at) { const n = quizSt.qs[quizSt.i].want.length, p = quizSt.put, was = p.indexOf(k); if (at === undefined || at < 0) { at = 0; while (at < n && p[at]) at++; } if (at >= n) return; const old = p[at]; if (was >= 0) p[was] = old; p[at] = k; drawQuiz(); }
  function quizStart() {
    const s = quizSt.shared, seed = s ? s.seed : Math.floor(Math.random() * 2e9), n = s ? s.n : quizSt.n, kinds = s ? s.kinds : quizSt.kinds; opt.quiz = Q.code(seed, n, kinds, quizSt.spec);
    Object.assign(quizSt, { qs: Q.make(quizCtx(), seed, n, kinds), i: 0, ans: null, put: [], right: 0, log: [], shared: null }); drawQuiz(); save();
  }
  function answer(a) { if (quizSt.ans !== null) return; quizSt.ans = a; const ok = Q.right(quizSt.qs[quizSt.i], a); quizSt.log.push(ok); if (ok) quizSt.right++; drawQuiz(); refocus("[data-quiznext]"); }
  const copyText = (b, t) => { const was = b.textContent, say = x => { b.textContent = x; setTimeout(() => { if (b.isConnected) b.textContent = was; }, 2500); }; navigator.clipboard.writeText(t).then(() => say("Copied"), () => say("Select the text and copy it")); };

  function openPicker(s) { slot = s; ui.q = ""; ui.tab = "item"; ui.more = false; drawPicker(); if (!$("#picker").open) $("#picker").showModal(); }
  function drawPicker() { $("#picker").innerHTML = G.picker(g, items, opt.scen, slot, kit, ui, pkey()); }
  const close = () => { H.all("dialog[open]").forEach(d => d.close()); };
  const walkReset = x => Object.assign(walkSt, { i: 0, shown: false, pick: "", right: 0, tries: 0 }, x);
  function goBoss(k) { close(); if (!pickBoss(k)) return; simSt.stale = !!simSt.res; drawSide(); show("fights", true); }
  function openWhy(k) { ui.why.add(k); drawWhy(); const e = $("[data-whyd='" + q(k) + "']"); if (e) { e.scrollIntoView({ behavior: "smooth", block: "start" }); e.querySelector("summary").focus({ preventScroll: true }); } }

  // until the data is in, only the tabs answer: the tab you pick is remembered and opens when the page is ready; nothing else can touch data that is not there yet
  function waiting(tab, msg) {
    opt.tab = tabOf(tab); H.all("main > section").forEach(x => { x.hidden = x.dataset.page !== opt.tab; });
    H.all(".tabsbar [data-tab]").forEach(b => b.setAttribute("aria-selected", String(b.dataset.tab === opt.tab)));
    const sec = $("[data-page='" + opt.tab + "'] [data-sec]"); if (sec) sec.innerHTML = msg ? "<div class='down' role='alert'><p>" + U.esc(msg) + "</p><button type='button' class='prime' data-retry>Try again</button></div>" : "<p class='muted load' role='status'>Loading the sim and the gear lists…</p>";
  }
  let failed = "";
  for (const ev of ["click", "change", "input", "drop", "dragstart", "toggle"]) H.on(ev, e => {
    if (ready) return; e.stopImmediatePropagation(); if (ev !== "click") return; const t = e.target.closest && e.target.closest("[data-tab], [data-retry]"); if (!t) return;
    if (t.dataset.retry !== undefined) { waiting(opt.tab); init(); } else waiting(t.dataset.tab, failed);
  }, true);
  H.on("toggle", e => { const d = e.target.dataset || {}; if (d.grp) ui.shut[d.grp] = !e.target.open; if (d.whyd) { if (e.target.open) ui.why.add(d.whyd); else if (e.target.isConnected) ui.why.delete(d.whyd); } }, true);
  H.on("click", e => {
    const at = s => e.target.closest(s); let b; trigger = at("main [data-whyrun], main [data-types], main [data-gains], main [data-weights], main [data-simboss]");
    if (e.target.tagName === "DIALOG") return close();   // a click on the backdrop
    if (at("[data-close]")) return close();
    if ((b = at("button.yt[data-yt]"))) { const src = U.embed(b.dataset.yt, b.dataset.start); if (!src) return;
      const f = document.createElement("iframe"); f.className = "ytf"; f.src = src; f.title = b.getAttribute("aria-label") || "video";
      f.allow = "autoplay; encrypted-media; picture-in-picture"; f.allowFullscreen = true; f.referrerPolicy = "strict-origin-when-cross-origin"; b.replaceWith(f); f.focus(); return; }
    if ((b = at("[data-tab]"))) return show(b.dataset.tab, true);
    if ((b = at("[data-spec]"))) return setSpec(b.dataset.spec);
    // gear
    if ((b = at("[data-why]"))) return openWhy(b.dataset.why);
    if (at("[data-tokits]")) { if (opt.tab !== "gear") show("gear"); const h = $("#kits"); if (h) { h.scrollIntoView({ behavior: "smooth", block: "start" }); refocus($("[data-preset][aria-pressed='true']") ? "[data-preset][aria-pressed='true']" : "[data-preset]"); } return; }   // on a phone the kit list is below all the gear
    if ((b = at("[data-slot]"))) return openPicker(b.dataset.slot);
    if ((b = at("[data-item]"))) { const s = slot, two = i => M.twoH(items[String(i)]); kit[s] = [Number(b.dataset.item), (kit[s] || [0, 0])[1]];
      if (s === "mh" && two(kit.mh[0])) kit.oh = [0, 0]; if (s === "oh" && two(M.id(kit, "mh"))) kit.mh = [0, 0];   // a two-hander takes both hands
      close(); wear(kit); return refocus("[data-slot='" + s + "']"); }
    if ((b = at("[data-wpn]"))) { const i = Number(b.dataset.wpn); if (!items[String(i)]) return; const k = M.copy(kit); k.mh = [i, (kit.mh || [0, 0])[1] || 1900]; k.oh = [0, 0]; wear(k); return refocus("[data-wpn='" + i + "']"); }   // the two-hander list: Crusader stays on
    if ((b = at("[data-ench]"))) { const s = slot; kit[s] = [M.id(kit, s), Number(b.dataset.ench)]; close(); wear(kit); return refocus("[data-slot='" + s + "']"); }
    if ((b = at("[data-ptab]"))) { ui.tab = b.dataset.ptab; drawPicker(); return refocus("[data-ptab='" + ui.tab + "']"); }
    if ((b = at("[data-more]"))) { ui.more = true; drawPicker(); return refocus(".opts .opt"); }
    if ((b = at("[data-hide]"))) { const k = b.dataset.hide; ui.hide[k] = !ui.hide[k]; drawPicker(); drawFind(); return refocus("[data-hide='" + k + "']"); }
    if ((b = at("[data-preset]"))) { opt.p = b.dataset.preset; const gr = preset().group, ps = yours() ? opt.spec : Sp.ofPreset(preset()); if (gr === "Tank") { simOpt.scene = "one"; opt.scen = "st"; } else { opt.pool = POOL[gr] || "raid"; hideFor(gr); } ui.why.clear();
      if (ps !== opt.spec) { opt.spec = ps; opt.tab = tabOf(opt.tab); useBase(); simSt.stale = !!simSt.res; return drawAll(); }   // a kit brings its spec with it
      useBase(); changed(); if (phone) { window.scrollTo({ top: 0, behavior: "smooth" }); return refocus("[data-simrun]"); } return refocus("[data-preset='" + q(opt.p) + "']"); }
    if ((b = at("[data-swap]"))) { const [s, i] = b.dataset.swap.split(":"); wear(P.wearAll(kit, [{ slot: s, to: Number(i) }])); return; }
    if ((b = at("[data-pair]"))) { const [a, o] = String(b.dataset.pair).split(":").map(Number); if (!K.wlist(g, preset(), opt.scen).some(x => x[0] === a && x[1] === o)) return;   // both hands at once, each keeping its enchant
      const k = M.copy(kit); k.mh = [a, (kit.mh || [0, 0])[1]]; k.oh = [o, (kit.oh || [0, 0])[1]]; wear(k); return refocus("[data-pair='" + q(b.dataset.pair) + "']"); }
    if (at("[data-twomore]")) { ui.twomore = true; drawTwo(); return refocus("[data-wpn]"); }
    if ((b = at("[data-twof]"))) { const k = b.dataset.twof; ui.twof[k] = !ui.twof[k]; drawGear(); return refocus("[data-twof='" + k + "']"); }
    if (at("[data-wmore]")) { ui.wmore = true; put("wpairs", K.weaponList(g, items, preset(), opt.scen, kit, { q: ui.wq, more: true })); return refocus("[data-pair]"); }
    if ((b = at("[data-survgo]"))) { ui.surv = b.dataset.survgo; ui.alive = null; drawGear(); show("gear", true); return; }
    if (at("[data-aliverec]")) { ui.alive = null; aliveRedraw(); return refocus("[data-alive]"); }
    if (at("[data-reset]")) return wear(base());
    if (at("[data-condwear]")) { const r = rec(); if (!r.rec) return; if (opt.p !== "phase1") { opt.p = "phase1"; opt.pool = "raid"; hideFor("Raid"); ui.why.clear(); } wear(r.rec); return refocus("[data-slot]"); }   // the one way a kit of yours is replaced: you ask
    if ((b = at("[data-rank]"))) { const r = K.rows(g, opt.pool, opt.scen)[Number(b.dataset.rank)]; if (!r) return;
      opt.p = { pre: "pre_crafted", soon: "pre_unseen" }[opt.pool] || "phase1"; wear(r.kit); if (phone) { window.scrollTo({ top: 0, behavior: "smooth" }); return refocus("[data-simrun]"); } return refocus("[data-rank='" + q(b.dataset.rank) + "']"); }
    if ((b = at("[data-wear]"))) { const x = F.find(g, b.dataset.wear); if (x) { opt.p = "phase1"; opt.pool = "raid"; kit = M.copy(x.kit); simSt.stale = !!simSt.res; refresh(); } return; }
    if ((b = at("[data-whywear]"))) { const ds = diffs(), d = ds.find(x => x.diff.key === b.dataset.whywear); if (!d) return; const done = got(whyKey(ds), d.id);   // the check already simmed this exact kit
      kit = M.copy(d.kit); if (done) store.set(here() + "|base", done); simSt.stale = !!simSt.res; refresh(); return; }
    if ((b = at("[data-whyrun]"))) { const ds = diffs(), d = ds.find(x => x.diff.key === b.dataset.whyrun); if (d) work("Testing both", [{ sk: whyKey(ds), jobs: withBase(kit, O(), [Object.assign({}, d, { opt: O() })]) }], 10000); return; }
    if (at("[data-types]")) { const t = P.types(g, kit, O({ scene: "one" })).filter(x => !x.same); return work("Testing each enemy type", [{ sk: typesKey(P.types(g, kit, O({ scene: "one" }))), jobs: t.flatMap(x => [x.base, x.job]).filter((x, i, l) => l.findIndex(y => y.id === x.id) === i) }], 3000); }
    // the sim
    if (at("[data-simrun]")) return runSim();
    if (at("[data-simstop]")) return window.SimRun.stop();
    if (at("[data-simbase]")) { simSt.base = simSt.res; drawOut(); if (opt.tab === "results") drawResults(); return; }
    if ((b = at("[data-simlog]"))) { simSt.base = simSt.log[Number(b.dataset.simlog)]; drawOut(); return drawResults(); }
    if ((b = at("[data-cons]"))) { const [k, i] = b.dataset.cons.split(":"); simOpt.set = S.withCons(simOpt.set, k, S.cur(simOpt.set, k) === Number(i) ? 0 : Number(i)); changed(); return refocus("[data-cons='" + q(b.dataset.cons) + "']"); }
    if ((b = at("[data-deb]"))) { const [k, v] = b.dataset.deb.split(":"); simOpt.set = S.withDeb(simOpt.set, k, S.debOf(simOpt.set, k) === v ? "" : v); changed(); return refocus("[data-deb='" + b.dataset.deb + "']"); }
    if ((b = at("[data-buff]"))) { const k = b.dataset.buff; simOpt.set = S.withBuff(simOpt.set, k, !S.buffOn(simOpt.set, k)); changed(); return refocus("[data-buff='" + k + "']"); }
    if (at("[data-setreset]")) {
      // The enemy selector also lives on the Conditions bar and in the URL.
      // Preserve a manually edited kit when the preset changes under the reset.
      const custom = dirty();
      Object.assign(simOpt, C2.DEFAULTS, { scene: simOpt.scene, n: simOpt.n, set: null });
      cond = C.DEFAULT; ui.cond = cond;
      if (!custom) useBase();
      return changed();
    }
    if (at("[data-find]")) return find();
    if ((b = at("[data-findwear]"))) { const k = ui.find && ui.find.from === findKey() && ui.find.kits[Number(b.dataset.findwear)]; if (k) wear(k.kit); return; }
    if ((b = at("[data-findban]"))) { ui.never.add(Number(b.dataset.findban)); return find(); }
    if ((b = at("[data-findallow]"))) { ui.never.delete(Number(b.dataset.findallow)); ui.find = null; return drawFind(); }
    if (at("[data-slotsim]")) { const ids = (ui.shown || []).filter(i => i !== M.id(kit, slot)); if (!ids.length || !slot || simSt.busy) return; const from = M.pack(kit);
      ui.simmed = { from, ids: Object.assign({}, ui.simmed && ui.simmed.from === from ? ui.simmed.ids : null, { [slot]: ids }) }; return work(SLOTSIM, [{ sk: slotSk(slot, ids), jobs: withBase(kit, O(), P.slot(kit, slot, ids, O(), items)) }], 1500).then(drawOpts); }
    if (at("[data-gains]")) return work("Testing each change", [{ sk: here(), jobs: withBase(kit, O(), P.gains(kit, O())) }], 2000);
    if (at("[data-weights]")) return work("Testing each stat", weightSets(), 4000);
    if (at("[data-simboss]")) { const x = F.find(g, opt.boss); if (x) work("Fighting " + x.name, bossSets(x).sets, 2000); return; }
    if ((b = at("[data-copy]"))) { const pre = b.previousElementSibling; return copyText(b, pre ? pre.value || pre.textContent : ""); }
    // bosses
    if ((b = at("[data-goboss]"))) return goBoss(b.dataset.goboss);
    if ((b = at("[data-boss]"))) { if (pickBoss(b.dataset.boss)) changed(); return refocus("[data-boss='" + q(opt.boss) + "']"); }
    // conditions: the switch, a row of the Settings table (its boss, or its fight and enemy), and its day or night number
    if ((b = at("[data-night]"))) { setCond(C.change(g, cond, "night", b.dataset.night === "1")); changed(); return refocus("main section:not([hidden]) [data-night='" + b.dataset.night + "']"); }
    if ((b = at("[data-condboss]"))) { const t = at("[data-tod]"); if (pickBoss(b.dataset.condboss, t ? t.dataset.tod === "Night" : undefined)) changed(); return refocus("[data-condboss='" + q(b.dataset.condboss) + "'] .cn"); }
    if ((b = at("[data-condkey]"))) { const d = C.desc(g, b.dataset.condkey), t = at("[data-tod]"); if (d.kind !== "generic") return;
      if (!tank() && opt.scen !== d.scen) setScene(d.scen === "mt" ? "adds" : "one"); setCond(C.clean(g, { night: t ? t.dataset.tod === "Night" : cond.night, mob: d.mob, area: d.area })); changed(); return refocus("[data-condkey='" + q(d.key) + "'] .cn"); }
    if ((b = at("[data-gsec]"))) { const x = $("#g-" + b.dataset.gsec); if (x) x.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
    if ((b = at("[data-gorot]"))) { opt.rb = b.dataset.gorot; killT = 0; const x = F.find(g, opt.rb); opt.rot = x && RW.forBoss(x).mode || "st"; walkReset(); drawRotation(); show("rotation", true); $("[data-sec='rfight']").scrollIntoView({ block: "start" }); return; }
    // rotation and the press tool
    if ((b = at("[data-pull]"))) { opt.pull = b.dataset.pull; drawFight(); save(); return refocus("[data-pull='" + opt.pull + "']"); }
    if ((b = at("[data-walkmode]"))) { const m = b.dataset.walkmode; walkReset({ mode: m, guess: m === "play" }); drawWalk(); return refocus("[data-walkmode='" + m + "']"); }
    if ((b = at("[data-walk]"))) { Object.assign(walkSt, Y.move(walk, opt.rot, walkSt, Number(b.dataset.walk))); drawWalk(); return refocus("[data-walk='" + b.dataset.walk + "']"); }
    if ((b = at("[data-walkpick]"))) { Object.assign(walkSt, Y.pick(walk, opt.rot, walkSt, b.dataset.walkpick)); drawWalk(); return refocus("[data-walk='1']"); }
    if ((b = at("[data-walkto]"))) { Object.assign(walkSt, { i: Number(b.dataset.walkto), shown: false, pick: "" }); drawWalk(); return refocus("[data-walkto='" + walkSt.i + "']"); }
    if ((b = at("[data-walklevel]"))) { walkReset({ level: Number(b.dataset.walklevel) }); drawWalk(); return refocus("[data-walklevel='" + walkSt.level + "']"); }
    if ((b = at("[data-stance]"))) { press.stance = b.dataset.stance; drawWalk(); return refocus("[data-stance='" + press.stance + "']"); }
    // quiz
    if ((b = at("[data-quizn]"))) { quizSt.n = Number(b.dataset.quizn); quizSt.shared = null; drawQuiz(); return refocus("[data-quizn='" + quizSt.n + "']"); }
    if ((b = at("[data-quizkind]"))) { const k = b.dataset.quizkind, all = Q.kinds(quizSt.spec).map(x => x[0]), on = quizSt.kinds.length ? quizSt.kinds : all, nx = on.includes(k) ? on.filter(x => x !== k) : on.concat(k); quizSt.kinds = !nx.length || nx.length === all.length ? [] : all.filter(x => nx.includes(x)); quizSt.shared = null; drawQuiz(); return refocus("[data-quizkind='" + k + "']"); }
    if (at("[data-quizgo]")) { quizStart(); return window.scrollTo({ top: 0 }); }
    if (at("[data-quizback]")) { quizSt.qs = null; opt.quiz = ""; drawQuiz(); return save(); }
    if ((b = at("[data-quizans]"))) return answer(b.dataset.quizans);
    if (at("[data-quizorder]")) return answer(quizSt.put.slice());
    if ((b = at("[data-place]"))) return place(b.dataset.place);
    if ((b = at("[data-slotat]"))) { if (quizSt.ans === null) { quizSt.put[Number(b.dataset.slotat)] = undefined; drawQuiz(); } return; }
    if (at("[data-quiznext]")) { Object.assign(quizSt, { i: quizSt.i + 1, ans: null, put: [] }); drawQuiz(); const h = $("[data-sec='quiz']"); if (h.getBoundingClientRect().top < 0) h.scrollIntoView(); return; }
    if ((b = at("[data-quizshare]"))) return copyText(b, Z.share(quizSt, quizUrl()));
    if ((b = at("[data-opt]"))) { const o = b.dataset.opt, v = b.dataset.val; opt[o] = v;
      if (o === "pool") drawGear(); else if (o === "raid") { opt.boss = ""; drawBoss(); } else if (o === "talents") { put("talents", T.render(g, v, opt.spec)); simSt.stale = !!simSt.res; drawSide(); } else if (o === "rot") { killT = 0; walkReset(); drawRotation(); if (arms()) drawGuide(); }
      save(); const sel = "[data-opt='" + q(o) + "'][data-val='" + q(v) + "']"; return refocus($("main section:not([hidden]) " + sel) ? "main section:not([hidden]) " + sel : sel); }   // two tabs can draw the same switch: the one in view gets the keyboard
    if ((b = at("[data-setsave]"))) { const nm = ($("[data-setname]") || {}).value, bs = ($("[data-setboss]") || {}).value || ""; saveTo(SETS, VS.add(setups(), nm || (bs ? (F.find(g, bs) || {}).name : ""), bs, opt.scen, kit)); ui.cmp = []; drawSetups(); return; }
    if ((b = at("[data-setwear]"))) { const s = setups()[Number(b.dataset.setwear)]; if (s) { kit = M.unpack(s.k); if (s.boss) opt.boss = s.boss; simSt.stale = !!simSt.res; refresh(); } return; }
    if ((b = at("[data-setdel]"))) { const l = setups(); l.splice(Number(b.dataset.setdel), 1); saveTo(SETS, l); ui.cmp = []; drawSetups(); return; }
    if ((b = at("[data-setcmp]"))) { const i = Number(b.dataset.setcmp); ui.cmp = (ui.cmp || []).filter(x => x !== i); if (b.checked) ui.cmp = ui.cmp.concat(i).slice(-2); drawSetups(); return; }
    if (at("[data-import]")) { $("#import").showModal(); $("#paste").focus(); return; }
    if (at("[data-about]")) { $("#about").innerHTML = F.about(g); $("#about").showModal(); }
  });
  // drag an ability to its time; tapping does the same
  H.on("dragstart", e => { const d = e.target.closest("[data-drag]"); if (d) { e.dataTransfer.setData("text/plain", d.dataset.drag); e.dataTransfer.effectAllowed = "move"; } });
  H.on("dragover", e => { if (e.target.closest("[data-slotat]")) e.preventDefault(); });
  H.on("drop", e => { const s = e.target.closest("[data-slotat]"), k = e.dataTransfer && e.dataTransfer.getData("text/plain"); if (!s || !quizSt.qs || quizSt.ans !== null || !(quizSt.qs[quizSt.i] || {}).items || !quizSt.qs[quizSt.i].items.includes(k)) return; e.preventDefault(); place(k, Number(s.dataset.slotat)); });
  H.on("change", e => {
    if (e.target.matches("[data-surv]")) { const inP = !!e.target.closest("#picker"); ui.surv = e.target.value; ui.alive = null; if ($("#picker").open) drawPicker(); drawGear(); return refocus((inP ? "#picker " : "[data-sec='cols'] ") + "[data-surv]"); }
    if (e.target.matches("[data-findown]")) { ui.findOwn = !!e.target.checked; ui.find = null; return drawFind(); }
    if (e.target.matches("[data-mark]")) { const m = marks(); if (e.target.value === "use") delete m[e.target.dataset.mark]; else m[e.target.dataset.mark] = e.target.value; saveTo(MARKS, m); readies.clear(); if (opt.p === "ready") refresh(); return; }
    if (e.target.matches("[data-cond]")) { const k = e.target.dataset.cond; if (k !== "mob" && k !== "area") return; setCond(C.change(g, cond, k, e.target.value)); changed(); return refocus("main section:not([hidden]) [data-cond='" + k + "']"); }
    if (e.target.matches("[data-rotboss]")) { opt.rb = e.target.value; killT = 0; drawFight(); save(); return refocus("[data-rotboss]"); }
    const so = e.target.closest("[data-simopt]"); if (!so) return; const k = so.dataset.simopt, v = so.type === "checkbox" ? so.checked : so.value, sel = "[data-simopt='" + k + "']", side = !!so.closest(".side");
    if (k === "scene") setScene(v); else if (k === "mob") setCond(C.change(g, cond, "mob", C.mobLabel(v))); else simOpt[k] = /^(cleave|secs|n)$/.test(k) ? Number(v) : v;
    if (k === "n") return; changed(); refocus((side ? ".side " : "main ") + sel);
  });
  H.on("input", e => {
    if (e.target.matches("[data-alive]")) { ui.alive = Number(e.target.value); return aliveRedraw(e.target); }
    if (e.target.matches("[data-wq]")) { ui.wq = e.target.value; ui.wmore = false; put("wpairs", K.weaponList(g, items, preset(), opt.scen, kit, { q: ui.wq })); return; }   // the list only, so the typing goes on
    if (e.target.matches("[data-twoq]")) { ui.twoq = e.target.value; drawTwo(); return; }
    if (e.target.matches("[data-q]")) { ui.q = e.target.value; $("#picker .opts").innerHTML = G.pickerList(g, items, opt.scen, slot, kit, ui, pkey()); return; }
    if (e.target.matches("[data-simopt='secs']")) { e.target.closest("label").querySelector("output").textContent = U.mmss(e.target.value); return; }
    if (e.target.matches("[data-kill]")) {   // only what is under the slider is redrawn, so the drag goes on
      killT = Number(e.target.value); const l = e.target.closest("label"), t = document.createElement("template"); t.innerHTML = V.fight(g, opt.rb, opt.pull, opt.rot, killT); l.querySelector("output").textContent = U.mmss(killT);
      while (l.nextSibling) l.nextSibling.remove(); let n = t.content.querySelector(".killt").nextSibling; while (n) { const nx = n.nextSibling; l.parentNode.append(n); n = nx; } return; }
    const el = e.target.closest("[data-press]"); if (!el) return; const k = el.dataset.press;
    if (k === "rage") press.rage = Number(el.value); else if (k === "pct") press.targetPct = Number(el.value);
    else if (k === "overpower") press.proc.overpower = el.checked; else if (k === "rend") press.rend = el.checked; else press.ready[k] = el.checked;
    if (el.type === "checkbox") { drawWalk(); return refocus("[data-press='" + k + "']"); }
    const box = el.closest(".wrage, label"), out = box && box.querySelector("output"); if (out) out.textContent = k === "pct" ? el.value + "%" : el.value; if (k === "rage") box.querySelector("i").style.width = el.value + "%";
    const a = $(".answer2"); if (a) a.outerHTML = Y.ownAnswer(g, opt.rot, press);
  });

  async function readGear(text, remember) {
    const s = (text || "").trim(), r = s.startsWith("{") ? W.parseJsonExport(s) : await W.decodeLink(s);
    $("#why").textContent = r.ok ? "" : r.why; if (!r.ok) return false;
    imp = r; readies.clear(); const left_ = [(r.race ? "" : "race, ") + (r.tal ? "" : "talents, ") + "buffs"].map(x => x.replace(/, buffs$/, " and buffs")).concat(r.suffix ? ["random stats such as \"of the Bear\""] : []); r.said = (r.note ? r.note + " " : "") + (r.owned && r.owned.length ? "ChaseScore: " + r.owned.length + " items you own are read. " : "") + "Your gear, enchants" + (r.race ? ", race (" + r.race + ")" : "") + (r.tal ? ", talents" : "") + " are in. Not taken over: " + left_.join(", and ") + ". Set " + (r.race && r.tal ? "buffs under Settings." : "those yourself under Settings and Talents."); opt.w = !s.startsWith("{") && s.includes("#") ? s.slice(s.indexOf("#") + 1) : "";
    if (r.race) simOpt.race = r.race;
    // your gear opens as the spec its talents are, when the sim plays that spec
    if (remember) { try { localStorage.setItem(STORE, s); } catch (_) {} const ts = Sp.ofTalents(r.tal); opt.spec = ts === "arms" || ts === "fury" ? ts : Sp.sims(opt.spec) ? opt.spec : "fury"; opt.p = "mine"; opt.tab = "gear"; kit = M.copy(imp.kit); simSt.stale = !!simSt.res; close(); }
    return true;
  }
  $("#read").addEventListener("click", async () => { if (await readGear($("#paste").value, true)) drawAll(); });
  $("#paste").addEventListener("keydown", e => { if (e.key === "Enter") $("#read").click(); });
  $("#forget").addEventListener("click", () => { const mine = yours(); imp = null; readies.clear(); opt.w = ""; $("#paste").value = ""; try { localStorage.removeItem(STORE); } catch (_) {} if (mine) { opt.p = home(); useBase(); simSt.stale = !!simSt.res; } close(); drawAll(); });

  window.addEventListener("hashchange", () => { if (H.live()) location.reload(); });                                   // our own saves do not fire this; a pasted link does
  window.GuideTip.start(tipInfo);
  async function init() {
    if (!init.ran) H.unpackMove();
    if (!init.ran) { init.ran = true; const h = new URLSearchParams(location.hash.slice(1)); if (H.tab) opt.tab = H.tab; for (const k of Object.keys(opt)) if (h.get(k)) opt[k] = h.get(k);
      opt.spec = h.get("spec") ? Sp.of(h.get("spec")) : opt.tab === "arms" || opt.p === Sp.ARMS ? "arms" : /^tank_/.test(opt.p) ? "prot" : "fury"; drawSpec(); waiting(opt.tab); }   // a link from before the switch opens the spec its tab or kit belongs to   // a retry keeps the tab you picked meanwhile
    failed = "";
    try { [g, items, study, walk, quizData, danger, simData, refs, bake] = await Promise.all(["guide", "items", "study", "walk", "quiz", "danger", "sim", "refs", "bake"].map(jsonOf)); ui.danger = danger.bosses; }
    catch (e) { failed = e.message; return waiting(opt.tab, failed); }
    try { g.loot = await jsonOf("loot"); } catch (_) { g.loot = null; }           // without it the items keep their one-line source
    try { strategy = await jsonOf("strategy"); } catch (_) { strategy = {}; }   // the boss pages work without it
    P.enemies(g, simData); Sp.attach(g); if (!Sp.presets(g, opt.spec).length) opt.spec = "fury";   // no kits for that spec in the data: Fury
    if (!g.fights.some(r => r.raid === opt.raid)) opt.raid = g.fights[0].raid; if (!F.find(g, opt.rb)) opt.rb = ""; if (opt.rot !== "mt") opt.rot = "st"; if (opt.pull !== "charge") opt.pull = "intercept";
    let saved = opt.w ? "https://wowsims.com/forever/warrior/dps/#" + opt.w : null; if (!saved) try { saved = localStorage.getItem(STORE); } catch (_) {}
    const ih = new URLSearchParams(location.hash.slice(1)).get("imp");    // the ChaseScore watcher's link: import it, then take it out of the address
    if (ih) { try { const t = await W.decodeImp(ih); if (await readGear(t, true)) saved = null; } catch (_) { $("#why").textContent = "That ChaseScore link could not be read."; }
      const h2 = new URLSearchParams(location.hash.slice(1)); h2.delete("imp"); history.replaceState(null, "", location.pathname + location.search + (h2.toString() ? "#" + h2 : "")); }
    if (saved) { $("#paste").value = saved; await readGear(saved, false); }
    const my = opt.p === "mine" || opt.p === "ready"; if (my && (!imp || !Sp.sims(opt.spec)) || !my && !Sp.presets(g, opt.spec).some(p => p.key === opt.p)) opt.p = home();
    Object.assign(simOpt, X.fromLink(opt.s));
    const c0 = C.fromOpt(g, opt), m0 = (simOpt.set || {}).mob; setCond(!opt.mob && m0 ? C.change(g, c0, "mob", C.mobLabel(m0)) : c0);   // an older link kept the enemy type with the sim's settings
    simOpt.scene = X.SCENES.some(s => s[0] === opt.scene) ? opt.scene : opt.scen === "mt" ? "adds" : "one"; if (tank()) simOpt.scene = "one"; opt.scen = simOpt.scene === "pack" || simOpt.scene === "adds" ? "mt" : "st";
    quizSt.shared = Q.parse(opt.quiz, arms() ? "arms" : "fury"); if (!quizSt.shared) opt.quiz = ""; useBase(); kit = M.unpack(opt.k) || kit; hideFor(preset().group); ready = true; H.all("main [data-sec]").forEach(x => { if (x.querySelector(".load, [data-retry]")) x.innerHTML = ""; }); drawAll();
  }
  init();
})();
