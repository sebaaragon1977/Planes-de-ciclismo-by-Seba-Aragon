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
 const refresh=vm.runInNewContext('(s,t,window,hdGroups,hdScenic,hdLast,hdDistance,rt={total:1000})=>{'+guard+';return true;}');
 for(const scenic of [false,true]){
  const w={__rvVRScenic:scenic};
  assert.equal(refresh({d:100},10,w,[1],!scenic,9.9,100),true);
  assert.equal(refresh({d:100},10,w,[1],scenic,9.9,100),undefined);
  assert.equal(refresh({d:130},10,w,[1],scenic,9.9,100),true);
  assert.equal(refresh({d:100},10,w,[],!scenic,9.9,100),undefined);
  assert.equal(refresh({d:20100},10,w,[1],scenic,9.9,100),undefined);
  assert.equal(refresh({d:20130},10,w,[1],scenic,9.9,100),true);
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

test('park asphalt aggregate wraps at both texture edges',()=>{
 const line=source.split('\n').find(x=>x.includes('i<1800')&&x.includes('roadRnd'));
 assert.ok(line,'aggregate texture implementation missing');
 const draw=vm.runInNewContext('(r,roadRnd)=>{'+line.replace('i<1800','i<1')+'}');
 const calls=[], values=[.999,.999,.5,.5];
 draw({fillRect:(...args)=>calls.push(args)},()=>values.shift());
 assert.equal(calls.length,4);
 const [x,y,w,h]=calls[0];
 assert.deepEqual(calls[1],[x-512,y,w,h]);
 assert.deepEqual(calls[2],[x,y-1024,w,h]);
 assert.deepEqual(calls[3],[x-512,y-1024,w,h]);
});
test('park wheel tracks span the full repeating road texture',()=>{
 const line=source.split('\n').find(x=>x.includes('const track=r.createLinearGradient'));
 assert.ok(line,'wheel track implementation missing');
 const draw=vm.runInNewContext('(r)=>{'+line+'}');
 const calls=[],stops=[];
 draw({createLinearGradient:()=>({addColorStop:(...a)=>stops.push(a)}),fillRect:(...a)=>calls.push(a)});
 assert.equal(calls.length,4);
 for(const [x,y,w,h] of calls){assert.ok(x>=0&&x+w<=512);assert.equal(y,0);assert.equal(h,1024);}
 assert.equal(stops.length,12);
});

test('look-ahead remains bounded across repeated laps',()=>{
 const route={Me:d=>({x:d%80,z:0})};
 for(const scenic of [false,true]){
  const baseline=Array.from(select(points,scenic,route,980,rt),a=>a.id);
  for(let lap=1;lap<=20;lap++){
   const normalized=(lap*rt.total+980)%rt.total;
   assert.deepEqual(Array.from(select(points,scenic,route,normalized,rt),a=>a.id),baseline);
  }
 }
});

test('LOD throttle uses shortest circular distance at the lap seam',()=>{
 const guard=source.split('\n').find(x=>x.includes('scenic===hdScenic')&&x.includes('hdLast=t'));
 assert.ok(guard);
 const refresh=vm.runInNewContext('(s,t,window,hdGroups,hdScenic,hdLast,hdDistance,rt)=>{'+guard+';return true;}');
 for(const scenic of [false,true]){
  const w={__rvVRScenic:scenic};
  for(const [previous,current,expected] of [[990,5,undefined],[5,990,undefined],[990,15,true],[990,16,true],[5,-5,undefined],[990,20005,undefined]]){
   assert.equal(refresh({d:current},10,w,[1],scenic,9.9,previous,{total:1000}),expected);
  }
  assert.equal(refresh({d:5},12,w,[1],scenic,10,990,{total:1000}),true);
 }
});

test('instanced lake ripples retain transforms and shared animation',()=>{
 const lines=source.split('\n').filter(x=>x.includes('const rippleRows=[]')||x.includes('const rippleMesh=inst(')||x.includes('rippleMat.opacity=.26'));
 assert.equal(lines.length,3);
 const run=vm.runInNewContext('(rnd,inst,THREE,q,p,sc,m4,st,wtex,rippleMat)=>{const box={},lakeLength=100,lakeWidth=50,lx=10,lz=20,waterY=3,ltx=0,ltz=1,lakeAngle=Math.PI/2;'+lines.join('\n')+';return rippleMesh;}');
 const matrices=[],anim=[],offset=[],mat={},mesh={instanceMatrix:{},userData:{},setMatrixAt:(i,m)=>matrices.push([i,m.value])};
 const vec=()=>({set(...a){this.value=a;}});
 const result=run(()=>.5,(box,material,rows)=>{assert.equal(rows.length,24);assert.equal(material,mat);return mesh;},{Vector3:class{}},{setFromAxisAngle(axis,angle){this.value=angle;}},vec(),vec(),{compose(p,q,s){this.value=[p.value,q.value,s.value];}},{anim},{offset:{set:(...a)=>offset.push(a)}},mat);
 assert.equal(result,mesh);
 assert.equal(matrices.length,24);
 for(const [i,m] of matrices){assert.ok(i>=0&&i<24);assert.deepEqual(m,[[10,3.05,20],-Math.PI/2,[5,.015,.12]]);}
 assert.equal(mesh.instanceMatrix.needsUpdate,true);
 assert.equal(mesh.userData.parkWaterRipples,true);
 anim[0](0);assert.equal(mat.opacity,.26);assert.deepEqual(offset[0],[0,0]);
});

test('park shoulder grime stays at road edges and repeats longitudinally',()=>{
 const line=source.split('\n').find(x=>x.includes('const shoulder=r.createLinearGradient'));
 assert.ok(line);
 const draw=vm.runInNewContext('(r)=>{'+line+'}');
 const gradients=[],rects=[],stops=[];
 draw({createLinearGradient:(...a)=>{gradients.push(a);return {addColorStop:(...b)=>stops.push(b)};},fillRect:(...a)=>rects.push(a)});
 assert.deepEqual(gradients,[[0,0,42,0],[512,0,470,0]]);
 assert.deepEqual(rects,[[0,0,42,1024],[470,0,42,1024]]);
 assert.equal(stops.length,6);
});

test('lane paint wear stays inside markings and wraps at the seam',()=>{
 const line=source.split('\n').find(x=>x.includes('for(const [left,width]')&&x.includes('paintRnd'));
 assert.ok(line);
 const draw=vm.runInNewContext('(r,paintRnd)=>{'+line.replace('i<90','i<1')+'}');
 const calls=[];
 draw({fillRect:(...a)=>calls.push(a)},()=>.999);
 assert.equal(calls.length,8);
 for(let i=0;i<4;i++){
  const [left,width]=[[14,7],[491,7],[246,5],[261,5]][i];
  const [x,y,w,h]=calls[i*2];
  assert.ok(x>=left&&x+w<=left+width);
  assert.deepEqual(calls[i*2+1],[x,y-1024,w,h]);
 }
});

test('asphalt repair marks stay inside texture and wrap longitudinally',()=>{
 const line=source.split('\n').find(x=>x.includes('i<18;')&&x.includes('repairRnd'));
 assert.ok(line);
 const draw=vm.runInNewContext('(r,repairRnd)=>{'+line.replace('i<18;','i<1;')+'}');
 const calls=[];
 draw({fillRect:(...a)=>calls.push(a)},()=>.999);
 assert.equal(calls.length,2);
 const [x,y,w,h]=calls[0];
 assert.ok(x>=32&&x+w<512);
 assert.deepEqual(calls[1],[x,y-1024,w,h]);
});
