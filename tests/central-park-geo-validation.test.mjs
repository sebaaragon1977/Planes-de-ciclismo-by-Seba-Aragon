import test from 'node:test';
import assert from 'node:assert/strict';
// Synthetic fixtures only; no claim of OSM provenance.
function validate(points) {
  assert.ok(points.length >= 4);
  for (const [lon,lat,ele] of points) {
    assert.ok([lon,lat,ele].every(Number.isFinite));
    assert.ok(lon >= -74 && lon <= -73.94 && lat >= 40.76 && lat <= 40.81);
  }
  assert.deepEqual(points[0], points.at(-1));
  let area=0, distance=0;
  const rad=Math.PI/180;
  for(let i=1;i<points.length;i++){
    const [x,y]=points[i-1], [u,v]=points[i];
    area+=(x+74)*(v-40)-(u+74)*(y-40);
    const a=Math.sin((v-y)*rad/2)**2+Math.cos(y*rad)*Math.cos(v*rad)*Math.sin((u-x)*rad/2)**2;
    distance+=12742000*Math.asin(Math.sqrt(a));
  }
  assert.ok(area>0,'counterclockwise');
  assert.ok(distance>=9200 && distance<=10200,'loop length tolerance');
}
const fixture=[[-73.98,40.77,10],[-73.962,40.77,20],[-73.962,40.8033,30],[-73.98,40.8033,20],[-73.98,40.77,10]];
test('accept synthetic counterclockwise loop',()=>validate(fixture));
test('reject clockwise loop',()=>assert.throws(()=>validate([...fixture].reverse()), /counterclockwise/));
test('reject missing elevation',()=>assert.throws(()=>validate(fixture.map(([x,y])=>[x,y]))));
test('reject open loop',()=>assert.throws(()=>validate(fixture.slice(0,-1))));

test('reject short closed loop',()=>assert.throws(()=>validate(fixture.map(([x,y,z])=>[-73.98+(x+73.98)/2,40.77+(y-40.77)/2,z])), /loop length tolerance/));
