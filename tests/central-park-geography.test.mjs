import test from 'node:test';
import assert from 'node:assert/strict';
import {validateLoop} from '../tools/validate-central-park-loop.mjs';
// Synthetic ellipse, NOT a surveyed or OSM route.
const loop=Array.from({length:201},(_,i)=>{const t=2*Math.PI*i/200;return [-73.97+0.009*Math.cos(t),40.78+0.020*Math.sin(t),30+10*Math.sin(t)];});
loop[200]=[...loop[0]];
test('closed synthetic loop reports direction and elevation',()=>{const r=validateLoop(loop);assert.equal(r.direction,'counterclockwise');assert.ok(r.lengthMeters>9000&&r.lengthMeters<11000);assert.ok(Math.abs(r.ascentMeters-20)<0.01);assert.ok(Math.abs(r.descentMeters-20)<0.01);});
test('reject reversed and open geometry',()=>{assert.throws(()=>validateLoop([...loop].reverse()),/counterclockwise/);assert.throws(()=>validateLoop(loop.slice(0,-5)),/Open loop/);});
test('reject out-of-area and discontinuous geometry',()=>{const p=loop.map(x=>[...x]);p[20][0]=0;assert.throws(()=>validateLoop(p),/Outside/);assert.throws(()=>validateLoop(loop.filter((_,i)=>i<10||i>30)),/Geometry gap/);});
test('missing elevations remain unknown',()=>{const r=validateLoop(loop.map(p=>p.slice(0,2)));assert.equal(r.ascentMeters,null);assert.equal(r.descentMeters,null);});
test('attribution is conditional on declared OSM source',()=>{assert.equal(validateLoop(loop).attribution,null);assert.equal(validateLoop(loop,{source:'synthetic'}).attributionUrl,null);const r=validateLoop(loop,{source:'OSM'});assert.equal(r.attribution,'© OpenStreetMap contributors');assert.equal(r.attributionUrl,'https://www.openstreetmap.org/copyright');});
test('reject malformed coordinate dimensions and nonfinite values',()=>{for(const bad of [[-73.97],[-73.97,40.78,30,1],[-73.97,40.78,NaN]]){const p=loop.map(x=>[...x]);p[20]=bad;assert.throws(()=>validateLoop(p),/Invalid coordinate/);}});

import {assembleOsmLoop} from '../tools/assemble-central-park-osm.mjs';
// Synthetic OSM-shaped fixture; never publish as authentic geography.
const ids=Array.from({length:200},(_,i)=>i+1);
const fixture={elements:[...ids.map((id,i)=>({type:'node',id,lon:loop[i][0],lat:loop[i][1]})),{type:'way',id:1001,nodes:ids.slice(0,101)},{type:'way',id:1002,nodes:[1,...ids.slice(100).reverse()]}]};
test('assembler joins reversed segments and retains unverified provenance',()=>{
 const r=assembleOsmLoop(fixture,[1001,1002]);
 assert.equal(r.properties.direction,'counterclockwise');
 assert.equal(r.properties.provenanceVerified,false);
 assert.equal(r.properties.elevationSource,null);
 assert.deepEqual(r.geometry.coordinates[0],r.geometry.coordinates.at(-1));
});
test('assembler rejects missing, duplicate and disconnected ways',()=>{
 assert.throws(()=>assembleOsmLoop(fixture,[1001,9999]),/Missing/);
 assert.throws(()=>assembleOsmLoop(fixture,[1001,1001]),/unique/);
 const broken={elements:[...fixture.elements,{type:'way',id:1003,nodes:[3,4]}]};
 assert.throws(()=>assembleOsmLoop(broken,[1001,1003]),/Disconnected/);
});

test('assembler accepts either orientation of the first way',()=>{
 const reversed={elements:fixture.elements.map(e=>e.type==='way'&&e.id===1001?{...e,nodes:[...e.nodes].reverse()}:e)};
 const a=assembleOsmLoop(fixture,[1001,1002]);
 const b=assembleOsmLoop(reversed,[1001,1002]);
 assert.equal(b.properties.direction,'counterclockwise');
 assert.ok(Math.abs(a.properties.lengthMeters-b.properties.lengthMeters)<0.01);
 assert.deepEqual(b.geometry.coordinates[0],b.geometry.coordinates.at(-1));
});

test('assembler rejects missing node coordinates and preserves input fixture',()=>{
 const before=JSON.stringify(fixture);
 assembleOsmLoop(fixture,[1001,1002]);
 assert.equal(JSON.stringify(fixture),before);
 const missing={elements:fixture.elements.filter(e=>!(e.type==='node'&&e.id===50))};
 assert.throws(()=>assembleOsmLoop(missing,[1001,1002]));
});
test('mixed elevation dimensions never fabricate ascent or descent',()=>{
 const mixed=loop.map(p=>[...p]); mixed[50]=mixed[50].slice(0,2);
 const result=validateLoop(mixed);
 assert.equal(result.ascentMeters,null);
 assert.equal(result.descentMeters,null);
});

test('assembler joins three ways with unique endpoints in every storage orientation',()=>{
 const segments=[ids.slice(0,71),ids.slice(70,141),[...ids.slice(140),1]];
 for(let mask=0;mask<8;mask++){
  const elements=[...fixture.elements.filter(e=>e.type==='node'),...segments.map((nodes,i)=>({type:'way',id:2001+i,nodes:mask&(1<<i)?[...nodes].reverse():nodes}))];
  const r=assembleOsmLoop({elements},[2001,2002,2003]);
  assert.equal(r.properties.direction,'counterclockwise');
  assert.equal(r.geometry.coordinates.length,201);
  assert.deepEqual(r.geometry.coordinates[0],r.geometry.coordinates.at(-1));
  assert.ok(Math.abs(r.properties.lengthMeters-validateLoop(loop).lengthMeters)<0.01);
 }
});

test('assembler rejects an interior node revisited within a way',()=>{
 const repeated={elements:fixture.elements.map(e=>e.type==='way'&&e.id===1001?{...e,nodes:[...e.nodes.slice(0,30),e.nodes[10],...e.nodes.slice(30)]}:e)};
 assert.throws(()=>assembleOsmLoop(repeated,[1001,1002]),/Repeated interior OSM node/);
});
test('assembler rejects a closed way that retraces an edge',()=>{
 const retraced={elements:[...fixture.elements.filter(e=>e.type==='node'),{type:'way',id:3001,nodes:[1,2,3,2,1]}]};
 assert.throws(()=>assembleOsmLoop(retraced,[3001]),/Repeated interior OSM node/);
});

test('validator rejects consecutive duplicate horizontal coordinates',()=>{
 const p=loop.map(x=>[...x]);p.splice(20,0,[...p[19]]);
 assert.throws(()=>validateLoop(p),/Duplicate consecutive coordinate/);
});
test('validator rejects elevation jumps at lap closure',()=>{
 const p=loop.map(x=>[...x]);p.at(-1)[2]+=5;
 assert.throws(()=>validateLoop(p),/Elevation discontinuity/);
});

test('assembler accepts a single closed OSM way in either storage direction',()=>{
 for(const nodes of [[...ids,1],[...ids,1].reverse()]){
  const data={elements:[...fixture.elements.filter(e=>e.type==='node'),{type:'way',id:4001,nodes}]};
  const r=assembleOsmLoop(data,[4001]);
  assert.equal(r.properties.direction,'counterclockwise');
  assert.equal(r.properties.provenanceVerified,false);
  assert.ok(Math.abs(r.properties.lengthMeters-validateLoop(loop).lengthMeters)<0.01);
  assert.deepEqual(r.geometry.coordinates[0],r.geometry.coordinates.at(-1));
 }
});

test('assembler accepts both storage orientations of two ways sharing both endpoints',()=>{
 const segments=[ids.slice(0,101),[...ids.slice(100),1]];
 for(let mask=0;mask<4;mask++){
  const elements=[...fixture.elements.filter(e=>e.type==='node'),...segments.map((nodes,i)=>({type:'way',id:5001+i,nodes:mask&(1<<i)?[...nodes].reverse():nodes}))];
  const result=assembleOsmLoop({elements},[5001,5002]);
  assert.equal(result.properties.direction,'counterclockwise');
  assert.equal(result.geometry.coordinates.length,201);
  assert.ok(Math.abs(result.properties.lengthMeters-validateLoop(loop).lengthMeters)<0.01);
 }
});

test('validator rejects interior elevation spikes before trainer import',()=>{
 for(const jump of [-100,100]){
  const p=loop.map(x=>[...x]);p[50][2]+=jump;
  assert.throws(()=>validateLoop(p),/Implausible elevation gradient/);
 }
});

test('missing elevation elsewhere does not hide a known segment spike',()=>{
 for(const jump of [-100,100]){
  const p=loop.map(x=>[...x]);p[20]=p[20].slice(0,2);p[50][2]+=jump;
  assert.throws(()=>validateLoop(p),/Implausible elevation gradient/);
 }
});


test('lap closure elevation is checked even with missing interior measurements',()=>{
 const p=loop.map(x=>[...x]);p[50]=p[50].slice(0,2);p.at(-1)[2]+=5;
 assert.throws(()=>validateLoop(p),/Elevation discontinuity/);
});

test('lap closure accepts identical elevations with missing interior measurements',()=>{
 const p=loop.map(x=>[...x]);p[50]=p[50].slice(0,2);
 const result=validateLoop(p);
 assert.equal(result.ascentMeters,null);
 assert.equal(result.descentMeters,null);
 assert.equal(result.direction,'counterclockwise');
});

 test('validator accepts the documented closure tolerance without inventing elevation',()=>{
 const p=loop.map(x=>x.slice(0,2));p.at(-1)[0]+=0.000005;
 const result=validateLoop(p);assert.equal(result.direction,'counterclockwise');assert.equal(result.ascentMeters,null);assert.equal(result.descentMeters,null);
 });

test('closure outside tolerance is rejected even without elevation',()=>{
 const p=loop.map(x=>x.slice(0,2));p.at(-1)[0]+=0.00005;
 assert.throws(()=>validateLoop(p),/Open loop/);
});

test('validator rejects short closed loops inside park bounds',()=>{
 const short=loop.map(([x,y])=>[-73.97+(x+73.97)*0.5,40.78+(y-40.78)*0.5]);
 assert.throws(()=>validateLoop(short),/Unexpected full-loop length/);
});

test('closure diagnostics distinguish exact and approximate lap seams',()=>{
 assert.equal(validateLoop(loop).closureGapMeters,0);
 const p=loop.map(x=>x.slice(0,2));p.at(-1)[0]+=0.000005;
 const result=validateLoop(p);
 assert.ok(result.closureGapMeters>0.4&&result.closureGapMeters<0.5);
 assert.equal(result.ascentMeters,null);
});

test('tolerated lap seam is included in distance and balances total ascent and descent',()=>{
 const p=loop.map(x=>[...x]);p.at(-1)[0]+=0.000005;p.at(-1)[2]+=0.5;
 const result=validateLoop(p);
 assert.ok(result.closureGapMeters>0.4&&result.closureGapMeters<0.5);
 assert.ok(Math.abs(result.ascentMeters-result.descentMeters)<1e-8);
 const flat=p.map(x=>x.slice(0,2));
 assert.equal(validateLoop(flat).lengthMeters,result.lengthMeters);
});
