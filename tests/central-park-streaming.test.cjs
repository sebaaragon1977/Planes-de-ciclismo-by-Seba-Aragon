const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync(require('node:path').join(__dirname,'../central-park-real.js'),'utf8');
new vm.Script(source);
const start=source.indexOf('async function nearby(st){');
const end=source.indexOf('function teardown()',start);
assert.ok(start>=0 && end>start);
function harness(){
 let now=0,calls=0,fail=true;
 const window={};
 const context={window,R:()=>({Me:()=>({lat:40.78,lon:-73.97})}),S:()=>({d:0}),bounds:[-74,40.7,-73.9,40.9],mobile:false,performance:{now:()=>now},query:async()=>{calls++;if(fail)throw Error('offline');return [];},BUILD:'test',console:{warn(){}},THREE:{Group:class{}},addBuildings:()=>0,disposeGroup(){}};
 const nearby=vm.runInNewContext('('+source.slice(start,end).trim()+')',context);
 const st={tiles:new Map(),group:{add(){}},buildings:0};
 return {st,window,nearby,context,get calls(){return calls;},set now(v){now=v;},set fail(v){fail=v;}};
}
test('scenic VR skips requests',async()=>{const h=harness();h.window.__rvVRScenic=true;await h.nearby(h.st);assert.equal(h.calls,0);});
test('invalid coordinates skip requests',async()=>{const h=harness();h.context.R=()=>({Me:()=>({lat:NaN,lon:-73.97})});await h.nearby(h.st);assert.equal(h.calls,0);});
test('failed tile retries after cooldown',async()=>{const h=harness();await h.nearby(h.st);const key=[...h.st.tiles.keys()][0];assert.equal(h.st.tiles.get(key).failed,true);h.now=59999;h.fail=false;await h.nearby(h.st);assert.equal(h.st.tiles.get(key).failed,true);h.now=60000;await h.nearby(h.st);assert.equal(h.st.tiles.get(key).failed,undefined);});
