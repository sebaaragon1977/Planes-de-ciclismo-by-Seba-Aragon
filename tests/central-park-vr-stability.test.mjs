import test from 'node:test';
import assert from 'node:assert/strict';
import { landscapeBudget as budget } from '../experiments/central-park/landscape-budget.mjs';

test('resolution remains stable in the timing deadband', () => {
  for (const ms of [11, 12, 14, 16.7]) {
    assert.equal(budget(true, ms, 0.8).scale, 0.8);
  }
});
test('repeated VR transitions restore desktop defaults', () => {
  let scale = 1;
  for (let session = 0; session < 10; session++) {
    for (let frame = 0; frame < 20; frame++) {
      const state = budget(true, 25, scale);
      assert.equal(state.actors, false);
      assert.equal(state.spectators, false);
      assert.ok(state.scale >= 0.65 && state.scale <= 1);
      scale = state.scale;
    }
    const desktop = budget(false, 25, scale);
    assert.deepEqual(desktop, {actors:true,spectators:true,scale:1});
    scale = desktop.scale;
  }
});

test('invalid timing samples are rejected before adapting', () => {
  for (const ms of [0, -1, NaN, Infinity, -Infinity]) {
    assert.throws(() => budget(true, ms), RangeError);
  }
});
test('out-of-range previous scales recover to safe bounds', () => {
  for (const previous of [-10, 0, 2, 100]) {
    const state = budget(true, 14, previous);
    assert.ok(state.scale >= 0.65 && state.scale <= 1);
  }
  for (const previous of [NaN, Infinity, -Infinity]) {
    assert.throws(() => budget(true, 14, previous), RangeError);
  }
});

test('sustained slow frames reach floor and fast frames recover to full quality', () => {
  let scale = 1;
  for (let i = 0; i < 100; i++) scale = budget(true, 25, scale).scale;
  assert.equal(scale, 0.65);
  for (let i = 0; i < 100; i++) scale = budget(true, 8, scale).scale;
  assert.equal(scale, 1);
});
test('alternating near-threshold samples do not oscillate quality', () => {
  let scale = 0.83;
  for (let i = 0; i < 1000; i++) scale = budget(true, i % 2 ? 11 : 16.7, scale).scale;
  assert.equal(scale, 0.83);
});

test('severe frame overruns reduce resolution faster without crossing floor', () => {
  assert.ok(Math.abs(budget(true, 40, 1).scale - 0.9) < 1e-9);
  assert.ok(Math.abs(budget(true, 25, 1).scale - 0.95) < 1e-9);
  assert.equal(budget(true, 40, 0.7).scale, 0.65);
});

test('slower frames never increase quality relative to faster frames', () => {
  for (const previous of [0.65, 0.7, 0.8, 0.9, 1]) {
    let last = 1;
    for (let ms = 1; ms <= 100; ms += 0.1) {
      const state = budget(true, ms, previous);
      assert.ok(state.scale <= last + 1e-9);
      assert.equal(state.actors, false);
      assert.equal(state.spectators, false);
      last = state.scale;
    }
  }
});

test('VR quality is deterministic under a simulated mixed frame workload', () => {
  const replay = () => {
    let scale = 1;
    return Array.from({length: 720}, (_, i) => {
      const ms = i % 120 < 30 ? 40 : i % 120 < 60 ? 14 : 8;
      const state = budget(true, ms, scale);
      assert.ok(state.scale >= 0.65 && state.scale <= 1);
      assert.equal(state.actors, false);
      assert.equal(state.spectators, false);
      scale = state.scale;
      return scale;
    });
  };
  const samples = replay();
  assert.deepEqual(samples, replay());
  assert.equal(samples[29], 0.65);
  assert.equal(samples[59], 0.65);
  assert.equal(samples[119], 1);
});
