/* RutaViva — árboles de cada zona (modelos hechos con Meshy).
   Según dónde queda la ruta se usan especies de la región:
   · montaña (Patagonia, Alpes, Pirineos, alta montaña): ciprés y araucaria
   · Tucumán y el NOA: tipa y palo borracho (y lapacho cuando esté)
   · Córdoba y zonas secas del centro: árbol verde y espinillo/aromito
   En otras zonas siguen los árboles realistas de siempre. arboles.js consulta window.__ARZ. */
import * as THREE from "three";
import { GLTFLoader } from "./lib/loaders/GLTFLoader.js";

const BASE = "arboles/zonas/";
// h = altura real aproximada (m); solo se usa para elegir según el tamaño del árbol de la escena
const SP = {
  cipres: { file: "cipres.glb", h: 12 },
  araucaria: { file: "araucaria.glb", h: 14 },
  tipa: { file: "tipa.glb", h: 13 },
  paloborracho: { file: "paloborracho.glb", h: 10 },
  lapacho: { file: "lapacho.glb", h: 10 },
  cordoba: { file: "cordoba.glb", h: 7 },
  cordoba2: { file: "cordoba2.glb", h: 7 },
  espinillo: { file: "espinillo.glb", h: 4.5 },
};
const ZONES = {
  montana: ["cipres", "araucaria"], // Patagonia y Andes
  alpes: ["cipres"], // Alpes y Europa: ciprés + los pinos de siempre
  tucuman: ["tipa", "paloborracho", "lapacho"],
  cordoba: ["cordoba", "espinillo", "cordoba2"],
};

function zoneOf(s) {
  const o = s && s.origin, r = s && s.route; if (!o) return null;
  const lat = o.lat, lon = o.lon;
  let maxE = 0;
  if (r) { const e = r.rawEle || r.ele; if (e && e.length) for (let i = 0; i < e.length; i += 4) if (e[i] > maxE) maxE = e[i]; }
  const arg = lat < -21.5 && lat > -56 && lon > -74 && lon < -53;
  if (arg) {
    if (lat > -29.5 && lon > -66.6) return "tucuman"; // Tucumán, Salta, Jujuy: yungas y valles
    if (lat < -37.5 || maxE > 2200) return "montana"; // Patagonia o cordillera alta
    if (lat < -33.5 && lon > -63) return null; // pampa húmeda (Buenos Aires): árboles de siempre
    return "cordoba"; // Córdoba, San Luis, Cuyo, La Rioja: más seco
  }
  // Alpes, Pirineos, Dolomitas y montaña alta en general (por altura, o por región si el GPX no trae altura)
  if (maxE > 1500) return "alpes";
  const box = (a, b, c, d) => lat >= a && lat <= b && lon >= c && lon <= d;
  if (box(43.5, 48.2, 5, 16.8) || box(42.2, 43.4, -2.2, 3.2) || box(42.8, 43.5, -7.2, -3.5) || box(27.9, 28.5, -17, -16.2)) return "alpes";
  return null;
}

const loader = new GLTFLoader();
const cache = {}; // id -> promise de {h, bark, leaves, barkMat, leafMat} | null
const EMPTY = (() => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(9), 3)); return g; })();
function loadSp(id) {
  if (cache[id]) return cache[id];
  cache[id] = loader.loadAsync(BASE + SP[id].file + "?v=1").then((g) => {
    let mesh = null; g.scene.traverse((o) => { if (o.isMesh && !mesh) mesh = o; });
    if (!mesh) return null;
    g.scene.updateMatrixWorld(true);
    const geo = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
    geo.computeBoundingBox();
    const bb = geo.boundingBox;
    // base del tronco en y = 0, centrado en x/z por el tronco (los vértices más bajos)
    const pos = geo.attributes.position, low = bb.min.y + (bb.max.y - bb.min.y) * 0.06;
    let sx = 0, sz = 0, n = 0;
    for (let i = 0; i < pos.count; i++) if (pos.getY(i) < low) { sx += pos.getX(i); sz += pos.getZ(i); n++; }
    const cx = n ? sx / n : (bb.min.x + bb.max.x) / 2, cz = n ? sz / n : (bb.min.z + bb.max.z) / 2;
    geo.translate(-cx, -bb.min.y, -cz);
    if (!geo.attributes.normal) geo.computeVertexNormals();
    geo.computeBoundingSphere();
    const mat = mesh.material; mat.side = THREE.DoubleSide;
    if (mat.metalness !== undefined) mat.metalness = 0;
    mat.roughness = 0.9;
    return { h: bb.max.y - bb.min.y, bark: geo, leaves: EMPTY, barkMat: mat, leafMat: mat };
  }).catch((e) => { console.warn("[arboles-zonas]", id, e); return null; });
  return cache[id];
}

const ready = {}; // zona -> {ids:[...], lib:{...}} cuando está cargada
const pending = {};
window.__ARZ = {
  zone: zoneOf,
  // Devuelve {ids, lib} si la zona está lista, null si no hay zona, o "loading" mientras baja
  get(s) {
    const z = zoneOf(s); if (!z) return null;
    if (ready[z]) return ready[z];
    if (!pending[z]) pending[z] = Promise.all(ZONES[z].map(async (id) => [id, await loadSp(id)])).then((arr) => {
      const lib = {}, ids = [];
      for (const [id, v] of arr) if (v) { lib["z_" + id] = v; ids.push("z_" + id); }
      ready[z] = ids.length ? { zone: z, ids, lib } : { zone: z, ids: [], lib: {} };
    });
    return "loading";
  },
  pick(zr, seed, hw, pine) {
    const ids = zr.ids; if (!ids.length) return null;
    if (zr.zone === "alpes") return pine ? null : ids[0]; // los pinos quedan, las latifoliadas pasan a ciprés
    // los más bajos prefieren la especie más chica de la zona (espinillo)
    if (hw < 4) { const small = ids.find((i) => SP[i.slice(2)].h < 5); if (small && seed < 0.7) return small; }
    return ids[Math.floor(seed * ids.length) % ids.length];
  },
};
dispatchEvent(new Event("rv-arz"));
