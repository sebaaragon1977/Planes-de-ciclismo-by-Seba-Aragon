/* RutaViva — ciclista realista (modelo hecho con Meshy a partir de fotos) montado en la bici.
   El modelo viene sin esqueleto: acá se le arma uno por código (pelvis-torso, cabeza, brazos, piernas, pies),
   se reparten los pesos por zonas del cuerpo y en cada cuadro los huesos copian la pose del ciclista del motor
   (pedaleo, manos en el manubrio, de pie en las subidas). Incluye 6 equipos de colores (sin marcas ni logos reales). */
import * as THREE from "three";
import { GLTFLoader } from "./lib/loaders/GLTFLoader.js";

const LS = "rv_ciclista_pro", LSK = "rv_ciclista_kit", LSG = "rv_ciclista_genero";
const BODIES = { h: { file: "personas/ciclista.glb?v=1", es: "Hombre", en: "Man", pt: "Homem" }, m: { file: "personas/ciclista-mujer.glb?v=2", es: "Mujer", en: "Woman", pt: "Mulher" } };
let gender = (() => { try { const g = localStorage.getItem(LSG); return BODIES[g] ? g : "h"; } catch { return "h"; } })();
const bases = {}; const loadingG = {};
let enabled = (() => { try { return localStorage.getItem(LS) !== "0"; } catch { return true; } })();
const LSS = "rv_ciclista_piel";
// Tono de piel: se recolorea la piel de la textura conservando luces y sombras (sirve para el hombre y la mujer)
const SKINS = [
  { id: "clara", es: "Piel clara", en: "Light skin", pt: "Pele clara" },
  { id: "morena", es: "Piel morena", en: "Brown skin", pt: "Pele morena", rgb: [168, 116, 84] },
  { id: "negra", es: "Piel negra", en: "Black skin", pt: "Pele negra", rgb: [96, 62, 44] },
];
let skinId = (() => { try { const v = localStorage.getItem(LSS); return SKINS.some((x) => x.id === v) ? v : "clara"; } catch { return "clara"; } })();
let kitId = (() => { try { return localStorage.getItem(LSK) || "original"; } catch { return "original"; } })();
const KITS = [
  { id: "original", es: "Azul noche y naranja", en: "Navy and orange", pt: "Azul-noite e laranja" },
  { id: "argentina", es: "Argentina · celeste y calza blanca", en: "Argentina · sky blue, white shorts", pt: "Argentina · celeste e bermuda branca", body: [108, 172, 228], acc: [250, 250, 250], shorts: [246, 246, 246], soft: true },
  { id: "rojo", es: "Rojo y blanco", en: "Red and white", pt: "Vermelho e branco", body: [176, 22, 30], acc: [245, 245, 245] },
  { id: "celeste", es: "Celeste y blanco", en: "Sky blue and white", pt: "Celeste e branco", body: [86, 168, 226], acc: [250, 250, 250] },
  { id: "verde", es: "Verde y amarillo", en: "Green and yellow", pt: "Verde e amarelo", body: [18, 120, 64], acc: [250, 205, 20] },
  { id: "amarillo", es: "Amarillo de líder", en: "Leader's yellow", pt: "Amarelo de líder", body: [245, 200, 20], acc: [25, 25, 25] },
  { id: "blanco", es: "Blanco y negro", en: "White and black", pt: "Branco e preto", body: [232, 232, 232], acc: [25, 25, 25] },
  // Inspirados en equipos del pelotón europeo (solo colores, sin nombres ni logos)
  { id: "eu_holanda", es: "Pro · amarillo y negro (holandés)", en: "Pro · yellow and black (Dutch)", pt: "Pro · amarelo e preto (holandês)", body: [250, 212, 0], acc: [22, 22, 22] },
  { id: "eu_emiratos", es: "Pro · blanco y rojo (emiratí)", en: "Pro · white and red (Emirati)", pt: "Pro · branco e vermelho (emiradense)", body: [240, 240, 240], acc: [200, 22, 40] },
  { id: "eu_britanico", es: "Pro · azul marino y rojo (británico)", en: "Pro · navy and red (British)", pt: "Pro · azul-marinho e vermelho (britânico)", body: [20, 32, 70], acc: [205, 30, 45] },
  { id: "eu_belga", es: "Pro · azul y blanco (belga)", en: "Pro · blue and white (Belgian)", pt: "Pro · azul e branco (belga)", body: [10, 70, 165], acc: [245, 245, 245] },
  { id: "eu_rosa", es: "Pro · rosa y azul marino (americano)", en: "Pro · pink and navy (American)", pt: "Pro · rosa e azul-marinho (americano)", body: [236, 70, 145], acc: [22, 32, 72] },
  { id: "eu_turquesa", es: "Pro · turquesa y amarillo (kazajo)", en: "Pro · turquoise and yellow (Kazakh)", pt: "Pro · turquesa e amarelo (cazaque)", body: [0, 168, 205], acc: [250, 210, 0] },
  { id: "eu_espana", es: "Pro · azul y verde lima (español)", en: "Pro · blue and lime (Spanish)", pt: "Pro · azul e verde-limão (espanhol)", body: [0, 48, 125], acc: [175, 215, 30] },
  { id: "eu_bahrein", es: "Pro · rojo y dorado (bahreiní)", en: "Pro · red and gold (Bahraini)", pt: "Pro · vermelho e dourado (barenita)", body: [190, 20, 35], acc: [212, 172, 70] },
  // Equipación a pedido (usuario): negro con mangas blancas y su logo en el pecho y la espalda
  { id: "mere", es: "Anestesiología de Meré", en: "Anestesiología de Meré", pt: "Anestesiología de Meré", body: [20, 20, 22], acc: [245, 245, 245], logo: "personas/logos/mere.png" },
  { id: "eu_aleman", es: "Pro · azul oscuro y rojo toro (alemán)", en: "Pro · dark blue and bull red (German)", pt: "Pro · azul-escuro e vermelho (alemão)", body: [18, 38, 90], acc: [225, 25, 50] },
];
const LBL = { es: "Mi ciclista realista", en: "My realistic rider", pt: "Meu ciclista realista" };
const LBLK = { es: "Equipo", en: "Kit", pt: "Uniforme" };
const lang = () => (["es", "en", "pt"].includes(document.documentElement.lang) ? document.documentElement.lang : "es");
const R = () => window.__R;
const HEIGHT = 1.78;

// Articulaciones en reposo (fracción de la altura; x en metros, ya escalado). El modelo está parado de frente (+z).
const F = { pelvis: 0.53, chest: 0.70, neck: 0.83, head: 0.925, shoulder: 0.805, elbow: 0.625, wrist: 0.475, hand: 0.43, hip: 0.515, knee: 0.285, ankle: 0.055 };
const X = { shoulder: 0.185, elbow: 0.215, wrist: 0.225, hand: 0.23, hip: 0.09, knee: 0.095, ankle: 0.1 };

let base = null;
async function load(gk = gender) {
  if (bases[gk] || loadingG[gk]) { if (bases[gk] && gk === gender) base = bases[gk]; return; } loadingG[gk] = true;
  let g;
  try { g = await new GLTFLoader().loadAsync(BODIES[gk].file); } catch (e) { loadingG[gk] = "error"; if (gk !== "h" && gender===gk) { gender = "h"; } throw e; }
  let mesh = null; g.scene.traverse((o) => { if (o.isMesh && !mesh) mesh = o; });
  mesh.updateMatrixWorld(true);
  const geo = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
  geo.computeBoundingBox();
  const bb = geo.boundingBox, s = HEIGHT / (bb.max.y - bb.min.y);
  geo.translate(-(bb.min.x + bb.max.x) / 2, -bb.min.y, -(bb.min.z + bb.max.z) / 2); geo.scale(s, s, s);
  if (gk !== "h") armsDown(geo);
  geo.computeVertexNormals();
  const img = mesh.material.map && mesh.material.map.image;
  const original = skinWeights(geo, skinSampler(img, mesh.material.map));
  const b = { geo: refinedBody(original, gk), original, mat: mesh.material, img, mats: {}, gk };
  bases[gk] = b; if (gk === gender) base = b;
  loadingG[gk] = false;
}

// Diferenciar siluetas conservando UV, articulaciones y pesos del esqueleto.
function refinedBody(original, gk) {
  if (new URLSearchParams(location.search).get("proporciones") === "0") return original;
  let candidate;
  try {
    candidate = original.clone();
    const p=candidate.attributes.position, j=candidate.attributes.skinIndex, w=candidate.attributes.skinWeight;
    if (!p || !j || !w || p.count!==j.count || p.count!==w.count) throw Error("Geometría incompleta");
    const female=gk==="m", bell=(f,c,r)=>Math.exp(-Math.pow((f-c)/r,2));
    for (let i=0;i<p.count;i++) {
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i),f=y/HEIGHT;
      const torso=(j.getX(i)===0?w.getX(i):0)+(j.getY(i)===0?w.getY(i):0);
      const shoulder=bell(f,.78,.055),waist=bell(f,.635,.06),hip=bell(f,.545,.065);
      const sx=1+torso*(female?-.055*shoulder-.04*waist+.055*hip:.055*shoulder+.015*waist-.025*hip);
      const sz=1+torso*(female?.02*hip-.015*waist:.025*shoulder);
      const nx=x*sx,nz=z*sz;
      if(!Number.isFinite(nx)||!Number.isFinite(y)||!Number.isFinite(nz))throw Error("Vértice inválido");
      p.setXYZ(i,nx,y,nz);
    }
    p.needsUpdate=true;candidate.computeVertexNormals();candidate.computeBoundingBox();candidate.computeBoundingSphere();
    if(!Number.isFinite(candidate.boundingSphere.radius)||candidate.boundingSphere.radius<=0)throw Error("Límite inválido");
    return candidate;
  } catch(e) {
    if(candidate)candidate.dispose();
    console.warn("[ciclista] proporciones originales conservadas",e);
    return original;
  }
}

// Modelos en pose "A" con los brazos abiertos (ej. la ciclista): se bajan los brazos al costado del cuerpo como
// en el modelo base, girando cada brazo alrededor del hombro con una mezcla suave en la axila.
function armsDown(geo) {
  const pos = geo.attributes.position, n = pos.count, H = HEIGHT, shY = F.shoulder * H, pivX = X.shoulder;
  let maxAx = 0; for (let i = 0; i < n; i++) if (pos.getY(i) > 0.45 * H) maxAx = Math.max(maxAx, Math.abs(pos.getX(i)));
  if (maxAx < 0.4) return; // ya tiene los brazos abajo
  let hx = 0, hy = 0, c = 0;
  for (let i = 0; i < n; i++) { const ax = Math.abs(pos.getX(i)); if (ax > maxAx * 0.85 && pos.getY(i) > 0.4 * H) { hx += ax; hy += pos.getY(i); c++; } }
  hx /= c; hy /= c;
  const cur = Math.atan2(hx - pivX, shY - hy), target = Math.atan2(X.hand - X.shoulder, (F.shoulder - F.hand) * H), phi = cur - target;
  for (let i = 0; i < n; i++) {
    const x = pos.getX(i), y = pos.getY(i), ax = Math.abs(x); if (ax < 0.15 || y < 0.4 * H || y > (F.neck + 0.02) * H) continue;
    const sx = x >= 0 ? 1 : -1, dx = ax - pivX, dy = y - shY, d = Math.hypot(dx, dy);
    // solo lo que está afuera del torso: a la altura del pecho el torso llega a ~0.17 m
    if (ax < 0.19 && d < 0.1) continue;
    const w = Math.min(1, Math.max(0, (d - 0.03) / 0.12)) * Math.min(1, Math.max(0, (ax - 0.15) / 0.06));
    const a = -phi * w, ca = Math.cos(a), sa = Math.sin(a);
    const nx = dx * ca - dy * sa, ny = dx * sa + dy * ca;
    pos.setX(i, sx * (pivX + nx)); pos.setY(i, shY + ny);
  }
  pos.needsUpdate = true;
}

// Huesos (todos independientes): 0 torso, 1 cabeza, 2-4 brazo izq (brazo, antebrazo, mano), 5-7 brazo der, 8-10 pierna izq (muslo, pierna, pie), 11-13 pierna der
const J = (name, sx = 0) => new THREE.Vector3(sx * (X[name] || 0), F[name] * HEIGHT, 0);
function restJoints() {
  const r = { torso: J("pelvis"), head: J("head") };
  for (const [k, sx] of [["L", 1], ["R", -1]]) {
    r["sh" + k] = J("shoulder", sx); r["el" + k] = J("elbow", sx); r["wr" + k] = J("wrist", sx); r["ha" + k] = J("hand", sx);
    r["hi" + k] = J("hip", sx); r["kn" + k] = J("knee", sx); r["an" + k] = J("ankle", sx);
  }
  return r;
}
const REST = restJoints();
const BONE_REST = [REST.torso, REST.head, REST.shL, REST.elL, REST.wrL, REST.shR, REST.elR, REST.wrR, REST.hiL, REST.knL, REST.anL, REST.hiR, REST.knR, REST.anR];

// ¿El color de la textura en este punto es piel? (para separar antebrazos y manos del cuerpo)
function skinSampler(img, tex) {
  if (!img) return () => false;
  const c = document.createElement("canvas"); c.width = img.width; c.height = img.height;
  const g = c.getContext("2d"); g.drawImage(img, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data;
  return (u, v) => {
    const x = Math.min(c.width - 1, Math.max(0, Math.floor(u * c.width))), yy = tex && tex.flipY ? 1 - v : v, y = Math.min(c.height - 1, Math.max(0, Math.floor(yy * c.height)));
    const i = (y * c.width + x) * 4, r = d[i], gg = d[i + 1], b = d[i + 2];
    return r > 95 && r > gg && gg > b && r - b > 30;
  };
}
// Pesos por zonas, con mezcla suave cerca de cada articulación
function skinWeights(geo, isSkinUV) {
  const uv = geo.attributes.uv;
  const pos = geo.attributes.position, n = pos.count, idx = new Uint16Array(n * 4), wt = new Float32Array(n * 4), region = new Uint8Array(n);
  const sm = (a, b, t) => Math.min(1, Math.max(0, (t - a) / (b - a))), B = 0.035;
  for (let i = 0; i < n; i++) {
    const x = pos.getX(i), f = pos.getY(i) / HEIGHT, ax = Math.abs(x), side = x >= 0 ? 0 : 1; // 0 = izquierda (+x)
    let a, b, t; // hueso a con peso (1-t), hueso b con peso t
    const armLimit = f > 0.7 ? 0.17 + (f - 0.7) * 0.2 : f > 0.56 ? 0.168 : 0.198; // a la altura de la cadera el cuerpo es más ancho
    const skin = uv && f > 0.38 && f < 0.64 && ax > 0.11 && isSkinUV(uv.getX(i), uv.getY(i));
    const isArm = f > 0.38 && f < F.shoulder + 0.03 && (ax > armLimit || skin);
    if (f > F.neck + 0.01) { a = 0; b = 1; t = sm(F.neck - 0.01, F.neck + 0.04, f); }
    else if (isArm) {
      const o = 2 + side * 3;
      if (f > F.elbow) { a = o + 1; b = o; t = sm(F.elbow - B, F.elbow + B, f); if (f > F.shoulder - 0.04) { a = o; b = 0; t = sm(F.shoulder - 0.04, F.shoulder + 0.03, f) * 0.6; } }
      else if (f > F.wrist) { a = o + 2; b = o + 1; t = sm(F.wrist - B * 0.6, F.wrist + B * 0.6, f); }
      else { a = o + 2; b = o + 2; t = 0; }
    } else if (f < F.hip + 0.025) {
      const o = 8 + side * 3;
      if (f > F.knee) { a = o + 1; b = o; t = sm(F.knee - B, F.knee + B, f); if (f > F.hip - 0.02) { a = o; b = 0; t = sm(F.hip, F.hip + 0.025, f) * 0.35; } }
      else if (f > F.ankle) { a = o + 2; b = o + 1; t = sm(F.ankle - 0.02, F.ankle + 0.03, f); }
      else { a = o + 2; b = o + 2; t = 0; }
    } else { a = 0; b = 0; t = 0; }
    idx[i * 4] = a; idx[i * 4 + 1] = b; wt[i * 4] = 1 - t; wt[i * 4 + 1] = t;
    region[i] = isArm ? 1 + side : 0;
  }
  // quitar triángulos que unen brazo con cuerpo por debajo del hombro (en reposo se tocan y al pedalear se estirarían)
  if (geo.index) {
    const ix = geo.index.array, keep = [];
    for (let k = 0; k < ix.length; k += 3) {
      const p0 = ix[k], p1 = ix[k + 1], p2 = ix[k + 2];
      const mixed = region[p0] !== region[p1] || region[p1] !== region[p2];
      const top = Math.max(pos.getY(p0), pos.getY(p1), pos.getY(p2)) / HEIGHT;
      if (mixed && top < 0.72) continue;
      keep.push(p0, p1, p2);
    }
    geo.setIndex(keep);
  }
  geo.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(idx, 4));
  geo.setAttribute("skinWeight", new THREE.Float32BufferAttribute(wt, 4));
  return geo;
}

// Máscara (en la textura) de la parte de abajo del cuerpo: triángulos con los tres vértices debajo de la cadera
// Franja del cuerpo entre dos alturas (fracción de la altura), pintada en el atlas de la textura.
function bandMask(w, h, lo, hi) {
  const key = "band" + lo + "_" + hi; base.masks = base.masks || {}; const mc = base.masks[key]; if (mc && mc.w === w) return mc.d;
  const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); g.fillStyle = "#000"; g.strokeStyle = "#000";
  const geo = base.geo, pos = geo.attributes.position, uv = geo.attributes.uv, ix = geo.index ? geo.index.array : null, flip = base.mat.map && base.mat.map.flipY;
  if (uv && ix) for (let k = 0; k < ix.length; k += 3) {
    let inside = true; for (let q = 0; q < 3; q++) { const y = pos.getY(ix[k + q]) / HEIGHT; if (y < lo || y > hi) { inside = false; break; } }
    if (!inside) continue;
    g.beginPath();
    for (let q = 0; q < 3; q++) { const u = uv.getX(ix[k + q]) * w, v = (flip ? 1 - uv.getY(ix[k + q]) : uv.getY(ix[k + q])) * h; q ? g.lineTo(u, v) : g.moveTo(u, v); }
    g.closePath(); g.fill(); g.lineWidth = 2; g.stroke();
  }
  base.masks[key] = { w, d: g.getImageData(0, 0, w, h).data }; return base.masks[key].d;
}
function lowerBodyMask(w, h) {
  const maskCache = base.mask; if (maskCache && maskCache.w === w) return maskCache.d;
  const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); g.fillStyle = "#000";
  const geo = base.geo, pos = geo.attributes.position, uv = geo.attributes.uv, ix = geo.index ? geo.index.array : null, flip = base.mat.map && base.mat.map.flipY;
  if (uv && ix) for (let k = 0; k < ix.length; k += 3) {
    let low = true; for (let q = 0; q < 3; q++) if (pos.getY(ix[k + q]) / HEIGHT > F.hip - 0.01) { low = false; break; }
    if (!low) continue;
    g.beginPath();
    for (let q = 0; q < 3; q++) { const u = uv.getX(ix[k + q]) * w, v = (flip ? 1 - uv.getY(ix[k + q]) : uv.getY(ix[k + q])) * h; q ? g.lineTo(u, v) : g.moveTo(u, v); }
    g.closePath(); g.fill(); g.lineWidth = 2; g.stroke();
  }
  base.mask = { w, d: g.getImageData(0, 0, w, h).data }; return base.mask.d;
}
// Logo en el pecho (front) o la espalda. La textura es un atlas de muchas islas chicas, así que se "proyecta":
// por cada triángulo del torso que mira hacia adelante (o atrás) se calcula dónde cae el logo en sus 3 vértices
// (proyección plana sobre el pecho) y se pinta ese pedazo del logo en el triángulo de la textura.
function paintLogo(g, w, h, img, front) {
  const geo = base.geo, pos = geo.attributes.position, uv = geo.attributes.uv, ix = geo.index ? geo.index.array : null; if (!uv || !ix) return;
  const flip = base.mat.map && base.mat.map.flipY;
  const size = front ? 0.15 : 0.19, cy = front ? 0.735 * HEIGHT : 0.72 * HEIGHT, sx = front ? 1 : -1;
  const ar = img.height / img.width, half = size / 2, halfY = (size * ar) / 2;
  const IW = img.width, IH = img.height, A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), N = new THREE.Vector3();
  for (let k = 0; k < ix.length; k += 3) {
    const i0 = ix[k], i1 = ix[k + 1], i2 = ix[k + 2];
    A.fromBufferAttribute(pos, i0); B.fromBufferAttribute(pos, i1); C.fromBufferAttribute(pos, i2);
    N.subVectors(B, A).cross(new THREE.Vector3().subVectors(C, A)).normalize();
    if (front ? N.z < 0.35 : N.z > -0.35) continue;
    const L = [A, B, C].map((P) => [(sx * P.x / size + 0.5) * IW, ((cy - P.y) / (size * ar) + 0.5) * IH]);
    // ¿el triángulo toca el rectángulo del logo?
    if (L.every((q) => q[0] < 0) || L.every((q) => q[0] > IW) || L.every((q) => q[1] < 0) || L.every((q) => q[1] > IH)) continue;
    if ([A, B, C].some((P) => Math.abs(sx * P.x) > half + 0.03 || Math.abs(cy - P.y) > halfY + 0.03)) continue;
    const T = [i0, i1, i2].map((i) => [uv.getX(i) * w, (flip ? 1 - uv.getY(i) : uv.getY(i)) * h]);
    // afín logo(px) → textura(px) con las 3 correspondencias
    const [x0, y0] = L[0], [x1, y1] = L[1], [x2, y2] = L[2], den = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
    if (Math.abs(den) < 1e-6) continue;
    const m = (a0, a1, a2) => { const ca = ((a1 - a0) * (y2 - y0) - (a2 - a0) * (y1 - y0)) / den, cb = ((a2 - a0) * (x1 - x0) - (a1 - a0) * (x2 - x0)) / den; return [ca, cb, a0 - ca * x0 - cb * y0]; };
    const U = m(T[0][0], T[1][0], T[2][0]), V = m(T[0][1], T[1][1], T[2][1]);
    const cxT = (T[0][0] + T[1][0] + T[2][0]) / 3, cyT = (T[0][1] + T[1][1] + T[2][1]) / 3;
    g.save(); g.beginPath();
    T.forEach((q, j) => { const dx = q[0] - cxT, dy = q[1] - cyT, l = Math.hypot(dx, dy) || 1, e = 0.8 / l; const X = q[0] + dx * e, Y = q[1] + dy * e; j ? g.lineTo(X, Y) : g.moveTo(X, Y); });
    g.closePath(); g.clip();
    g.setTransform(U[0], V[0], U[1], V[1], U[2], V[2]);
    g.drawImage(img, 0, 0, IW, IH);
    g.restore();
  }
}
// Material por equipo (recolorea la textura: azul noche → color principal, naranja → color de acento)
function kitMaterial(id, skin = skinId, model = base) {
  const base = model;
  const key = id + "|" + skin;
  if (base.mats[key]) return base.mats[key];
  const k = KITS.find((x) => x.id === id) || KITS[0], sk = SKINS.find((x) => x.id === skin) || SKINS[0];
  if ((!k.body && !sk.rgb) || !base.img) return (base.mats[key] = base.mat);
  const img = base.img, w = img.width, h = img.height, c = document.createElement("canvas"); c.width = w; c.height = h;
  const g = c.getContext("2d"); g.drawImage(img, 0, 0); const d = g.getImageData(0, 0, w, h), p = d.data;
  const legMask = lowerBodyMask(w, h), fem = base.gk !== "h", shortsMask = k.shorts ? bandMask(w, h, 0.33, 0.585) : null;
  const isSkin = (i) => { const r = p[i], gg = p[i + 1], b = p[i + 2]; return r > 60 && r > gg && gg > b && r - b > 0.18 * r && r - gg < 0.34 * r && r - gg > 0.06 * r; };
  let skinL = 0.62;
  if (sk.rgb) { let sum = 0, n = 0; for (let i = 0; i < p.length; i += 16) if (isSkin(i)) { sum += (Math.max(p[i], p[i + 1], p[i + 2]) + Math.min(p[i], p[i + 1], p[i + 2])) / 510; n++; } if (n) skinL = sum / n; }
  for (let i = 0; i < p.length; i += 4) {
    if (sk.rgb && isSkin(i)) { // piel: tono nuevo con el mismo sombreado
      const l = (Math.max(p[i], p[i + 1], p[i + 2]) + Math.min(p[i], p[i + 1], p[i + 2])) / 510, m = Math.min(1.45, Math.max(0.3, l / skinL));
      p[i] = Math.min(255, sk.rgb[0] * m); p[i + 1] = Math.min(255, sk.rgb[1] * m); p[i + 2] = Math.min(255, sk.rgb[2] * m); continue;
    }
    if (!k.body) continue;
    if (shortsMask && shortsMask[i + 3] > 0) { // culotte negro → color de la calza, conservando el sombreado
      const mx = Math.max(p[i], p[i + 1], p[i + 2]), mn = Math.min(p[i], p[i + 1], p[i + 2]), l = (mx + mn) / 510, sat = mx ? (mx - mn) / mx : 0;
      if (l < 0.3 && mx - mn < 48 + (sat < 0.45 ? 30 : 0)) { const m = 0.78 + Math.min(1, Math.max(0, (l - 0.02) / 0.16)) * 0.24; p[i] = Math.min(255, k.shorts[0] * m); p[i + 1] = Math.min(255, k.shorts[1] * m); p[i + 2] = Math.min(255, k.shorts[2] * m); continue; }
    }
    if (legMask[i + 3] > 0) continue; // piernas: no se tiñen
    const r = p[i] / 255, gg = p[i + 1] / 255, b = p[i + 2] / 255, mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), l = (mx + mn) / 2, s = mx === mn ? 0 : (mx - mn) / (1 - Math.abs(2 * l - 1));
    let hue = 0; if (mx !== mn) { if (mx === r) hue = ((gg - b) / (mx - mn)) % 6; else if (mx === gg) hue = (b - r) / (mx - mn) + 2; else hue = (r - gg) / (mx - mn) + 4; hue *= 60; if (hue < 0) hue += 360; }
    let tgt = null, lum = 0;
    if (hue > (fem ? 192 : 200) && hue < 240 && s > 0.12 && l > 0.095 && l < (fem ? 0.5 : 0.32)) { tgt = k.body; lum = l / (fem ? 0.155 : 0.18); }   // azul noche del maillot (el culotte negro queda)
    else if (k.soft && hue > 185 && hue < 255 && l >= 0.025 && l <= 0.095 && p[i + 2] > p[i]) { tgt = k.body; lum = 0.7; }   // costuras azul muy oscuro: en colores claros también se tiñen
    else if (hue > 8 && hue < (fem ? 32 : 26) && s > (fem ? 0.6 : 0.8) && p[i] - p[i + 1] > (fem ? 80 : 95)) { tgt = k.acc; lum = l / 0.63; }   // naranja de la manga (la piel no)
    if (tgt) { const m = k.soft ? Math.min(1.18, Math.max(0.62, 0.8 + 0.35 * (lum - 1))) : Math.min(1.25, Math.max(0.35, lum)); p[i] = Math.min(255, tgt[0] * m); p[i + 1] = Math.min(255, tgt[1] * m); p[i + 2] = Math.min(255, tgt[2] * m); }
  }
  g.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(c); t.flipY = base.mat.map.flipY; t.colorSpace = base.mat.map.colorSpace; t.anisotropy = 4;
  if (k.logo) { const li = new Image(); li.onload = () => { try { paintLogo(g, w, h, li, true); paintLogo(g, w, h, li, false); t.needsUpdate = true; } catch (e) { console.warn("[ciclista] logo", e); } }; li.src = k.logo + "?v=1"; }
  const m = base.mat.clone(); m.map = t; return (base.mats[key] = m);
}

// ── Montar sobre cada ciclista del motor ──
const st = new WeakMap(), V = () => new THREE.Vector3();
const tmp = { a: V(), b: V(), d0: V(), d1: V(), q: new THREE.Quaternion(), m: new THREE.Matrix4(), one: new THREE.Vector3(1, 1, 1) };
function ends(mesh, out0, out1) { // extremos de un tubo ubicado con rs(): posición = medio, eje Y = dirección, escala Y = largo
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(mesh.quaternion).multiplyScalar(mesh.scale.y / 2);
  out0.copy(mesh.position).sub(up); out1.copy(mesh.position).add(up);
}
function setup(root, model = base, kit = kitId, skin = skinId) {
  const u = root.userData;
  const bones = BONE_REST.map((p) => { const b = new THREE.Bone(); b.position.copy(p); return b; });
  const sk = new THREE.SkinnedMesh(model.geo, kitMaterial(kit, skin, model)); sk.name = "rv-ciclista-pro"; sk.castShadow = true; sk.frustumCulled = false;
  bones.forEach((b) => sk.add(b)); sk.updateMatrixWorld(true);
  sk.bind(new THREE.Skeleton(bones));
  bones.forEach((b) => (b.matrixAutoUpdate = false));
  root.add(sk);
  // partes del cuerpo del motor que se esconden (no la bici)
  const body = [u.T, u.H, u.neck];
  for (const L of u.legs) body.push(L.thS, L.thK, L.knee, L.c1, L.c2, L.sock, L.shoe);
  for (const A of u.arms) body.push(A.sl, A.up, A.elb, A.fo, A.gv);
  const s = { sk, bones, body, kit, skin, gk: model.gk };
  st.set(root, s); return s;
}
// hueso rígido que lleva el segmento de reposo A0→B0 al segmento actual A→B.
// El hueso descansa en A0 (su inversa resta A0), así que su matriz es T(A)·R(q):  v' = q·(v − A0) + A
function aim(bone, A0, B0, A, B) {
  tmp.d0.subVectors(B0, A0).normalize(); tmp.d1.subVectors(B, A).normalize();
  tmp.q.setFromUnitVectors(tmp.d0, tmp.d1);
  bone.matrix.compose(A, tmp.q, tmp.one);
}
const P = { sh: V(), x: V(), el: V(), wr: V(), ha: V(), hi: V(), kn: V(), an: V(), y: V() };
function pose(root, s) {
  const u = root.userData, b = s.bones;
  // torso: el grupo T del motor tiene la pelvis en su origen → misma matriz (el hueso descansa en la pelvis)
  u.T.updateMatrix(); b[0].matrix.copy(u.T.matrix);
  // cabeza: el grupo H tiene el centro de la cabeza en su origen
  u.H.updateMatrix(); b[1].matrix.copy(u.H.matrix);
  // brazos: A.sl va del hombro, A.fo del codo a la muñeca, A.gv de la muñeca a la mano
  u.arms.forEach((A) => {
    const o = A.sx > 0 ? 2 : 5, k = A.sx > 0 ? "L" : "R";
    ends(A.sl, P.sh, P.x); ends(A.fo, P.el, P.wr); ends(A.gv, P.x, P.ha);
    aim(b[o], REST["sh" + k], REST["el" + k], P.sh, P.el);
    aim(b[o + 1], REST["el" + k], REST["wr" + k], P.el, P.wr);
    aim(b[o + 2], REST["wr" + k], REST["ha" + k], P.wr, P.ha);
  });
  // piernas: muslo (cadera→rodilla), pierna (rodilla→tobillo), pie (zapatilla)
  u.legs.forEach((L) => {
    const o = L.sx > 0 ? 8 : 11, k = L.sx > 0 ? "L" : "R";
    ends(L.thS, P.hi, P.x); P.kn.copy(L.knee.position); P.an.copy(L.shoe.position);
    aim(b[o], REST["hi" + k], REST["kn" + k], P.hi, P.kn);
    aim(b[o + 1], REST["kn" + k], REST["an" + k], P.kn, P.an);
    L.shoe.updateMatrix(); b[o + 2].matrix.copy(L.shoe.matrix);
  });
  for (const x of b) x.matrixWorldNeedsUpdate = true;
}
function riders() {
  const r = R(), out = []; if (!r || !r.scene) return out;
  r.scene.traverse((o) => { if (o.userData && o.userData.T && o.userData.legs && o.userData.arms) out.push(o); });
  return out;
}
// La geometría básica nunca se oculta hasta disponer de una pose válida.
const basicOnly = new URLSearchParams(location.search).get("ciclista") === "0";
const failed = new WeakMap();
function showBasic(root, state) {
  if(state){state.sk.visible=false;for(const o of state.body)if(o)o.visible=true;}
  else {
    const u=root.userData;
    for(const o of [u.T,u.H,u.neck])if(o)o.visible=true;
    for(const L of u.legs||[])for(const o of [L.thS,L.thK,L.knee,L.c1,L.c2,L.sock,L.shoe])if(o)o.visible=true;
    for(const A of u.arms||[])for(const o of [A.sl,A.up,A.elb,A.fo,A.gv])if(o)o.visible=true;
  }
}
function frame() {
  requestAnimationFrame(frame);
  const r=R();if(!r||!r.scene)return;
  const park=(window.__S?.route?.name||"").trim()==="Social Ride Central Park (6 km)";
  for (const root of riders()) {
    let s=st.get(root);
    const pacer=park&&root.userData.parkPacer;
    const profile=pacer?root.userData.parkProfile:null;
    const model=profile?(bases[profile.gender]||base):(bases[gender]||base);
    const kit=profile?.kit||kitId,skin=profile?.skin||skinId;
    const force=park&&!basicOnly;
    if((!enabled&&!force)||basicOnly||!model||failed.get(root)===model){
      root.userData.rvPremiumReady=false;
      if(pacer&&!basicOnly){if(s)s.sk.visible=false;root.visible=false;}
      else showBasic(root,s);
      continue;
    }
    try {
      if(!s)s=setup(root,model,kit,skin);
      if(s.gk!==model.gk||s.kit!==kit||s.skin!==skin){s.sk.geometry=model.geo;s.sk.material=kitMaterial(kit,skin,model);s.gk=model.gk;s.kit=kit;s.skin=skin;}
      pose(root,s);
      if(!s.bones.every(b=>b.matrix.elements.every(Number.isFinite)))throw new Error("Pose inválida");
      s.sk.visible=true;
      for(const o of s.body)if(o)o.visible=false;
      root.userData.rvPremiumReady=true;
      root.userData.rvPremiumGender=model.gk;
    }catch(e){
      failed.set(root,model);root.userData.rvPremiumReady=false;
      if(pacer){if(s)s.sk.visible=false;root.visible=false;}else showBasic(root,s);
      console.warn("[ciclista] pose premium falló",e);
    }
  }
}
function addUI() {
  if (document.getElementById("chkCiclistaPro")) return;
  const anchor = document.getElementById("chkBiciPro") || document.getElementById("chkAds") || document.querySelector("#panel input[type=checkbox]");
  const host = anchor ? anchor.closest("label") || anchor.parentElement : null; if (!host) return;
  const lab = document.createElement("label"); lab.className = "rv-own"; lab.style.display = "block";
  lab.innerHTML = `<input type="checkbox" id="chkCiclistaPro"${enabled ? " checked" : ""}> 🚴 <span id="lblCiclistaPro"></span>
    <select id="selGenPro" style="margin-left:6px;background:#1a2230;color:inherit;border:1px solid #33415a;border-radius:6px;padding:2px 4px"></select>
    <select id="selKitPro" style="margin-left:6px;background:#1a2230;color:inherit;border:1px solid #33415a;border-radius:6px;padding:2px 4px"></select>
    <select id="selPielPro" style="margin-left:6px;background:#1a2230;color:inherit;border:1px solid #33415a;border-radius:6px;padding:2px 4px"></select>`;
  host.parentElement.insertBefore(lab, host.nextSibling);
  const upd = () => {
    const l = document.getElementById("lblCiclistaPro"); if (l) l.textContent = LBL[lang()];
    const sg = document.getElementById("selGenPro"); if (sg) sg.innerHTML = Object.keys(BODIES).map((k) => `<option value="${k}"${k === gender ? " selected" : ""}>${BODIES[k][lang()]}</option>`).join("");
    const sel = document.getElementById("selKitPro"); if (sel) { sel.title = LBLK[lang()]; sel.innerHTML = KITS.map((k) => `<option value="${k.id}"${k.id === kitId ? " selected" : ""}>${k[lang()]}</option>`).join(""); }
    const sp = document.getElementById("selPielPro"); if (sp) sp.innerHTML = SKINS.map((k) => `<option value="${k.id}"${k.id === skinId ? " selected" : ""}>${k[lang()]}</option>`).join("");
  };
  upd(); new MutationObserver(upd).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  document.getElementById("chkCiclistaPro").onchange = (e) => { enabled = e.target.checked; try { localStorage.setItem(LS, enabled ? "1" : "0"); } catch {} };
  document.getElementById("selGenPro").onchange = (e) => { gender = e.target.value; try { localStorage.setItem(LSG, gender); } catch {} if (bases[gender]) base = bases[gender]; else load(gender).catch((er) => console.warn("[ciclista]", er)); };
  document.getElementById("selKitPro").onchange = (e) => { kitId = e.target.value; try { localStorage.setItem(LSK, kitId); } catch {} };
  document.getElementById("selPielPro").onchange = (e) => { skinId = e.target.value; try { localStorage.setItem(LSS, skinId); } catch {} };
}
function start() {
  requestAnimationFrame(frame);
  setInterval(() => { try { addUI(); const park=(window.__S?.route?.name||'').trim()==='Social Ride Central Park (6 km)'; if (park) { for(const g of ['h','m']) if(!bases[g]&&!loadingG[g])load(g).catch(e=>console.warn('[ciclista]',e)); } else if (enabled && (!base || base.gk !== gender) && loadingG[gender] !== 'error') load(gender).catch(e=>console.warn('[ciclista]',e)); } catch (e) { console.warn("[ciclista]", e); } }, 1000);
}
window.__CIC = { get base() { return base; }, get gender() { return gender; }, get enabled() { return enabled && !basicOnly; }, get models(){return Object.keys(bases);}, setSkin: (v) => { if (SKINS.some((x) => x.id === v)) skinId = v; }, SKINS };
if (window.__R) start(); else addEventListener("rodillo-listo", start, { once: true });
