import test from 'node:test';
import assert from 'node:assert/strict';
import { summarizeFrames, compareFrames } from './central-park-performance.mjs';
test('steady 100 FPS',()=>assert.equal(summarizeFrames([10,10,10]).fps,100));
test('slow frames and percentile',()=>{const r=summarizeFrames([...Array(19).fill(10),50]);assert.equal(r.p95Ms,10);assert.equal(r.p99Ms,50);assert.equal(r.over72HzBudget,0.05);});
test('comparison detects improvement',()=>{const r=compareFrames([20,20],[10,10]);assert.equal(r.fpsChangePercent,100);assert.equal(r.p95ChangePercent,-50);});
test('reject invalid intervals',()=>{for(const x of [[],[10],[0,10],[NaN,10],[Infinity,10],null])assert.throws(()=>summarizeFrames(x),TypeError);});
test('does not mutate input',()=>{const x=[20,10];summarizeFrames(x);assert.deepEqual(x,[20,10]);});
