// The three ways to play a warrior, and what each one has on this page: its ready-made kits, its tabs, and whether our sim plays it.
// Arms and Fury run in the page's sim (data/sim.json holds both rotations); Protection kits were simmed ahead of time. No DOM.
(function (root) {
  "use strict";
  const node = typeof module !== "undefined" && module.exports;
  const U = node ? require("./ui.js") : root.GuideUI;
  const LIST = [{ key: "arms", label: "Arms", icon: "ability_rogue_eviscerate", say: "Two-hander, Mortal Strike" },
    { key: "fury", label: "Fury", icon: "ability_warrior_innerrage", say: "Dual wield, Bloodthirst" },
    { key: "prot", label: "Protection", icon: "inv_shield_06", say: "Tank" }];
  const ARMS = "arms_raid", HOME = { arms: ARMS, fury: "phase1", prot: "tank_main" };
  const TABS = { fury: ["gear", "settings", "talents", "rotation", "results", "stats", "fights", "quiz", "guide"],
    arms: ["gear", "settings", "talents", "rotation", "results", "stats", "fights", "quiz", "guide", "arms"], prot: ["gear", "talents", "fights"] };
  const of = v => LIST.some(s => s.key === v) ? v : "fury", get = v => LIST.find(s => s.key === of(v));
  // a tab whose name follows the spec: "" = the name in index.html stands
  const tabLabel = (spec, tab) => tab === "guide" ? "New to " + get(spec).label + "?" : "";
  const ofPreset = p => !p ? "fury" : U.own(p, "spec") || (p.group === "Tank" ? "prot" : "fury");
  // the Arms ready-made kits live in guide.json "arms": the raid kit in .kits, the pre-raid ones in .more (each a preset of its own:
  // key, group, label, note, kits). This files them with the other presets, once, as spec "arms", pre-raid first as for Fury.
  function attach(g) {
    if (!g || !Array.isArray(g.presets) || g.presets.some(p => p.key === ARMS)) return g; const a = U.own(g, "arms");
    if (!a || !a.kits || !a.kits.st || !a.kits.st.kit) return g;
    for (const m of Array.isArray(a.more) ? a.more : []) if (m && typeof m.key === "string" && /^arms_\w+$/.test(m.key) && m.kits && m.kits.st && m.kits.st.kit && !g.presets.some(p => p.key === m.key))
      g.presets.push({ key: m.key, spec: "arms", group: String(m.group || "Pre-raid"), label: String(m.label || m.key), note: String(m.note || ""), kits: m.kits });
    g.presets.push({ key: ARMS, spec: "arms", group: "Raid", label: "Best in slot",
      note: "Hyjal, Barrow Deeps and Onyxia drops with a two-hander. No PvP rank weapons, as in the Fury kits", kits: a.kits });
    return g;
  }
  const presets = (g, spec) => g.presets.filter(p => ofPreset(p) === of(spec));
  const home = (g, spec) => { const k = HOME[of(spec)]; return g.presets.some(p => p.key === k) ? k : (presets(g, spec)[0] || g.presets[0]).key; };
  const tabs = spec => TABS[of(spec)], sims = spec => of(spec) !== "prot";
  // which of the three a talent string is: the tree with the most points
  function ofTalents(str) {
    const n = String(str || "").split("-").map(p => p.split("").reduce((a, c) => a + (Number(c) || 0), 0)); while (n.length < 3) n.push(0);
    return n[0] + n[1] + n[2] === 0 ? "" : n[2] > n[0] && n[2] > n[1] ? "prot" : n[0] > n[1] ? "arms" : "fury";
  }
  // the points a talent string puts in each talent, in the trees' own order (guide.json talent_tree): [[...arms], [...fury], [...prot]]
  const points = (g, str) => { const p = String(str || "").split("-"); return g.talent_tree.map((tr, i) => tr.talents.map((x, j) => Math.min(x.max, Number((p[i] || "")[j]) || 0))); };
  // the switch itself, wowsims' way: the class, then one button a spec
  function bar(spec) {
    const cur = of(spec);
    return "<div class='specbar' role='group' aria-label='Spec'>" + LIST.map(s => "<button type='button' class='specb' data-spec='" + s.key + "' aria-pressed='" + (s.key === cur) + "' title='" + U.esc(s.say) + "'>" +
      U.ic(s.icon, 36, "") + "<span>" + s.label + "</span></button>").join("") + "</div>";
  }
  const api = { LIST, ARMS, HOME, TABS, of, get, ofPreset, attach, presets, home, tabs, tabLabel, sims, ofTalents, points, bar };
  if (node) module.exports = api; else root.GuideSpec = api;
})(typeof window !== "undefined" ? window : globalThis);
