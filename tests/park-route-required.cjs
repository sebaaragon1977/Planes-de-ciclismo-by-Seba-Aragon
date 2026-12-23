'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {spawnSync} = require('node:child_process');
const path = require('node:path');
const route = process.argv[2];
assert.ok(route, 'Pass the actual Central Park GeoJSON file; geographic validation must not silently skip.');
const data = JSON.parse(fs.readFileSync(route, 'utf8'));
const feature = data.type === 'Feature' ? data : null;
assert.ok(feature && feature.geometry && feature.geometry.type === 'LineString', 'Expected a GeoJSON LineString Feature');
const coords = feature.geometry.coordinates;
assert.ok(Array.isArray(coords) && coords.length >= 100, 'Route must contain at least 100 measured points');
for (const p of coords) {
  assert.ok(Array.isArray(p) && p.length >= 3 && p.slice(0,3).every(Number.isFinite), 'Missing finite longitude, latitude or elevation');
  assert.ok(p[0] >= -74 && p[0] <= -73.94 && p[1] >= 40.76 && p[1] <= 40.81, 'Point outside Central Park region');
}
const result = spawnSync(process.execPath, ['--test', path.join(__dirname, 'park-lap-invariants.cjs')], {stdio:'inherit', env:{...process.env, PARK_GEOJSON:route}});
assert.ifError(result.error);
assert.equal(result.status, 0, 'Existing route invariants failed');
