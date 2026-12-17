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
