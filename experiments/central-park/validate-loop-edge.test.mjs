import test from 'node:test';
import assert from 'node:assert/strict';
import {validateLoop} from './validate-loop.mjs';
// Synthetic regression only: no geographic provenance implied.
function loop() {
 const corners=[[40.765,-73.98],[40.765,-73.968],[40.799,-73.968],[40.799,-73.98],[40.765,-73.98]];
 const p=[];
 for(let j=0;j<4;j++) for(let i=0;i<40;i++){
 const t=i/40,a=corners[j],b=corners[j+1];
 p.push({lat:a[0]+(b[0]-a[0])*t,lon:a[1]+(b[1]-a[1])*t,ele:20});
 }
 p.push({...p[0]});return p;
}
test('ascent counts uphill only',()=>{const p=loop();p[20].ele=30;p[21].ele=25;p[22].ele=28;assert.equal(validateLoop(p).ascent,13);});
test('reject infinite elevation',()=>{const p=loop();p[20].ele=Infinity;assert.throws(()=>validateLoop(p),/elevation/);});
test('reject short closed circuit',()=>{const p=loop();for(const q of p){q.lat=40.78+(q.lat-40.78)*0.5;q.lon=-73.974+(q.lon+73.974)*0.5;}assert.throws(()=>validateLoop(p),/length/);});
