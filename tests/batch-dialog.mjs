import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const source=await readFile(new URL("../scripts/h0d-creature-builder.js",import.meta.url),"utf8");
assert.match(source,/DialogV2\.wait\(\{/,"dialog stays open until explicit close");
assert.doesNotMatch(source,/DialogV2\.input\(\{/,"do not use one-shot input");
assert.match(source,/data-h0d-run/,"manual execute button exists");
assert.match(source,/data-h0d-status/,"feedback appears inside dialog");
assert.match(source,/type="button" data-h0d-run/,"execute must never submit/close the form");
assert.match(source,/buttons:\[\{action:"close"/,"there is an explicit close button");
assert.match(source,/new FormData\(form\)/,"current selections must be read each run");
assert.match(source,/button\.disabled=true/,"double-click protection");
assert.match(source,/<select name="mode">\s*<option value="skip">/,"safe default must be first option");
assert.match(source,/finally\{/,"button re-enables on success/failure");
assert.match(source,/DialogV2\.confirm\(\{/,"destructive actions need confirmation");
console.log("OK: h0d-creature-builder stays open for repeated generation with guarded destructive actions.");

// H0D-01B: run the actual function against an existing Actor without writes.
const {runInNewContext}=await import("node:vm");
const start=source.indexOf("async function buildCreature(");assert.ok(start>=0);const end=source.indexOf("\n}\n",start);assert.ok(end>start);
let writes=0;const actor={getFlag:(_m,k)=>k==="generated"?true:k==="creatureKey"?"x":null,delete(){writes++;throw Error("unexpected delete");},deleteEmbeddedDocuments(){writes++;throw Error("unexpected delete items");}};
const build=runInNewContext(source.slice(start,end+2)+"\nbuildCreature",{templateState:()=>({ok:true}),CREATURES:new Map([["x",{label:"X"}]]),game:{actors:[actor]},MODULE_ID:"test",template(){writes++;throw Error("unexpected template access");}});
assert.equal(await build("x",{mode:"skip"}),actor);for(const mode of ["update","replace"])await assert.rejects(build("x",{mode}),/H0D P0/);assert.equal(writes,0);
console.log("OK P0: existing creature Actor protected without writes.");
