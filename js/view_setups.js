// Your setups: a kit saved per fight, kept in this browser (localStorage "htw-setups"). Wear one, copy it for ChaseScore,
// compare two and see what to swap between fights. Item marks (use / keep for another fight / never) for the items an
// import says you own; "Best kit from what I own" leaves "never" items out. Shape of a setup: { name, boss, scen, k }.
(function (root) {
  "use strict";
  const node = typeof module !== "undefined" && module.exports;
  const U = node ? require("./ui.js") : root.GuideUI, M = node ? require("./model.js") : root.GuideModel, F = node ? require("./view_fights.js") : root.ViewFights;
  const MAX = 40, MARKS = [["use", "Use"], ["keep", "Keep for another fight"], ["never", "Never"]];
  // a setup as stored: anything malformed is dropped, so a hand-edited store cannot break the page
  function clean(list) {
    if (!Array.isArray(list)) return [];
    return list.filter(x => x && typeof x.name === "string" && M.unpack(x.k)).slice(0, MAX)
      .map(x => ({ name: x.name.slice(0, 40), boss: typeof x.boss === "string" ? x.boss : "", scen: x.scen === "mt" ? "mt" : "st", k: x.k }));
  }
  function add(list, name, boss, scen, kit) {
    const s = { name: String(name || "").trim().slice(0, 40) || "Setup", boss: boss || "", scen: scen === "mt" ? "mt" : "st", k: M.pack(kit) };
    return clean([s].concat(list.filter(x => x.name.toLowerCase() !== s.name.toLowerCase())));
  }
  const bossName = (g, key) => { const b = key && F.find(g, key); return b ? b.name : "Any fight"; };
  function swapsHtml(items, a, b) {
    const sw = M.swapList(M.unpack(a.k), M.unpack(b.k));
    if (!sw.length) return "<p class='muted'>" + U.esc(a.name) + " and " + U.esc(b.name) + " are the same kit.</p>";
    return "<p><b>From " + U.esc(a.name) + " to " + U.esc(b.name) + ":</b> " + sw.length + " to change.</p><ul class='tl'>" +
      sw.map(x => "<li>" + U.esc(M.LABEL[x.slot] || x.slot) + ": " + (x.from[0] ? U.esc((items[String(x.from[0])] || {}).n || "item " + x.from[0]) : "nothing") + " to " +
        (x.to[0] ? U.esc((items[String(x.to[0])] || {}).n || "item " + x.to[0]) : "nothing") + (x.from[0] === x.to[0] ? " (enchant only)" : "") + "</li>").join("") + "</ul>";
  }
  function marksHtml(items, kit, owned, marks) {
    const worn = new Set(M.SLOTS.map(s => M.id(kit, s))), list = [...new Set((owned || []).map(Number))].filter(i => items[String(i)] && Array.isArray(items[String(i)].sl) && !worn.has(i));
    if (!list.length) return "";
    list.sort((a, b) => (items[String(a)].n > items[String(b)].n) - (items[String(a)].n < items[String(b)].n));
    return "<details class='more'><summary>Mark your items (" + list.length + " you own and can wear)</summary><p class='muted'>Never: Best kit from what I own leaves it out.</p><ul class='marks'>" +
      list.map(i => "<li>" + U.esc(items[String(i)].n) + " <select data-mark='" + i + "' aria-label='Mark " + U.esc(items[String(i)].n) + "'>" +
        MARKS.map(([v, t]) => "<option value='" + v + "'" + (((marks || {})[i] || "use") === v ? " selected" : "") + ">" + t + "</option>").join("") + "</select></li>").join("") + "</ul></details>";
  }
  function render(g, items, list, kit, _scen, boss, cmp, owned, marks) {
    const opts = [["", "Any fight"]].concat(g.fights.flatMap(r => r.bosses.map(b => [b.key, b.name])));
    const rows = list.map((s, i) => {
      const n = M.swapList(kit, M.unpack(s.k)).length;
      return "<li class='setrow'><label><input type='checkbox' data-setcmp='" + i + "'" + ((cmp || []).includes(i) ? " checked" : "") + "> <b>" + U.esc(s.name) + "</b></label> <small class='muted'>" + U.esc(bossName(g, s.boss)) + (s.scen === "mt" ? ", pack" : "") + ", " + (n ? n + " slots differ from what you wear" : "what you wear now") + "</small> " +
        "<button type='button' class='ghost' data-setwear='" + i + "'>Wear</button><textarea class='csset' readonly hidden>" + U.esc(F.csSet(s.name, M.unpack(s.k))) + "</textarea><button type='button' class='ghost' data-copy>Copy for ChaseScore</button><button type='button' class='ghost' data-setdel='" + i + "'>Delete</button></li>";
    }).join("");
    const two = (cmp || []).filter(i => list[i]).slice(0, 2);
    return "<section class='setups'><h3>Your setups</h3><p class='muted'>Save the kit you wear for a fight, then swap between fights. Kept in this browser.</p>" +
      "<div class='setnew'><input type='text' maxlength='40' placeholder='Name, e.g. Bandalar' data-setname aria-label='Setup name'> <select data-setboss aria-label='Fight'>" +
      opts.map(([k, t]) => "<option value='" + U.esc(k) + "'" + (k === (boss || "") ? " selected" : "") + ">" + U.esc(t) + "</option>").join("") + "</select> <button type='button' class='ghost' data-setsave>Save this kit</button></div>" +
      (rows ? "<ul class='setlist'>" + rows + "</ul>" + (two.length === 2 ? swapsHtml(items, list[two[0]], list[two[1]]) : "<p class='muted'>Tick two to see what to swap between them.</p>") : "<p class='muted'>No setups yet.</p>") +
      marksHtml(items, kit, owned, marks) + "</section>";
  }
  const api = { MAX, clean, add, render, swapsHtml };
  if (node) module.exports = api; else root.ViewSetups = api;
})(typeof window !== "undefined" ? window : globalThis);
