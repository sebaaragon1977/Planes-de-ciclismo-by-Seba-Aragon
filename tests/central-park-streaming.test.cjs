const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {spawnSync}=require('node:child_process');
const source=fs.readFileSync(require('node:path').join(__dirname,'../central-park-real.js'),'utf8');

test('whole file parses as an ES module',()=>{
 const result=spawnSync(process.execPath,['--input-type=module','--check'],{input:source,encoding:'utf8'});
 assert.ifError(result.error);
 assert.equal(result.status,0,result.stderr);
});

const start=source.indexOf('async function nearby(st){');
const end=source.indexOf('function teardown()',start);
assert.ok(start>=0 && end>start,'nearby function not found');
const nearbySource='('+source.slice(start,end).trim()+')';
function harness({mobile=false}={}){
 let now=0,fail=true,position={lat:40.78,lon:-73.97};
 const calls=[],disposed=[];
 const window={};
 const context={
  window,R:()=>({Me:()=>position}),S:()=>({d:0}),
  bounds:[-73.987,40.761,-73.946,40.805],mobile,
  performance:{now:()=>now},
  query:async(_st,_service,box)=>{calls.push(Array.from(box));if(fail)throw Error('offline');return [];},
  BUILD:'test',console:{warn(){}},THREE:{Group:class{}},addBuildings:()=>2,disposeGroup:g=>disposed.push(g)
 };
 const nearby=vm.runInNewContext(nearbySource,context);
 const st={tiles:new Map(),group:{add(){}},buildings:0};
 return {st,window,nearby,context,calls,disposed,set now(v){now=v;},set fail(v){fail=v;},set position(v){position=v;}};
}

for(const mobile of [false,true]){
 test('scenic VR skips new requests ('+(mobile?'mobile':'desktop')+')',async()=>{
  const h=harness({mobile});h.window.__rvVRScenic=true;
  await h.nearby(h.st);assert.equal(h.calls.length,0);
  h.window.__rvVRScenic=false;await h.nearby(h.st);assert.equal(h.calls.length,1);
 });
}
test('invalid or out-of-area coordinates skip requests',async()=>{
 const h=harness();
 for(const p of [undefined,null,{lat:NaN,lon:-73.97},{lat:40.78,lon:Infinity},{lat:40.78,lon:-74},{lat:40.85,lon:-73.97}]){
  h.position=p;await h.nearby(h.st);assert.equal(h.calls.length,0);
 }
});
test('failed tile retries only after its cooldown',async()=>{
 const h=harness();await h.nearby(h.st);
 const key=[...h.st.tiles.keys()][0], target=h.calls[0];
 assert.equal(h.st.tiles.get(key).failed,true);
 assert.equal(h.st.tiles.get(key).retryAt,60000);
 h.now=59999;h.fail=false;await h.nearby(h.st);
 assert.equal(h.st.tiles.get(key).failed,true);
 assert.notDeepEqual(h.calls[1],target);
 h.now=60000;await h.nearby(h.st);
 assert.deepEqual(h.calls[2],target);
 assert.ok(h.st.tiles.get(key).g);
 assert.equal(h.st.tiles.get(key).failed,undefined);
 assert.equal(h.st.pending,false);
});
test('successful tiles stay cached and request count respects mobile/desktop budget',async()=>{
 for(const mobile of [false,true]){
  const h=harness({mobile});h.fail=false;const max=mobile?5:9;
  for(let i=0;i<max+3;i++)await h.nearby(h.st);
  assert.equal(h.calls.length,max);
  assert.equal(h.st.tiles.size,max);
  assert.equal(h.st.buildings,2*max);
 }
});
test('departing a sector removes stale failed and loaded tiles',async()=>{
 const h=harness();await h.nearby(h.st);
 const failedKey=[...h.st.tiles.keys()][0];
 h.fail=false;await h.nearby(h.st);
 const loadedKey=[...h.st.tiles.keys()][1], group=h.st.tiles.get(loadedKey).g;
 h.position={lat:40.8,lon:-73.95};await h.nearby(h.st);
 assert.equal(h.st.tiles.has(failedKey),false);
 assert.equal(h.st.tiles.has(loadedKey),false);
 assert.deepEqual(h.disposed,[group]);
 assert.equal(h.st.buildings,2);
});
test('pending and closed route states skip requests',async()=>{
 const h=harness();h.st.pending=true;await h.nearby(h.st);
 h.st.pending=false;h.st.closed=true;await h.nearby(h.st);
 assert.equal(h.calls.length,0);
});

test('entering scenic VR during a request discards geometry and permits later reload',async()=>{
 const h=harness();let resolve;
 h.context.query=()=>new Promise(r=>{resolve=r;});
 const pending=h.nearby(h.st);
 assert.equal(h.st.pending,true);
 h.window.__rvVRScenic=true;resolve([]);await pending;
 assert.equal(h.st.tiles.size,0);
 assert.equal(h.st.buildings,0);
 assert.equal(h.st.pending,false);
 h.window.__rvVRScenic=false;h.context.query=async()=>[];
 await h.nearby(h.st);
 assert.equal(h.st.tiles.size,1);
 assert.equal(h.st.buildings,2);
});

test('moving far away during a request discards stale geometry and loads the new sector',async()=>{
 const h=harness();let resolve;
 h.context.query=()=>new Promise(r=>{resolve=r;});
 const pending=h.nearby(h.st);
 assert.equal(h.st.pending,true);
 h.position={lat:40.8,lon:-73.95};
 resolve([]);await pending;
 assert.equal(h.st.tiles.size,0);
 assert.equal(h.st.buildings,0);
 assert.equal(h.st.pending,false);
 h.context.query=async()=>[];
 await h.nearby(h.st);
 assert.equal(h.st.tiles.size,1);
 assert.equal(h.st.buildings,2);
});

for(const mobile of [true,false]){
 test('diagonal tile after movement respects device budget: '+mobile,async()=>{
  const h=harness({mobile});let resolve;
  h.context.query=()=>new Promise(r=>{resolve=r;});
  const pending=h.nearby(h.st);
  h.position={lat:40.785,lon:-73.965};
  resolve([]);await pending;
  assert.equal(h.st.buildings,mobile?0:2);
  assert.equal(h.st.pending,false);
 });
}
test('moving outside map bounds during fetch discards geometry',async()=>{
 const h=harness();let resolve;
 h.position={lat:40.8049,lon:-73.97};
 h.context.query=()=>new Promise(r=>{resolve=r;});
 const pending=h.nearby(h.st);
 h.position={lat:40.8051,lon:-73.97};
 resolve([]);await pending;
 assert.equal(h.st.buildings,0);
 assert.equal(h.st.tiles.size,0);
 assert.equal(h.st.pending,false);
});

test('scenic VR releases cached buildings once and reloads on exit',async()=>{
 const h=harness();h.fail=false;await h.nearby(h.st);
 const group=[...h.st.tiles.values()][0].g;
 h.window.__rvVRScenic=true;await h.nearby(h.st);await h.nearby(h.st);
 assert.deepEqual(h.disposed,[group]);assert.equal(h.st.buildings,0);
 assert.equal(h.st.tiles.size,0);assert.equal(h.calls.length,1);
 h.window.__rvVRScenic=false;await h.nearby(h.st);
 assert.equal(h.st.buildings,2);assert.equal(h.calls.length,2);
});

test('failed in-flight request during scenic VR does not delay reload',async()=>{
 const h=harness();let reject;
 h.context.query=()=>new Promise((_,r)=>{reject=r;});
 const pending=h.nearby(h.st);
 h.window.__rvVRScenic=true;reject(Error('offline'));await pending;
 assert.equal(h.st.tiles.size,0);assert.equal(h.st.pending,false);
 h.window.__rvVRScenic=false;h.context.query=async()=>[];
 await h.nearby(h.st);assert.equal(h.st.buildings,2);
});
