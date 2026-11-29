/* RutaViva — apoyar árboles, público y vallas sobre el terreno que realmente se dibuja.
   La altura "teórica" del mundo no coincide con la malla visible: el relieve es una grilla (entre vértices
   se interpola en triángulos), se rebaja al costado de la ruta y se reemplaza cuando llega el satelital.
   Este módulo lee la malla real (en coordenadas de mundo) y:
   · ofrece window.__SUELO.at(x, z) → altura del terreno visible (o NaN);
   · cada vez que el terreno cambia, reacomoda las instancias de árboles (tronco + copa) y avisa con el
     evento "rv-suelo" para que el público, las vallas y los árboles detallados se vuelvan a apoyar. */
(() => {
  "use strict";
  const R = () => window.__R, S = () => window.__S;
  let grounds = [], sig = "", version = 0;

  // Mallas de terreno: planos grandes con relieve (más de 4 vértices).
  function findGrounds(w) {
    const out = [];
    w.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh || !o.geometry || o.geometry.type !== "PlaneGeometry") return;
      const p = o.geometry.parameters || {}, pos = o.geometry.attributes.position;
      if (!pos || pos.count <= 4 || !p.widthSegments) return;
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      if (o.geometry.boundingSphere.radius < 400) return;
      out.push(o);
    });
    return out;
  }
  // Copia en coordenadas de mundo de todos los vértices + base de la grilla para ubicar la celda
  function build(o) {
    const T = R().T, p = o.geometry.parameters, nx = p.widthSegments + 1, ny = p.heightSegments + 1, pos = o.geometry.attributes.position;
    o.updateMatrixWorld(true);
    const wp = new Float32Array(pos.count * 3), v = new T.Vector3();
    for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld); wp[3 * i] = v.x; wp[3 * i + 1] = v.y; wp[3 * i + 2] = v.z; }
    const ox = wp[0], oz = wp[2], ax = wp[3] - ox, az = wp[5] - oz, bx = wp[3 * nx] - ox, bz = wp[3 * nx + 2] - oz;
    const det = ax * bz - az * bx;
    return { o, nx, ny, wp, ox, oz, ax, az, bx, bz, det, ver: pos.version, mw: o.matrixWorld.elements.join(",") };
  }
  function heightIn(g, x, z) {
    if (!g.det) return NaN;
    const dx = x - g.ox, dz = z - g.oz;
    const fx = (dx * g.bz - dz * g.bx) / g.det, fy = (g.ax * dz - g.az * dx) / g.det; // índices fraccionales de la grilla
    if (fx < 0 || fy < 0 || fx > g.nx - 1 || fy > g.ny - 1) return NaN;
    const ix = Math.min(g.nx - 2, Math.floor(fx)), iy = Math.min(g.ny - 2, Math.floor(fy)), u = fx - ix, t = fy - iy;
    const Y = (i, j) => g.wp[3 * (j * g.nx + i) + 1];
    const a = Y(ix, iy), b = Y(ix, iy + 1), c = Y(ix + 1, iy + 1), d = Y(ix + 1, iy);
    // mismos triángulos que PlaneGeometry: (a, b, d) y (b, c, d)
    return u + t <= 1 ? a + (d - a) * u + (b - a) * t : c + (b - c) * (1 - u) + (d - c) * (1 - t);
  }
  function at(x, z) {
    // cerca de la ruta manda el corredor de relieve fino (corredor.js), si existe
    const c = window.__COR && window.__COR.at(x, z); if (isFinite(c)) return c;
    let best = NaN;
    for (const g of grounds) { const h = heightIn(g, x, z); if (isFinite(h)) { best = h; if (g.nx > 3) break; } }
    return best;
  }
  window.__SUELO = { at, get version() { return version; } };

  // Árboles del motor (InstancedMesh con rvTrunk / rvTree): mover tronco y copa juntos según el tronco.
  function snapTrees(w) {
    const T = R().T, m = new T.Matrix4(), pos = new T.Vector3(), q = new T.Quaternion(), sc = new T.Vector3(), base = new T.Vector3();
    const deltas = new Map(), key = (x, z) => Math.round(x * 2) + "," + Math.round(z * 2);
    const trunks = [], crowns = [];
    w.traverse((o) => { if (o.isInstancedMesh && o.userData.rvTrunk) trunks.push(o); else if (o.isInstancedMesh && o.userData.rvTree) crowns.push(o); });
    let moved = 0;
    for (const tr of trunks) {
      tr.updateMatrixWorld(true); tr.geometry.computeBoundingBox();
      const minY = tr.geometry.boundingBox.min.y, inv = tr.matrixWorld.clone().invert();
      for (let i = 0; i < tr.count; i++) {
        tr.getMatrixAt(i, m); m.decompose(pos, q, sc); if (sc.y < 1e-4) continue;
        base.set(0, minY, 0).applyMatrix4(m).applyMatrix4(tr.matrixWorld);
        const h = at(base.x, base.z); if (!isFinite(h)) continue;
        const dy = h - 0.12 - base.y; if (Math.abs(dy) < 0.05) continue;
        // pasar el desplazamiento (en mundo) al espacio local de la malla
        const p0 = base.clone().applyMatrix4(inv), p1 = base.clone().setY(base.y + dy).applyMatrix4(inv), dl = p1.sub(p0);
        pos.add(dl); m.compose(pos, q, sc); tr.setMatrixAt(i, m); moved++;
        deltas.set(key(base.x, base.z), dy);
      }
      tr.instanceMatrix.needsUpdate = true;
    }
    for (const cr of crowns) {
      cr.updateMatrixWorld(true); const inv = cr.matrixWorld.clone().invert(); let ch = false;
      for (let i = 0; i < cr.count; i++) {
        cr.getMatrixAt(i, m); m.decompose(pos, q, sc); if (sc.y < 1e-4) continue;
        base.copy(pos).applyMatrix4(cr.matrixWorld);
        let dy = deltas.get(key(base.x, base.z));
        if (dy === undefined) { // copa sin tronco propio (arbustos, copas redondas): apoyar su base
          cr.geometry.boundingBox || cr.geometry.computeBoundingBox();
          const b = new T.Vector3(0, cr.geometry.boundingBox.min.y, 0).applyMatrix4(m).applyMatrix4(cr.matrixWorld);
          const h = at(b.x, b.z); if (!isFinite(h)) continue;
          dy = (h - 0.1) - b.y; if (Math.abs(dy) < 0.05 || Math.abs(dy) > 25) continue;
        }
        const p0 = base.clone().applyMatrix4(inv), p1 = base.clone().setY(base.y + dy).applyMatrix4(inv);
        pos.add(p1.sub(p0)); m.compose(pos, q, sc); cr.setMatrixAt(i, m); ch = true; moved++;
      }
      if (ch) cr.instanceMatrix.needsUpdate = true;
    }
    return moved;
  }

  let world = null, pending = 0;
  function tick() {
    try {
      const r = R(), s = S(); if (!r || !s || !s.route || s.loading) return;
      const w = r.world(); if (!w) return;
      if (w !== world) { world = w; grounds = []; sig = ""; }
      const gs = findGrounds(w);
      const cor = w.getObjectByName("rv-corredor");
      const nsig = gs.map((o) => o.uuid + ":" + o.geometry.attributes.position.version + ":" + o.matrixWorld.elements[13].toFixed(2)).join("|") + (cor ? "|c:" + cor.uuid + ":" + cor.geometry.attributes.position.version : "");
      if (nsig === sig) return;
      sig = nsig; grounds = gs.map(build).sort((a, b) => b.nx - a.nx);
      clearTimeout(pending);
      // esperar un poco: el rebaje bajo la ruta y el satelital pueden llegar en seguidilla
      pending = setTimeout(() => {
        const n = snapTrees(w); version++;
        dispatchEvent(new Event("rv-suelo"));
        if (n) console.log("[suelo] árboles reacomodados:", n);
      }, 600);
    } catch (e) { console.warn("[suelo]", e); }
  }
  function start() { setInterval(tick, 1000); }
  if (window.__R) start(); else addEventListener("rodillo-listo", start, { once: true });
})();
