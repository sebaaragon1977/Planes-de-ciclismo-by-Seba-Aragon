/* RutaViva — ciclista realista (modelo hecho con Meshy) montado en la bici.
   Se le arma un esqueleto de 14 huesos por código (pelvis-torso, cabeza, brazos, piernas, pies) y en cada cuadro
   los huesos copian la pose del ciclista del motor (pedaleo, manos en el manubrio, de pie en las subidas).
   Los modelos de remera verde (dic 2026) traen sus articulaciones medidas del esqueleto de Meshy (BODIES.rig) y
   los pesos de piel de Meshy ya pasados a esos 14 huesos (atributos _RVJ/_RVW del GLB). Un modelo sin esos datos
   usa la tabla F/X y los pesos por zonas de abajo. Incluye equipos de colores (sin marcas ni logos reales). */
import * as THREE from "three";
import { GLTFLoader } from "./lib/loaders/GLTFLoader.js";

const LS = "rv_ciclista_pro", LSK = "rv_ciclista_kit", LSG = "rv_ciclista_genero";
// Teñido de equipos según los colores de la textura de cada modelo (tono en grados, s y l de 0 a 1, rg = rojo − verde).
// body = maillot (pasa al color principal), seam = costuras oscuras (solo en equipos "soft"), acc = franja/puños (color de acento).
// sleeves: las mangas (según los pesos) pasan al color de acento, como en los equipos del modelo anterior.
const TINT_VERDE = (ref) => ({ sleeves: true, body: { h: [172, 202], s: 0.2, l: [0.05, 0.34], ref }, seam: { h: [165, 215], s: 0.2, l: [0.02, 0.06] }, acc: { h: [-10, 14], s: 0.55, rg: 66, l: 0.45, ref: 0.72 } });
const TINT_AZUL = { body: { h: [200, 240], s: 0.12, l: [0.095, 0.32], ref: 0.18 }, seam: { h: [185, 255], s: 0, l: [0.025, 0.095] }, acc: { h: [8, 26], s: 0.8, rg: 95, l: 0, ref: 0.63 } };
// rig: articulaciones medidas del esqueleto de Meshy (F = fracción de la altura, X = metros a 1.78 m de alto)
const BODIES = {
  h: { file: "personas/ciclista.glb?v=3", es: "Hombre", en: "Man", pt: "Homem", tint: TINT_VERDE(0.188), shorts: [0.345, 0.6],
    rig: { F: { pelvis: 0.5391, chest: 0.7415, neck: 0.8281, head: 0.9347, shoulder: 0.7903, elbow: 0.6597, wrist: 0.5273, hand: 0.4577, hip: 0.5391, knee: 0.3073, ankle: 0.0664 },
           X: { shoulder: 0.1491, elbow: 0.2615, wrist: 0.3546, hand: 0.3824, hip: 0.0765, knee: 0.1315, ankle: 0.1669 } } },
  m: { file: "personas/ciclista-mujer.glb?v=3", es: "Mujer", en: "Woman", pt: "Mulher", tint: TINT_VERDE(0.167), shorts: [0.345, 0.585],
    rig: { F: { pelvis: 0.5273, chest: 0.7383, neck: 0.8281, head: 0.9255, shoulder: 0.7943, elbow: 0.661, wrist: 0.5312, hand: 0.4541, hip: 0.5195, knee: 0.3079, ankle: 0.0898 },
           X: { shoulder: 0.1514, elbow: 0.2387, wrist: 0.3337, hand: 0.3689, hip: 0.0904, knee: 0.1301, ankle: 0.1738 } } },
};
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
  { id: "original", es: "Verde petróleo y salmón", en: "Petrol green and salmon", pt: "Verde-petróleo e salmão" },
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
  const cfg = BODIES[gk], rig = cfg.rig && geo.attributes._rvj && geo.attributes._rvw ? cfg.rig : null;
  if (!rig && gk !== "h") armsDown(geo);
  if(!rig)geo.computeVertexNormals();
  const img = mesh.material.map && mesh.material.map.image;
  const original = rig ? meshyWeights(geo) : skinWeights(geo, skinSampler(img, mesh.material.map));
  const Fm = rig ? rig.F : F, Xm = rig ? rig.X : X, rest = restJoints(Fm, Xm);
  if(rig){
    // Los centros de muñecas y tobillos están fuera del plano medio del GLB.
    const m=gk==="m";
    for(const side of ["L","R"]){
      const sign=side==="L"?1:-1;
      rest["wr"+side].set(sign*(m ? .314:.354),m ? .925:.939,m ? .059:.044);
      rest["ha"+side].copy(rest["wr"+side]).add(new THREE.Vector3(sign*.012,-.10,.017));
      rest["an"+side].set(sign*(m ? .164:.17),.086,m?-.042:-.067);
    }
    // Flexión progresiva de los dedos sobre las manetas, sin alterar el antebrazo.
    const p=geo.attributes.position;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i),start=m ? .816:.836;
      if(Math.abs(x)<.28||y>=start)continue;
      const d=start-y,a=Math.min(1.68,d*24);
      p.setXYZ(i,x,start-Math.sin(a)/24-(d-a/24)*Math.cos(a),z-(1-Math.cos(a))/24-(d-a/24)*Math.sin(a));
    }
    geo.computeVertexNormals();
  }
  const b = { geo: rig ? original : refinedBody(original, gk), original, mat: mesh.material, img, mats: {}, gk, F: Fm, rest, bone: boneRest(rest), tint: cfg.tint || TINT_AZUL, shorts: cfg.shorts || [0.33, 0.585] };
  bases[gk] = b; if (gk === gender) base = b;
  loadingG[gk] = false;
}
// Pesos de Meshy ya traducidos a los 14 huesos (atributos _RVJ índices, _RVW pesos normalizados) → skinIndex/skinWeight
function meshyWeights(geo) {
  const J = geo.attributes._rvj, W = geo.attributes._rvw, n = J.count, idx = new Uint16Array(n * 4), wt = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let k = 0; k < 4; k++) { const j = J.getComponent(i, k), w = W.getComponent(i, k); idx[i * 4 + k] = j < 14 ? j : 0; wt[i * 4 + k] = j < 14 ? w : 0; s += wt[i * 4 + k]; }
    if (s > 0) for (let k = 0; k < 4; k++) wt[i * 4 + k] /= s; else { idx[i * 4] = 0; wt[i * 4] = 1; }
  }
  geo.deleteAttribute("_rvj"); geo.deleteAttribute("_rvw");
  geo.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(idx, 4));
  geo.setAttribute("skinWeight", new THREE.Float32BufferAttribute(wt, 4));
  return geo;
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
// Cada modelo tiene sus propias articulaciones en reposo (model.rest); F/X de arriba es la tabla por defecto.
function restJoints(Fm = F, Xm = X) {
  const J = (name, sx = 0) => new THREE.Vector3(sx * (Xm[name] || 0), Fm[name] * HEIGHT, 0);
  const r = { torso: J("pelvis"), head: J("head") };
  for (const [k, sx] of [["L", 1], ["R", -1]]) {
    r["sh" + k] = J("shoulder", sx); r["el" + k] = J("elbow", sx); r["wr" + k] = J("wrist", sx); r["ha" + k] = J("hand", sx);
    r["hi" + k] = J("hip", sx); r["kn" + k] = J("knee", sx); r["an" + k] = J("ankle", sx);
  }
  return r;
}
const boneRest = (R) => [R.torso, R.head, R.shL, R.elL, R.wrL, R.shR, R.elR, R.wrR, R.hiL, R.knL, R.anL, R.hiR, R.knR, R.anR];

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
// maxX: deja afuera lo que está más lejos del centro (en los modelos en pose "A" las manos quedan a la altura del culotte).
function bandMask(w, h, lo, hi, model = base, maxX = 0.26) {
  const key = "band" + lo + "_" + hi + "_" + maxX; model.masks = model.masks || {}; const mc = model.masks[key]; if (mc && mc.w === w) return mc.d;
  const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); g.fillStyle = "#000"; g.strokeStyle = "#000";
  const geo = model.geo, pos = geo.attributes.position, uv = geo.attributes.uv, ix = geo.index ? geo.index.array : null, flip = model.mat.map && model.mat.map.flipY;
  if (uv && ix) for (let k = 0; k < ix.length; k += 3) {
    let inside = true; for (let q = 0; q < 3; q++) { const y = pos.getY(ix[k + q]) / HEIGHT; if (y < lo || y > hi || Math.abs(pos.getX(ix[k + q])) > maxX) { inside = false; break; } }
    if (!inside) continue;
    g.beginPath();
    for (let q = 0; q < 3; q++) { const u = uv.getX(ix[k + q]) * w, v = (flip ? 1 - uv.getY(ix[k + q]) : uv.getY(ix[k + q])) * h; q ? g.lineTo(u, v) : g.moveTo(u, v); }
    g.closePath(); g.fill(); g.lineWidth = 2; g.stroke();
  }
  model.masks[key] = { w, d: g.getImageData(0, 0, w, h).data }; return model.masks[key].d;
}
// Mangas: triángulos cuyo hueso principal es brazo o antebrazo (solo en modelos con pesos de Meshy).
// Con la tabla vieja las mangas eran naranjas en la textura y ya pasaban al color de acento.
function sleeveMask(w, h, model = base) {
  const mc = model.sleeve; if (mc && mc.w === w) return mc.d;
  const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); g.fillStyle = "#000"; g.strokeStyle = "#000";
  const geo = model.geo, uv = geo.attributes.uv, si = geo.attributes.skinIndex, ix = geo.index ? geo.index.array : null, flip = model.mat.map && model.mat.map.flipY;
  const arm = (v) => { const j = si.getX(v); return j === 2 || j === 3 || j === 5 || j === 6; };
  if (uv && si && ix) for (let k = 0; k < ix.length; k += 3) {
    if (!arm(ix[k]) || !arm(ix[k + 1]) || !arm(ix[k + 2])) continue;
    g.beginPath();
    for (let q = 0; q < 3; q++) { const u = uv.getX(ix[k + q]) * w, v = (flip ? 1 - uv.getY(ix[k + q]) : uv.getY(ix[k + q])) * h; q ? g.lineTo(u, v) : g.moveTo(u, v); }
    g.closePath(); g.fill(); g.lineWidth = 2; g.stroke();
  }
  model.sleeve = { w, d: g.getImageData(0, 0, w, h).data }; return model.sleeve.d;
}
function lowerBodyMask(w, h, model = base) {
  const maskCache = model.mask; if (maskCache && maskCache.w === w) return maskCache.d;
  const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); g.fillStyle = "#000";
  const geo = model.geo, pos = geo.attributes.position, uv = geo.attributes.uv, ix = geo.index ? geo.index.array : null, flip = model.mat.map && model.mat.map.flipY;
  const hipF = (model.F || F).hip;
  if (uv && ix) for (let k = 0; k < ix.length; k += 3) {
    let low = true; for (let q = 0; q < 3; q++) if (pos.getY(ix[k + q]) / HEIGHT > hipF - 0.01) { low = false; break; }
    if (!low) continue;
    g.beginPath();
    for (let q = 0; q < 3; q++) { const u = uv.getX(ix[k + q]) * w, v = (flip ? 1 - uv.getY(ix[k + q]) : uv.getY(ix[k + q])) * h; q ? g.lineTo(u, v) : g.moveTo(u, v); }
    g.closePath(); g.fill(); g.lineWidth = 2; g.stroke();
  }
  model.mask = { w, d: g.getImageData(0, 0, w, h).data }; return model.mask.d;
}
// Logo en el pecho (front) o la espalda. La textura es un atlas de muchas islas chicas, así que se "proyecta":
// por cada triángulo del torso que mira hacia adelante (o atrás) se calcula dónde cae el logo en sus 3 vértices
// (proyección plana sobre el pecho) y se pinta ese pedazo del logo en el triángulo de la textura.
function paintLogo(g, w, h, img, front, model = base) {
  const geo = model.geo, pos = geo.attributes.position, uv = geo.attributes.uv, ix = geo.index ? geo.index.array : null; if (!uv || !ix) return;
  const flip = model.mat.map && model.mat.map.flipY, shF = (model.F || F).shoulder;
  // pecho: 7 % de la altura debajo del hombro; espalda: 8,5 % (con la tabla por defecto da 0.735 y 0.72, como antes)
  const size = front ? 0.15 : 0.19, cy = (shF - (front ? 0.07 : 0.085)) * HEIGHT, sx = front ? 1 : -1;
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
// Material por equipo: recolorea la textura del modelo (maillot → color principal, franja/puños → acento).
// Qué colores son maillot y acento lo dice model.tint (cada modelo tiene los suyos).
function kitMaterial(id, skin = skinId, model = base) {
  const key = id + "|" + skin;
  if (model.mats[key]) return model.mats[key];
  const k = KITS.find((x) => x.id === id) || KITS[0], sk = SKINS.find((x) => x.id === skin) || SKINS[0];
  if ((!k.body && !sk.rgb) || !model.img) return (model.mats[key] = model.mat);
  const img = model.img, w = img.width, h = img.height, c = document.createElement("canvas"); c.width = w; c.height = h;
  const g = c.getContext("2d"); g.drawImage(img, 0, 0); const d = g.getImageData(0, 0, w, h), p = d.data;
  const T = model.tint || TINT_AZUL, sh = model.shorts || [0.33, 0.585];
  const legMask = lowerBodyMask(w, h, model), shortsMask = k.shorts ? bandMask(w, h, sh[0], sh[1], model) : null;
  const armMask = T.sleeves && k.body ? sleeveMask(w, h, model) : null;
  const inHue = (hue, r) => r[0] < 0 ? hue <= r[1] || hue >= 360 + r[0] : hue > r[0] && hue < r[1];
  let hue = 0, s = 0, l = 0;
  const hsl = (i) => {
    const r = p[i] / 255, gg = p[i + 1] / 255, b = p[i + 2] / 255, mx = Math.max(r, gg, b), mn = Math.min(r, gg, b);
    l = (mx + mn) / 2; s = mx === mn ? 0 : (mx - mn) / (1 - Math.abs(2 * l - 1) || 1e-6); hue = 0;
    if (mx !== mn) { if (mx === r) hue = ((gg - b) / (mx - mn)) % 6; else if (mx === gg) hue = (b - r) / (mx - mn) + 2; else hue = (r - gg) / (mx - mn) + 4; hue *= 60; if (hue < 0) hue += 360; }
  };
  const isAcc = (i) => inHue(hue, T.acc.h) && s > T.acc.s && p[i] - p[i + 1] > T.acc.rg && l >= T.acc.l;   // franja/puños (no la piel)
  const isSkin = (i) => { const r = p[i], gg = p[i + 1], b = p[i + 2]; return r > 60 && r > gg && gg > b && r - b > 0.18 * r && r - gg < 0.34 * r && r - gg > 0.06 * r; };
  let skinL = 0.62;
  if (sk.rgb) { let sum = 0, n = 0; for (let i = 0; i < p.length; i += 16) { hsl(i); if (isSkin(i) && !isAcc(i)) { sum += l; n++; } } if (n) skinL = sum / n; }
  for (let i = 0; i < p.length; i += 4) {
    hsl(i); const acc = isAcc(i);
    if (sk.rgb && !acc && isSkin(i)) { // piel: tono nuevo con el mismo sombreado
      const m = Math.min(1.45, Math.max(0.3, l / skinL));
      p[i] = Math.min(255, sk.rgb[0] * m); p[i + 1] = Math.min(255, sk.rgb[1] * m); p[i + 2] = Math.min(255, sk.rgb[2] * m); continue;
    }
    if (!k.body) continue;
    if (shortsMask && shortsMask[i + 3] > 0) { // culotte negro → color de la calza, conservando el sombreado
      const mx = Math.max(p[i], p[i + 1], p[i + 2]), mn = Math.min(p[i], p[i + 1], p[i + 2]), sat = mx ? (mx - mn) / mx : 0;
      if (l < 0.3 && mx - mn < 48 + (sat < 0.45 ? 30 : 0)) { const m = 0.78 + Math.min(1, Math.max(0, (l - 0.02) / 0.16)) * 0.24; p[i] = Math.min(255, k.shorts[0] * m); p[i + 1] = Math.min(255, k.shorts[1] * m); p[i + 2] = Math.min(255, k.shorts[2] * m); continue; }
    }
    if (legMask[i + 3] > 0) continue; // piernas: no se tiñen
    let tgt = null, lum = 0;
    if (inHue(hue, T.body.h) && s > T.body.s && l > T.body.l[0] && l < T.body.l[1]) { tgt = armMask && armMask[i + 3] > 0 ? k.acc : k.body; lum = l / T.body.ref; }   // maillot (mangas al acento; el culotte negro queda)
    else if (k.soft && inHue(hue, T.seam.h) && s >= T.seam.s && l >= T.seam.l[0] && l <= T.seam.l[1] && p[i + 2] > p[i]) { tgt = k.body; lum = 0.7; }   // costuras muy oscuras: en colores claros también se tiñen
    else if (acc) { tgt = k.acc; lum = l / T.acc.ref; }   // franja y puños
    if (tgt) { const m = k.soft ? Math.min(1.18, Math.max(0.62, 0.8 + 0.35 * (lum - 1))) : Math.min(1.25, Math.max(0.35, lum)); p[i] = Math.min(255, tgt[0] * m); p[i + 1] = Math.min(255, tgt[1] * m); p[i + 2] = Math.min(255, tgt[2] * m); }
  }
  g.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(c); t.flipY = model.mat.map.flipY; t.colorSpace = model.mat.map.colorSpace; t.anisotropy = 4;
  if (k.logo) { const li = new Image(); li.onload = () => { try { paintLogo(g, w, h, li, true, model); paintLogo(g, w, h, li, false, model); t.needsUpdate = true; } catch (e) { console.warn("[ciclista] logo", e); } }; li.src = k.logo + "?v=1"; }
  const m = model.mat.clone(); m.map = t; return (model.mats[key] = m);
}

// ── Montar sobre cada ciclista del motor ──
const st = new WeakMap(), V = () => new THREE.Vector3();
const tmp = { a: V(), b: V(), d0: V(), d1: V(), q: new THREE.Quaternion(), m: new THREE.Matrix4(), one: new THREE.Vector3(1, 1, 1) };
function ends(mesh, out0, out1) { // extremos de un tubo ubicado con rs(): posición = medio, eje Y = dirección, escala Y = largo
  const up = tmp.a.set(0, 1, 0).applyQuaternion(mesh.quaternion).multiplyScalar(mesh.scale.y / 2);
  out0.copy(mesh.position).sub(up); out1.copy(mesh.position).add(up);
}
function setup(root, model = base, kit = kitId, skin = skinId) {
  const u = root.userData;
  const bones = (model.bone || boneRest(restJoints())).map((p) => { const b = new THREE.Bone(); b.position.copy(p); return b; });
  const sk = new THREE.SkinnedMesh(model.geo, kitMaterial(kit, skin, model)); sk.name = "rv-ciclista-pro"; sk.castShadow = true; sk.frustumCulled = false;
  bones.forEach((b) => sk.add(b)); sk.updateMatrixWorld(true);
  sk.bind(new THREE.Skeleton(bones));
  bones.forEach((b) => (b.matrixAutoUpdate = false));
  root.add(sk);
  // partes del cuerpo del motor que se esconden (no la bici)
  const body = [u.T, u.H, u.neck];
  for (const L of u.legs) body.push(L.thS, L.thK, L.knee, L.c1, L.c2, L.sock, L.shoe);
  for (const A of u.arms) body.push(A.sl, A.up, A.elb, A.fo, A.gv);
  const s = { sk, bones, body, kit, skin, gk: model.gk, rest: model.rest || restJoints() };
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
  const u = root.userData, b = s.bones, REST = s.rest;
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
    if(REST.wrL.z){
      P.wr.copy(P.ha).addScaledVector(tmp.b.subVectors(P.el,P.ha).normalize(),.122);
      P.wr.y-=.013;
      P.ha.copy(P.wr).add(tmp.b.set(A.sx*.005,-.031,.1));
    }
    aim(b[o + 2], REST["wr" + k], REST["ha" + k], P.wr, P.ha);
  });
  // piernas: muslo (cadera→rodilla), pierna (rodilla→tobillo), pie (zapatilla)
  u.legs.forEach((L) => {
    const o = L.sx > 0 ? 8 : 11, k = L.sx > 0 ? "L" : "R";
    ends(L.thS, P.hi, P.x); P.kn.copy(L.knee.position); P.an.copy(L.shoe.position);
    aim(b[o], REST["hi" + k], REST["kn" + k], P.hi, P.kn);
    aim(b[o + 1], REST["kn" + k], REST["an" + k], P.kn, P.an);
    L.shoe.updateMatrix(); b[o + 2].matrix.copy(L.shoe.matrix);
    if(REST.anL.z){
      tmp.q.setFromAxisAngle(tmp.a.set(0,1,0),-L.sx*(s.gk==="m" ? .074:.18));
      b[o+2].matrix.compose(P.an,tmp.q.premultiply(L.shoe.quaternion),tmp.one);
    }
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
  if(!window.__R?.rvSyncPose)requestAnimationFrame(frame);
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
      // otro cuerpo = otras articulaciones en reposo: se rearma el esqueleto; otro equipo o piel: solo cambia el material
      if(s.gk!==model.gk){root.remove(s.sk);s.sk.skeleton.dispose();st.delete(root);s=setup(root,model,kit,skin);}
      else if(s.kit!==kit||s.skin!==skin){s.sk.material=kitMaterial(kit,skin,model);s.kit=kit;s.skin=skin;}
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
  if(window.__R?.rvSyncPose)window.__R.rvPose=frame;
  else requestAnimationFrame(frame);
  setInterval(() => { try { addUI(); const park=(window.__S?.route?.name||'').trim()==='Social Ride Central Park (6 km)'; if (park) { for(const g of ['h','m']) if(!bases[g]&&!loadingG[g])load(g).catch(e=>console.warn('[ciclista]',e)); } else if (enabled && (!base || base.gk !== gender) && loadingG[gender] !== 'error') load(gender).catch(e=>console.warn('[ciclista]',e)); } catch (e) { console.warn("[ciclista]", e); } }, 1000);
}
window.__CIC = { get base() { return base; }, get gender() { return gender; }, get enabled() { return enabled && !basicOnly; }, get models(){return Object.keys(bases);}, setSkin: (v) => { if (SKINS.some((x) => x.id === v)) skinId = v; }, SKINS };
if (window.__R) start(); else addEventListener("rodillo-listo", start, { once: true });
