/* RutaViva — bici de ruta pro (modelo hecho con Meshy) para el ciclista.
   Se usa el cuadro, manubrio, asiento y componentes del modelo; las ruedas, las bielas y los pedales siguen siendo
   los animados del motor (giran con la velocidad y la cadencia). De la malla se quitan la goma/aro de las ruedas
   y la zona de las bielas para que no se dupliquen. Interruptor "Bici pro" en el panel. */
import * as THREE from "three";
import { GLTFLoader } from "./lib/loaders/GLTFLoader.js";

const LS = "rv_bici_pro";
let enabled = (() => { try { return localStorage.getItem(LS) !== "0"; } catch { return true; } })();
const LBL = { es: "Bici de ruta pro", en: "Pro road bike", pt: "Bike de estrada pro" };
const lang = () => (["es", "en", "pt"].includes(document.documentElement.lang) ? document.documentElement.lang : "es");
const R = () => window.__R;

// Medidas del modelo Meshy (unidades del archivo): ejes de rueda en x = ±0.558, radio 0.393, piso en y = -0.58.
// El frente de la bici es -x. Pedalier aprox. en x = +0.23, y = -0.27.
const M = { hubX: 0.558, R: 0.393, floorY: -0.58, bbX: 0.228, bbY: -0.27 };
const WHEEL_R = 0.335, BB = new THREE.Vector3(0, 0.27, -0.09); // medidas del ciclista del motor
const S = WHEEL_R / M.R, HUB_Y = M.floorY + M.R;

let geo = null, mat = null, loading = false;
async function load() {
  if (geo || loading) return; loading = true;
  const g = await new GLTFLoader().loadAsync("personas/bici.glb?v=1");
  let mesh = null; g.scene.traverse((o) => { if (o.isMesh && !mesh) mesh = o; });
  mesh.updateMatrixWorld(true);
  const src = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
  geo = carve(src); mat = mesh.material; mat.side = THREE.FrontSide;
  loading = false;
}
// Sacar triángulos de las gomas/aros y de bielas/plato (quedan las del motor)
function carve(g) {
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

// Aplicar a cada ciclista (el propio y los de multijugador): todos tienen userData.bike / wheels / cranks / pedals
const done = new WeakMap();
function apply(root) {
  const u = root.userData; if (!u || !u.bike || !u.wheels) return;
  let st = done.get(root);
  if (!st) {
    const keepSet = new Set();
    for (const x of [...u.wheels, ...(u.cranks || []), ...(u.pedals || [])]) x.traverse((o) => keepSet.add(o));
    const hidden = [];
    u.bike.traverse((o) => { if (o.isMesh && !keepSet.has(o)) hidden.push(o); });
    const pro = new THREE.Mesh(geo, mat); pro.name = "rv-bici-pro"; pro.castShadow = true;
    u.bike.add(pro);
    // ejes de las ruedas del motor sobre los del modelo
    const hubs = [-M.hubX, M.hubX].map((hx) => new THREE.Vector3(hx, 0, 0).multiplyScalar(S).applyAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2));
    const off = BB.z - new THREE.Vector3(M.bbX, 0, 0).multiplyScalar(S).applyAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2).z;
    st = { hidden, pro, wz: u.wheels.map((w) => w.position.z), hz: hubs.map((h) => h.z + off).sort((a, b) => a - b) };
    done.set(root, st);
  }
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
    if (!geo) { if (enabled) load().catch((e) => console.warn("[bici]", e)); return; }
    riders().forEach(apply);
  } catch (e) { console.warn("[bici]", e); }
}
function start() { setInterval(tick, 1000); }
window.__BICI = { get geo() { return geo; }, apply };
if (window.__R) start(); else addEventListener("rodillo-listo", start, { once: true });
