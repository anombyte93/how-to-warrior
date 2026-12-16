// Hover tooltips for anything with data-tip="item:ID[:enchant]" | "spell:ID" | "set:ID". The text is Wowhead's, cleaned to plain
// formatting tags; the box is a popover, so it sits above the item list. Ctrl+click opens Wowhead. Touch: press and hold.
(function (root) {
  "use strict";
  const PATH = { item: "item", spell: "spell", set: "item-set" }, KEEP = { TABLE: 1, TBODY: 1, TR: 1, TD: 1, TH: 1, B: 1, SPAN: 1, DIV: 1, BR: 1, SMALL: 1 };
  function parse(tip) {
    const m = /^(item|spell|set):(\d{1,7})(?::(\d{1,6}))?$/.exec(String(tip || "")); if (!m || !Number(m[2])) return null;
    return { kind: m[1], id: Number(m[2]), ench: Number(m[3]) || 0, data: "https://nether.wowhead.com/tooltip/" + PATH[m[1]] + "/" + m[2] + "?dataEnv=16&locale=0" + (m[1] === "item" && m[3] ? "&ench=" + m[3] : ""), page: "https://www.wowhead.com/forever/" + PATH[m[1]] + "=" + m[2] };
  }
  const api = { parse };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; return; }
  const cache = new Map(); let box = null, on = null, at = [0, 0], ctx = () => ({});
  const load = p => { if (!cache.has(p.data)) cache.set(p.data, fetch(p.data).then(r => r.ok ? r.json() : null).catch(() => { cache.delete(p.data); return null; })); return cache.get(p.data); };
  function clean(node, out) {   // only formatting tags and their class; links become plain text, everything else is dropped
    for (const c of node.childNodes) {
      if (c.nodeType === 3) out.append(c.textContent);
      else if (c.nodeType === 1 && (KEEP[c.tagName] || c.tagName === "A")) { const e = document.createElement(c.tagName === "A" ? "span" : c.tagName); if (c.className && /^[\w -]+$/.test(c.className)) e.className = c.className; clean(c, e); out.append(e); }
    }
    return out;
  }
  function fill(p, d) {
    const out = document.createElement("div"); out.className = "tipin";
    if (!d || !d.tooltip) { out.textContent = "No tooltip on Wowhead yet."; return out; }
    // the enchant's own line, worded as the game does: "Enchanted: Strength +8"
    const html = d.tooltip.replace(/(<!--ee[^>]*-->)/, "$1Enchanted: ");
    clean(new DOMParser().parseFromString(html, "text/html").body, out);
    const c = ctx(p) || {};
    if (c.set) {
      for (const b of out.querySelectorAll("span, div, td")) for (const t of b.childNodes) if (t.nodeType === 3 && /\(0\/\d+\)/.test(t.textContent)) t.textContent = t.textContent.replace("(0/", "(" + c.set.count + "/");
      for (const s of out.querySelectorAll("span")) { const t = s.textContent.trim(), m = /^\((\d)\) ?Set ?:/.exec(t); if (m && s.children.length < 3) s.classList.add(c.set.count >= Number(m[1]) ? "lit" : "dim"); else if (!s.children.length && c.set.worn.includes(t)) s.classList.add("has"); }
    }
    const f = document.createElement("div"); f.className = "tipf"; f.textContent = "Ctrl+click to view on Wowhead"; out.append(f); return out;
  }
  function place() {
    const r = box.getBoundingClientRect(), W = document.documentElement.clientWidth, H = window.innerHeight, pad = 14;
    let x = at[0] + pad, y = at[1] + pad; if (x + r.width > W - 4) x = at[0] - r.width - pad; if (y + r.height > H - 4) y = at[1] - r.height - pad > 4 ? at[1] - r.height - pad : H - r.height - 4;
    box.style.left = Math.max(4, Math.min(x, W - r.width - 4)) + "px"; box.style.top = Math.max(4, y) + "px";
  }
  function hide() { on = null; if (box && box.matches(":popover-open")) box.hidePopover(); }
  async function show(el) {
    const p = parse(el.dataset.tip); if (!p) return hide(); on = el; const d = await load(p); if (on !== el || !el.isConnected) return;
    box.replaceChildren(fill(p, d)); if (box.matches(":popover-open")) box.hidePopover(); box.showPopover(); place();
  }
  api.start = fn => {
    ctx = fn || ctx; box = document.createElement("div"); box.id = "tip"; box.setAttribute("popover", "manual"); box.setAttribute("role", "tooltip"); document.body.append(box);
    const hit = e => e.target.closest && e.target.closest("[data-tip]");
    document.addEventListener("pointerover", e => { if (e.pointerType === "touch") return; const el = hit(e); at = [e.clientX, e.clientY]; if (el && el !== on) show(el); else if (!el) hide(); });
    document.addEventListener("pointermove", e => { if (e.pointerType === "touch") return; at = [e.clientX, e.clientY]; if (on && box.matches(":popover-open")) place(); });
    document.addEventListener("pointerout", e => { if (!e.relatedTarget) hide(); });
    document.addEventListener("focusin", e => { const el = hit(e); if (el && el.matches(":focus-visible")) { const r = el.getBoundingClientRect(); at = [r.right, r.top]; show(el); } else if (on) hide(); });
    document.addEventListener("contextmenu", e => { const el = hit(e); if (el && e.pointerType === "touch") { e.preventDefault(); at = [e.clientX, e.clientY]; show(el); } });
    document.addEventListener("pointerdown", e => { if (e.pointerType === "touch") hide(); });
    document.addEventListener("click", e => { const el = hit(e); if (el && (e.ctrlKey || e.metaKey)) { e.preventDefault(); e.stopImmediatePropagation(); window.open(parse(el.dataset.tip).page, "_blank", "noopener"); return; } hide(); }, true);
    document.addEventListener("scroll", hide, true); document.addEventListener("keydown", e => { if (e.key === "Escape") hide(); });
  };
  root.GuideTip = api;
})(typeof window !== "undefined" ? window : globalThis);
