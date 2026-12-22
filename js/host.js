// Where the page lives. On its own site it owns the whole document. Inside another site (foreverdiff.gg) that site sets window.GuideHost first:
// { root: the shadow root it is drawn in, base: "/guides-app/", data: "data/warrior/", tab: the tab this address opens on }.
// Everything that touches the document, its address or a file goes through here, so the same files run in both places unchanged.
(function (root) {
  "use strict";
  const given = root.GuideHost || {}, at = given.root || root.document, inside = !!given.root, base = given.base || "";
  const api = {
    inside, tab: given.tab || "",
    one: s => at.querySelector(s), all: s => at.querySelectorAll(s), on: (type, fn, capture) => at.addEventListener(type, fn, capture),
    active: () => at.activeElement, idle: () => { const a = at.activeElement; return !a || a === root.document.body; },
    top: () => inside ? at.querySelector(".gapp") || at : root.document.body,                       // where a floating box goes
    live: () => !inside || at.host.isConnected,                                               // false while another page of that site is open
    file: p => base + p, data: n => base + (given.data || "data/") + n + ".json"
  };
  root.Host = api;
})(typeof window !== "undefined" ? window : globalThis);
