/* RutaViva — bici 3D realista (modelos hechos con Meshy): ruta, gravel (Giant Revolt) o MTB (Specialized Epic) según el tipo de bici.
   Se usa el cuadro, manubrio, asiento y componentes del modelo; las ruedas, las bielas y los pedales siguen siendo
   los animados del motor (giran con la velocidad y la cadencia). De la malla se quitan la goma/aro de las ruedas
   y la zona de las bielas para que no se dupliquen. Interruptor "Bici pro" en el panel. */
import * as THREE from "three";
import { GLTFLoader } from "./lib/loaders/GLTFLoader.js";

const LS = "rv_bici_pro";
let enabled = (() => { try { return localStorage.getItem(LS) !== "0"; } catch { return true; } })();
const LBL = { es: "Bici 3D realista", en: "Realistic 3D bike", pt: "Bike 3D realista" };
const lang = () => (["es", "en", "pt"].includes(document.documentElement.lang) ? document.documentElement.lang : "es");
const R = () => window.__R;

// Modelos Meshy por tipo de bici (unidades del archivo). En todos el frente es -x.
//  ruta:   ejes x = ±0.558, radio 0.393, piso y = -0.58, pedalier (0.228, -0.27)
//  mtb:    Specialized Epic — ejes x = ±0.58, radio 0.37, piso y = -0.514, pedalier (0.24, -0.21)
//  gravel: Giant Revolt — se mide al cargar si no hay medidas (ver MODELS)
const MODELS = {
  ruta: { file: "personas/bici.glb?v=1", M: { hubX: 0.558, R: 0.393, floorY: -0.58, bbX: 0.228, bbY: -0.27 } },
  mtb: { file: "personas/bici-mtb.glb?v=1", M: { hubX: 0.58, R: 0.37, floorY: -0.514, bbX: 0.24, bbY: -0.21 } },
  gravel: { file: "personas/bici-gravel.glb?v=1", M: { hubX: 0.568, R: 0.383, floorY: -0.553, bbX: 0.233, bbY: -0.25 } },
};
const WHEEL_R = 0.335, BB = new THREE.Vector3(0, 0.27, -0.09); // medidas del ciclista del motor
const tipoActual = () => { const t = window.__S && window.__S.bikeType; return MODELS[t] ? t : "ruta"; };
const cache = {}; // tipo -> { geo, mat, M, S, HUB_Y } | "loading" | "error"
async function loadType(t) {
  if (cache[t]) return; cache[t] = "loading";
  try {
    const g = await new GLTFLoader().loadAsync(MODELS[t].file);
    let mesh = null; g.scene.traverse((o) => { if (o.isMesh && !mesh) mesh = o; });
    mesh.updateMatrixWorld(true);
    const src = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
    const M = MODELS[t].M || measure(src);
    const S = WHEEL_R / M.R, HUB_Y = M.floorY + M.R;
    const geo = carve(src, M, S, HUB_Y), mat = mesh.material; mat.side = THREE.FrontSide;
    cache[t] = { geo, mat, M, S, HUB_Y };
  } catch (e) { console.warn("[bici]", t, e); cache[t] = "error"; }
}
// medidas automáticas: ruedas en los extremos de x, piso = y mínima, pedalier ≈ 41 % del eje trasero hacia adelante
function measure(g) {
  g.computeBoundingBox(); const b = g.boundingBox, len = b.max.x - b.min.x;
  const p = g.attributes.position; let sy = 0, n = 0;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); if (Math.abs(z) < 0.03 && (x < b.min.x + len * 0.008 || x > b.max.x - len * 0.008)) { sy += p.getY(i); n++; } }
  const hubY = n ? sy / n : b.min.y + len * 0.2, R = hubY - b.min.y, hubX = (len / 2) - R;
  return { hubX, R, floorY: b.min.y, bbX: hubX * 0.41, bbY: hubY - R * 0.2 };
}

// Sacar triángulos de las gomas/aros y de bielas/plato (quedan las del motor)
function carve(g, M, S, HUB_Y) {
  const pos = g.attributes.position, idx = g.index ? g.index.array : [...Array(pos.count).keys()];
  const keep = [], v = new THREE.Vector3();
  const inTire = (x, y, z) => { if (Math.abs(z) > 0.075) return false; for (const hx of [-M.hubX, M.hubX]) { const r = Math.hypot(x - hx, y - HUB_Y); if (r > 0.72 * M.R && r < 1.1 * M.R) return true; } return false; };
  const inCrank = (x, y, z) => Math.abs(z) > 0.04 && Math.hypot(x - M.bbX, y - M.bbY) < 0.24;
  for (let i = 0; i < idx.length; i += 3) {
    let tire = 0, crank = 0;
    for (let k = 0; k < 3; k++) { v.fromBufferAttribute(pos, idx[i + k]); if (inTire(v.x, v.y, v.z)) tire++; if (inCrank(v.x, v.y, v.z)) crank++; }
    if (tire === 3 || crank === 3) continue;
    keep.push(idx[i], idx[i + 1], idx[i + 2]);
  }
  g.setIndex(keep);
  // a las medidas del ciclista: escala por el radio de rueda, frente hacia +z, pedalier sobre el del motor
  g.translate(0, -HUB_Y, 0); g.scale(S, S, S); g.rotateY(Math.PI / 2);
  const bb = new THREE.Vector3(M.bbX, M.bbY - HUB_Y, 0).multiplyScalar(S).applyAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);
  g.translate(BB.x - bb.x, WHEEL_R, BB.z - bb.z);
  g.computeBoundingSphere();
  return g;
}

// Aplicar a cada ciclista (el propio y los de multijugador): todos tienen userData.bike / wheels / cranks / pedals.
// El propio usa el tipo de bici elegido (Ruta / Gravel / MTB); los demás, la de ruta.
const done = new WeakMap();
function placeFor(m) {
  const hubs = [-m.M.hubX, m.M.hubX].map((hx) => new THREE.Vector3(hx, 0, 0).multiplyScalar(m.S).applyAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2));
  const off = BB.z - new THREE.Vector3(m.M.bbX, 0, 0).multiplyScalar(m.S).applyAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2).z;
  return hubs.map((h) => h.z + off).sort((a, b) => a - b);
}
function apply(root) {
  const u = root.userData; if (!u || !u.bike || !u.wheels) return;
  const r = R(), own = r && r.rider && (root === r.rider || root.parent === r.rider || r.rider.parent === root);
  let t = own ? tipoActual() : "ruta";
  if (typeof cache[t] !== "object") { if (!cache[t]) loadType(t); t = "ruta"; if (typeof cache.ruta !== "object") { if (!cache.ruta) loadType("ruta"); return; } }
  const m = cache[t];
  let st = done.get(root);
  if (!st) {
    const keepSet = new Set();
    for (const x of [...u.wheels, ...(u.cranks || []), ...(u.pedals || [])]) x.traverse((o) => keepSet.add(o));
    const hidden = [];
    u.bike.traverse((o) => { if (o.isMesh && !keepSet.has(o)) hidden.push(o); });
    const pro = new THREE.Mesh(m.geo, m.mat); pro.name = "rv-bici-pro"; pro.castShadow = true;
    u.bike.add(pro);
    st = { hidden, pro, wz: u.wheels.map((w) => w.position.z), tipo: null, hz: null };
    done.set(root, st);
  }
  if (st.tipo !== t) { st.pro.geometry = m.geo; st.pro.material = m.mat; st.hz = placeFor(m); st.tipo = t; }
  st.pro.visible = enabled;
  for (const o of st.hidden) o.visible = !enabled;
  u.wheels.forEach((w, i) => { const order = st.wz[i] < 0 ? 0 : 1; w.position.z = enabled ? st.hz[order] : st.wz[i]; });
}
function riders() {
  const r = R(), out = []; if (!r || !r.scene) return out;
  r.scene.traverse((o) => { if (o.userData && o.userData.bike && o.userData.wheels) out.push(o); });
  return out;
}
function addToggle() {
  if (document.getElementById("chkBiciPro")) return;
  const anchor = document.getElementById("chkPersonasHd") || document.getElementById("chkAds") || document.querySelector("#panel input[type=checkbox]");
  const host = anchor ? anchor.closest("label") || anchor.parentElement : null; if (!host) return;
  const lab = document.createElement("label"); lab.className = "rv-own"; lab.style.display = "block";
  lab.innerHTML = `<input type="checkbox" id="chkBiciPro"${enabled ? " checked" : ""}> 🚲 <span id="lblBiciPro"></span>`;
  host.parentElement.insertBefore(lab, host.nextSibling);
  const upd = () => { const l = document.getElementById("lblBiciPro"); if (l) l.textContent = LBL[lang()]; };
  upd(); new MutationObserver(upd).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  document.getElementById("chkBiciPro").onchange = (e) => { enabled = e.target.checked; try { localStorage.setItem(LS, enabled ? "1" : "0"); } catch {} riders().forEach(apply); };
}
function tick() {
  try {
    addToggle();
    if (!enabled) { riders().forEach(apply); return; }
    if (!cache.ruta) loadType("ruta");
    riders().forEach(apply);
  } catch (e) { console.warn("[bici]", e); }
}
function start() { setInterval(tick, 1000); }
window.__BICIPRO = { cache, apply, loadType };
if (window.__R) start(); else addEventListener("rodillo-listo", start, { once: true });
