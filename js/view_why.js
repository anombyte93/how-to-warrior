// "Why this is different": our pre-raid pick beside the one another guide names, what each has, and what the sim says.
(function (root) {
  "use strict";
  const node = typeof module !== "undefined" && module.exports;
  const U = node ? require("./ui.js") : root.GuideUI, M = node ? require("./model.js") : root.GuideModel, W = node ? require("./why.js") : root.Why;
  const FIGHT = { one: "one boss", two: "2 enemies", pack: "a 5-enemy pack", adds: "a boss with adds" };
  // ans = { key: { d, e } }: their pick minus ours; a difference inside the error is called a tie
  function verdict(a, scene) {
    if (!a) return { cls: "muted", t: "Not simmed on this gear yet.", s: "" };
    const tie = Math.abs(a.d) <= Math.max(1, a.e), where = FIGHT[scene] || "this fight";
    return tie ? { cls: "gold", t: "A tie on " + where + ".", s: "tie" } : a.d < 0 ? { cls: "up", t: "Ours is " + U.fmt(-a.d) + " DPS better on " + where + ".", s: "ours +" + U.fmt(-a.d) } : { cls: "down", t: "Theirs is " + U.fmt(a.d) + " DPS better on " + where + ".", s: "theirs +" + U.fmt(a.d) };
  }
  const list = (title, ids, items) => "<div class='wcard'><small>" + title + "</small>" + ids.map(i => "<div>" + U.itemLink(i, items, 40) + "</div>").join("") + "</div>";
  function reason(d, items, a) {
    const ex = d.theirs.map(i => items[String(i)]).filter(x => x && x.rep === "Exalted"), L = [];
    if (ex.length) L.push(ex.map(x => x.n).join(" and ") + " needs an Exalted reputation. This list leaves those out, so you can finish it before the raid.");
    if (a && a.d > Math.max(1, a.e) && !ex.length) L.push("Theirs is better here, so wear it if you have it. We pick for a boss and for adds together.");
    const same = d.ours.map(i => items[String(i)]).filter(x => x && x.set);
    if (same.length) L.push("Ours counts toward a set, so its bonus is part of the number.");
    if (a && Math.abs(a.d) <= Math.max(1, a.e) && !ex.length) L.push("The gap is smaller than the error, so wear whichever you get first.");
    if (!L.length) L.push("We keep the item that does more in our sim with everything else on this list.");
    return L;
  }
  function render(diffs, refs, items, ans, st) {
    if (!diffs.length) return "";
    const R = k => refs.lists.find(x => x.key === k);
    return "<h3>Where our list is different, and why</h3><p class='muted'>Checked against two other guides. Open one for the evidence.</p><div class='whys'>" + diffs.map(d => {
      const a = (ans || {})[d.key], v = verdict(a, st.scene), s = W.stats(d, items), who = d.refs.map(k => R(k).name.replace(/ guide$/, "")).join(" and ");
      return "<details class='whyd' id='why-" + U.esc(d.key.replace(/[^\w]+/g, "-")) + "' data-whyd='" + U.esc(d.key) + "'" + (st.open === d.key ? " open" : "") + "><summary><b>" + d.slots.map(x => M.LABEL[x]).join(" and ") + "</b><span>" + d.ours.map(i => U.esc((items[String(i)] || {}).n || "empty")).join(" + ") + " <small>instead of</small> " + d.theirs.map(i => U.esc((items[String(i)] || {}).n || "")).join(" + ") + "</span>" + (v.s ? "<em class='" + v.cls + "'>" + v.s + "</em>" : "") + "</summary><div class='wbody'><div class='two'>" +
        list("Ours", d.ours, items) + list(U.esc(who), d.theirs, items) + "</div><p class='" + v.cls + "'><b>" + v.t + "</b></p>" + reason(d, items, a).map(x => "<p>" + U.esc(x) + "</p>").join("") +
        "<ul class='wstat'>" + (s.more.length ? "<li>Ours has more: " + U.esc(s.more.join(", ")) + "</li>" : "") + (s.less.length ? "<li>Theirs has more: " + U.esc(s.less.join(", ")) + "</li>" : "") + "</ul>" +
        (a ? "<p class='muted'>Evidence: " + a.n.toLocaleString("en-US") + " fights with each, same gear and buffs otherwise. Error &plusmn;" + U.fmt(a.e) + " DPS.</p>" : "") +
        "<div class='jump'><button type='button' class='prime' data-whyrun='" + U.esc(d.key) + "'" + (st.busy ? " disabled" : "") + ">Check it now</button><button type='button' class='ghost' data-whywear='" + U.esc(d.key) + "'>Wear theirs</button></div><p class='muted'>" + d.refs.map(k => { const r = R(k); return "<a href='" + U.esc(r.url) + "' target='_blank' rel='noopener'>" + U.esc(r.name) + "</a>, " + U.esc(r.date); }).join(" &middot; ") + "</p></div></details>"; }).join("") + "</div>";
  }
  const api = { render, verdict, reason };
  if (node) module.exports = api; else root.ViewWhy = api;
})(typeof window !== "undefined" ? window : globalThis);
