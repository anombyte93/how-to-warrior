// Conditions, drawn: the bar over Gear, Settings and Boss guides (day or night, enemy type, area, and one line saying which),
// and the Settings section that lists every fight and combination the sims were made for, by day and at night.
(function (root) {
  "use strict";
  const node = typeof module !== "undefined" && module.exports;
  const U = node ? require("./ui.js") : root.GuideUI, C = node ? require("./cond.js") : root.Cond;
  const sel = (k, label, list, cur) => "<label class='sel'>" + label + "<select data-cond='" + k + "'>" + list.map(([v, l]) => "<option value='" + U.esc(v) + "'" + (v === cur ? " selected" : "") + ">" + U.esc(l) + "</option>").join("") + "</select></label>";
  function bar(g, c) {
    const x = C.boss(g, c.boss);
    return "<div class='condbar' role='group' aria-label='Conditions'><b class='cbt'>Conditions</b><div class='seg cseg' role='group' aria-label='Time of day'>" + [["0", "Day"], ["1", "Night"]].map(([v, l]) => "<button type='button' data-night='" + v + "' aria-pressed='" + (c.night === (v === "1")) + "'>" + l + "</button>").join("") + "</div>" +
      sel("mob", "Enemy type", [["", "Any"]].concat(C.MOBS.map(m => [m.label, m.label])), c.mob) + sel("area", "Area", C.areaOptions(g, c.area), c.area) +
      "<p class='cnow' aria-live='polite'>Now: <b>" + U.esc(C.words(g, c)) + "</b>" + (x ? " <span class='tag raid'>" + U.esc(C.short(x.b)) + "</span>" : C.custom(c) ? " <span class='tag'>custom</span>" : "") + "</p></div>";
  }
  const FIGHT = { st: "One boss", mt: "Boss + adds" };
  const cell = x => x.state === "kit" ? "<b class='up'>+" + U.fmt(x.v.gain) + "</b>" : x.state === "same" ? "<span class='muted'>simmed, no change</span>" : "<span class='ns'>not simmed yet</span>";
  const kit = (items, x) => x.state === "kit" ? C.stepWords(items, x.v) : x.state === "same" ? "the raid kit as it is" : "not simmed yet";
  // the two answers in words; said once when day and night agree
  function changes(items, r) { const d = kit(items, r.Day), n = kit(items, r.Night); return d === n ? (r.Day.state !== "kit" ? "" : r.Day.any && r.Night.any ? "Time of day not set: " : "Day and night: ") + d : "Day: " + d + ". Night: " + n; }
  function row(g, items, r, cur, tod) {
    const on = r.key === cur, attr = r.kind === "boss" ? "data-condboss='" + U.esc(r.boss) + "'" : r.kind === "generic" ? "data-condkey='" + U.esc(r.key) + "'" : "";
    const nm = r.kind === "boss" ? r.name : r.kind === "generic" ? FIGHT[r.scen] + (r.raid ? " in " + r.raid : "") : "Other: " + r.key.replace(/[^A-Za-z0-9]+/g, " ").trim();
    const mob = r.kind === "other" ? "" : r.mob || (r.trash ? "Mixed" : "Any"), area = r.kind === "other" ? "" : C.areaWords(r.area) || "Any";
    const gain = t => "<span role='cell' data-l='" + (t === "Day" ? "By day" : "At night") + "'>" + (attr ? "<button type='button' class='cg' data-tod='" + t + "' aria-pressed='" + (on && tod === t) + "'>" + cell(r[t]) + "</button>" : cell(r[t])) + "</span>";
    return "<div class='cr" + (attr ? "" : " other") + "' role='row' " + attr + (on ? " aria-current='true'" : "") + "><span role='rowheader'>" + (attr ? "<button type='button' class='cn'>" + U.esc(nm) + "</button>" : "<b class='cn'>" + U.esc(nm) + "</b>") + "</span>" +
      "<span role='cell' data-l='Enemy'>" + U.esc(mob) + "</span><span role='cell' class='ca' data-l='Area'>" + U.esc(area) + "</span>" + gain("Day") + gain("Night") + "<span role='cell' class='cw'>" + U.esc(changes(items, r)) + "</span></div>";
  }
  // The Settings section: every boss and trash by raid, then the rows that are not one boss's. A press on a row loads its
  // conditions (and its boss); a press on its day or night number loads that time of day too. No <table>: the rows fold on a phone.
  function section(g, items, c, scen, shut) {
    const t = C.table(g), m = g.cond_meta || {}, cur = C.find(g, c, scen), tod = C.tod(c), rule = typeof m.rule === "string" && m.rule ? m.rule : "3 DPS", say = v => typeof v === "number" ? v.toLocaleString("en-US") + " fights" : typeof v === "string" ? v : "";
    const made = [typeof m.sim === "string" ? m.sim : "", say(m.fights)].filter(Boolean).join(", ");
    const head = "<div class='ch' role='row'><span role='columnheader'>Fight</span><span role='columnheader'>Enemy type</span><span role='columnheader' class='ca'>Area</span><span role='columnheader'>By day, DPS</span><span role='columnheader'>At night, DPS</span><span role='columnheader'>Kit changes</span></div>";
    return "<details class='condsec' data-grp='cond'" + (shut && shut.cond ? "" : " open") + "><summary>Conditions: every fight, by day and at night</summary>" +
      "<p>The raid best-in-slot kit, simmed for each fight's enemy type, area and time of day. The number is what the changed kit gains; a kit changes only for " + U.esc(rule) + " or more. Press a row to load it.</p>" +
      "<p class='muted'>Simulate fights under the conditions in the bar: its enemy type, area and time of day. A boss fight keeps its own area.</p>" + (made ? "<div class='cmeta muted'>Made with " + U.esc(made) + ".</div>" : "") +
      "<div class='condt' role='table' aria-label='Conditions simmed'>" + head + t.raids.map(r => "<h4 class='cgh'>" + U.esc(r.raid) + " <small>" + U.esc(C.areaWords(r.area)) + "</small></h4>" + r.rows.map(x => row(g, items, x, cur, tod)).join("")).join("") +
      (t.rest.length ? "<h4 class='cgh'>Any fight <small>not one boss's own</small></h4>" + t.rest.map(x => row(g, items, x, cur, tod)).join("") : "") + "</div></details>";
  }
  // The line over the gear. info = { state, v, rec: the raid kit with the changes worn (null when a slot is not given), plain: the
  // raid kit, worn: the kit on screen, shown: the page is wearing rec, other: another ready-made kit is on, tank, any: simmed with no time of day,
  // unbaked: the page has no numbers made ahead of time for rec, so it is offered and not worn }.
  // A kit that was edited or imported is never replaced: it gets the recommendation and a button.
  function gearLine(g, items, c, info) {
    const i = info || {}; if (i.tank) return ""; const box = h => "<div class='condl' aria-live='polite'>" + h + "</div>";
    if (i.state === "same") return box("<span class='muted'>Simmed for these conditions: the kit stays as it is.</span>"); if (i.state !== "kit") return box("<span class='muted'>Not simmed for these conditions yet.</span>");
    const tag = U.esc(C.tag(g, c, i.any)), names = i.rec ? C.changes(items, i.plain, i.rec).map(x => x.name).join(", ") || "nothing: the raid kit wears it all already" : C.stepWords(items, i.v), gain = " <b class='up'>+" + U.fmt(i.v.gain) + " DPS</b>", wear = " <button type='button' class='ghost' data-condwear>Wear recommended kit</button>" + (i.unbaked ? " <small class='muted'>Numbers for this kit are not made ahead of time: wear it, then work them out.</small>" : "");
    if (i.shown) return box("<b>Changed for " + tag + ":</b> " + U.esc(names) + gain); if (!i.rec) return box("<b>Recommended for " + tag + ":</b> " + U.esc(names) + gain);
    if (i.other) return box("<b>For the raid best-in-slot kit, " + tag + ":</b> " + U.esc(names) + gain + wear); if (C.sameKit(i.worn, i.rec)) return box("<span class='muted'>You wear the recommended kit for " + tag + ".</span>");
    return box("<b>Recommended for " + tag + ":</b> " + U.esc(names) + gain + wear);
  }
  const api = { bar, section, gearLine };
  if (node) module.exports = api; else root.ViewCond = api;
})(typeof window !== "undefined" ? window : globalThis);
