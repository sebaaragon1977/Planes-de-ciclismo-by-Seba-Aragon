import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('../neo.js',import.meta.url),'utf8');
const line=source.split('\n').find(x=>x.includes('const candidates=[]')&&x.includes('hdNear='));
assert.ok(line,'LOD implementation missing');
const select=vm.runInNewContext('(treePoints,scenic,r,dNow,rt)=>{let hdNear;'+line+';return hdNear;}');
const points=Array.from({length:300},(_,i)=>({x:Math.sin(i*2.1)*150,z:Math.cos(i*.7)*150,id:i}));
const r={Me:d=>({x:d%80,z:0})},rt={total:1000};
for(const scenic of [false,true])for(const d of [0,500,980]){
 test('LOD equivalence '+scenic+' '+d,()=>{
 const cam=r.Me(d),front=r.Me((d+65)%rt.total);
 const expected=points.map(a=>[Math.min(Math.hypot(a.x-cam.x,a.z-cam.z),Math.hypot(a.x-front.x,a.z-front.z)*.72),a]).filter(v=>v[0]<(scenic?85:125)).sort((a,b)=>a[0]-b[0]).slice(0,scenic?36:72).map(v=>v[1].id);
 assert.deepEqual(Array.from(select(points,scenic,r,d,rt),a=>a.id),expected);
 });
}

test('strict distance cutoff and stable ties in both modes',()=>{
 for(const scenic of [false,true]){
  const limit=scenic?85:125;
  const stationary={Me:()=>({x:0,z:0})};
  const sample=[{x:0,z:0,id:1},{x:0,z:0,id:2},{x:limit/.72-0.01,z:0,id:3},{x:limit/.72+0.01,z:0,id:4}];
  assert.deepEqual(Array.from(select(sample,scenic,stationary,0,rt),a=>a.id),[1,2,3]);
 }
});
test('empty vegetation does not produce candidates',()=>{
 for(const scenic of [false,true])assert.equal(select([],scenic,r,0,rt).length,0);
});
test('dense vegetation respects both caps',()=>{
 const dense=Array.from({length:200},(_,id)=>({x:0,z:0,id}));
 for(const scenic of [false,true])assert.equal(select(dense,scenic,r,0,rt).length,scenic?36:72);
});

test('VR transitions bypass the LOD refresh throttle',()=>{
 const guard=source.split('\n').find(x=>x.includes('scenic===hdScenic')&&x.includes('hdLast=t'));
 assert.ok(guard,'LOD refresh guard missing');
 const refresh=vm.runInNewContext('(s,t,window,hdGroups,hdScenic,hdLast,hdDistance)=>{'+guard+';return true;}');
 for(const scenic of [false,true]){
  const w={__rvVRScenic:scenic};
  assert.equal(refresh({d:100},10,w,[1],!scenic,9.9,100),true);
  assert.equal(refresh({d:100},10,w,[1],scenic,9.9,100),undefined);
  assert.equal(refresh({d:130},10,w,[1],scenic,9.9,100),true);
  assert.equal(refresh({d:100},10,w,[],!scenic,9.9,100),undefined);
 }
});

test('look-ahead wraps at circuit seam and prioritizes trees ahead',()=>{
 const calls=[];
 const route={Me:d=>{calls.push(d);return d===990?{x:0,z:0}:{x:100,z:0};}};
 const sample=[{x:0,z:0,id:1},{x:100,z:0,id:2},{x:50,z:0,id:3},{x:1000,z:0,id:4}];
 for(const scenic of [false,true]){
  calls.length=0;
  assert.deepEqual(Array.from(select(sample,scenic,route,990,{total:1000}),a=>a.id),[1,2,3]);
  assert.deepEqual(calls,[990,55]);
 }
});
