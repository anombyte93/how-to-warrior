// Nothing private goes public. Names are checked as one-way hashes (so this file does not publish them), paths and
// private addresses as patterns. Every published file, case-insensitive, single words and word pairs.
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
const ROOT = new URL("..", import.meta.url).pathname;
const DECOY = "3a415edbb9b7ca7b";   // hash of a made-up word, to prove the check works
const DENY_HASH = new Set([DECOY, "fe28f9515ffd3705","8b3dd250fdbfd41c","3e544db6df5a9623","4f73594a9baadf60","fe9ba43b362f874e","e3e367654357ce9a","21558512ae0b5195","73bab644361fa5ec","a5cd1d7cbdd49c27"]);
const DENY = [/\/mnt\//, /\/home\//, /\bwsim\d/i, /\b(?:10|100|172|192)\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/, /contact@/i];
const h = s => createHash("sha256").update(s).digest("hex").slice(0, 16);
function files(dir) {
  return readdirSync(dir).flatMap(n => { const p = join(dir, n); if (n === ".git" || n === "node_modules") return [];
    return statSync(p).isDirectory() ? files(p) : [p]; });
}
test("sanitize: no private strings in any published file", () => {
  const hits = [];
  for (const f of files(ROOT)) {
    const t = readFileSync(f, "utf8"), rel = f.slice(ROOT.length);
    if (!rel.endsWith("sanitize.test.mjs")) for (const re of DENY) { const m = t.match(re); if (m) hits.push(rel + ": " + m[0]); }
    const w = t.toLowerCase().match(/[a-z]+/g) || [];
    for (let i = 0; i < w.length; i++) {
      if (DENY_HASH.has(h(w[i]))) hits.push(rel + ": word #" + i);
      if (i + 1 < w.length && DENY_HASH.has(h(w[i] + " " + w[i + 1]))) hits.push(rel + ": pair #" + i);
    }
  }
  assert.deepEqual(hits, []);
});
test("sanitize: the hash check catches a planted name", () => {
  assert.ok(DENY_HASH.has(h("zq" + "decoyword")), "decoy word hash is in the deny set");
});
