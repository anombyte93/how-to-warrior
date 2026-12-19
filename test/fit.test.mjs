// Numbers that follow the gear you wear (19 Dec 2026). Every item number was simmed alone on a ready-made kit, so a list could not see
// that a hit piece had gone. The fix prices each item's hit on a small baked curve (DPS against total hit) for the kit you are wearing.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const need = createRequire(import.meta.url), ROOT = new URL("../", import.meta.url), J = p => JSON.parse(readFileSync(new URL(p, ROOT), "utf8"));
const Sp = need("../js/spec.js"), M = need("../js/model.js"), P = need("../js/plan_runs.js");
const G = Sp.attach(J("data/guide.json")), I = J("data/items.json"), B = J("data/bake.json");
const ARMS = "|" + JSON.stringify({ t: "arms" }), SCENE = { st: "one", mt: "adds" };
// the ready-made kits the page sims, each with the fight its item list was measured on
const KITS = []; for (const p of G.presets) if (p.group !== "Tank" && !p.same) for (const sc of ["st", "mt"]) KITS.push({ key: p.key, sc, kit: M.kitOf(p, sc).kit, sg: p.spec === "arms" ? ARMS : "" });

test("hit curve: nine runs a kit, from 6% under its hit to 3% over", () => {
  assert.deepEqual(P.HIT, [-60, -50, -40, -30, -20, -10, 10, 20, 30]);
  const jobs = P.hit(KITS[0].kit, { scene: "one" }); assert.deepEqual(jobs.map(j => j.id), P.HIT.map(r => "h:" + r));
  jobs.forEach((j, n) => { assert.equal(j.opt.bonus.stats[17], P.HIT[n]); assert.equal(j.opt.bonus.stats.filter(Boolean).length, 1, "hit rating only"); assert.equal(j.opt.scene, "one"); assert.equal(j.kit, KITS[0].kit); });
});

test("hit curve: baked for every ready-made kit the page sims, on the fight its list was measured on, and it climbs to the kit's own hit", () => {
  assert.ok(KITS.length >= 8 && KITS.some(k => k.sg));
  for (const k of KITS) { const i = B.kits.indexOf(P.key(k.kit)), at = id => B.runs[i + "|" + SCENE[k.sc] + "|" + id + k.sg], name = k.key + " " + k.sc; assert.ok(i >= 0 && at("base"), name + ": its own run");
    const pts = [...P.HIT.filter(r => r < 0).map(r => at("h:" + r)), at("base")]; pts.forEach((p, n) => assert.ok(p && p[0] > 500, name + " h:" + (P.HIT[n] ?? 0)));
    for (let n = 1; n < pts.length; n++) assert.ok(pts[n][0] >= pts[n - 1][0] - 2 * Math.hypot(pts[n][1], pts[n - 1][1]), name + ": more hit is never worse below the kit's hit (" + pts[n - 1][0] + " -> " + pts[n][0] + ")");
    assert.ok(at("base")[0] - at("h:-60")[0] > 40, name + ": 6% hit is worth a lot"); for (const r of [10, 20, 30]) assert.ok(at("h:" + r), name + " h:" + r); }
});
