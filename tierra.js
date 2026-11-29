/* RutaViva — rutas de tierra: camino de tierra, polvo, y vados con agua que corre.
   Se activa en las rutas marcadas en rutas/index.json con "superficie": "tierra" (ej. Desafío Río Pinto).
   - El asfalto se cambia por un camino de tierra (huellas, piedritas, pasto en los bordes) y se sacan los postes.
   - Vados: donde la ruta cruza un río o arroyo (datos de OpenStreetMap, guardados en "vados" del índice) el camino
     baja un poco y lo cruza agua que corre en el sentido del arroyo, con espuma, piedras en las orillas,
     salpicadura cuando pasás y un poco más de resistencia en el rodillo mientras cruzás.
   - Polvo detrás de la rueda cuando vas rápido por la tierra. */
import * as THREE from "three";

const R = () => window.__R, S = () => window.__S;
const lang = () => (["es", "en", "pt"].includes(document.documentElement.lang) ? document.documentElement.lang : "es");
const TXT = {
  es: { vado: (n) => `💦 Vado${n ? ": " + n : ""} — ¡a mojarse!`, tierra: "🟫 Ruta de tierra" },
  en: { vado: (n) => `💦 River crossing${n ? ": " + n : ""} — splash!`, tierra: "🟫 Dirt route" },
  pt: { vado: (n) => `💦 Travessia de rio${n ? ": " + n : ""} — molhou!`, tierra: "🟫 Rota de terra" },
};
const Qn = 5; // metros entre puntos de la ruta (motor)

let index = null;
fetch("rutas/index.json?v=" + Date.now()).then((r) => r.json()).then((j) => (index = Array.isArray(j) ? j : j.rutas || [])).catch(() => (index = []));
window.__TIERRA = { on: false, vados: [] };

// ───────── texturas procedurales ─────────
function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function dirtTextures() {
  const W = 512, H = 2048, c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d");
  const b = document.createElement("canvas"); b.width = W; b.height = H; const gb = b.getContext("2d");
  const rnd = rng(7);
  g.fillStyle = "#97764f"; g.fillRect(0, 0, W, H); gb.fillStyle = "#808080"; gb.fillRect(0, 0, W, H);
  // manchas grandes (tierra más clara/oscura) — repetidas arriba/abajo para que empalme
  for (let i = 0; i < 260; i++) {
    const x = rnd() * W, y = rnd() * H, r = 20 + rnd() * 90, l = rnd();
    const col = l < 0.5 ? `rgba(120,88,55,${0.10 + rnd() * 0.15})` : `rgba(178,148,105,${0.10 + rnd() * 0.15})`;
    for (const dy of [-H, 0, H]) { g.fillStyle = col; g.beginPath(); g.ellipse(x, y + dy, r, r * (1.5 + rnd()), 0, 0, 6.283); g.fill(); }
  }
  // huellas de las ruedas (más lisas y claras, un poco hundidas)
  for (const cx of [0.3, 0.7]) {
    const grd = g.createLinearGradient(W * (cx - 0.09), 0, W * (cx + 0.09), 0);
    grd.addColorStop(0, "rgba(190,160,118,0)"); grd.addColorStop(0.5, "rgba(190,160,118,.45)"); grd.addColorStop(1, "rgba(190,160,118,0)");
    g.fillStyle = grd; g.fillRect(W * (cx - 0.09), 0, W * 0.18, H);
    const gr2 = gb.createLinearGradient(W * (cx - 0.09), 0, W * (cx + 0.09), 0);
    gr2.addColorStop(0, "rgba(128,128,128,0)"); gr2.addColorStop(0.5, "rgba(70,70,70,.6)"); gr2.addColorStop(1, "rgba(128,128,128,0)");
    gb.fillStyle = gr2; gb.fillRect(W * (cx - 0.09), 0, W * 0.18, H);
  }
  // piedritas y ripio (menos en las huellas)
  for (let i = 0; i < 9000; i++) {
    const x = rnd() * W, y = rnd() * H, u = x / W;
    if ((Math.abs(u - 0.3) < 0.06 || Math.abs(u - 0.7) < 0.06) && rnd() < 0.8) continue;
    const r = 0.8 + rnd() * (rnd() < 0.08 ? 5 : 2.2), sh = 150 + rnd() * 80 | 0;
    g.fillStyle = `rgb(${sh},${sh - 12},${sh - 30})`; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill();
    g.fillStyle = "rgba(40,28,15,.35)"; g.beginPath(); g.arc(x + r * 0.4, y + r * 0.5, r, 0, 6.283); g.fill();
    gb.fillStyle = `rgb(${190 + rnd() * 60 | 0},${190 + rnd() * 60 | 0},${190 + rnd() * 60 | 0})`; gb.beginPath(); gb.arc(x, y, r, 0, 6.283); gb.fill();
  }
  // grano fino
  const img = g.getImageData(0, 0, W, H), d = img.data;
  for (let i = 0; i < d.length; i += 4) { const n = (rnd() - 0.5) * 26; d[i] += n; d[i + 1] += n; d[i + 2] += n * 0.8; }
  g.putImageData(img, 0, 0);
  // bordes: pasto seco y yuyos que invaden el camino
  for (const side of [0, 1]) for (let i = 0; i < 2600; i++) {
    const y = rnd() * H, depth = Math.pow(rnd(), 2.2) * W * 0.17, x = side ? W - depth : depth, h = 4 + rnd() * 12;
    g.strokeStyle = rnd() < 0.5 ? `rgba(${110 + rnd() * 40 | 0},${120 + rnd() * 40 | 0},${55 + rnd() * 25 | 0},.85)` : `rgba(${150 + rnd() * 40 | 0},${135 + rnd() * 30 | 0},${80 + rnd() * 20 | 0},.8)`;
    g.lineWidth = 1 + rnd() * 1.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 6, y - h); g.stroke();
  }
  const map = new THREE.CanvasTexture(c); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const bump = new THREE.CanvasTexture(b); bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  return { map, bump };
}
function waterNormal() {
  const N = 256, h = new Float32Array(N * N), rnd = rng(11), waves = [];
  for (let i = 0; i < 22; i++) waves.push({ kx: Math.round((rnd() - 0.5) * 18), ky: Math.round((rnd() - 0.2) * 22), a: 0.3 + rnd(), p: rnd() * 6.28 });
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let v = 0; for (const w of waves) v += w.a * Math.sin(((w.kx * x + w.ky * y) / N) * 6.2832 + w.p); h[y * N + x] = v; }
  const c = document.createElement("canvas"); c.width = c.height = N; const g = c.getContext("2d"), img = g.createImageData(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = h[y * N + ((x + 1) % N)] - h[y * N + ((x - 1 + N) % N)], dy = h[((y + 1) % N) * N + x] - h[((y - 1 + N) % N) * N + x];
    const nx = -dx * 0.16, ny = -dy * 0.16, l = Math.hypot(nx, ny, 1), i = (y * N + x) * 4;
    img.data[i] = (nx / l * 0.5 + 0.5) * 255; img.data[i + 1] = (ny / l * 0.5 + 0.5) * 255; img.data[i + 2] = (1 / l * 0.5 + 0.5) * 255; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function foamTex() {
  const W = 256, H = 512, c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d"), rnd = rng(23);
  g.clearRect(0, 0, W, H);
  for (let i = 0; i < 700; i++) {
    const x = rnd() * W, y = rnd() * H, len = 8 + rnd() * 40, a = 0.15 + rnd() * 0.5;
    for (const dy of [-H, 0, H]) { g.strokeStyle = `rgba(255,255,255,${a})`; g.lineWidth = 0.8 + rnd() * 2.2; g.beginPath(); g.moveTo(x, y + dy); g.quadraticCurveTo(x + (rnd() - 0.5) * 8, y + dy + len / 2, x + (rnd() - 0.5) * 6, y + dy + len); g.stroke(); }
  }
  // más espuma en los bordes (orillas)
  for (const side of [0, 1]) { const gr = g.createLinearGradient(side ? W : 0, 0, side ? W * 0.82 : W * 0.18, 0); gr.addColorStop(0, "rgba(255,255,255,.55)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(side ? W * 0.82 : 0, 0, W * 0.18, H); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function dotTex() {
  const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d");
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.4, "rgba(255,255,255,.7)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
}

let TX = null;
function tex() { if (!TX) TX = { ...dirtTextures(), wn: waterNormal(), foam: foamTex(), dot: dotTex() }; return TX; }

// ───────── estado por mundo ─────────
let cur = null; // { world, road, orig, group, fords, water[], foam[], splash, dust }

function routeEntry(rt) {
  if (!index || !rt) return null;
  const n = (rt.name || "").trim();
  return index.find((e) => e.nombre === n || (e.archivo && rt.file && e.archivo.endsWith(rt.file))) || null;
}
function roadMesh(w, rt) { return w.children.find((c) => c.isMesh && c.geometry && c.geometry.attributes.position && c.geometry.attributes.position.count === 2 * rt.n) || null; }
function at(rt, d) { const f = Math.max(0, Math.min(rt.n - 1.001, d / Qn)), i = Math.floor(f), t = f - i; return { x: rt.x[i] + (rt.x[i + 1] - rt.x[i]) * t, z: rt.z[i] + (rt.z[i + 1] - rt.z[i]) * t, y: rt.ele[i] + (rt.ele[i + 1] - rt.ele[i]) * t, i }; }
function tangent(rt, i) { const a = Math.max(0, i - 2), b = Math.min(rt.n - 1, i + 2); const dx = rt.x[b] - rt.x[a], dz = rt.z[b] - rt.z[a], l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l]; }
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

function hideRoadside(w) {
  // postes delineadores / tachas: objetos chicos naranjas o blancos al costado del asfalto
  const hidden = [];
  w.traverse((o) => {
    if (!(o.isMesh || o.isInstancedMesh) || o.userData.rvKeep) return;
    const n = (o.name || "").toLowerCase();
    const scen = o.parent && o.parent.name === "rv-scenery" && o.isInstancedMesh && o.geometry && o.geometry.type === "BoxGeometry"; // balizas y mojones
    if (scen || /poste|delinea|tacha|reflect|guard|bolardo|post/.test(n)) { if (o.visible) { o.visible = false; hidden.push(o); } }
  });
  return hidden;
}

function build(w, rt, entry) {
  const T = tex(), road = roadMesh(w, rt); if (!road) return null;
  const st = { world: w, road, entry, group: new THREE.Group(), water: [], foam: [], fords: [], hidden: [] };
  st.group.name = "rv-tierra";
  // 1) camino de tierra
  const m = road.material;
  st.orig = { map: m.map, bumpMap: m.bumpMap, roughnessMap: m.roughnessMap, roughness: m.roughness, bumpScale: m.bumpScale, color: m.color && m.color.getHex(), metalness: m.metalness };
  m.map = T.map; m.bumpMap = T.bump; m.bumpScale = 2.2; m.roughnessMap = null; m.roughness = 0.97; m.metalness = 0; if (m.color) m.color.set(0xffffff); m.needsUpdate = true;
  st.hidden = hideRoadside(w);
  // 2) vados
  const pos = road.geometry.attributes.position, hf = S().heightFn;
  st.origY = Float32Array.from({ length: pos.count }, (_, i) => pos.getY(i));
  const list = (entry.vados || []).filter((v) => v.d > 0 && v.d < rt.total);
  // altura del terreno dibujado (grilla del relieve, interpolada como la dibuja la GPU); sin raycast: es instantáneo
  let terr = null; w.traverse((o) => { if (o.isMesh && o.geometry && o.geometry.type === "PlaneGeometry" && o.geometry.parameters && o.geometry.parameters.widthSegments > 10 && (!terr || o.geometry.parameters.widthSegments > terr.geometry.parameters.widthSegments)) terr = o; });
  const G = terr ? (() => {
    const p = terr.geometry.parameters, nx = p.widthSegments + 1, ny = p.heightSegments + 1, pos = terr.geometry.attributes.position; terr.updateMatrixWorld(true);
    const v = new THREE.Vector3(), at3 = (i) => v.fromBufferAttribute(pos, i).applyMatrix4(terr.matrixWorld).clone();
    const o0 = at3(0), a = at3(1).sub(o0), b = at3(nx).sub(o0);
    return { nx, ny, pos, mw: terr.matrixWorld, o0, a, b, det: a.x * b.z - a.z * b.x };
  })() : null;
  const corW = window.__COR && window.__COR.info ? window.__COR.info.W * 0.5 : 0;
  const groundAt = (x, z, fb) => {
    if (!G) return fb;
    if (corW && window.__COR.at && !isNaN(window.__COR.at(x, z))) return window.__COR.at(x, z);
    const dx = x - G.o0.x, dz = z - G.o0.z; let fx = (dx * G.b.z - dz * G.b.x) / G.det, fy = (G.a.x * dz - G.a.z * dx) / G.det;
    if (fx < 0 || fy < 0 || fx > G.nx - 1.001 || fy > G.ny - 1.001) return fb;
    const ix = Math.floor(fx), iy = Math.floor(fy), u = fx - ix, t = fy - iy, I = (i, j) => j * G.nx + i;
    const Y = (k) => G.pos.getY(k) * G.mw.elements[5] + G.mw.elements[13] + G.pos.getZ(k) * G.mw.elements[9] + G.pos.getX(k) * G.mw.elements[1];
    const A = Y(I(ix, iy)), B = Y(I(ix, iy + 1)), C = Y(I(ix + 1, iy + 1)), D = Y(I(ix + 1, iy));
    return u + t <= 1 ? A + (D - A) * u + (B - A) * t : C + (B - C) * (1 - u) + (D - C) * (1 - t);
  };
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x3d5a52, roughness: 0.06, metalness: 0.1, transparent: true, opacity: 0.72, normalMap: T.wn, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6 });
  waterMat.normalScale.set(0.7, 0.7);
  for (const v of list) {
    const c = at(rt, v.d), [tx, tz] = tangent(rt, c.i), w0 = v.ancho || (v.type === "river" ? 10 : 5.5);
    // dirección del agua (ángulo OSM) y su perpendicular
    let fx = Math.cos(v.ang), fz = Math.sin(v.ang);
    if (Math.abs(fx * tx + fz * tz) > 0.92) { fx = -tz; fz = tx; } // si viene casi paralelo, forzar cruce
    const px = -fz, pz = fx; // ancho del arroyo
    const sinA = Math.abs(fx * tz - fz * tx) || 1;
    const halfAlong = (w0 / 2) / sinA; // largo del cruce medido sobre la ruta
    // hundir el camino en el vado (perfil suave): el agua lo tapa y la bici “vadea”
    const dip = v.type === "river" ? 0.32 : 0.24;
    for (let i = Math.max(0, c.i - 20); i <= Math.min(rt.n - 1, c.i + 20); i++) {
      const dd = Math.abs(i * Qn - v.d), k = 1 - smooth(halfAlong, halfAlong + 7, dd);
      if (k <= 0) continue;
      for (const j of [2 * i, 2 * i + 1]) pos.setY(j, st.origY[j] - dip * k);
    }
    // franja de agua a lo largo del arroyo (60 m), apoyada en el terreno y sobre el camino en el cruce
    const L = 64, rows = 33, cols = 7, P = [], U = [];
    const kRoadPre = (dr) => 1 - smooth(4, 10, dr);
    const roadY = c.y + (st.origY[2 * c.i] - rt.ele[c.i]); // altura real del asfalto en el cruce
    for (let r = 0; r < rows; r++) {
      const s = -L / 2 + (L * r) / (rows - 1);
      for (let q = 0; q < cols; q++) {
        const o = -w0 / 2 + (w0 * q) / (cols - 1), wob = Math.sin(s * 0.21 + v.d) * 0.9 * Math.min(1, Math.abs(s) / 10);
        const x = c.x + fx * s + px * (o + wob), z = c.z + fz * s + pz * (o + wob);
        const dRoad = Math.abs((x - c.x) * tz - (z - c.z) * tx); // distancia al eje del camino
        const ground = kRoadPre(dRoad) < 1 ? groundAt(x, z, hf ? hf(x, z) : c.y) : c.y;
        const kRoad = kRoadPre(dRoad);
        const y = (roadY + 0.1) * kRoad + (ground + 0.14) * (1 - kRoad);
        P.push(x, y, z); U.push(q / (cols - 1), s / 9);
      }
    }
    const idx = []; for (let r = 0; r < rows - 1; r++) for (let q = 0; q < cols - 1; q++) { const a = r * cols + q, b = a + 1, d2 = a + cols, e = d2 + 1; idx.push(a, d2, b, b, d2, e); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    { const nn = geo.attributes.normal; let sy = 0; for (let k = 0; k < nn.count; k++) sy += nn.getY(k); if (sy < 0) { for (let k = 0; k < idx.length; k += 3) { const t = idx[k + 1]; idx[k + 1] = idx[k + 2]; idx[k + 2] = t; } geo.setIndex(idx); geo.computeVertexNormals(); } }
    const wm = waterMat.clone(); wm.normalMap = T.wn.clone(); wm.normalMap.needsUpdate = true; wm.normalMap.repeat.set(1, 1);
    const water = new THREE.Mesh(geo, wm); water.renderOrder = 3; water.userData.rvKeep = true; st.group.add(water);
    const fm = new THREE.MeshBasicMaterial({ map: T.foam.clone(), transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -8 });
    fm.map.needsUpdate = true; fm.map.repeat.set(1, 0.5);
    const foam = new THREE.Mesh(geo, fm); foam.renderOrder = 4; foam.userData.rvKeep = true; st.group.add(foam);
    // piedras en las orillas y alguna en el agua
    const rnd = rng(Math.round(v.d));
    const stoneG = new THREE.DodecahedronGeometry(1, 0), stoneM = new THREE.MeshStandardMaterial({ color: 0x8a847a, roughness: 0.9, flatShading: true });
    const nSt = 26, inst = new THREE.InstancedMesh(stoneG, stoneM, nSt), mm = new THREE.Matrix4(), qq = new THREE.Quaternion(), ss = new THREE.Vector3();
    for (let k = 0; k < nSt; k++) {
      let s = (rnd() - 0.5) * L * 0.9, side = rnd() < 0.5 ? -1 : 1, o = side * (w0 / 2 + rnd() * 1.6) - (rnd() < 0.2 ? side * rnd() * w0 * 0.4 : 0);
      const x = c.x + fx * s + px * o, z = c.z + fz * s + pz * o;
      if (Math.abs((x - c.x) * tz - (z - c.z) * tx) < 4.2) { s += 9 * Math.sign(s || 1); }
      const X = c.x + fx * s + px * o, Z = c.z + fz * s + pz * o, sc = 0.18 + rnd() * 0.55;
      const Y = groundAt(X, Z, hf ? hf(X, Z) : c.y) + sc * 0.3;
      qq.setFromEuler(new THREE.Euler(rnd() * 3, rnd() * 3, rnd() * 3)); ss.set(sc * (1 + rnd() * 0.5), sc * 0.6, sc);
      mm.compose(new THREE.Vector3(X, Y, Z), qq, ss); inst.setMatrixAt(k, mm);
    }
    inst.userData.rvKeep = true; st.group.add(inst);
    st.water.push({ mesh: water, foam, speed: v.type === "river" ? 0.55 : 0.85 });
    st.fords.push({ d: v.d, half: halfAlong, name: v.name || "", type: v.type, x: c.x, z: c.z, y: roadY + 0.1, fx, fz, told: false });
  }
  pos.needsUpdate = true; road.geometry.computeVertexNormals();
  // 3) partículas: salpicadura (agua) y polvo (tierra)
  st.splash = particles(260, 0xdfeef5, 0.16, 0.9);
  st.dust = particles(220, 0xb79a72, 0.55, 0.35);
  st.group.add(st.splash.pts, st.dust.pts);
  w.add(st.group);
  window.__TIERRA = { on: true, vados: st.fords.map((f) => ({ d: f.d, name: f.name })) };
  console.log(`[tierra] camino de tierra · ${st.fords.length} vados`);
  return st;
}
function particles(n, color, size, opacity) {
  const geo = new THREE.BufferGeometry(), p = new Float32Array(n * 3).fill(-1e6), a = new Float32Array(n);
  geo.setAttribute("position", new THREE.BufferAttribute(p, 3));
  const mat = new THREE.PointsMaterial({ color, size, map: tex().dot, transparent: true, opacity, depthWrite: false, sizeAttenuation: true });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.userData.rvKeep = true; pts.renderOrder = 5;
  return { pts, p, v: new Float32Array(n * 3), life: a, n, next: 0 };
}
function emit(P, x, y, z, vx, vy, vz, life) { const k = P.next; P.next = (k + 1) % P.n; P.p[3 * k] = x; P.p[3 * k + 1] = y; P.p[3 * k + 2] = z; P.v[3 * k] = vx; P.v[3 * k + 1] = vy; P.v[3 * k + 2] = vz; P.life[k] = life; }
function stepP(P, dt, grav, drag) {
  for (let k = 0; k < P.n; k++) {
    if (P.life[k] <= 0) continue; P.life[k] -= dt;
    if (P.life[k] <= 0) { P.p[3 * k + 1] = -1e6; continue; }
    P.v[3 * k + 1] -= grav * dt; const f = Math.exp(-drag * dt); P.v[3 * k] *= f; P.v[3 * k + 2] *= f;
    P.p[3 * k] += P.v[3 * k] * dt; P.p[3 * k + 1] += P.v[3 * k + 1] * dt; P.p[3 * k + 2] += P.v[3 * k + 2] * dt;
  }
  P.pts.geometry.attributes.position.needsUpdate = true;
}

function teardown() {
  if (!cur) return;
  const { road, orig, group, hidden, origY } = cur;
  try {
    if (road && orig) { const m = road.material; Object.assign(m, { map: orig.map, bumpMap: orig.bumpMap, roughnessMap: orig.roughnessMap, roughness: orig.roughness, bumpScale: orig.bumpScale, metalness: orig.metalness }); if (m.color && orig.color != null) m.color.setHex(orig.color); m.needsUpdate = true; }
    if (road && origY) { const p = road.geometry.attributes.position; for (let i = 0; i < origY.length; i++) p.setY(i, origY[i]); p.needsUpdate = true; road.geometry.computeVertexNormals(); }
    hidden.forEach((o) => (o.visible = true));
    if (group && group.parent) group.parent.remove(group);
  } catch (e) { console.warn("[tierra] teardown", e); }
  const s = S(); if (s) s.extraGrade = 0;
  cur = null; window.__TIERRA = { on: false, vados: [] };
}

// ───────── bucle ─────────
let last = performance.now(), lastCheck = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  const r = R(), s = S(); if (!r || !s) return;
  if (now - lastCheck > 600) {
    lastCheck = now;
    const w = r.world && r.world(), rt = s.route;
    if (cur && (cur.world !== w || !rt || s.loading)) teardown();
    if (cur) cur.hidden.push(...hideRoadside(cur.world));
    if (!cur && w && rt && !s.loading && index) {
      const e = routeEntry(rt);
      if (e && e.superficie === "tierra" && roadMesh(w, rt)) {
        try { cur = build(w, rt, e); if (cur && r.toast) r.toast(TXT[lang()].tierra + (cur.fords.length ? ` · ${cur.fords.length} vados` : "")); } catch (err) { console.warn("[tierra]", err); teardown(); }
      }
    }
  }
  if (!cur) return;
  const rt = s.route; if (!rt) return;
  // agua que corre: el normal map y la espuma se desplazan a lo largo del arroyo
  for (const w of cur.water) {
    w.mesh.material.normalMap.offset.y -= dt * w.speed * 0.35;
    w.mesh.material.normalMap.offset.x = Math.sin(now / 1700) * 0.04;
    w.foam.material.map.offset.y -= dt * w.speed * 0.6;
  }
  // ¿estoy en un vado?
  const d = s.d, v = s.v || 0, me = at(rt, d), [tx, tz] = tangent(rt, me.i);
  let inF = null; for (const f of cur.fords) if (Math.abs(d - f.d) < f.half + 0.8) { inF = f; break; }
  s.extraGrade = inF && s.riding ? 0.02 : 0; // el agua frena: ~2 % de pendiente extra mientras cruzás
  if (inF && !inF.told && v > 0.5) { inF.told = true; r.toast && r.toast(TXT[lang()].vado(inF.name)); }
  if (inF && v > 0.4) {
    const rate = Math.min(1, v / 8) * 7; // gotas por frame
    for (let k = 0; k < rate; k++) {
      const side = Math.random() < 0.5 ? -1 : 1, back = Math.random() < 0.5 ? 0.55 : -0.5;
      const x = me.x + tx * back + -tz * side * 0.06, z = me.z + tz * back + tx * side * 0.06;
      const sp = 0.6 + v * 0.35 * Math.random();
      emit(cur.splash, x, inF.y + 0.03, z, (-tz * side) * sp + tx * v * 0.25 + (Math.random() - 0.5) * 0.5, 1.2 + Math.random() * (0.6 + v * 0.22), (tx * side) * sp + tz * v * 0.25 + (Math.random() - 0.5) * 0.5, 0.5 + Math.random() * 0.5);
    }
  } else if (!inF && v > 4 && s.riding) {
    // polvo de la rueda trasera en la tierra
    if (Math.random() < Math.min(0.9, (v - 4) / 6)) {
      const x = me.x - tx * 0.7 + (Math.random() - 0.5) * 0.3, z = me.z - tz * 0.7 + (Math.random() - 0.5) * 0.3;
      emit(cur.dust, x, me.y + 0.62, z, -tx * v * 0.15 + (Math.random() - 0.5) * 0.6, 0.25 + Math.random() * 0.4, -tz * v * 0.15 + (Math.random() - 0.5) * 0.6, 1.6 + Math.random() * 1.2);
    }
  }
  stepP(cur.splash, dt, 9.8, 0.6);
  stepP(cur.dust, dt, -0.05, 1.4);
}
requestAnimationFrame(frame);
