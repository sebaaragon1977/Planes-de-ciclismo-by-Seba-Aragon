import test from 'node:test';
import assert from 'node:assert/strict';
import {frameBudget} from './frame-budget.mjs';
test('steady 100 FPS',()=>assert.equal(frameBudget([10,10,10]).fps,100));
test('detect missed frames and p95',()=>{const r=frameBudget([10,10,30,10],72);assert.equal(r.p95Ms,30);assert.equal(r.missedFraction,.25);});
test('reject invalid measurements',()=>{for(const x of [[],[0],[NaN],[-1]])assert.throws(()=>frameBudget(x),RangeError);});
