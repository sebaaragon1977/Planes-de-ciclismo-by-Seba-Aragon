import test from 'node:test';
import assert from 'node:assert/strict';
import {validateParkLoop, lapPosition} from './geometry-gate.mjs';

// Synthetic ellipse: regression fixture only, not an OSM route.
const loop = Array.from({length:201}, (_,i)=>{
  const t=2*Math.PI*i/200;
  return [-73.97+0.012*Math.cos(t),40.78+0.017*Math.sin(t),20+10*Math.sin(t)];
});
test('closed counterclockwise fixture',()=>{
  const r=validateParkLoop(loop);
  assert.equal(r.direction,'counterclockwise');
  assert.ok(r.lengthMeters>=9200 && r.lengthMeters<=10200);
  assert.ok(Math.abs(r.elevationGainMeters-20)<0.001);
});
test('reject reversed and open loops',()=>{
  assert.throws(()=>validateParkLoop([...loop].reverse()),/counterclockwise/);
  assert.throws(()=>validateParkLoop(loop.slice(0,-2)),/closed/);
});
test('reject invalid coordinates and gaps',()=>{
  assert.throws(()=>validateParkLoop([[0,0],...loop]),/envelope/);
  assert.throws(()=>validateParkLoop([loop[0],...loop.slice(20)]),/gap/);
});
test('missing elevation remains unknown',()=>{
  assert.equal(validateParkLoop(loop.map(p=>p.slice(0,2))).elevationGainMeters,null);
});
test('unlimited laps and exact boundary',()=>{
  assert.deepEqual(lapPosition(0,9700),{lap:1,offsetMeters:0});
  assert.deepEqual(lapPosition(9700,9700),{lap:2,offsetMeters:0});
  assert.deepEqual(lapPosition(9700*1000+123,9700),{lap:1001,offsetMeters:123});
  for(const d of [-1,NaN,Infinity]) assert.throws(()=>lapPosition(d,9700));
  assert.throws(()=>lapPosition(1,0));
});

test('lap offsets remain continuous across repeated boundaries',()=>{
  const length=validateParkLoop(loop).lengthMeters;
  for(const n of [1,2,10,100]) {
    const before=lapPosition(n*length-0.01,length);
    const after=lapPosition(n*length+0.01,length);
    assert.equal(before.lap,n);
    assert.equal(after.lap,n+1);
    assert.ok(Math.abs(before.offsetMeters-(length-0.01))<1e-7);
    assert.ok(Math.abs(after.offsetMeters-0.01)<1e-7);
  }
});

test('partial elevation never produces misleading total gain',()=>{
  const partial=loop.map((p,i)=>i===50?p.slice(0,2):p);
  assert.equal(validateParkLoop(partial).elevationGainMeters,null);
});
test('reject swapped longitude and latitude',()=>{
  assert.throws(()=>validateParkLoop(loop.map(([lon,lat,z])=>[lat,lon,z])),/envelope/);
});

test('reject non-finite coordinates and invalid lap lengths',()=>{
  for(const invalid of [NaN,Infinity,-Infinity]) {
    const points=loop.map((p,i)=>i===20?[invalid,p[1],p[2]]:p);
    assert.throws(()=>validateParkLoop(points),/envelope/);
    assert.throws(()=>lapPosition(100,invalid),/Invalid distance/);
  }
});
test('reject closed but truncated circuit',()=>{
  const short=loop.map(([x,y,z])=>[-73.97+(x+73.97)*0.5,40.78+(y-40.78)*0.5,z]);
  assert.throws(()=>validateParkLoop(short),/length/);
});
