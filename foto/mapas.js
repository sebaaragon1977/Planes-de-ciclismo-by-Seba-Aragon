/* Modo foto (PC) — mapas del terreno para los shaders. Leen el relieve real; nunca lo cambian.
   Global 512²: altura · paso del agua · material depositado · sombra del relieve.
   Local 256² (1,5 m): altura del suelo · distancia a la ruta · hondonada · agua. */
import * as THREE from "three";
export const NG = 512, NL = 256, PASO = 1.5;

export function crearMapas(U, pedir) {
  const texH = (n) => { const t = new THREE.DataTexture(new Float32Array(n * n), n, n, THREE.RedFormat, THREE.FloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 4; t.needsUpdate = true; return t; };
  const tex8 = (n, d) => { const a = new Uint8Array(n * n * 4); for (let i = 0; i < a.length; i++) a[i] = d[i & 3]; const t = new THREE.DataTexture(a, n, n, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
  // G2: paso del agua · depósito · sombra del relieve      L2: distancia a la ruta /64 · hondonada · pendiente · agua
  const G = texH(NG), L = texH(NL), G2 = tex8(NG, [0, 0, 255, 0]), L2 = tex8(NL, [255, 26, 0, 0]);
  U.tGlobal = { value: G }; U.tLocal = { value: L }; U.tGlobal2 = { value: G2 }; U.tLocal2 = { value: L2 }; U.uGlobal = { value: new THREE.Vector4(0, 0, 1e-5, 1e-5) }; U.uLocal = { value: new THREE.Vector4(1e7, 1e7, 1e-5, 1e-5) };
  let g = null, ruta = null, grilla = null, turno = 0, trabajo = null, centro = null, version = -1, solPedido = null;

  function alturaG(x, z) { if (!g) return 0; const a = Math.max(0, Math.min(NG - 1.001, (x - g.x0) / g.cx)), b = Math.max(0, Math.min(NG - 1.001, (z - g.z0) / g.cz)), i = a | 0, j = b | 0, u = a - i, v = b - j, k = j * NG + i, h = g.h; return (h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + NG] * (1 - u) + h[k + NG + 1] * u) * v; }

  function global(malla) { // malla: PlaneGeometry del relieve
    const p = malla.geometry.attributes.position, q = malla.geometry.parameters, nx = q.widthSegments + 1, ny = q.heightSegments + 1, a = p.array; malla.updateMatrixWorld(true);
    const e = malla.matrixWorld.elements, x0 = a[0] + e[12], z0 = a[2] + e[14], x1 = a[3 * (nx - 1)] + e[12], z1 = a[3 * nx * (ny - 1) + 2] + e[14], h = new Float32Array(NG * NG), cx = (x1 - x0) / (NG - 1), cz = (z1 - z0) / (NG - 1);
    for (let j = 0; j < NG; j++) for (let i = 0; i < NG; i++) { const u = i / (NG - 1) * (nx - 1), v = j / (NG - 1) * (ny - 1), I = Math.min(nx - 2, u | 0), J = Math.min(ny - 2, v | 0), s = u - I, t = v - J, H = (y, x) => a[3 * (y * nx + x) + 1] + e[13]; h[j * NG + i] = (H(J, I) * (1 - s) + H(J, I + 1) * s) * (1 - t) + (H(J + 1, I) * (1 - s) + H(J + 1, I + 1) * s) * t; }
    g = { x0, z0, cx, cz, h }; const D = G2.image.data; G.image.data.set(h); for (let k = 0; k < NG * NG; k++) { D[4 * k] = D[4 * k + 1] = 0; D[4 * k + 2] = 255; } G.needsUpdate = G2.needsUpdate = true;
    U.uGlobal.value.set(x0 - cx / 2, z0 - cz / 2, 1 / (cx * NG), 1 / (cz * NG)); solPedido = null; centro = trabajo = null;
    api.erosionLista = false; const t = ++turno;
    pedir({ op: "erosion", h, N: NG, cell: (Math.abs(cx) + Math.abs(cz)) / 2, drops: 300000 }).then((r) => { if (t !== turno) return; for (let k = 0; k < NG * NG; k++) { D[4 * k] = r.flow[k] * 255; D[4 * k + 1] = r.dep[k] * 255; } G2.needsUpdate = true; api.erosionLista = true; });
  }
  function sombra(sol) {
    if (!g || (solPedido && solPedido.dot(sol) > .99995)) return; solPedido = sol.clone(); const t = turno;
    pedir({ op: "horizonte", h: g.h, N: NG, cx: g.cx, cz: g.cz, sun: [sol.x, sol.y, sol.z] }).then((r) => { if (t !== turno) return; const D = G2.image.data; for (let k = 0; k < NG * NG; k++) D[4 * k + 2] = r.s[k] * 255; G2.needsUpdate = true; });
  }
  const C = 16, clave = (i, j) => i * 73856093 ^ j * 19349663;
  function indexar(rt) { ruta = rt; grilla = new Map(); for (let i = 0; i < rt.n; i++) { const k = clave(Math.floor(rt.x[i] / C), Math.floor(rt.z[i] / C)); let a = grilla.get(k); if (!a) grilla.set(k, a = []); a.push(i); } }
  function distRuta(x, z) { if (!ruta || !grilla) return 40; let b = 1e9, bi = -1; const ci = Math.floor(x / C), cj = Math.floor(z / C); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const a = grilla.get(clave(ci + i, cj + j)); if (a) for (const k of a) { const d = (ruta.x[k] - x) ** 2 + (ruta.z[k] - z) ** 2; if (d < b) { b = d; bi = k; } } }
    if (bi < 0) return 40; let m = b; for (const k of [bi - 1, bi]) { if (k < 0 || k + 1 >= ruta.n) continue; const ax = ruta.x[k], az = ruta.z[k], dx = ruta.x[k + 1] - ax, dz = ruta.z[k + 1] - az, l = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l)); m = Math.min(m, (ax + dx * t - x) ** 2 + (az + dz * t - z) ** 2); } return Math.sqrt(m); }
  const suelo = (x, z) => { const S = window.__SUELO, h = S ? S.at(x, z) : NaN; return isFinite(h) ? h : (window.__S.heightFn ? window.__S.heightFn(x, z) : 0); };
  // marca las superficies de agua (OpenStreetMap) para que ahí no crezca pasto
  function agua(D, ox, oz) { const w = window.__R.world(), v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], S = NL * PASO; if (!w) return;
    w.traverse((o) => { if (!o.isMesh || !o.material || !o.material.userData.rvAguaFoto || o.isInstancedMesh) return; const p = o.geometry.attributes.position, ix = o.geometry.index, n = ix ? ix.count : p.count; if (n > 240000) return; o.updateMatrixWorld(true); const m = new THREE.Matrix4().fromArray(o.matrixWorld.elements);
      for (let t = 0; t < n; t += 3) { for (let k = 0; k < 3; k++) v[k].fromBufferAttribute(p, ix ? ix.array[t + k] : t + k).applyMatrix4(m);
        const x0 = Math.min(v[0].x, v[1].x, v[2].x) - ox, x1 = Math.max(v[0].x, v[1].x, v[2].x) - ox, z0 = Math.min(v[0].z, v[1].z, v[2].z) - oz, z1 = Math.max(v[0].z, v[1].z, v[2].z) - oz; if (x1 < 0 || z1 < 0 || x0 > S || z0 > S) continue;
        const d = (v[1].z - v[2].z) * (v[0].x - v[2].x) + (v[2].x - v[1].x) * (v[0].z - v[2].z); if (Math.abs(d) < 1e-6) continue;
        for (let j = Math.max(0, Math.floor(z0 / PASO)); j <= Math.min(NL - 1, Math.ceil(z1 / PASO)); j++) for (let i = Math.max(0, Math.floor(x0 / PASO)); i <= Math.min(NL - 1, Math.ceil(x1 / PASO)); i++) { const x = ox + i * PASO, z = oz + j * PASO, a = ((v[1].z - v[2].z) * (x - v[2].x) + (v[2].x - v[1].x) * (z - v[2].z)) / d, b = ((v[2].z - v[0].z) * (x - v[2].x) + (v[0].x - v[2].x) * (z - v[2].z)) / d; if (a >= -.02 && b >= -.02 && a + b <= 1.02) D[4 * (j * NL + i) + 3] = 1; } } }); }
  function local(px, pz) {
    const v = window.__SUELO ? window.__SUELO.version : 0;
    if (!trabajo && centro && Math.hypot(px - centro.x, pz - centro.z) < 55 && v === version) return;
    if (trabajo && Math.hypot(px - trabajo.x, pz - trabajo.z) > 110) trabajo = null;
    if (!trabajo) trabajo = { x: Math.round(px / 24) * 24, z: Math.round(pz / 24) * 24, j: 0, v, D: new Float32Array(NL * NL * 4) };
    const q = trabajo, ox = q.x - NL * PASO / 2, oz = q.z - NL * PASO / 2, t0 = performance.now(), tope = !centro || Math.hypot(px - centro.x, pz - centro.z) > 110 ? 30 : 2.5;
    while (q.j < NL && performance.now() - t0 < tope) { const z = oz + q.j * PASO; for (let i = 0; i < NL; i++) { const x = ox + i * PASO, k = 4 * (q.j * NL + i), h = suelo(x, z); q.D[k] = h; q.D[k + 1] = distRuta(x, z); q.D[k + 2] = (alturaG(x + 45, z) + alturaG(x - 45, z) + alturaG(x, z + 45) + alturaG(x, z - 45)) / 4 - alturaG(x, z); } q.j++; }
    if (q.j < NL) return;
    agua(q.D, ox, oz); { const H = L.image.data, B = L2.image.data, D = q.D, c = (v) => (v < 0 ? 0 : v > 255 ? 255 : v); for (let j = 0; j < NL; j++) for (let i = 0; i < NL; i++) { const k = j * NL + i, a = Math.max(0, i - 1), b = Math.min(NL - 1, i + 1), e = Math.max(0, j - 1), f = Math.min(NL - 1, j + 1), gx = (D[4 * (j * NL + b)] - D[4 * (j * NL + a)]) / ((b - a) * PASO), gz = (D[4 * (f * NL + i)] - D[4 * (e * NL + i)]) / ((f - e) * PASO); H[k] = D[4 * k]; B[4 * k] = c(D[4 * k + 1] * 4); B[4 * k + 1] = c((D[4 * k + 2] + 1) * 25); B[4 * k + 2] = c((1 - 1 / Math.sqrt(1 + gx * gx + gz * gz)) * 255); B[4 * k + 3] = D[4 * k + 3] ? 255 : 0; } L.needsUpdate = L2.needsUpdate = true; } U.uLocal.value.set(ox - PASO / 2, oz - PASO / 2, 1 / (NL * PASO), 1 / (NL * PASO)); centro = { x: q.x, z: q.z }; version = q.v; trabajo = null; api.localListo = true;
  }
  const luzEn = (x, z) => { if (!g) return 1; const i = Math.round((x - g.x0) / g.cx), j = Math.round((z - g.z0) / g.cz); return i < 0 || j < 0 || i >= NG || j >= NG ? 1 : G2.image.data[4 * (j * NG + i) + 2] / 255; };
  const api = { luzEn, global, sombra, indexar, local, suelo, distRuta, alturaG, erosionLista: false, localListo: false, reiniciar() {
    // Invalidar respuestas del trabajador de la ruta anterior, incluso si aún no hay malla nueva.
    ++turno; g = ruta = grilla = centro = trabajo = solPedido = null; version = -1;
    api.localListo = api.erosionLista = false;
    G.image.data.fill(0); G2.image.data.fill(0);
    for (let k = 2; k < G2.image.data.length; k += 4) G2.image.data[k] = 255;
    G.needsUpdate = G2.needsUpdate = true;
    U.uGlobal.value.set(0, 0, 1e-5, 1e-5);
    U.uLocal.value.set(1e7, 1e7, 1e-5, 1e-5);
  } };
  return api;
}
