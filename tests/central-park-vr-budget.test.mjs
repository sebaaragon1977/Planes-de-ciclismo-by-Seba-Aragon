// Standalone VR landscape budget regression; no geographic claims.
// Run: node --test tests/central-park-vr-budget.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { landscapeBudget as budget } from '../experiments/central-park/landscape-budget.mjs';
test('VR never enables actors or spectators', () => {
  for (const ms of [8, 12, 16, 25, 100]) {
    const b = budget(true, ms);
    assert.equal(b.actors, false); assert.equal(b.spectators, false);
  }
});
test('sustained overload respects minimum resolution', () => {
  let scale = 1;
  for (let i=0;i<100;i++) scale = budget(true, 30, scale).scale;
  assert.equal(scale, 0.65);
});
test('recovery is bounded and desktop restores defaults', () => {
  let scale = 0.65;
  for (let i=0;i<100;i++) scale = budget(true, 8, scale).scale;
  assert.equal(scale, 1);
  assert.deepEqual(budget(false, 30, 0.65), {actors:true,spectators:true,scale:1});
});
test('invalid timing rejected', () => {
  for (const ms of [0,-1,NaN,Infinity]) assert.throws(()=>budget(true,ms), RangeError);
});

test('out-of-range previous scale is clamped', () => {
  assert.equal(budget(true, 14, -5).scale, 0.65);
  assert.equal(budget(true, 14, 5).scale, 1);
  for (const p of [NaN, Infinity]) assert.throws(() => budget(true, 14, p), RangeError);
});

test('VR quality holds steady in the hysteresis band', () => {
  for (const scale of [0.65, 0.8, 1]) {
    for (const ms of [11, 12, 14, 16.7]) assert.equal(budget(true, ms, scale).scale, scale);
  }
});
test('VR quality changes gradually under load and recovery', () => {
  assert.ok(Math.abs(budget(true, 25, 0.8).scale - 0.75) < 1e-9);
  assert.ok(Math.abs(budget(true, 8, 0.8).scale - 0.82) < 1e-9);
});

test('VR transition restores desktop and re-enters without actors', () => {
  let state = budget(true, 50, 0.7);
  assert.equal(state.scale, 0.65);
  state = budget(false, 50, state.scale);
  assert.deepEqual(state, {actors:true,spectators:true,scale:1});
  state = budget(true, 14, state.scale);
  assert.deepEqual(state, {actors:false,spectators:false,scale:1});
});
