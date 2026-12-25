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
