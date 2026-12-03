/* RutaViva — relieve fino a lo largo de la ruta + nieve en las cumbres.
   En rutas largas (7 Lagos, gran fondos) el relieve es una grilla gruesa (un vértice cada 100 m o más): entre
   vértices el terreno es un plano que puede tapar la ruta en una ladera o dejarla flotando. Acá se arma un
   "corredor" de relieve denso que sigue la ruta (filas cada 10–15 m, columnas cada pocos metros cerca del
   asfalto) con la misma imagen satelital, y se sacan los triángulos de la grilla gruesa que quedan debajo para que no asomen.
   El borde del corredor coincide con la grilla gruesa original, así no quedan escalones.
   Además pinta nieve en las cumbres según la latitud y la época del año. */
(() => {
  "use strict";
  const R = () => window.__R, S = () => window.__S;
  const done = new WeakSet();
  let corridor = null; // { mesh, W, grid, step, pts }

  // ───────── nieve ─────────
  function snowLine(lat, lon, month) {
    const south = lat < 0, a = Math.abs(lat);
    let line;
    if (south && lat < -35 && lon < -64) line = 2050 + (lat + 40) * 110;    // Andes patagónicos
    else if (a < 30) line = 4900;                                            // trópicos / NOA
    else if (a < 36) line = 3500;
    else line = a > 50 ? 1500 : 2700 - (a - 40) * 60;                        // Alpes, Pirineos…
    // estación: invierno baja, verano sube
    const winter = south ? [5, 6, 7, 8] : [11, 0, 1, 2], summer = south ? [11, 0, 1, 2] : [5, 6, 7, 8];
    if (winter.includes(month)) line -= 600; else if (summer.includes(month)) line += 300; else line -= 150;
    return line;
  }
  function addSnow(mat, line) {
    if (!mat || mat.userData.rvSnow) { if (mat && mat.userData.rvSnow) mat.userData.rvSnow.value = line; return; }
    const u = { value: line }; mat.userData.rvSnow = u;
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.rvSnowY = u;
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vRvWp;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvRvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vRvWp;\nuniform float rvSnowY;")
        .replace("#include <map_fragment>", `#include <map_fragment>
          {
            vec3 rvN = normalize(cross(dFdx(vRvWp), dFdy(vRvWp)));
            float rvFlat = smoothstep(0.45, 0.8, abs(rvN.y));
            float rvNoise = fract(sin(dot(floor(vRvWp.xz / 7.0), vec2(12.9898, 78.233))) * 43758.5453);
            float rvS = smoothstep(rvSnowY - 160.0, rvSnowY + 120.0, vRvWp.y + (rvNoise - 0.5) * 90.0) * rvFlat;
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.95, 0.98), clamp(rvS, 0.0, 0.92));
          }`);
    };
    mat.needsUpdate = true;
  }

  // ───────── terreno grueso ─────────
  function terrainMesh(w) {
    let best = null;
    w.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh || !o.geometry || o.geometry.type !== "PlaneGeometry") return;
      const p = o.geometry.parameters || {}; if (!p.widthSegments || p.widthSegments < 10) return;
      if (!best || p.widthSegments * p.heightSegments > best.geometry.parameters.widthSegments * best.geometry.parameters.heightSegments) best = o;
    });
    return best;
  }
  // grilla en mundo (copia original, antes de bajarla) para interpolar altura y UV en cualquier punto
  function gridOf(o) {
    const T = R().T, p = o.geometry.parameters, nx = p.widthSegments + 1, ny = p.heightSegments + 1;
    const pos = o.geometry.attributes.position, uv = o.geometry.attributes.uv; o.updateMatrixWorld(true);
    const wp = new Float32Array(pos.count * 3), v = new T.Vector3();
    for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld); wp[3 * i] = v.x; wp[3 * i + 1] = v.y; wp[3 * i + 2] = v.z; }
    const ox = wp[0], oz = wp[2], ax = wp[3] - ox, az = wp[5] - oz, bx = wp[3 * nx] - ox, bz = wp[3 * nx + 2] - oz;
    return { nx, ny, wp, uv: uv ? Float32Array.from(uv.array) : null, ox, oz, ax, az, bx, bz, det: ax * bz - az * bx, cell: Math.hypot(ax, az) };
  }
  function sampleGrid(g, x, z, out) {
    const dx = x - g.ox, dz = z - g.oz;
    let fx = (dx * g.bz - dz * g.bx) / g.det, fy = (g.ax * dz - g.az * dx) / g.det;
    fx = Math.max(0, Math.min(g.nx - 1.0001, fx)); fy = Math.max(0, Math.min(g.ny - 1.0001, fy));
    const ix = Math.floor(fx), iy = Math.floor(fy), u = fx - ix, t = fy - iy;
    const I = (i, j) => j * g.nx + i, a = I(ix, iy), b = I(ix, iy + 1), c = I(ix + 1, iy + 1), d = I(ix + 1, iy);
    const lerp3 = (arr, s, k) => (u + t <= 1 ? arr[a * s + k] + (arr[d * s + k] - arr[a * s + k]) * u + (arr[b * s + k] - arr[a * s + k]) * t
      : arr[c * s + k] + (arr[b * s + k] - arr[c * s + k]) * (1 - u) + (arr[d * s + k] - arr[c * s + k]) * (1 - t));
    out.y = lerp3(g.wp, 3, 1);
    if (g.uv) { out.u = lerp3(g.uv, 2, 0); out.v = lerp3(g.uv, 2, 1); }
    return out;
  }
  // puntos de la ruta en una grilla espacial, para medir la distancia a la ruta rápido
  function routeHash(pts, cell) {
    const m = new Map(), key = (i, j) => i * 73856093 ^ j * 19349663;
    pts.forEach((p, k) => { const i = Math.floor(p[0] / cell), j = Math.floor(p[1] / cell), kk = key(i, j); let a = m.get(kk); if (!a) m.set(kk, (a = [])); a.push(k); });
    return {
      dist(x, z, maxR) {
        const i0 = Math.floor((x - maxR) / cell), i1 = Math.floor((x + maxR) / cell), j0 = Math.floor((z - maxR) / cell), j1 = Math.floor((z + maxR) / cell);
        let best = Infinity;
        for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const a = m.get(key(i, j)); if (!a) continue; for (const k of a) { const d = Math.hypot(pts[k][0] - x, pts[k][1] - z); if (d < best) best = d; } }
        return best;
      },
    };
  }
  const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  async function build(w, terr) {
    const T = R().T, s = S(), rt = s.route, hf = s.heightFn; if (!rt || !hf) return;
    const g = gridOf(terr), spacing = g.cell;
    const line = s.origin ? snowLine(s.origin.lat, s.origin.lon, new Date().getMonth()) : 99999;
    addSnow(terr.material, line);
    if (spacing < 20) { corridor = null; return; } // grilla fina: no hace falta corredor
    const W = Math.max(120, Math.min(340, 1.55 * spacing + 60));
    const stepIdx = 2, step = stepIdx * 5;
    // filas: puntos de la ruta + extensión en los extremos (para tapar la grilla bajada alrededor de la largada y la meta)
    const P = [];
    const ext = Math.ceil(W / step);
    const dirAt = (i) => { const a = Math.max(0, i - 2), b = Math.min(rt.n - 1, i + 2); let dx = rt.x[b] - rt.x[a], dz = rt.z[b] - rt.z[a]; const l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l]; };
    { const [dx, dz] = dirAt(0); for (let k = ext; k > 0; k--) P.push([rt.x[0] - dx * k * step, rt.z[0] - dz * k * step, dx, dz]); }
    for (let i = 0; i < rt.n; i += stepIdx) { const [dx, dz] = dirAt(i); P.push([rt.x[i], rt.z[i], dx, dz]); }
    { const L = rt.n - 1, [dx, dz] = dirAt(L); for (let k = 1; k <= ext; k++) P.push([rt.x[L] + dx * k * step, rt.z[L] + dz * k * step, dx, dz]); }
    // columnas: densas cerca del asfalto, más abiertas hacia afuera
    const base = [0, 4, 8, 13, 20, 30, 44, 62, 85, 115, 150, 195, 245, 300].filter((o) => o < W - 8);
    const offs = [...base.slice(1).reverse().map((o) => -o), ...base].concat([]); offs.unshift(-W); offs.push(W);
    const nc = offs.length, nr = P.length, N = nc * nr;
    const pos = new Float32Array(N * 3), uvs = new Float32Array(N * 2), out = {};
    // distancia a la ruta entera (no solo a la fila propia): en las curvas en zigzag el corredor de un tramo
    // pasa por encima de otro tramo, y ahí tiene que copiar la altura de ese asfalto, no la grilla gruesa
    const HP = routeHash(P.map((p) => [p[0], p[1]]), 60);
    let k = 0, t0 = performance.now();
    for (let r = 0; r < nr; r++) {
      const [px, pz, dx, dz] = P[r], nxv = -dz, nzv = dx;
      for (let c = 0; c < nc; c++, k++) {
        const o = offs[c], x = px + nxv * o, z = pz + nzv * o;
        sampleGrid(g, x, z, out);
        const ao = Math.abs(o), dd = Math.min(ao, HP.dist(x, z, Math.max(ao, 14)));
        const tb = smooth(W * 0.5, W * 0.97, dd);
        let y = tb >= 1 ? out.y : (tb <= 0 ? hf(x, z) : hf(x, z) * (1 - tb) + out.y * tb);
        if (dd < 12) y -= 0.4 * (1 - smooth(6, 12, dd)); // bajo el asfalto: nunca asoma entre filas
        pos[3 * k] = x; pos[3 * k + 1] = y; pos[3 * k + 2] = z; uvs[2 * k] = out.u || 0; uvs[2 * k + 1] = out.v || 0;
      }
      if (performance.now() - t0 > 40) { await new Promise((res) => setTimeout(res, 0)); t0 = performance.now(); if (R().world() !== w) return; }
    }
    // en las horquillas y zigzags una fila de un tramo cruza otro tramo de la ruta: sus triángulos largos (35–45 m)
    // quedan por encima del asfalto y tapan el camino y al ciclista. Se descartan los que cubren un punto del camino
    // (centro o bordes) estando más arriba que él; ese lugar ya lo cubre el corredor del otro tramo.
    const rw = typeof R().roadWidth === "number" ? R().roadWidth : 6, hw = rw * 0.45, RC = 20, RH = new Map(), RP = [];
    const rkey = (i, j) => i * 73856093 ^ j * 19349663;
    for (let i = 0; i < rt.n; i++) {
      const a = Math.max(0, i - 1), b = Math.min(rt.n - 1, i + 1); let dx = rt.x[b] - rt.x[a], dz = rt.z[b] - rt.z[a]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      for (const o of [0, -hw, hw]) { const x = rt.x[i] - dz * o, z = rt.z[i] + dx * o, kk = rkey(Math.floor(x / RC), Math.floor(z / RC)); let L = RH.get(kk); if (!L) RH.set(kk, (L = [])); L.push(RP.length); RP.push(x, z, rt.ele[i]); }
    }
    const overRoad = (ia, ib, ic) => {
      ia *= 3; ib *= 3; ic *= 3;
      const ax = pos[ia], az = pos[ia + 2], bx = pos[ib], bz = pos[ib + 2], cx = pos[ic], cz = pos[ic + 2];
      const det = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (Math.abs(det) < 1e-6) return false;
      const i1 = Math.floor(Math.max(ax, bx, cx) / RC), j1 = Math.floor(Math.max(az, bz, cz) / RC);
      for (let i = Math.floor(Math.min(ax, bx, cx) / RC); i <= i1; i++) for (let j = Math.floor(Math.min(az, bz, cz) / RC); j <= j1; j++) {
        const L = RH.get(rkey(i, j)); if (!L) continue;
        for (const k of L) {
          const px = RP[k], pz = RP[k + 1], l1 = ((bz - cz) * (px - cx) + (cx - bx) * (pz - cz)) / det, l2 = ((cz - az) * (px - cx) + (ax - cx) * (pz - cz)) / det, l3 = 1 - l1 - l2;
          if (l1 >= 0 && l2 >= 0 && l3 >= 0 && l1 * pos[ia + 1] + l2 * pos[ib + 1] + l3 * pos[ic + 1] > RP[k + 2] + 0.1) return true;
        }
      }
      return false;
    };
    const idx = new Uint32Array((nr - 1) * (nc - 1) * 6); let q = 0, tapan = 0;
    for (let r = 0; r < nr - 1; r++) {
      for (let c = 0; c < nc - 1; c++) {
        const a = r * nc + c, b = a + 1, d = a + nc, e = d + 1;
        if (overRoad(a, b, d)) tapan++; else { idx[q++] = a; idx[q++] = b; idx[q++] = d; }
        if (overRoad(b, e, d)) tapan++; else { idx[q++] = b; idx[q++] = e; idx[q++] = d; }
      }
      if (performance.now() - t0 > 40) { await new Promise((res) => setTimeout(res, 0)); t0 = performance.now(); if (R().world() !== w) return; }
    }
    // el corredor está en coordenadas de mundo; lo pasamos al espacio del padre del terreno
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.BufferAttribute(pos, 3)); geo.setAttribute("uv", new T.BufferAttribute(uvs, 2)); geo.setIndex(new T.BufferAttribute(idx.subarray(0, q), 1));
    const parent = terr.parent; parent.updateMatrixWorld(true);
    { const old = parent.getObjectByName("rv-corredor"); if (old) { parent.remove(old); old.geometry.dispose(); } } geo.applyMatrix4(parent.matrixWorld.clone().invert());
    geo.computeVertexNormals(); geo.computeBoundingSphere();
    // material propio: igual al del terreno pero "gana" donde se superponen (sin parpadeo)
    const mat = terr.material.clone(); mat.userData = {}; mat.polygonOffset = true; mat.polygonOffsetFactor = -1; mat.polygonOffsetUnits = -4;
    addSnow(mat, line);
    const mesh = new T.Mesh(geo, mat); mesh.name = "rv-corredor"; mesh.receiveShadow = true; mesh.userData.rvCorridor = true; mesh.userData.rvTerr = terr;
    parent.add(mesh);
    // sacar de la grilla gruesa los triángulos que quedan enteros debajo del corredor: así ninguno puede asomar
    // sobre el asfalto. Los que tocan el borde quedan (tienen un vértice afuera, lejos de la ruta) y el corredor les gana.
    const pts = P.map((p) => [p[0], p[1]]), H = routeHash(pts, 80), Win = W - 12;
    const tp = terr.geometry.attributes.position, nv = tp.count, inside = new Uint8Array(nv);
    for (let i = 0; i < nv; i++) inside[i] = H.dist(g.wp[3 * i], g.wp[3 * i + 2], Win) < Win ? 1 : 0;
    const gi = terr.geometry.index; const src = gi ? gi.array : null, ntri = src ? src.length / 3 : nv / 3;
    const keep = []; let low = 0;
    const inPt = (x, z) => H.dist(x, z, Win) < Win;
    for (let t = 0; t < ntri; t++) {
      const a = src ? src[3 * t] : 3 * t, b = src ? src[3 * t + 1] : 3 * t + 1, c = src ? src[3 * t + 2] : 3 * t + 2;
      if (inside[a] && inside[b] && inside[c]) {
        const W3 = g.wp, cx = (W3[3 * a] + W3[3 * b] + W3[3 * c]) / 3, cz = (W3[3 * a + 2] + W3[3 * b + 2] + W3[3 * c + 2]) / 3;
        if (inPt(cx, cz) && inPt((W3[3 * a] + W3[3 * b]) / 2, (W3[3 * a + 2] + W3[3 * b + 2]) / 2) && inPt((W3[3 * b] + W3[3 * c]) / 2, (W3[3 * b + 2] + W3[3 * c + 2]) / 2) && inPt((W3[3 * a] + W3[3 * c]) / 2, (W3[3 * a + 2] + W3[3 * c + 2]) / 2)) { low++; continue; }
      }
      keep.push(a, b, c);
    }
    terr.geometry.setIndex(new T.BufferAttribute(nv > 65535 ? new Uint32Array(keep) : new Uint16Array(keep), 1));
    corridor = { mesh, W, H, terr };
    // si el agua ya recortó el terreno, recortar también el corredor
    try { window.__AGUA && window.__AGUA.carve && window.__AGUA.carve(mesh); } catch (e) { console.warn("[corredor] agua", e); }
    console.log(`[corredor] ${nr}×${nc} vértices, ancho ±${Math.round(W)} m, grilla gruesa ${Math.round(spacing)} m, ${low} triángulos gruesos ocultos, ${tapan} que tapaban el camino, nieve desde ${Math.round(line)} m`);
  }

  // altura del suelo visible para apoyar objetos (la usa suelo.js)
  window.__COR = {
    at(x, z) {
      const s = S(); if (!corridor || !s || !s.heightFn) return NaN;
      if (corridor.H.dist(x, z, corridor.W) > corridor.W * 0.5) return NaN;
      return s.heightFn(x, z);
    },
    get info() { return corridor && { W: corridor.W }; },
  };

  let busy = false;
  async function tick() {
    try {
      const r = R(), s = S(); if (!r || !s || !s.route || s.loading || busy || window.__NEO_ON) return;
      const w = r.world(); if (!w) return;
      const terr = terrainMesh(w);
      if (corridor && corridor.terr === terr && corridor.mesh.material.map !== terr.material.map) { corridor.mesh.material.map = terr.material.map; corridor.mesh.material.needsUpdate = true; }
      if (!terr || done.has(terr)) return;
      // esperar a que llegue la imagen satelital (si va a llegar) para copiar sus UV
      if (!terr.material.map && !terr.userData.rvWaited) { terr.userData.rvWaited = performance.now(); return; }
      if (!terr.material.map && performance.now() - terr.userData.rvWaited < 4000) return;
      done.add(terr); busy = true; corridor = null;
      await build(w, terr);
    } catch (e) { console.warn("[corredor]", e); } finally { busy = false; }
  }
  function start() { setInterval(tick, 700); }
  if (window.__R) start(); else addEventListener("rodillo-listo", start, { once: true });
})();
