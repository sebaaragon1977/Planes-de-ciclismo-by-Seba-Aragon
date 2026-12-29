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
