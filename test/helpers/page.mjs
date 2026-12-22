// The page without a browser: index.html's scripts run in order against a stand-in document that only remembers what was drawn
// where. It proves the wiring in js/guide.js, which no view test reaches: every tab draws from the real data files, a press does
// what it should, and the address keeps the options. No layout, no real events: a browser check is still needed for those.
import vm from "node:vm";
import { readFileSync } from "node:fs";
const ROOT = new URL("../../", import.meta.url), read = p => readFileSync(new URL(p, ROOT), "utf8");
const PAGES = ["gear", "settings", "talents", "rotation", "results", "stats", "fights", "quiz", "guide", "arms"];
// only what the page looks up by name exists; anything else is "not on the page", as in a browser before it is drawn
const KNOWN = /^(\[data-sec='[\w-]+'\]|#(picker|import|paste|read|forget|why|about)( \.opts)?|\.tabsbar( \[aria-selected='true'\])?|\[data-page='\w+'\] \[data-sec\])$/;
function el(extra) {
  return Object.defineProperties({}, Object.getOwnPropertyDescriptors(Object.assign(base(), extra)));
}
function base() {
  return ({ innerHTML: "", hidden: false, dataset: {}, style: {}, value: "", textContent: "", open: false, isConnected: true,
    addEventListener() {}, setAttribute() {}, getAttribute() { return null; }, querySelector() { return null; }, querySelectorAll() { return []; }, focus() {}, showModal() { this.open = true; }, close() { this.open = false; },
    get parentElement() { return el(); }, closest() { return null; }, matches() { return false; }, scrollIntoView() {}, remove() {}, append() {}, after() {}, replaceWith() {}, getBoundingClientRect() { return { top: 0, left: 0, right: 0, width: 0, height: 0 }; } });
}
// open the page at an address; phone = the narrow layout; data = { name: object } to stand in for a data file
export async function open(hash = "", { phone = false, data = {}, store = {}, host = null } = {}) {
  const els = new Map(), on = {}, sections = PAGES.map(p => el({ dataset: { page: p }, hidden: true })), bars = sections.filter(s => ["gear", "settings", "fights"].includes(s.dataset.page)).map(s => el({ closest: q => q === "section" ? s : null, page: s.dataset.page }));
  const get = s => { if (!KNOWN.test(s)) return null; if (!els.has(s)) els.set(s, el()); return els.get(s); };
  const location = { hash: hash ? "#" + hash : "", origin: "https://example.test", pathname: "/how-to-warrior/", search: "", reload() {} };
  const document = { body: el(), append() {}, activeElement: null, documentElement: el(), querySelector: get, createElement: () => el({ content: el() }),
    querySelectorAll: s => s === "main > section" ? sections : s === "[data-condbar]" ? bars : s === "dialog[open]" ? [...els.entries()].filter(([k, v]) => /^#(picker|import|about)$/.test(k) && v.open).map(x => x[1]) : [],
    addEventListener: (ev, fn) => { (on[ev] = on[ev] || []).push(fn); } };
  const ctx = { document, location, console, TextEncoder, TextDecoder, atob, btoa, Uint8Array, URLSearchParams, URL, setTimeout, clearTimeout, Promise, JSON, Math, navigator: { clipboard: { writeText: async () => {} } },
    history: { replaceState: (a, b, url) => { const i = String(url).indexOf("#"); location.hash = i < 0 ? "" : String(url).slice(i); } },
    localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } },
    CSS: { escape: s => String(s) }, matchMedia: () => ({ matches: phone }), scrollTo() {}, addEventListener() {}, scrollY: 0, innerHeight: 900,
    fetch: async url => { const m = (host ? /^\/guides-app\/data\/warrior\/(\w+)\.json$/ : /^data\/(\w+)\.json$/).exec(url); if (!m) return { ok: false }; return { ok: true, json: async () => (m[1] in data ? JSON.parse(JSON.stringify(data[m[1]])) : JSON.parse(read("data/" + m[1] + ".json"))) }; } };
  if (host) ctx.GuideHost = Object.assign({ root: Object.assign(document, { host: { isConnected: true } }) }, host);
  ctx.window = ctx; vm.createContext(ctx);
  for (const m of read("index.html").matchAll(/<script src="([^"]+)"><\/script>/g)) vm.runInContext(read(m[1]), ctx, { filename: m[1] });
  const html = s => (els.get(s.startsWith("#") ? s : "[data-sec='" + s + "']") || { innerHTML: "" }).innerHTML;
  for (let i = 0; i < 400 && !html("side"); i++) await new Promise(r => setTimeout(r, 10));   // the data files are in; the page has drawn
  if (!html("side")) throw new Error("the page never finished loading: " + html("cols").replace(/<[^>]+>/g, " ").slice(0, 200));
  // a press on, or a change of, the thing with this data- attribute: fire("click", "tab", "settings"), fire("change", "cond", "mob", { value: "Undead" })
  const fire = (ev, attr, val = "", more = {}) => { const sel = "[data-" + attr.replace(/[A-Z]/g, c => "-" + c.toLowerCase()) + "]", hit = q => q.split(",").some(x => x.trim().endsWith(sel)) || !!(more.also || []).find(a => q.trim() === a);
    const t = Object.assign(el(), more, { tagName: "BUTTON", dataset: Object.assign({ [attr]: val }, more.dataset) }); t.closest = q => hit(q) ? t : null; t.matches = q => hit(q);
    for (const fn of on[ev] || []) fn({ target: t, preventDefault() {}, stopImmediatePropagation() {}, dataTransfer: null }); return api; };
  const api = { html, fire, bar: p => (bars.find(b => b.page === p) || {}).innerHTML || "", hash: () => location.hash.slice(1), opts: () => Object.fromEntries(new URLSearchParams(location.hash.slice(1))), shown: () => sections.filter(s => !s.hidden).map(s => s.dataset.page), ctx, PAGES };
  return api;
}
