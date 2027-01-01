import test from 'node:test';
import assert from 'node:assert/strict';
import { vegetationLOD as lod } from '../experiments/central-park/vegetation-lod.mjs';
test('nominal distance boundaries in desktop and VR',()=>{
  for(const [vr,limits] of [[false,[35,100,220]],[true,[22,65,140]]]){
    limits.forEach((d,i)=>{assert.equal(lod(d-0.01,null,vr),i);assert.equal(lod(d,null,vr),i+1);});
  }
});
test('hysteresis avoids flicker around each boundary',()=>{
  for(const [vr,limits] of [[false,[35,100,220]],[true,[22,65,140]]]){
    limits.forEach((d,i)=>{assert.equal(lod(d*1.05,i,vr),i);assert.equal(lod(d*0.95,i+1,vr),i+1);assert.equal(lod(d*1.11,i,vr),i+1);assert.equal(lod(d*0.89,i+1,vr),i);});
  }
});
test('teleports and invalid inputs',()=>{
  for(const vr of [false,true]){assert.equal(lod(1000,0,vr),3);assert.equal(lod(0,3,vr),0);}
  for(const d of [-1,NaN,Infinity]) assert.throws(()=>lod(d),RangeError);
  for(const p of [-1,4,0.5,NaN]) assert.throws(()=>lod(10,p),RangeError);
});
