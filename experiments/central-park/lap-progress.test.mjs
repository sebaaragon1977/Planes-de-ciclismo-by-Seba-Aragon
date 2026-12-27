import test from 'node:test';
import assert from 'node:assert/strict';
import {lapProgress} from './lap-progress.mjs';
test('start',()=>assert.deepEqual(lapProgress(0,9680),{completedLaps:0,distanceInLap:0}));
test('exact boundary',()=>assert.deepEqual(lapProgress(9680,9680),{completedLaps:1,distanceInLap:0}));
test('unlimited laps',()=>assert.deepEqual(lapProgress(9680*10000+123,9680),{completedLaps:10000,distanceInLap:123}));
test('invalid distances',()=>{for(const args of [[-1,9680],[1,0],[Infinity,9680],[1,NaN]])assert.throws(()=>lapProgress(...args),RangeError);});
