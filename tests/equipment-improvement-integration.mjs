import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {runInNewContext} from "node:vm";
const src=await readFile(new URL("../scripts/h0d-creature-builder.js",import.meta.url),"utf8");
const extract=name=>{
  const start=src.indexOf("function "+name+"(");
  assert.ok(start>=0,name);
  const end=src.indexOf("\n}\n",start);
  assert.ok(end>start,name);
  return src.slice(src.slice(0,start).endsWith("async ")?start-6:start,end+2);
};
const t={id:"tpl",system:{props:{},templateSystemUniqueVersion:1},img:"test"};
let provider;
const ns="test";
const ctx={clone:x=>structuredClone(x),tmApi:()=>provider,templateVersion:()=>1,
  foundry:{utils:{mergeObject:(a,b)=>({...a,...b}),randomID:()=>"new"}},
  MODULE_ID:ns,itemTemplateForKind:()=>t};
const names=["systemFromTemplate","prepareGeneratedEquipmentProps","forceTemplateAndProps","itemData","creatureEquipmentIdentity","indexCreatureEquipmentPlans","matchCreatureEquipment"];
const api=runInNewContext(names.map(extract).join("\n")+"\n({"+names.join(",")+"})",ctx);
const rows=[{kind:"weapon",entry:{key:"same",name:"Bite",props:{damage:"1d4"}}},
 {kind:"armor",entry:{key:"same",name:"Hide",props:{defense:2}}},
 {kind:"modifier",entry:{key:"mutation",name:"Mutation",props:{custom:3},component:{type:"bio"}}}];
assert.throws(()=>api.itemData(rows[0].entry,"weapon"),/Template Manager compatible/);
provider={planEquipmentImprovementDefaults:()=>({applicable:true,additions:{slot:false,value:"0"}})};
const payload=rows.map(r=>api.itemData(r.entry,r.kind));
assert.equal(payload[0].system.props.slot,false);
assert.equal(payload[1].system.props.defense,2);
assert.equal(payload[2].system.props.slot,undefined);
assert.equal(payload[2].flags[ns].bioComponent.type,"bio");
const plans=api.indexCreatureEquipmentPlans(rows,payload);
const docs=payload.map((p,i)=>({id:String(i),getFlag:(scope,key)=>p.flags[scope]?.[key],system:{props:{}},async update(patch){if(patch.system)this.system={props:{}};else this.system.props=patch["system.props"];}}));
const matched=api.matchCreatureEquipment(plans,[...docs].reverse());
assert.equal(matched.map(x=>x.doc.id).join(","),"0,1,2");
for(const {doc,row} of matched)await api.forceTemplateAndProps(doc,t,row.entry.props,row.kind);
assert.equal(docs[0].system.props.damage,"1d4");
assert.equal(docs[0].system.props.slot,false);
assert.equal(docs[1].system.props.defense,2);
assert.equal(docs[2].system.props.custom,3);
assert.equal(docs[2].system.props.slot,undefined);
assert.throws(()=>api.matchCreatureEquipment(plans,docs.slice(1)),/incomplète/);
assert.throws(()=>api.matchCreatureEquipment(plans,[docs[0],docs[0],docs[2]]),/dupliquée/);
assert.throws(()=>api.indexCreatureEquipmentPlans([rows[0],rows[0]],[payload[0],payload[0]]),/dupliquée/);
const unknown={...docs[0],getFlag:(_s,k)=>k==="kind"?"weapon":"unknown"};
assert.throws(()=>api.matchCreatureEquipment(plans,[unknown,docs[1],docs[2]]),/inconnue/);
provider={planEquipmentImprovementDefaults:()=>({applicable:true,additions:{damage:0}})};
assert.throws(()=>api.itemData(rows[0].entry,"weapon"),/non additive/);
const build=extract("buildCreature");
assert.ok(build.indexOf("const plans=indexCreatureEquipmentPlans")<build.indexOf("await ensureFolder"));
assert.ok(build.indexOf('if (actor && mode === "skip")')<build.indexOf("const plans=indexCreatureEquipmentPlans"));
assert.ok(build.includes("const matched=matchCreatureEquipment(plans,created)"));
console.log("OK — creature equipment defaults, reversed return order, stable identity, mutations untouched, P0 preflight.");
