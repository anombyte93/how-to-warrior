import test from "node:test"; import assert from "node:assert/strict"; import { readFileSync, readdirSync } from "node:fs"; import { open } from "./helpers/page.mjs";
const D = new URL("../js/", import.meta.url), js = readdirSync(D).filter(f => f.endsWith(".js") && f !== "host.js");
test("host: only host.js looks things up in the document or knows where files live, so ForeverDiff can run the same files", () => {
  for (const f of js) { const s = readFileSync(new URL(f, D), "utf8"); assert.ok(!/document\.(querySelector|activeElement|body)/.test(s), f + " looks in the document itself"); assert.ok(!/fetch\(\s*["'`](data|sim|js)\//.test(s) && !/Worker\(\s*["'`]/.test(s), f + " names a file path itself"); }
});
test("host: inside another site the page draws from that site's paths, opens on the tab it is given, and leaves the address alone once you are elsewhere", async () => {
  const h = { base: "/guides-app/", data: "data/warrior/", tab: "fights" }, p = await open("", { host: h }); assert.equal(p.opts().tab, "fights"); assert.match(p.html("boss") + p.html("fights"), /Hyjal/);
  const q = await open("tab=gear&spec=arms", { host: h }); assert.equal(q.opts().tab, "gear", "a link's own tab wins"); assert.match(q.html("cols"), /data-slot='head'/);
});
test("host: the old address forwards with its whole link, a boss link to the guides page; any other address stays put", async () => {
  const { ctx } = await open(""), m = (h, hash) => ctx.Host.moved({ hostname: h, hash }), O = "someone.github.io"; assert.equal(m(O, ""), "https://foreverdiff.gg/simulator"); assert.equal(m(O, "#imp=ab_-c&spec=arms"), "https://foreverdiff.gg/simulator#imp=ab_-c&spec=arms");
  assert.equal(m(O, "#spec=arms&tab=fights&boss=onyxia"), "https://foreverdiff.gg/guides#spec=arms&tab=fights&boss=onyxia"); assert.equal(m("127.0.0.1", "#x"), ""); assert.equal(m("foreverdiff.gg", "#x"), "");
});
