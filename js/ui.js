// Shared HTML helpers for the views. Images only from Wowhead's icon CDN and YouTube thumbnails; no video until a click.
(function (root) {
  "use strict";
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const ICON_RE = /^[a-z0-9_]+$/i, YT_RE = /^[A-Za-z0-9_-]{11}$/;
  const iconUrl = (n, size) => "https://wow.zamimg.com/images/wow/icons/" + (size > 36 ? "large" : "medium") + "/" + String(n).toLowerCase() + ".jpg";
  const TIP_RE = /^(item|spell|set):\d{1,7}(:\d{1,6})?$/, tip = t => TIP_RE.test(String(t || "")) ? " data-tip='" + t + "'" : "";
  const ic = (n, size = 36, alt = "", t = "") => n && ICON_RE.test(n)
    ? "<img class='ic'" + tip(t) + " width='" + size + "' height='" + size + "' loading='lazy' alt='" + esc(alt) + "' src='" + iconUrl(n, size) + "'>"
    : "<span class='ic' style='width:" + size + "px;height:" + size + "px'></span>";
  const wh = id => "https://www.wowhead.com/forever/item=" + Number(id);
  const Q = ["q0", "q1", "q2", "q3", "q4", "q5"];
  function itemLink(id, items, size = 0) {
    const it = items[String(id)];
    if (!id) return "<span class='muted'>empty</span>";
    const name = it ? it.n : "item " + Number(id);
    return (size ? ic(it && it.i, size, name) : "") + "<a class='" + (it ? Q[it.q] || "" : "") + "' href='" + wh(id) +
      "' target='_blank' rel='noopener' data-tip='item:" + Number(id) + "'>" + esc(name) + "</a>";
  }
  function yt(video, label) {
    if (!video || !YT_RE.test(String(video.id || ""))) return "";
    const start = Math.max(0, parseInt(video.start, 10) || 0);
    return "<button type='button' class='yt' data-yt='" + video.id + "' data-start='" + start + "' aria-label='Play video: " + esc(label) +
      "'><img alt='' loading='lazy' src='https://i.ytimg.com/vi/" + video.id + "/hqdefault.jpg'><span class='play' aria-hidden='true'>&#9654;</span>" +
      "<span class='vlbl'>" + esc(label) + "</span></button>";
  }
  const embed = (id, start) => YT_RE.test(String(id)) ? "https://www.youtube-nocookie.com/embed/" + id + "?autoplay=1&start=" + (Math.max(0, parseInt(start, 10) || 0)) : null;
  const mmss = s => Math.floor(s / 60) + ":" + String(Math.round(s % 60)).padStart(2, "0");
  const fmt = n => n == null ? "-" : (Math.round(n * 10) / 10).toFixed(1);
  const tabs = (group, opts, cur) => "<div class='tabs' role='tablist'>" + opts.map(([k, l]) => "<button type='button' data-opt='" + esc(group) +
    "' data-val='" + esc(k) + "' aria-pressed='" + (k === cur) + "'>" + esc(l) + "</button>").join("") + "</div>";
  // our own words about a thing, shown by the tooltip under the game's own text (tip.js): one line each, never printed on the page
  const note = l => { const t = [].concat(l || []).filter(Boolean); return t.length ? " data-note='" + esc(t.join("\n")) + "'" : ""; };
  // a small mark that opens the same words by mouse, keyboard or a tap
  const whyBtn = (l, name) => { const n = note(l); return n ? "<button type='button' class='whyq'" + n + " aria-label='" + esc("Why " + (name || "this") + ": " + [].concat(l).filter(Boolean).join(" ")) + "'>why</button>" : ""; };
  const own = (o, k) => o != null && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined;
  const api = { esc, note, whyBtn, tip, ic, iconUrl, wh, itemLink, yt, embed, mmss, fmt, tabs, own, YT_RE };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.GuideUI = api;
})(typeof window !== "undefined" ? window : globalThis);
