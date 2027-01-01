import test from 'node:test';
import assert from 'node:assert/strict';
import {createFrameRecorder} from './central-park-frame-recorder.mjs';
test('warmup excludes initial slow frames',()=>{const r=createFrameRecorder({warmup:2});[0,100,200,210,220].forEach(t=>r.sample(t));assert.equal(r.report().fps,100);});
test('ring retains latest intervals',()=>{const r=createFrameRecorder({warmup:0,capacity:2});[0,100,110,120].forEach(t=>r.sample(t));assert.equal(r.report().fps,100);assert.equal(r.report().samples,2);});
test('reset clears samples and timestamp',()=>{const r=createFrameRecorder({warmup:0});[100,110,120].forEach(t=>r.sample(t));r.reset();assert.equal(r.report(),null);[0,20,40].forEach(t=>r.sample(t));assert.equal(r.report().fps,50);});
test('rejects invalid timestamps and limits',()=>{const r=createFrameRecorder();assert.throws(()=>r.sample(NaN),TypeError);r.sample(10);assert.throws(()=>r.sample(10),RangeError);assert.throws(()=>createFrameRecorder({capacity:1}),RangeError);});
