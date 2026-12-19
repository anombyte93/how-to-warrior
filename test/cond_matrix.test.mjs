import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { open } from "./helpers/page.mjs";
const get = createRequire(import.meta.url);
const C=get("../js/cond.js"), P=get("../js/plan_runs.js"), M=get("../js/model.js");
const items=get("../data/items.json"), g=P.enemies(get("../data/guide.json"),get("../data/sim.json"));
const bake=get("../data/bake.json");
function expectAllRuns(bake) {
  const ran=g.cond_meta.ran;
  assert.deepEqual([...ran].sort(),Object.keys(g.cond_kits).sort());
  const used=new Set();
  for (const key of ran) for (const night of [false,true]) {
    const d=C.desc(g,key),t=night?"Night":"Day",v=C.at(g,key,t);
    const c=d.kind==="boss"?C.ofBoss(g,d.boss,night):C.clean(g,{...d,night});
    const sc=d.scen||"st",scene=sc==="mt"?"adds":"one";
    const base=M.kitOf(M.preset(g,"phase1"),sc).kit;
    const k=v.state==="kit"?C.apply(items,base,v.v):base;
    assert.ok(k,key);
    const ix=bake.kits.indexOf(P.key(k));
    assert.notEqual(ix,-1,key+" "+t+" kit missing");
    function read(type, id, kits, mob) {
      const sig={}, cd=C.sig(items,c,kits,type);
      if (mob) sig.m=mob;
      if (cd) sig.cd=cd;
      const lookup=ix+"|"+type+"|"+id+(Object.keys(sig).length?"|"+JSON.stringify(sig):"");
      const result=bake.runs[lookup];
      assert.ok(result?.length===2 && Number.isFinite(result[0]) && result[0]>0 &&
        Number.isFinite(result[1]) && result[1]>=0, key+" "+t+" missing run "+lookup);
      used.add(lookup);
    }
    const mob=C.mobKey(c.mob),options={scene,night,area:c.area,set:{mob,cons:{},buffs:{}}};
    read(scene,"base",[k],mob);
    const changes=P.gains(k,options);
    assert.equal(changes.length,44);
    for(const x of changes) read(scene,x.id,[k],mob);
    const plan=P.types(g,k,{...options,scene:"one"}),ks=[k,...plan.map(p=>p.job.kit)];
    assert.equal(plan.length,6);
    for(const {base,job} of plan) for(const j of [base,job]) read("one",j.id,ks,"");
  }
  return used;
}
test("all selected kits have their own base, setting gains and enemy comparisons",()=>{
  assert.equal(g.cond_meta.ran.length,56);
  const cases=expectAllRuns(bake);
  const omitted=[...cases].find(key=>key.includes("|base|") && key.includes("Humanoid"));
  const broken={...bake,runs:{...bake.runs}};
  delete broken.runs[omitted];
  assert.throws(()=>expectAllRuns(broken),/missing run/);
});
test("the real Bandalar presets follow day and night without a synthetic bake",async()=>{
  for(const phone of [false,true]) {
    const p=await open("",{phone});
    for(const t of ["Night", "Day", "Night"]) {
      const gain = "+" + g.cond_kits["boss:hyjal_bandalar"][t].gain.toFixed(1);
      p.fire("click","tab","settings");
      p.fire("click","condboss","hyjal_bandalar",{dataset:{tod:t},also:["[data-tod]"]});
      assert.equal((p.html("settings").match(/class='gn/g)||[]).length,44);
      p.fire("click","tab","gear");
      const cols=p.html("cols").replace(/<[^>]+>/g," ");
      assert.match(cols,/Changed for Bandalar/);
      assert.ok(cols.includes(t) && cols.includes(gain+" DPS"));
      assert.match(p.html("cols"),/class='slot cond' data-slot='hands'/);
      assert.equal(p.opts().k,undefined);
      assert.equal((p.html("types").match(/DPS<\/b>|tie/g)||[]).length,6);
    }
    p.fire("click","slot","neck");p.fire("click","item","18404");
    const custom=p.opts().k;
    assert.ok(custom);
    p.fire("click","night","0"); assert.equal(p.opts().k,custom);
  }
});

test("all 112 condition buttons send the displayed gear, time and raid to the simulator",async()=>{
  const sim=get("../data/sim.json");
  let count=0;
  for (const key of g.cond_meta.ran) {
    const d=C.desc(g,key), sc=d.scen||"st", boss=d.kind==="boss";
    const p=await open("tab=settings");
    let sent;
    p.ctx.SimRun={stop(){},run:async req=>{
      sent=JSON.parse(JSON.stringify(req));
      return {avg:1000,se:1,sd:10,n:1000,by:{}};
    }};
    for(const t of ["Day","Night"]) {
      const id=key+" "+t;
      p.fire("click","tab","settings");
      p.fire("click",boss?"condboss":"condkey",boss?d.boss:key,{dataset:{tod:t},also:["[data-tod]"]});
      assert.equal((p.html("settings").match(/class='gn/g)||[]).length,44,id+" gains");
      const chosen=C.at(g,key,t),plain=M.kitOf(M.preset(g,"phase1"),sc).kit;
      const expected=chosen.state==="kit"?C.apply(items,plain,chosen.v):plain;
      assert.equal(p.opts().scen,sc,id);
      assert.equal(p.opts().k,undefined,id);
      p.fire("click","tab","gear");
      const chips=p.html("types"), worn=P.types(g,expected,{scene:"one"}).filter(t=>t.same).length;
      assert.equal((chips.match(/>worn<\/small>/g)||[]).length,worn,id+" worn");
      assert.equal((chips.match(/DPS<\/b>|tie/g)||[]).length,6-worn,id+" chips");
      assert.doesNotMatch(chips,/>\?<\/small>/,id);
      if(chosen.state==="kit") assert.match(p.html("cols"),/Changed for/,id);
      sent=undefined; p.fire("click","simrun"); await new Promise(done=>setImmediate(done));
      assert.ok(sent,id+" did not start");
      assert.equal(sent.encounter.timeOfDay,"AreaType"+t,id);
      const zone=Object.values(sim.bosses).find(z=>z.areaTypes?.length &&
        z.areaTypes.map(x=>x.slice(8)).sort().join(".")===d.area.split(".").sort().join("."));
      assert.equal(sent.encounter.zoneId,zone.zoneId,id);
      if(d.mob)assert.ok(sent.encounter.targets.every(target=>target.mobType===C.mobKey(d.mob)),id);
      assert.deepEqual(sent.raid.parties[0].players[0].equipment.items.map(v=>[v.id||0,v.enchant||0]),
        sim.slots.map(s=>[Number(expected[s]?.[0])||0,Number(expected[s]?.[1])||0]),id);
      count++;
    }
  }
  assert.equal(count,112);
});

