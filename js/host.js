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
  // The page moved to foreverdiff.gg in December 2026. Its old address sends you there with everything after the #, so saved links, shared kits
  // and the ChaseScore watcher's imports still open; a boss link opens on the guides page. What you had saved in the old address's browser storage
  // (gear, setups, item marks) goes along as "keep". Nothing after the # is sent to a server.
  const KEEP = ["htw-import", "htw-setups", "htw-marks"], enc = t => { let b = ""; for (const x of new TextEncoder().encode(t)) b += String.fromCharCode(x); return btoa(b).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
  const dec = t => new TextDecoder().decode(Uint8Array.from(atob(t.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0)));
  api.moved = (l, store) => {
    if (inside || !l || !/\.github\.io$/.test(l.hostname)) return ""; const h = l.hash || "", t = /(?:^#?|&)tab=(\w+)/.exec(h), k = {};
    for (const n of KEEP) { try { const v = store && store.getItem(n); if (v) k[n] = v; } catch (_) { /* storage is off: nothing was saved */ } } const keep = Object.keys(k).length ? enc(JSON.stringify(k)) : "";
    return "https://foreverdiff.gg/" + (t && t[1] === "fights" ? "guides" : "simulator") + (keep && keep.length < 400000 ? (h.length > 1 ? h + "&" : "#") + "keep=" + keep : h);
  };
  // the other end: what came along is stored where nothing of that kind is stored yet, and leaves the address
  api.unpackMove = () => {
    const h = new URLSearchParams(root.location.hash.slice(1)), k = h.get("keep"); if (!k) return; h.delete("keep"); const rest = h.toString();
    try { const o = JSON.parse(dec(k)); for (const n of KEEP) if (typeof o[n] === "string" && !root.localStorage.getItem(n)) root.localStorage.setItem(n, o[n]); } catch (_) { /* a cut-off link: open the page without it */ }
    root.history.replaceState(null, "", root.location.pathname + root.location.search + (rest ? "#" + rest : ""));
  };
  let shop = null; try { shop = root.localStorage; } catch (_) { /* storage is off */ }
  const to = api.moved(root.location, shop); if (to) root.location.replace(to);
  root.Host = api;
})(typeof window !== "undefined" ? window : globalThis);
