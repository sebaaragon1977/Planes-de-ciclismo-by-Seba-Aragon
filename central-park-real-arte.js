/* Real Central Park Social — arte del parque sobre el trazado GPS real.
 * Los lugares van en sus coordenadas reales (aprox. ±20 m); los modelos son recreaciones
 * artísticas, no reconstrucciones exactas. Los lagos de respaldo solo aparecen si no
 * llegan los polígonos de NYC Open Data (central-park-real.js).
 * Reemplaza los pinos genéricos por arboleda de hoja caduca con colores de otoño,
 * suma faroles, bancos, carteles y monumentos. Pensado para instancias y bajo costo. */
import * as THREE from "three";

const NAME = "Real Central Park Social";
const R = () => window.__R, S = () => window.__S;
const mobile = /iPhone|iPod|Android.+Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 0 && Math.min(screen.width, screen.height) < 600);
const lang = () => (["es", "en", "pt"].includes(document.documentElement.lang) ? document.documentElement.lang : "es");
const rng = (n) => { let x = n >>> 0; return () => ((x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296); };
const GRID = 29 * Math.PI / 180; // la grilla de Manhattan está girada 29° respecto del norte
const UP = [Math.sin(GRID), -Math.cos(GRID)]; // "uptown" en coordenadas x (este), z (sur)
const ACROSS = [-UP[1], UP[0]];

// Lugares reales del parque (lat, lon)
const PLACES = {
  bethesda: [40.77406, -73.97083], bow: [40.77566, -73.97193], strawberry: [40.77562, -73.97503],
  mallS: [40.77085, -73.97368], mallN: [40.77335, -73.97163], belvedere: [40.77933, -73.96916],
  needle: [40.77965, -73.96542], gapstow: [40.76665, -73.97368],
};
// Espejos de agua de respaldo: centro, semiejes (m) a lo largo y a lo ancho de la grilla
const WATERS = [
  { n: "reservoir", c: [40.78573, -73.96207], a: 400, b: 255 },
  { n: "lake", c: [40.77610, -73.97150], a: 150, b: 75 },
  { n: "turtle", c: [40.77955, -73.96905], a: 60, b: 25 },
  { n: "meer", c: [40.79665, -73.95190], a: 150, b: 70 },
  { n: "pond", c: [40.76650, -73.97430], a: 90, b: 38 },
];
const LABELS = {
  es: { bethesda: "Bethesda Terrace", bow: "Bow Bridge", strawberry: "Strawberry Fields", mall: "The Mall", belvedere: "Belvedere Castle", needle: "Cleopatra's Needle", reservoir: "Jacqueline Kennedy Onassis Reservoir", gapstow: "Gapstow Bridge", meer: "Harlem Meer" },
};

let cur = null;

function canvasTex(w, h, draw, repeat = false) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = Math.min(8, R().renderer.capabilities.getMaxAnisotropy() || 1);
  return t;
}
function stoneTex() {
  return canvasTex(256, 256, (g, w, h) => {
    const r = rng(41); g.fillStyle = "#a99f8c"; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 32) for (let x = (y / 32) % 2 ? -24 : 0; x < w; x += 48) {
      const v = 150 + Math.floor(r() * 40); g.fillStyle = `rgb(${v},${v - 8},${v - 22})`; g.fillRect(x + 2, y + 2, 44, 28);
      for (let k = 0; k < 40; k++) { g.fillStyle = r() < .5 ? "#ffffff14" : "#2a241c18"; g.fillRect(x + 2 + r() * 44, y + 2 + r() * 28, 2, 2); }
    }
  }, true);
}
function signTex(text) {
  return canvasTex(512, 128, (g, w, h) => {
    g.fillStyle = "#1f4a32"; g.fillRect(0, 0, w, h); g.strokeStyle = "#e9e3cf"; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = "#f3efe2"; let size = 54; g.font = `700 ${size}px Georgia, serif`;
    while (g.measureText(text).width > w - 50 && size > 22) { size -= 2; g.font = `700 ${size}px Georgia, serif`; }
    g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, w / 2, h / 2 + 2);
  });
}
function imagineTex() {
  return canvasTex(512, 512, (g, w, h) => {
    const c = w / 2; g.fillStyle = "#d9d5cb"; g.beginPath(); g.arc(c, c, c, 0, Math.PI * 2); g.fill();
    for (let k = 0; k < 24; k++) { g.fillStyle = k % 2 ? "#2b2b2b" : "#ece9e1"; g.beginPath(); g.moveTo(c, c); g.arc(c, c, c * .96, k / 24 * Math.PI * 2, (k + 1) / 24 * Math.PI * 2); g.fill(); }
    g.fillStyle = "#ece9e1"; g.beginPath(); g.arc(c, c, c * .42, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#222"; g.font = "700 64px Georgia, serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("IMAGINE", c, c);
  });
}

function setup(rt, w) {
  const group = new THREE.Group(); group.name = "rv-real-central-park-art"; group.userData.rvKeep = true; w.add(group);
  const halfW = (R().roadWidth || 7) / 2;
  const lat0 = rt.lat[0], lon0 = rt.lon[0], x0 = rt.x[0], z0 = rt.z[0], midLat = (Math.min(...rt.lat) + Math.max(...rt.lat)) / 2;
  const project = (lat, lon) => [(lon - lon0) * 111194.9266 * Math.cos(midLat * Math.PI / 180) + x0, -(lat - lat0) * 111194.9266 + z0];
  const soil = (x, z) => { const a = window.__SUELO?.at?.(x, z); if (Number.isFinite(a)) return a; return Number(S().heightFn?.(x, z)) || 0; };
  // Distancia a la ruta con grilla espacial
  const cell = 40, grid = new Map(), key = (a, b) => a + "," + b;
  for (let i = 0; i < rt.n - 1; i++) { const a = Math.floor(rt.x[i] / cell), b = Math.floor(rt.z[i] / cell); const k = key(a, b); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i); }
  const dist = (x, z) => {
    const a = Math.floor(x / cell), b = Math.floor(z / cell); let best = 1e12;
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (const k of grid.get(key(a + i, b + j)) || []) {
      const dx = rt.x[k + 1] - rt.x[k], dz = rt.z[k + 1] - rt.z[k], t = Math.max(0, Math.min(1, ((x - rt.x[k]) * dx + (z - rt.z[k]) * dz) / (dx * dx + dz * dz || 1)));
      best = Math.min(best, (x - rt.x[k] - t * dx) ** 2 + (z - rt.z[k] - t * dz) ** 2);
    }
    return Math.sqrt(best);
  };
  const tangent = (i) => { const a = Math.max(0, i - 2), b = Math.min(rt.n - 1, i + 2), dx = rt.x[b] - rt.x[a], dz = rt.z[b] - rt.z[a], l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l]; };
  const st = { rt, w, group, halfW, project, soil, dist, tangent, mats: [], geos: [], texs: [], anim: [], hidden: [], waters: [], closed: false, built: false, fallbackWater: false };
  const mat = (o) => { const m = new THREE.MeshStandardMaterial(o); st.mats.push(m); return m; };
  const geo = (g) => { st.geos.push(g); return g; };
  st.mat = mat; st.geo = geo;
  // Cielo y luz de día: lo hace mejoras3d (hora fija 14:30 con "hora actual").
  try { window.__M3D?.updateSun?.(); } catch {}
  // Los árboles genéricos (pinos) no corresponden al parque: se esconden y los reemplaza la arboleda propia.
  try { dispatchEvent(new Event("rv-arz")); } catch {}
  w.traverse((o) => { if (o.isInstancedMesh && (o.userData.rvTree || o.userData.rvTrunk) && o.visible) { o.visible = false; st.hidden.push(o); } });
  return st;
}

// Select textured trees near and ahead of the rider while respecting each mesh capacity.
function selectParkTrees(points, cam, front, radius, limit, capacities) {
  const candidates = [], maxSq = radius * radius;
  for (const a of points) {
    const dx=a.x-cam.x, dz=a.z-cam.z, fx=a.x-front.x, fz=a.z-front.z;
    const score=Math.min(dx*dx+dz*dz,(fx*fx+fz*fz)*.49);
    if(score<maxSq) candidates.push([score,a]);
  }
  candidates.sort((a,b)=>a[0]-b[0]);
  const used=capacities.map(()=>0), result=[];
  for (const [,a] of candidates) {
    const k=a.kind%capacities.length;
    if(used[k]>=capacities[k]) continue;
    used[k]++; result.push(a); if(result.length>=limit)break;
  }
  return result;
}

// Soft, baked canopy shade. Approximate a single afternoon light direction
// using nearby crowns, keeping both sides of the lap seam identical.
function canopyLight(rt, positions, trees) {
  const n=rt.n-1, shade=new Float32Array(n*2);
  const reach=Math.min(Math.floor((n-1)/2),Math.ceil(40*n/rt.total));
  for(const tree of trees){
    const cx=tree.x+.78*tree.h, cz=tree.z-.36*tree.h, radius=tree.rad*1.6;
    for(let offset=-reach;offset<=reach;offset++){
      const j=(tree.k+offset+n)%n;
      for(let side=0;side<2;side++){
        const id=j*2+side, dx=positions.getX(id)-cx, dz=positions.getZ(id)-cz;
        const f=1-(dx*dx+dz*dz)/(radius*radius);
        if(f>0)shade[id]=Math.max(shade[id],f*f*(3-2*f));
      }
    }
  }
  const rgb=new Float32Array(rt.n*6);
  for(let i=0;i<rt.n*2;i++){
    const a=shade[i%(2*n)];
    rgb.set([1-.29*a,1-.245*a,1-.18*a],3*i);
  }
  return rgb;
}
function shadeParkRoad(st,trees){
  const road=st.w.children.find(o=>o.isMesh && o.geometry?.attributes.position?.count===2*st.rt.n && o.material?.userData?.rvRoadTheme);
  if(!road || road.geometry.attributes.color)return;
  const geo=road.geometry, mat=road.material, previous=mat.vertexColors;
  const attr=new THREE.BufferAttribute(canopyLight(st.rt,geo.attributes.position,trees),3);
  geo.setAttribute("color",attr);mat.vertexColors=true;mat.needsUpdate=true;
  st.restoreShade=()=>{
    if(geo.attributes.color===attr)geo.deleteAttribute("color");
    mat.vertexColors=previous;mat.needsUpdate=true;
  };
}
function addTrees(st) {
  const { rt, halfW, soil, dist, tangent, group } = st, r = rng(1857);
  const trunks = [], crowns = [[], [], [], []], points = [], waterNear = (x, z) => st.waters.some((e) => e.inside(x, z, 10));
  const landmarks = Object.values(st.places);
  const busy = (x, z) => landmarks.some((p) => Math.hypot(x - p[0], z - p[1]) < 28) || waterNear(x, z);
  const step = mobile ? 7 : 5, rows = mobile ? 4 : 6;
  for (let k = 0; k < rt.n; k += step) {
    const [tx, tz] = tangent(k);
    for (const side of [-1, 1]) for (let j = 0; j < rows; j++) {
      const off = halfW + 6 + j * 13 + r() * 9, x = rt.x[k] - tz * off * side + (r() - .5) * 6, z = rt.z[k] + tx * off * side + (r() - .5) * 6;
      if (dist(x, z) < halfW + 5 || busy(x, z)) continue;
      const y = soil(x, z), h = 9 + r() * 10, rad = 3 + r() * 3, kind = Math.floor(r() * 4);
      points.push({ x, y, z, h, k, rad, ti: trunks.length, ci: crowns[kind].length, kind });
      trunks.push([x, y + h * .3, z, .28, h * .6, .28]);
      const angle=(k*2.39996+j*1.73+side), spread=.46+.16*Math.sin(angle*3);
      crowns[kind].push([x,y+h*.72,z,rad,h*.4,rad*(.92+.14*Math.cos(angle))],
        [x+rad*spread*Math.cos(angle),y+h*(.59+.06*Math.sin(angle)),z+rad*spread*Math.sin(angle),rad*.73,h*.28,rad*.68]);
    }
  }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3();
  const inst = (g, m, list) => { if (!list.length) return null; const im = new THREE.InstancedMesh(g, m, list.length); list.forEach((a, i) => { p.set(a[0], a[1], a[2]); sc.set(a[3], a[4], a[5]); q.identity(); m4.compose(p, q, sc); im.setMatrixAt(i, m4); }); im.instanceMatrix.needsUpdate = true; group.add(im); return im; };
  const bark = st.mat({ color: 0x5b4636, roughness: .95 });
  const trunkMesh = inst(st.geo(new THREE.CylinderGeometry(.7, 1, 1, 7)), bark, trunks);
  const crownGeo = st.geo(new THREE.IcosahedronGeometry(1, 1));
  // Radial normals keep duplicated vertices smooth. Darker undersides suggest
  // ambient occlusion without a per-frame shadow pass.
  const pos=crownGeo.attributes.position, normal=crownGeo.attributes.normal;
  const tint=new Float32Array(pos.count*3), v=new THREE.Vector3();
  for(let i=0;i<pos.count;i++){
    v.fromBufferAttribute(pos,i).normalize();
    const noise=Math.sin(v.x*5.1+v.y*3.7)*Math.cos(v.z*4.3);
    const scale=1+.16*noise, light=.72+.24*v.y+.06*noise;
    pos.setXYZ(i,v.x*scale,v.y*scale,v.z*scale);
    normal.setXYZ(i,v.x,v.y,v.z);
    tint.set([light,light+.025,light+.045],3*i);
  }
  crownGeo.setAttribute("color",new THREE.BufferAttribute(tint,3));
  const colors = [0xc59b46,0x858c45,0xb96430,0x617d3c];
  const crownMeshes = crowns.map((list,j)=>{
    const mesh=inst(crownGeo,st.mat({color:colors[j],roughness:.95,vertexColors:true}),list);
    if(mesh){
      const variation=rng(830+j), c=new THREE.Color();
      for(let i=0;i<list.length;i+=2){
        c.setRGB(.8+.2*variation(),.82+.18*variation(),.78+.22*variation());
        mesh.setColorAt(i,c);if(i+1<list.length)mesh.setColorAt(i+1,c);
      }
      if(mesh.instanceColor) mesh.instanceColor.needsUpdate=true;
    }
    return mesh;
  });
  st.trees = points.length;
  st.shadeTrees=points;
  // Cerca de la cámara: árboles texturados de la biblioteca de RutaViva (ez-tree, CC0)
  const hd = [], zero = new THREE.Matrix4().makeScale(0, 0, 0); let near = [], last = -1e9, lastD = -1e9, lastScenic = null;
  const restore = (mesh, list, i) => { if (!mesh) return; const a = list[i]; p.set(a[0], a[1], a[2]); sc.set(a[3], a[4], a[5]); q.identity(); m4.compose(p, q, sc); mesh.setMatrixAt(i, m4); };
  Promise.resolve().then(() => window.__AR?.load()).then((lib) => {
    if (!lib || st.closed) return;
    const keys = ["roble", "fresno", "alamo"].filter((k) => lib[k]); if (!keys.length) return;
    const N = mobile ? 40 : 90;
    keys.forEach((k, i) => {
      const v = lib[k], leaf = v.leafMat.clone(); leaf.color.setHex([0xe8b45a, 0xb5b267, 0xd98a44][i % 3]); st.mats.push(leaf);
      const b = new THREE.InstancedMesh(v.bark, v.barkMat, N), l = new THREE.InstancedMesh(v.leaves, leaf, N);
      b.count = l.count = 0; b.frustumCulled = l.frustumCulled = false; b.castShadow = l.castShadow = !mobile; group.add(b, l); hd.push({ b, l, v, N });
    });
  }).catch((e) => console.warn("[park art] trees", e));
  const up = new THREE.Vector3(0, 1, 0);
  st.refreshTrees = (t) => {
    const raw=Number(S().d)||0,d=((raw%rt.total)+rt.total)%rt.total,scenic=!!window.__rvVRScenic;
    const delta=Math.abs(d-lastD),loopDelta=Math.min(delta,Math.abs(rt.total-delta));
    if(!hd.length||(scenic===lastScenic&&t-last<(scenic?1.2:.7)&&loopDelta<25))return;
    last=t;lastD=d;lastScenic=scenic;
    // Scenic VR keeps textured foliage but avoids dynamic tree shadow passes.
    for (const g of hd) g.b.castShadow = g.l.castShadow = !mobile && !scenic;
    for (const a of near) { restore(trunkMesh, trunks, a.ti); restore(crownMeshes[a.kind], crowns[a.kind], a.ci); restore(crownMeshes[a.kind], crowns[a.kind], a.ci + 1); }
    const cam=R().Me(d),front=R().Me((d+70)%rt.total),radius=scenic?85:mobile?115:140,lim=scenic?36:mobile?90:180;
    near=selectParkTrees(points,cam,front,radius,lim,hd.map(g=>g.N));
    for (const g of hd) g.b.count = g.l.count = 0;
    for (const a of near) {
      const g = hd[a.kind % hd.length], i = g.b.count; if (i >= g.N) continue;
      p.set(a.x, a.y - .02, a.z); sc.setScalar(a.h / g.v.h); q.setFromAxisAngle(up, a.x * .31); m4.compose(p, q, sc);
      g.b.setMatrixAt(i, m4); g.l.setMatrixAt(i, m4); g.b.count = g.l.count = i + 1;
      trunkMesh.setMatrixAt(a.ti, zero); crownMeshes[a.kind].setMatrixAt(a.ci, zero); crownMeshes[a.kind].setMatrixAt(a.ci + 1, zero);
    }
    trunkMesh.instanceMatrix.needsUpdate = true; for (const m of crownMeshes) if (m) m.instanceMatrix.needsUpdate = true;
    for (const g of hd) g.b.instanceMatrix.needsUpdate = g.l.instanceMatrix.needsUpdate = true;
    st.hdTrees = hd.reduce((sum,g)=>sum+g.b.count,0);
  };
}

function addFurniture(st) {
  const { rt, halfW, soil, tangent, group } = st;
  const iron = st.mat({ color: 0x1f2e26, roughness: .55, metalness: .6 });
  const glass = st.mat({ color: 0xfff2d0, emissive: 0xffd58a, emissiveIntensity: .55, roughness: .2 });
  const wood = st.mat({ color: 0x6b4a2c, roughness: .85 });
  const poleG = st.geo(new THREE.CylinderGeometry(.07, .11, 4.2, 8)), headG = st.geo(new THREE.CylinderGeometry(.24, .14, .55, 8)), capG = st.geo(new THREE.ConeGeometry(.3, .25, 8));
  const seatG = st.geo(new THREE.BoxGeometry(1.8, .08, .45)), backG = st.geo(new THREE.BoxGeometry(1.8, .4, .06)), legG = st.geo(new THREE.BoxGeometry(.08, .45, .45));
  const L = { pole: [], head: [], cap: [], seat: [], back: [], leg: [] };
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  const put = (list, x, y, z, yaw) => { e.set(0, yaw, 0); q.setFromEuler(e); p.set(x, y, z); m.compose(p, q, one); list.push(m.clone()); };
  let acc = 0, accB = 0;
  for (let k = 1; k < rt.n; k++) {
    const seg = Math.hypot(rt.x[k] - rt.x[k - 1], rt.z[k] - rt.z[k - 1]); acc += seg; accB += seg;
    const [tx, tz] = tangent(k), yaw = Math.atan2(tx, tz);
    if (acc > 34) {
      acc = 0;
      for (const side of [-1, 1]) {
        const o = halfW + 1.6, x = rt.x[k] - tz * o * side, z = rt.z[k] + tx * o * side, y = soil(x, z);
        put(L.pole, x, y + 2.1, z, yaw); put(L.head, x, y + 4.45, z, yaw); put(L.cap, x, y + 4.82, z, yaw);
      }
    }
    if (accB > 55) {
      accB = 0; const side = (k % 2) ? 1 : -1, o = halfW + 3.4, x = rt.x[k] - tz * o * side, z = rt.z[k] + tx * o * side, y = soil(x, z);
      const face = yaw + (side > 0 ? Math.PI / 2 : -Math.PI / 2), bx = Math.sin(face) * -.22, bz = Math.cos(face) * -.22;
      put(L.seat, x, y + .47, z, face + Math.PI / 2); put(L.back, x + bx, y + .78, z + bz, face + Math.PI / 2);
      for (const s of [-.8, .8]) put(L.leg, x + Math.cos(face) * s * 0 + Math.sin(face + Math.PI / 2) * s, y + .23, z + Math.cos(face + Math.PI / 2) * s, face + Math.PI / 2);
    }
  }
  const inst = (g, mt, list, shadow) => { if (!list.length) return; const im = new THREE.InstancedMesh(g, mt, list.length); list.forEach((a, i) => im.setMatrixAt(i, a)); im.castShadow = !!shadow; group.add(im); };
  inst(poleG, iron, L.pole, true); inst(headG, glass, L.head); inst(capG, iron, L.cap);
  inst(seatG, wood, L.seat); inst(backG, wood, L.back); inst(legG, iron, L.leg);
  st.lamps = L.pole.length; st.benches = L.seat.length;
  // Pared baja de piedra del borde del parque, en el lado externo de la calzada
  const wallMat = st.mat({ map: (() => { const t = stoneTex(); st.texs.push(t); t.repeat.set(4, 1); return t; })(), roughness: .92 });
  const pos = [], uv = []; let u = 0;
  const outer = (k) => { const [tx, tz] = tangent(k), cx = st.center[0], cz = st.center[1], s = ((cx - rt.x[k]) * -tz + (cz - rt.z[k]) * tx) > 0 ? -1 : 1, o = halfW + 7.5; return [rt.x[k] - tz * o * s, rt.z[k] + tx * o * s]; };
  for (let k = 0; k < rt.n - 3; k += 3) {
    const [ax, az] = outer(k), [bx, bz] = outer(k + 3), ya = st.soil(ax, az), yb = st.soil(bx, bz), l = Math.hypot(bx - ax, bz - az) / 4;
    if (l > 6) continue;
    pos.push(ax, ya - .2, az, bx, yb - .2, bz, bx, yb + .85, bz, ax, ya - .2, az, bx, yb + .85, bz, ax, ya + .85, az);
    uv.push(u, 0, u + l, 0, u + l, 1, u, 0, u + l, 1, u, 1); u += l;
  }
  const g = st.geo(new THREE.BufferGeometry()); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
  const wall = new THREE.Mesh(g, wallMat); wallMat.side = THREE.DoubleSide; group.add(wall);
}

function sign(st, text, x, z, yaw) {
  const t = signTex(text); st.texs.push(t);
  const y = st.soil(x, z), g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = yaw;
  const post = new THREE.Mesh(st.geo(new THREE.CylinderGeometry(.06, .06, 2.4, 6)), st.mat({ color: 0x1f2e26, metalness: .5, roughness: .5 })); post.position.y = 1.2;
  const board = new THREE.Mesh(st.geo(new THREE.PlaneGeometry(2.4, .6)), st.mat({ map: t, roughness: .6, side: THREE.DoubleSide })); board.position.y = 2.25;
  g.add(post, board); st.group.add(g);
}
// Pone un cartel junto a la calzada en el punto de la ruta más cercano al lugar
function signNear(st, text, px, pz) {
  const { rt } = st; let best = 0, bd = 1e18;
  for (let i = 0; i < rt.n; i += 2) { const d = (rt.x[i] - px) ** 2 + (rt.z[i] - pz) ** 2; if (d < bd) { bd = d; best = i; } }
  const [tx, tz] = st.tangent(best), s = ((px - rt.x[best]) * -tz + (pz - rt.z[best]) * tx) > 0 ? 1 : -1, o = st.halfW + 2.6;
  sign(st, text, rt.x[best] - tz * o * s, rt.z[best] + tx * o * s, Math.atan2(-tx, -tz));
}

function addLandmarks(st) {
  const P = st.places, stone = st.mat({ map: (() => { const t = stoneTex(); st.texs.push(t); return t; })(), roughness: .9 });
  const bronze = st.mat({ color: 0x5f7a5c, roughness: .45, metalness: .7 }), water = st.mat({ color: 0x3f7f8f, roughness: .15, metalness: .3 });
  const add = (g, m, x, y, z, parent = st.group) => { const o = new THREE.Mesh(st.geo(g), m); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; };
  // Bethesda Fountain: pileta circular, pedestal y el Ángel de las Aguas
  { const [x, z] = P.bethesda, y = st.soil(x, z);
    add(new THREE.CylinderGeometry(9.5, 9.8, .7, 48), stone, x, y + .35, z);
    add(new THREE.CylinderGeometry(9, 9, .1, 48), water, x, y + .62, z);
    add(new THREE.CylinderGeometry(1.6, 2.2, 2.6, 16), stone, x, y + 1.9, z);
    add(new THREE.CylinderGeometry(2.6, 1.5, .5, 24), stone, x, y + 3.4, z);
    add(new THREE.CylinderGeometry(.35, .5, 2.4, 10), bronze, x, y + 4.9, z);
    add(new THREE.SphereGeometry(.32, 12, 10), bronze, x, y + 6.35, z);
    for (const s of [-1, 1]) { const wing = add(new THREE.BoxGeometry(1.6, .9, .07), bronze, x + s * .85, y + 5.9, z); wing.rotation.z = s * .5; }
    // terraza con escalinata hacia el sur
    const terr = add(new THREE.BoxGeometry(34, 1.4, 5), stone, x - UP[0] * 18, y + .7, z - UP[1] * 18); terr.rotation.y = Math.atan2(ACROSS[0], ACROSS[1]) + Math.PI / 2;
    const anim = st.anim; const spray = add(new THREE.ConeGeometry(2.4, 1.6, 20, 1, true), st.mat({ color: 0xdff3f6, transparent: true, opacity: .35, roughness: .1 }), x, y + 3.5, z);
    anim.push((t) => { spray.scale.y = 1 + .08 * Math.sin(t * 6); });
  }
  // Bow Bridge: puente de hierro fundido en arco sobre el lago
  { const [x, z] = P.bow, y = st.soil(x, z) + .3, len = 27, curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-len / 2, 0, 0), new THREE.Vector3(0, 2.6, 0), new THREE.Vector3(len / 2, 0, 0));
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = Math.atan2(UP[0], UP[1]) + .55; st.group.add(g);
    const cream = st.mat({ color: 0xe7dcc2, roughness: .6, metalness: .3 });
    const pts = curve.getPoints(30);
    for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], mid = a.clone().add(b).multiplyScalar(.5), l = a.distanceTo(b), ang = Math.atan2(b.y - a.y, b.x - a.x);
      const deck = add(new THREE.BoxGeometry(l + .05, .25, 4.2), st.mat({ color: 0x8a7b66, roughness: .9 }), mid.x, mid.y, mid.z, g); deck.rotation.z = ang;
      for (const s of [-2, 2]) { const rail = add(new THREE.BoxGeometry(l + .05, .9, .08), cream, mid.x, mid.y + .55, s, g); rail.rotation.z = ang; } }
    const arch = new THREE.Mesh(st.geo(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(-len / 2, -1.4, 0), new THREE.Vector3(0, 2.2, 0), new THREE.Vector3(len / 2, -1.4, 0)), 30, .18, 6)), cream);
    for (const s of [-1.9, 1.9]) { const a = arch.clone(); a.position.z = s; g.add(a); }
  }
  // Strawberry Fields: mosaico IMAGINE
  { const [x, z] = P.strawberry, y = st.soil(x, z) + .06, t = imagineTex(); st.texs.push(t);
    const disc = add(new THREE.CircleGeometry(4, 48), st.mat({ map: t, roughness: .7 }), x, y, z); disc.rotation.x = -Math.PI / 2; disc.castShadow = false; }
  // The Mall: alameda de olmos altos en doble fila
  { const [ax, az] = P.mallS, [bx, bz] = P.mallN, n = 26, dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l;
    const path = add(new THREE.PlaneGeometry(10, l), st.mat({ color: 0xbfae8e, roughness: .95 }), (ax + bx) / 2, st.soil((ax + bx) / 2, (az + bz) / 2) + .05, (az + bz) / 2); path.rotation.set(-Math.PI / 2, 0, Math.atan2(ux, uz) * -1 + Math.PI); path.castShadow = false;
    const trunkM = st.mat({ color: 0x4d3e33, roughness: .95 }), crownM = st.mat({ color: 0xb9973f, roughness: .9, flatShading: true });
    for (let i = 0; i <= n; i++) for (const s of [-1, 1]) for (const o of [7, 12]) { const x = ax + ux * l * i / n - uz * o * s, z = az + uz * l * i / n + ux * o * s, y = st.soil(x, z);
      add(new THREE.CylinderGeometry(.35, .5, 11, 7), trunkM, x, y + 5.5, z); const c = add(new THREE.IcosahedronGeometry(1, 1), crownM, x, y + 13, z); c.scale.set(4.5, 4, 4.5); } }
  // Belvedere Castle: torre de piedra con almenas y bandera
  { const [x, z] = P.belvedere, y = st.soil(x, z);
    add(new THREE.BoxGeometry(16, 7, 10), stone, x, y + 3.5, z);
    add(new THREE.BoxGeometry(6, 15, 6), stone, x + 4, y + 7.5, z - 1);
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) add(new THREE.BoxGeometry(1, 1.1, 1), stone, x + 4 + (i - 1.5) * 1.6, y + 15.5, z - 1 + s * 2.6);
    add(new THREE.CylinderGeometry(.06, .06, 5, 6), bronze, x + 4, y + 17.5, z - 1);
    const flag = add(new THREE.PlaneGeometry(2.4, 1.4), st.mat({ map: (() => { const t = canvasTex(128, 72, (g, w, h) => { for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? "#fff" : "#b22234"; g.fillRect(0, i * h / 13, w, h / 13 + 1); } g.fillStyle = "#3c3b6e"; g.fillRect(0, 0, w * .42, h * 7 / 13); }); st.texs.push(t); return t; })(), side: THREE.DoubleSide }), x + 5.25, y + 19.3, z - 1);
    st.anim.push((t) => { flag.rotation.y = .25 * Math.sin(t * 2.1); }); }
  // Cleopatra's Needle: obelisco de granito de 21 m
  { const [x, z] = P.needle, y = st.soil(x, z), granite = st.mat({ color: 0x9a7f6a, roughness: .8 });
    add(new THREE.BoxGeometry(4, 1.5, 4), stone, x, y + .75, z); const sh = add(new THREE.CylinderGeometry(.9, 1.35, 19.5, 4), granite, x, y + 11.25, z); sh.rotation.y = Math.PI / 4;
    const tip = add(new THREE.ConeGeometry(.92, 1.6, 4), granite, x, y + 21.8, z); tip.rotation.y = Math.PI / 4; }
  // Gapstow Bridge: puente de piedra sobre The Pond
  { const [x, z] = P.gapstow, y = st.soil(x, z), g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = .4; st.group.add(g);
    add(new THREE.BoxGeometry(18, 1.2, 5), stone, 0, 3.2, 0, g); for (const s of [-1, 1]) add(new THREE.BoxGeometry(3, 3.4, 5), stone, s * 7.5, 1.7, 0, g);
    const arch = add(new THREE.TorusGeometry(4.5, .8, 6, 20, Math.PI), stone, 0, -.6, 0, g); arch.scale.z = 3; }
  // Carteles de los lugares
  const T = LABELS.es;
  for (const k of ["bethesda", "bow", "strawberry", "belvedere", "needle", "gapstow"]) signNear(st, T[k], ...P[k]);
  signNear(st, T.mall, ...P.mallN); signNear(st, T.reservoir, ...st.project(...WATERS[0].c)); signNear(st, T.meer, ...st.project(...WATERS[3].c));
}

function waterShape(st, w) {
  const [cx, cz] = st.project(...w.c); let a = w.a, b = w.b;
  const ring = (a, b) => Array.from({ length: 72 }, (_, i) => { const t = i / 72 * Math.PI * 2, wob = 1 + .05 * Math.sin(t * 3 + w.a) + .04 * Math.cos(t * 5); const u = Math.cos(t) * a * wob, v = Math.sin(t) * b * wob; return [cx + UP[0] * u + ACROSS[0] * v, cz + UP[1] * u + ACROSS[1] * v]; });
  let pts = ring(a, b);
  for (let i = 0; i < 8 && pts.some((p) => st.dist(p[0], p[1]) < st.halfW + 6); i++) { a *= .9; b *= .9; pts = ring(a, b); }
  const inside = (x, z, pad = 0) => { const dx = x - cx, dz = z - cz, u = dx * UP[0] + dz * UP[1], v = dx * ACROSS[0] + dz * ACROSS[1]; return (u / (a + pad)) ** 2 + (v / (b + pad)) ** 2 < 1; };
  return { pts, inside, cx, cz };
}
function addFallbackWater(st) {
  if (st.closed || st.fallbackWater || window.__RV_REAL_PARK?.stats?.waterBodies) return;
  st.fallbackWater = true;
  const tex = canvasTex(512, 512, (g, w, h) => { const r = rng(9); g.fillStyle = "#3a7488"; g.fillRect(0, 0, w, h); for (let k = 0; k < 14000; k++) { g.fillStyle = k % 3 ? "rgba(14,55,70,.14)" : "rgba(190,228,232,.14)"; g.fillRect(r() * w, r() * h, 2 + r() * 14, .5 + r() * 1.4); } }, true);
  tex.repeat.set(20, 20); st.texs.push(tex);
  const m = st.mat({ map: tex, color: 0x9fb8bf, roughness: .28, metalness: 0, envMapIntensity: .35 });
  const fence = st.mat({ color: 0x23302a, metalness: .6, roughness: .5 });
  for (const w of st.waters) {
    const shape = new THREE.Shape(w.pts.map((p) => new THREE.Vector2(p[0], -p[1])));
    const g = st.geo(new THREE.ShapeGeometry(shape, 4)); g.rotateX(-Math.PI / 2);
    const o = new THREE.Mesh(g, m); o.position.y = st.soil(w.cx, w.cz) + .18; st.group.add(o);
    if (w.n === "reservoir") { // reja perimetral del reservorio
      const posts = w.pts.length, pg = st.geo(new THREE.BoxGeometry(.06, 1.2, .06)), im = new THREE.InstancedMesh(pg, fence, posts), mm = new THREE.Matrix4();
      w.pts.forEach((p, i) => { mm.makeTranslation(p[0], st.soil(p[0], p[1]) + .6, p[1]); im.setMatrixAt(i, mm); }); st.group.add(im);
    }
  }
  st.anim.push((t) => { tex.offset.set((t * .006) % 1, (t * .003) % 1); });
}

function build(st) {
  const { rt } = st;
  const xs = Array.from(rt.x), zs = Array.from(rt.z);
  st.center = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2];
  st.places = {}; for (const [k, v] of Object.entries(PLACES)) st.places[k] = st.project(...v);
  st.waters = WATERS.map((w) => Object.assign({ n: w.n }, waterShape(st, w)));
  addLandmarks(st); addFurniture(st); addTrees(st);
  setTimeout(() => { try { addFallbackWater(st); } catch (e) { console.warn("[park art] water", e); } }, 12000);
  st.built = true;
}

function teardown() {
  if (!cur) return; const st = cur; cur = null; st.closed = true; window.__RV_PARK_ART = false;
  st.restoreShade?.();
  for (const o of st.hidden) o.visible = true;
  st.group.removeFromParent(); for (const g of st.geos) g.dispose(); for (const m of st.mats) m.dispose(); for (const t of st.texs) t.dispose();
}
function tick() {
  const s = S(), r = R(); if (!s || !r) return; const rt = s.route, w = r.world && r.world();
  if (cur && (cur.rt !== rt || cur.w !== w || s.loading)) teardown();
  if (!rt || (rt.name || "").trim() !== NAME || s.loading || !w) return;
  if (!cur) { window.__RV_PARK_ART = true; cur = setup(rt, w); try { build(cur); } catch (e) { console.warn("[park art]", e); } }
  if(cur.shadeTrees && !cur.restoreShade)shadeParkRoad(cur,cur.shadeTrees);
  // árboles genéricos que aparezcan tarde (relieve/suelo) también se esconden
  w.traverse((o) => { if (o.isInstancedMesh && (o.userData.rvTree || o.userData.rvTrunk) && o.visible && !cur.group.getObjectById(o.id)) { o.visible = false; cur.hidden.push(o); } });
}
let frame = 0;
function loop(t) { requestAnimationFrame(loop); if (!cur || ++frame % 2) return; const ts = t / 1000; try { cur.refreshTrees?.(ts); } catch {} if (window.__rvVRScenic) return; for (const f of cur.anim) { try { f(ts); } catch {} } }
setInterval(() => { try { tick(); } catch (e) { console.warn("[park art]", e); } }, 1000);
requestAnimationFrame(loop);
window.__RV_PARK_ART_INFO = { get stats() { return cur ? { trees: cur.trees, hdTrees: cur.hdTrees || 0, lamps: cur.lamps, benches: cur.benches, fallbackWater: cur.fallbackWater } : null; } };
