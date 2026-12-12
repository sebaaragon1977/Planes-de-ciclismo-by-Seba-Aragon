/* RutaViva — público 3D realista en largada y llegada.
   Cerca del ciclista, las figuras simples del público se reemplazan por personas 3D con esqueleto y animación:
   un hincha hecho con Meshy (esqueleto Mixamo) que festeja con las dos manos, con la remera de un color distinto cada uno.
   Modelo: personas/hincha.glb (Meshy, plan Starter). Se cargan solo si la opción está activa. */
import * as THREE from "three";
import { GLTFLoader } from "./lib/loaders/GLTFLoader.js";
import * as SkeletonUtils from "./lib/utils/SkeletonUtils.js";

const LS = "rv_personas_hd";
const POOL = 48, RANGE = 110;
let enabled = (() => { try { const v = localStorage.getItem(LS); if (v !== null) return v === "1"; } catch {} return !/Mobi|Android/i.test(navigator.userAgent); })();
const LBL = { es: "Público 3D realista (más pesado)", en: "Realistic 3D crowd (heavier)", pt: "Público 3D realista (mais pesado)" };
const lang = () => (["es", "en", "pt"].includes(document.documentElement.lang) ? document.documentElement.lang : "es");
const R = () => window.__R, S = () => window.__S;

let model = null, loading = false;
const COLORS = [0xff3b30, 0xff9500, 0xffcc00, 0x34c759, 0x00a2ff, 0x5856d6, 0xaf52de, 0xff2d55, 0xffffff, 0x1c1c1e, 0x0a84ff, 0x30d158]; // mismos colores que arcos.js
let variants = []; // un material por color de remera
async function load() {
  if (model || loading) return; loading = true;
  const g = await new GLTFLoader().loadAsync("personas/hincha.glb");
  let mesh = null; g.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; mesh = mesh || o; } });
  variants = shirtVariants(mesh.material);
  model = g;
  loading = false;
}
// Textura con la remera blanca teñida de cada color (píxeles claros y sin color → color de la remera)
function shirtVariants(mat) {
  const img = mat.map && mat.map.image; if (!img) return [mat];
  const w = img.width, h = img.height, c = document.createElement("canvas"); c.width = w; c.height = h;
  const g = c.getContext("2d"); g.drawImage(img, 0, 0); const src = g.getImageData(0, 0, w, h);
  return COLORS.map((hex) => {
    const cr = (hex >> 16 & 255) / 255, cg = (hex >> 8 & 255) / 255, cb = (hex & 255) / 255;
    const out = new ImageData(new Uint8ClampedArray(src.data), w, h), d = out.data;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i], gg = d[i + 1], b = d[i + 2], mx = Math.max(r, gg, b), mn = Math.min(r, gg, b);
      if (mx > 140 && mx - mn < 28) { const l = (r + gg + b) / 3 / 235; d[i] = Math.min(255, cr * 255 * l); d[i + 1] = Math.min(255, cg * 255 * l); d[i + 2] = Math.min(255, cb * 255 * l); }
    }
    const cc = document.createElement("canvas"); cc.width = w; cc.height = h; cc.getContext("2d").putImageData(out, 0, 0);
    const t = new THREE.CanvasTexture(cc); t.flipY = mat.map.flipY; t.colorSpace = mat.map.colorSpace; t.anisotropy = 4;
    const m = mat.clone(); m.map = t; return m;
  });
}
const clip = (g, n) => g.animations.find((a) => a.name.startsWith(n));

// Cada persona del grupo: un clon con su propio mezclador de animación
const pool = []; // { obj, mixer, actions, P, meshes }
function makeOne(i) {
  const obj = SkeletonUtils.clone(model.scene); obj.visible = false;
  const mixer = new THREE.AnimationMixer(obj);
  const cheer = mixer.clipAction(clip(model, "Cheer"));
  cheer.play(); cheer.paused = true; cheer.time = 0; // quieto: primer cuadro (parado)
  const meshes = []; obj.traverse((o) => { if (o.isMesh) meshes.push(o); });
  const e = { obj, mixer, actions: { cheer }, P: null, mode: "idle", meshes };
  (R().world() || R().scene).add(obj); // mismo sistema de coordenadas que el público
  return e;
}
function release(e) { if (e.P) e.P.real = false; e.P = null; e.obj.visible = false; }
function reset() { for (const e of pool) release(e); }

let lastAssign = 0, last = performance.now(), worldRef = null;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  try {
    const r = R(), s = S(), A = window.__ARCOS;
    if (!r || !s) return;
    const w = r.world && r.world();
    if (w !== worldRef) { reset(); worldRef = w; if (w) for (const e of pool) w.add(e.obj); }
    if (window.__rvVRScenic || !enabled || !A || !s.route || !w) { reset(); return; }
    if (!model) { load().catch((e) => { console.warn("[personas]", e); enabled = false; }); return; }
    if (!pool.length) for (let i = 0; i < POOL; i++) pool.push(makeOne(i));
    if (now - lastAssign > 600) { lastAssign = now; assign(A.crowds, s.d); }
    // las coordenadas del público son locales al mundo de la ruta
    for (const e of pool) {
      if (!e.P) continue;
      const P = e.P, near = Math.abs(P.d - s.d) < 70, a = e.actions.cheer;
      if (near && P.cheer) { if (a.paused) { a.paused = false; a.timeScale = 0.85 + (P.ph % 1) * 0.3; } }
      else if (!a.paused) { a.paused = true; a.time = 0; }
      e.obj.position.set(P.x, P.y, P.z); e.obj.rotation.y = P.yaw + (a.paused ? 0.15 * Math.sin(now / 1600 + P.ph) : 0); e.obj.scale.setScalar(P.s);
      e.mixer.update(dt);
    }
  } catch (err) { console.warn("[personas]", err); }
}
function assign(crowds, d) {
  const cand = [];
  for (const c of crowds) { const cr = c.userData.crowd; if (!cr) continue; for (const P of cr.people) { const g = Math.abs(P.d - d); if (g < RANGE) cand.push([g, P]); } }
  cand.sort((a, b) => a[0] - b[0]);
  const keep = new Set(cand.slice(0, POOL).map((x) => x[1]));
  for (const e of pool) if (e.P && !keep.has(e.P)) release(e);
  const used = new Set(pool.filter((e) => e.P).map((e) => e.P));
  for (const P of keep) {
    if (used.has(P)) continue;
    const e = pool.find((x) => !x.P); if (!e) break;
    e.P = P; P.real = true; e.obj.visible = true;
    const k = COLORS.indexOf(P.shirt), m = variants[(k >= 0 ? k : Math.floor(P.ph * 7)) % variants.length];
    for (const me of e.meshes) me.material = m;
  }
}

function addToggle() {
  if (document.getElementById("chkPersonasHd")) return;
  const anchor = document.getElementById("chkArbolesHd") || document.getElementById("chkAds") || document.querySelector("#panel input[type=checkbox]");
  const host = anchor ? anchor.closest("label") || anchor.parentElement : null;
  if (!host) return;
  const lab = document.createElement("label"); lab.className = "rv-own"; lab.style.display = "block";
  lab.innerHTML = `<input type="checkbox" id="chkPersonasHd"${enabled ? " checked" : ""}> <span id="lblPersonasHd"></span>`;
  host.parentElement.insertBefore(lab, host.nextSibling);
  const upd = () => { const l = document.getElementById("lblPersonasHd"); if (l) l.textContent = LBL[lang()]; };
  upd(); new MutationObserver(upd).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  document.getElementById("chkPersonasHd").onchange = (e) => { enabled = e.target.checked; try { localStorage.setItem(LS, enabled ? "1" : "0"); } catch {} if (!enabled) reset(); };
}
function start() { requestAnimationFrame(frame); setInterval(addToggle, 1000); }
if (window.__R) start(); else addEventListener("rodillo-listo", start, { once: true });
