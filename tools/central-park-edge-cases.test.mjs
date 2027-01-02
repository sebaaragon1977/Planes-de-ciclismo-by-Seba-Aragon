import test from 'node:test';
import assert from 'node:assert/strict';
import { validate } from './validate-central-park-candidate.mjs';
// Synthetic geometry only. Never publish as a real route.
const loop=()=>Array.from({length:361},(_,i)=>{const t=i*Math.PI/180;return [-73.97+0.019*Math.cos(t),40.785+0.010*Math.sin(t),20+5*Math.sin(t)];});
test('rejects non-finite elevation',()=>{const p=loop();p[30][2]=NaN;assert.throws(()=>validate(p),/Missing coordinates/);});
test('rejects out-of-envelope coordinates',()=>{const p=loop();p[30][0]=-75;assert.throws(()=>validate(p),/Outside park envelope/);});
test('rejects discontinuous geometry',()=>{const p=loop();p.splice(40,30);assert.throws(()=>validate(p),/Geometry gap/);});
test('rejects clockwise geometry',()=>{assert.throws(()=>validate(loop().reverse()),/counterclockwise/);});
test('rejects an open loop',()=>{const p=loop();p.pop();assert.throws(()=>validate(p),/Loop not closed/);});
