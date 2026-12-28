/* Modo foto (PC) — árboles lejanos livianos. La app dibuja todos los de la ruta (miles, también en las sombras) aunque
   estén a kilómetros. Acá se copian a una malla aparte solo los que se llegan a ver, con copa más simple;
   los originales quedan intactos y vuelven al apagar el modo. */
import * as THREE from "three";
const LEJOS = 2300, ATRAS = 330;

function copaSimple(caja) { // copa redonda: 3 volúmenes irregulares en lugar de 7 esferas densas
  const p = [], uv = []; let s = 5; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647), v = new THREE.Vector3();
  for (const [x, y, z, k] of [[0, .62, 0, .62], [.42, .40, .12, .48], [-.36, .42, -.22, .5]]) { const g = new THREE.IcosahedronGeometry(k, 1), a = g.attributes.position, b = g.attributes.uv, mv = new Map(); for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i); const c = [v.x, v.y, v.z].map((q) => q.toFixed(3)).join(); if (!mv.has(c)) mv.set(c, .82 + r() * .32); v.multiplyScalar(mv.get(c)); p.push(v.x + x, v.y + y, v.z + z); uv.push(b.getX(i), b.getY(i)); } }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.computeBoundingBox(); const b = g.boundingBox, q = g.attributes.position;
  for (let i = 0; i < q.count; i++) q.setXYZ(i, ...["x", "y", "z"].map((e, n) => caja.min[e] + (q.getComponent(i, n) - b.min[e]) / (b.max[e] - b.min[e]) * (caja.max[e] - caja.min[e]))); g.computeVertexNormals(); g.computeBoundingSphere(); return g;
}

export function crearLejanos(R) {
  const pares = new Map(); let activo = false, ult = null, v = new THREE.Vector3(), f = new THREE.Vector3();
  function sumar(o) {
    if (pares.has(o) || !o.visible || !o.parent) return; let geo = o.geometry, propia = false;
    if (o.userData.rvTree === "leafy") { geo.computeBoundingBox(); geo = copaSimple(geo.boundingBox); propia = true; }
    const m = new R.T.InstancedMesh(geo, o.material, Math.max(1, o.count)); m.name = "rv-foto-lejos"; m.count = 0; m.visible = activo; m.frustumCulled = false; m.castShadow = false; m.receiveShadow = false; m.userData.rvFotoLejos = true;
    m.position.copy(o.position); m.quaternion.copy(o.quaternion); m.scale.copy(o.scale); if (o.instanceColor) { m.setColorAt(0, new R.T.Color(1, 1, 1)); }
    o.parent.add(m); pares.set(o, { m, propia, ver: -1 }); if (activo) o.visible = false; ult = null;
  }
  function quitar(o, q) { o.visible = true; if (q.m.parent) q.m.parent.remove(q.m); if (q.propia) q.m.geometry.dispose(); q.m.dispose && q.m.dispose(); pares.delete(o); }
  return {
    sumar, get pares() { return pares; },
    limpiar(w) { for (const [o, q] of pares) { let p = o; while (p && p !== w) p = p.parent; if (!w) p = null; if (!p) quitar(o, q); } },
    poner(x) { if (x === activo) return; activo = x; for (const [o, q] of pares) { o.visible = !x; q.m.visible = x; } ult = null; },
    paso(cic) { // recopia si avanzaste, o si la app pasó alguno a su versión detallada
      f.set(0, 0, 1).applyQuaternion(cic.quaternion); const mov = !ult || ult.distanceTo(cic.position) > 45 || ult.f.dot(f) < .92; if (mov) { ult = cic.position.clone(); ult.f = new THREE.Vector3().copy(f); }
      for (const [o, q] of pares) { if (q.m.material !== o.material) q.m.material = o.material; if (!mov && q.ver === o.instanceMatrix.version) continue; q.ver = o.instanceMatrix.version;
        const a = o.instanceMatrix.array, b = q.m.instanceMatrix.array, ca = o.instanceColor && o.instanceColor.array, cb = q.m.instanceColor && q.m.instanceColor.array, e = o.matrixWorld.elements; let n = 0;
        for (let i = 0; i < o.count; i++) { const k = 16 * i; if (Math.abs(a[k + 5]) < 1e-4) continue; v.set(a[k + 12], a[k + 13], a[k + 14]); const x = v.x * e[0] + v.y * e[4] + v.z * e[8] + e[12] - ult.x, z = v.x * e[2] + v.y * e[6] + v.z * e[10] + e[14] - ult.z, d = x * x + z * z; if (d > LEJOS * LEJOS || (x * f.x + z * f.z < -60 && d > ATRAS * ATRAS)) continue;
          for (let j = 0; j < 16; j++) b[16 * n + j] = a[k + j]; if (ca && cb) { cb[3 * n] = ca[3 * i]; cb[3 * n + 1] = ca[3 * i + 1]; cb[3 * n + 2] = ca[3 * i + 2]; } n++; }
        q.m.count = n; q.m.instanceMatrix.needsUpdate = true; if (cb) q.m.instanceColor.needsUpdate = true; } },
  };
}
