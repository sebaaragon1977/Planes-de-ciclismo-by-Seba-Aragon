import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
// Synthetic fixture only: not an OSM route.
const points=Array.from({length:361},(_,i)=>{const t=i*Math.PI/180;return [-73.97+0.022*Math.cos(t),40.785+0.011*Math.sin(t),20+5*Math.sin(t)];});
function run(p){const dir=mkdtempSync(join(tmpdir(),'cp-test-'));try{const f=join(dir,'route.json');writeFileSync(f,JSON.stringify({type:'LineString',coordinates:p}));return spawnSync(process.execPath,[new URL('./validate-central-park-candidate.mjs',import.meta.url).pathname,f],{encoding:'utf8'});}finally{rmSync(dir,{recursive:true,force:true});}}
test('synthetic closed CCW loop accepted',()=>{const r=run(points);assert.equal(r.status,0,r.stderr);assert.match(r.stdout,/CCW/);});
test('reverse direction rejected',()=>{const r=run([...points].reverse());assert.notEqual(r.status,0);assert.match(r.stderr,/counterclockwise/);});
test('missing elevation rejected',()=>{const r=run(points.map(p=>p.slice(0,2)));assert.notEqual(r.status,0);assert.match(r.stderr,/Missing coordinates/);});
test('open loop rejected',()=>{const r=run(points.slice(0,-30));assert.notEqual(r.status,0);assert.match(r.stderr,/Loop not closed/);});
test('flat profile rejected',()=>{const r=run(points.map(p=>[p[0],p[1],20]));assert.notEqual(r.status,0);assert.match(r.stderr,/Flat elevation/);});

test('short closed loop rejected',()=>{const r=run(points.map(p=>[-73.97+(p[0]+73.97)*0.5,40.785+(p[1]-40.785)*0.5,p[2]]));assert.notEqual(r.status,0);assert.match(r.stderr,/Length outside/);});
