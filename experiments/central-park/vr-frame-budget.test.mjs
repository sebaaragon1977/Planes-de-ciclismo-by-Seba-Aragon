import {test} from 'node:test';
import assert from 'node:assert/strict';
import {landscapeBudget} from './vr-frame-budget.mjs';
test('VR always excludes characters across quality levels',()=>{
 for(const frameMs of [8,14,30]) {
  const b=landscapeBudget({vr:true,frameMs});
  for(const key of ['characters','spectators','gregarios']) assert.equal(b[key],false);
  assert.equal(b.instancing,true);
 }
});
test('slow frames reduce landscape distances',()=>{
 const fast=landscapeBudget({vr:true,frameMs:8});
 const slow=landscapeBudget({vr:true,frameMs:30});
 assert.equal(slow.quality,'low');
 assert.ok(slow.treeDistance<fast.treeDistance);
 assert.ok(slow.shadowDistance<fast.shadowDistance);
});
test('hysteresis retains quality near target',()=>{
 for(const previous of ['low','high']) assert.equal(landscapeBudget({vr:true,frameMs:1000/72,previous}).quality,previous);
});
test('invalid timings rejected',()=>{
 for(const frameMs of [0,-1,NaN,Infinity]) assert.throws(()=>landscapeBudget({frameMs}),RangeError);
});
test('desktop keeps characters available',()=>{
 assert.equal(landscapeBudget({vr:false}).characters,true);
});

import {createLandscapeController} from './vr-frame-budget.mjs';
test('controller smooths a transient spike and limits quality switching',()=>{
 const sample=createLandscapeController({vr:true,alpha:0.1,dwellMs:1500});
 assert.equal(sample(25,0).quality,'high');
 for(let i=1;i<=20;i++) sample(40,i*20);
 assert.equal(sample(40,420).quality,'low');
 for(let i=22;i<=50;i++) sample(5,i*20);
 assert.equal(sample(5,1020).quality,'low');
 const recovered=sample(5,2500);
 assert.equal(recovered.quality,'high');
 assert.equal(recovered.characters,false);
 assert.throws(()=>sample(5,2499),RangeError);
});

test('VR landscape-only invariant survives sustained load and recovery',()=>{
 const sample=createLandscapeController({vr:true,alpha:0.2,dwellMs:1500});
 const qualities=new Set();
 for(let i=0;i<360;i++) {
  const b=sample(i<120?45:8,i*20);
  qualities.add(b.quality);
  assert.equal(b.characters,false);
  assert.equal(b.spectators,false);
  assert.equal(b.gregarios,false);
  assert.equal(b.instancing,true);
  assert.ok(Number.isFinite(b.averageFrameMs));
 }
 assert.ok(qualities.has('low'));
 assert.ok(qualities.has('high'));
});

test('independent VR sessions do not inherit degraded quality',()=>{
 const first=createLandscapeController({vr:true,alpha:1});
 assert.equal(first(45,0).quality,'low');
 const second=createLandscapeController({vr:true});
 assert.equal(second(13,0).quality,'high');
 assert.equal(second(13,20).characters,false);
});

import {createFrameTelemetry} from './vr-frame-budget.mjs';
test('frame telemetry measures intervals and resets between sessions',()=>{
 const t=createFrameTelemetry(); assert.equal(t.report(),null);
 for(let i=0;i<=400;i++) t.sample(i*20);
 assert.deepEqual(t.report(),{frames:300,fps:50,p95FrameMs:20});
 assert.throws(()=>t.sample(8000),RangeError);
 t.reset();assert.equal(t.report(),null);t.sample(10000);t.sample(10010);assert.equal(t.report().fps,100);
});

import {createLandscapeRenderBridge} from './vr-frame-budget.mjs';
test('render bridge applies VR budget immediately and only on quality transitions',()=>{
 const applied=[];
 const bridge=createLandscapeRenderBridge(b=>applied.push(b));
 assert.equal(applied.length,1);
 assert.equal(applied[0].characters,true);
 bridge.reset(true);
 assert.equal(applied.at(-1).characters,false);
 for(let i=0;i<=100;i++) bridge.frame(i*40);
 assert.equal(applied.length,3);
 assert.equal(applied.at(-1).quality,'low');
 assert.equal(applied.at(-1).spectators,false);
 assert.equal(applied.at(-1).gregarios,false);
 assert.equal(bridge.report().fps,25);
 bridge.reset(false);
 assert.equal(bridge.report(),null);
 assert.equal(applied.at(-1).characters,true);
 assert.equal(applied.at(-1).quality,'high');
 bridge.frame(0); bridge.frame(20);
 assert.equal(bridge.report().fps,50);
});

test('XR transition excludes paused interval and restores desktop actors',()=>{
 const applied=[];
 const bridge=createLandscapeRenderBridge(b=>applied.push(b));
 bridge.frame(0); bridge.frame(16);
 bridge.reset(true);
 bridge.frame(60000); bridge.frame(60014);
 assert.equal(bridge.report().frames,1);
 assert.equal(bridge.report().p95FrameMs,14);
 assert.equal(applied.at(-1).characters,false);
 assert.equal(applied.at(-1).spectators,false);
 assert.equal(applied.at(-1).gregarios,false);
 bridge.reset(false);
 bridge.frame(120000); bridge.frame(120016);
 assert.equal(bridge.report().frames,1);
 assert.equal(applied.at(-1).characters,true);
});
