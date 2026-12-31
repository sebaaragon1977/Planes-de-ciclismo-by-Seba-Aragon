import test from 'node:test';
import assert from 'node:assert/strict';
// Synthetic route seam regression: no geographic provenance implied.
const wrap=(distance,length)=>((distance%length)+length)%length;
const lap=(distance,length)=>Math.floor(distance/length);
test('unlimited laps preserve position at the seam',()=>{
  const length=9680;
  for(let n=0;n<10000;n++){
    assert.equal(wrap(n*length,length),0);
    assert.equal(wrap(n*length+25,length),25);
    assert.equal(lap(n*length+25,length),n);
    assert.equal(wrap(n*length+length-1,length),length-1);
  }
});
