import test from 'node:test';
import assert from 'node:assert/strict';
import {validateLoop} from './validate-loop.mjs';

// Synthetic rectangle: regression fixture only, not OSM or a real route.
function fixture() {
  const corners=[[40.765,-73.98],[40.765,-73.968],[40.799,-73.968],[40.799,-73.98],[40.765,-73.98]];
  const points=[];
  for(let j=0;j<4;j++) for(let i=0;i<40;i++){
    const t=i/40,a=corners[j],b=corners[j+1];
    points.push({lat:a[0]+(b[0]-a[0])*t,lon:a[1]+(b[1]-a[1])*t,ele:20});
  }
  points.push({...points[0]}); return points;
}
test('closed CCW synthetic loop',()=>{const r=validateLoop(fixture());assert.equal(r.direction,'CCW');assert.equal(r.ascent,0);assert.ok(r.meters>9200&&r.meters<10200);});
test('reject clockwise',()=>assert.throws(()=>validateLoop(fixture().reverse()),/counterclockwise/));
test('reject missing elevation',()=>{const p=fixture();delete p[2].ele;assert.throws(()=>validateLoop(p),/elevation/);});
test('reject open loop',()=>assert.throws(()=>validateLoop(fixture().slice(0,-4)),/closed/));
test('reject gaps',()=>{const p=fixture();p.splice(42,10);assert.throws(()=>validateLoop(p),/gap/);});
test('reject out of bounds',()=>{const p=fixture();p[2].lat=0;assert.throws(()=>validateLoop(p),/coordinates/);});
