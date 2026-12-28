import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

const root = new URL('../', import.meta.url);
const catalog = JSON.parse(readFileSync(new URL('rutas/index.json', root), 'utf8'));
const rad = n => n*Math.PI/180;
function distance(a,b) {
  const h = Math.sin(rad(b.lat-a.lat)/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(rad(b.lon-a.lon)/2)**2;
  return 12742000*Math.asin(Math.sqrt(Math.min(1,h)));
}
test('catalog references every shipped GPX once', () => {
  const files = readdirSync(new URL('rutas/', root)).filter(f=>f.endsWith('.gpx')).sort();
  assert.equal(new Set(catalog.map(r=>r.id)).size, catalog.length);
  assert.deepEqual(catalog.map(r=>path.basename(r.archivo)).sort(), files);
});
for (const r of catalog) test(`catalog GPX: ${r.id}`, () => {
  const xml = readFileSync(new URL(r.archivo,root),'utf8');
  const points = [...xml.matchAll(/<trkpt\b([^>]*)>([\s\S]*?)<\/trkpt>|<trkpt\b([^>]*?)\/>/g)].map(m => {
    const a = m[1] || m[3], ele = m[2]?.match(/<ele>([^<]+)<\/ele>/);
    return {lat:Number(a.match(/\blat="([^"]+)"/)?.[1]),lon:Number(a.match(/\blon="([^"]+)"/)?.[1]),ele:ele? Number(ele[1]):null};
  });
  assert.ok(points.length>=2);
  for(const p of points) { assert.ok(Number.isFinite(p.lat)&&Math.abs(p.lat)<=90&&Number.isFinite(p.lon)&&Math.abs(p.lon)<=180); if(p.ele!==null)assert.ok(Number.isFinite(p.ele)); }
  let total=0;
  for(let i=1;i<points.length;i++){const d=distance(points[i-1],points[i]); assert.ok(d>=.01&&d<5000,`segment ${i} = ${d}m`);total+=d;}
  assert.ok(Math.abs(total/1000-r.km)/r.km<.025, `catalog ${r.km} km, GPX ${total/1000} km`);
  if(r.vueltas)assert.ok(distance(points[0],points.at(-1))<10,'loop seam is open');
});
