import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { crearVisibilidad } from '../foto/visibilidad.js';

test('photo geometry starts hidden before route load, in Standard and in VR', () => {
  const objects = Array.from({ length: 4 }, () => ({ visible: true }));
  const v = crearVisibilidad(objects);
  assert.ok(objects.every(o => !o.visible));
  objects.forEach(o => o.visible = true);
  v.apagar();
  assert.ok(objects.every(o => !o.visible));
});
test('restoring original visibility preserves already-hidden VR layers and rider shadow', () => {
  const shadow = { visible: true }, hidden = { visible: false }, foliage = { visible: true };
  const v = crearVisibilidad([]);
  for (const o of [shadow, hidden, foliage]) { v.ocultar(o); v.ocultar(o); }
  assert.ok([shadow, hidden, foliage].every(o => !o.visible));
  v.restaurar(foliage); assert.equal(foliage.visible, true);
  v.apagar();
  assert.equal(shadow.visible, true);
  assert.equal(hidden.visible, false);
  assert.equal(foliage.visible, true);
});
test('repeated Real/Standard transitions capture fresh state', () => {
  const shadow = { visible: true }, v = crearVisibilidad([]);
  v.ocultar(shadow); v.apagar();
  shadow.visible = false; v.ocultar(shadow); v.apagar();
  assert.equal(shadow.visible, false);
});
test('photo renderer guard excludes VR, loading, fictional worlds and unindexed terrain', () => {
  const s = fs.readFileSync(new URL('../foto/index.js', import.meta.url), 'utf8');
  const fn = s.match(/function puede\(\) \{([^\n]+)\}/)[1];
  for (const guard of ['!S.loading','!window.__NEO_ON','!window.__rvVRScenic','!ren.xr.isPresenting','w === mundo']) assert.ok(fn.includes(guard), guard);
  assert.ok(s.includes('visibilidad.ocultar(R.rider.userData.rvShadow)'));
  assert.ok(s.includes('ren.domElement.style.filter = luz.filtro'));
});
test('terrain reset invalidates old worker results and unindexed route is safe', async () => {
  const three = new URL('../lib/three.module.min.js', import.meta.url).href;
  const src = fs.readFileSync(new URL('../foto/mapas.js', import.meta.url), 'utf8').replace('from "three"', 'from ' + JSON.stringify(three));
  const { crearMapas } = await import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'));
  const THREE = await import(three);
  const U = {}, requests = [];
  const mapas = crearMapas(U, m => new Promise(resolve => requests.push({ m, resolve })));
  assert.equal(mapas.distRuta(0, 0), 40);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(100, 100, 2, 2).rotateX(-Math.PI/2));
  mapas.global(m);
  assert.equal(requests.length, 1);
  mapas.reiniciar();
  requests[0].resolve({ flow: new Float32Array(512*512).fill(1), dep: new Float32Array(512*512).fill(1) });
  await Promise.resolve();
  assert.equal(mapas.erosionLista, false);
  assert.deepEqual([...U.tGlobal2.value.image.data.slice(0,4)], [0,0,255,0]);
  assert.equal(mapas.distRuta(0, 0), 40);
});
