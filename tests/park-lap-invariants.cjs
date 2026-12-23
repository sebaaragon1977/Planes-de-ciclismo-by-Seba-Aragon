// Run: node --test tests/park-lap-invariants.cjs
// Optional: PARK_GEOJSON=path/to/route.json node --test tests/park-lap-invariants.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const rad = n => n * Math.PI / 180;
function distance(a,b) {
  const h = Math.sin(rad(b[1]-a[1])/2)**2 + Math.cos(rad(a[1]))*Math.cos(rad(b[1]))*Math.sin(rad(b[0]-a[0])/2)**2;
  return 6371008.8 * 2 * Math.asin(Math.sqrt(Math.min(1,h)));
}
function validate(points) {
  assert.ok(points.length >= 20, 'insufficient samples');
  for (const p of points) {
    assert.ok(p.length >= 2 && p.slice(0,2).every(Number.isFinite));
    assert.ok(p[0] >= -74.00 && p[0] <= -73.94 && p[1] >= 40.76 && p[1] <= 40.81, 'outside park bounds');
  }
  assert.ok(distance(points[0],points.at(-1)) <= 15, 'open loop');
  let length=0, area=0;
  for(let i=1;i<points.length;i++){
    const a=points[i-1], b=points[i], d=distance(a,b);
    assert.ok(d <= 150, 'sampling gap exceeds 150 m');
    length+=d;
    area+=(a[0]-points[0][0])*(b[1]-points[0][1])-(b[0]-points[0][0])*(a[1]-points[0][1]);
  }
  assert.ok(area>0,'expected counterclockwise');
  assert.ok(length>=9200 && length<=10200,'unexpected full loop length');
  return {length, elevationComplete:points.every(p=>Number.isFinite(p[2]))};
}
const wrap = (d,L) => ((d%L)+L)%L;
test('unlimited lap arithmetic reference',()=>{
  for(const n of [0,1,2,100,10000]) assert.equal(wrap(n*9680+123,9680),123);
  assert.equal(wrap(-1,9680),9679);
});
test('rejects insufficient geometry',()=>assert.throws(()=>validate([[-73.97,40.78]])));
test('distance sanity',()=>assert.ok(Math.abs(distance([0,0],[0,1])-111195)<2));
test('actual geographic input', {skip:!process.env.PARK_GEOJSON},()=>{
  const g=JSON.parse(fs.readFileSync(process.env.PARK_GEOJSON,'utf8'));
  const geometry=g.type==='Feature'?g.geometry:g;
  assert.equal(geometry.type,'LineString');
  const result=validate(geometry.coordinates);
  assert.ok(result.elevationComplete,'missing elevation samples');
  // Completeness is not independent elevation accuracy or OSM provenance.
});
