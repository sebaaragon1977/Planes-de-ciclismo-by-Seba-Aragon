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
const fixture=[[-73.98,40.77,10],[-73.965,40.77,20],[-73.965,40.802,30],[-73.98,40.802,20],[-73.98,40.77,10]];
test('accept synthetic counterclockwise loop',()=>validate(fixture));
test('reject clockwise loop',()=>assert.throws(()=>validate([...fixture].reverse()), /counterclockwise/));
test('reject missing elevation',()=>assert.throws(()=>validate(fixture.map(([x,y])=>[x,y]))));
test('reject open loop',()=>assert.throws(()=>validate(fixture.slice(0,-1))));

test('reject short closed loop',()=>assert.throws(()=>validate(fixture.map(([x,y,z])=>[-73.98+(x+73.98)/2,40.77+(y-40.77)/2,z])), /loop length tolerance/));

test('reject non-finite coordinates and elevation',()=>{
  for(const axis of [0,1,2]) for(const value of [NaN,Infinity,-Infinity]) {
    const points=fixture.map(p=>[...p]); points[1][axis]=value;
    assert.throws(()=>validate(points));
  }
});
test('reject coordinates outside Central Park bounds',()=>{
  for(const [axis,value] of [[0,-74.1],[0,-73.9],[1,40.7],[1,40.9]]) {
    const points=fixture.map(p=>[...p]); points[1][axis]=value;
    assert.throws(()=>validate(points));
  }
});

// Regression: a closed route must not contain zero-length or teleport segments.
function validateContinuity(points, maxMeters=100) {
  for(let i=1;i<points.length;i++) {
    const [x,y]=points[i-1], [u,v]=points[i];
    const rad=Math.PI/180;
    const a=Math.sin((v-y)*rad/2)**2+Math.cos(y*rad)*Math.cos(v*rad)*Math.sin((u-x)*rad/2)**2;
    const meters=12742000*Math.asin(Math.sqrt(a));
    assert.ok(meters>0 && meters<=maxMeters,'segment continuity');
  }
}
test('accept dense synthetic track and reject duplicate or teleport',()=>{
  const dense=fixture.flatMap((p,i)=>i===fixture.length-1?[p]:Array.from({length:100},(_,j)=>p.map((v,k)=>v+(fixture[i+1][k]-v)*j/100)));
  validate(dense); validateContinuity(dense);
  assert.throws(()=>validateContinuity([dense[0],...dense]),/segment continuity/);
  assert.throws(()=>validateContinuity(fixture),/segment continuity/);
});
