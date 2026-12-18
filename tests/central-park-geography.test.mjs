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
