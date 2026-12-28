// Offline regression: synthetic distances, not geographic data.
import test from 'node:test';
import assert from 'node:assert/strict';
function lapPosition(total, length) {
  if (!Number.isFinite(total) || total < 0 || !Number.isFinite(length) || length <= 0) throw new RangeError('Invalid distance');
  return { laps: Math.floor(total / length), offset: total % length };
}
test('unlimited laps preserve distance and wrap at finish', () => {
  for (const n of [0,1,2,100,100000]) {
    assert.deepEqual(lapPosition(n*9680,9680),{laps:n,offset:0});
    assert.deepEqual(lapPosition(n*9680+125,9680),{laps:n,offset:125});
  }
});
test('invalid distances cannot create NaN or infinite laps', () => {
  for (const x of [NaN,Infinity,-1]) assert.throws(()=>lapPosition(x,9680),RangeError);
  for (const x of [NaN,Infinity,0,-1]) assert.throws(()=>lapPosition(1,x),RangeError);
});
