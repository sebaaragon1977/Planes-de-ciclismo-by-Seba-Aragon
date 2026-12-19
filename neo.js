/* RutaViva — "Neo Circuito": mundo inventado y futurista, estilo videojuego.
   Se activa solo con la ruta "Social Ride Neo City (4 km)" (rutas/neo-circuito.gpx).
   - Sin relieve ni satelital reales: piso oscuro con grilla de neón, ruta negra con líneas que brillan.
   - Torres, cilindros con anillos, cúpulas de vidrio, pirámides, carteles holográficos y naves que vuelan.
   - Arcos de luz sobre la ruta y puestos de hidratación con una gota holográfica.
   - Circuito cerrado: al llegar al final sigue la vuelta siguiente, sin límite (contador de vueltas arriba). */
import * as THREE from "three";
import { GLTFLoader } from "./lib/loaders/GLTFLoader.js";
import * as SkeletonUtils from "./lib/utils/SkeletonUtils.js";

const R = () => window.__R, S = () => window.__S;
const NAME = "Social Ride Neo City (4 km)";
const Qn = 5;
const lang = () => (["es", "en", "pt"].includes(document.documentElement.lang) ? document.documentElement.lang : "es");
const TXT = {
  es: { hello: "✨ Bienvenido al Social Ride Neo City: vueltas sin fin", lap: (n) => `🔁 ¡Vuelta ${n} completada!`, water: "💧 Puesto de hidratación adelante", hud: (n, d, tot) => `🔁 Vuelta ${n} · ${d} / 4,0 km · Total ${tot} km`, sign: ["RUTAVIVA", "NEO CITY", "PEDALEÁ AL FUTURO", "#RutaViva", "VUELTAS SIN FIN"], agua: "AGUA · H₂O" },
  en: { hello: "✨ Welcome to Social Ride Neo City: endless laps", lap: (n) => `🔁 Lap ${n} done!`, water: "💧 Water station ahead", hud: (n, d, tot) => `🔁 Lap ${n} · ${d} / 4.0 km · Total ${tot} km`, sign: ["RUTAVIVA", "NEO CITY", "RIDE THE FUTURE", "#RutaViva", "ENDLESS LAPS"], agua: "WATER · H₂O" },
  pt: { hello: "✨ Bem-vindo ao Social Ride Neo City: voltas sem fim", lap: (n) => `🔁 Volta ${n} completa!`, water: "💧 Posto de hidratação à frente", hud: (n, d, tot) => `🔁 Volta ${n} · ${d} / 4,0 km · Total ${tot} km`, sign: ["RUTAVIVA", "NEO CITY", "PEDALE O FUTURO", "#RutaViva", "VOLTAS SEM FIM"], agua: "ÁGUA · H₂O" },
};
const tx = () => TXT[lang()];
const fmt = (v) => { const s = v.toFixed(1); return lang() === "en" ? s : s.replace(".", ","); };
function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ───────── texturas ─────────
let TEX = null;
function canvas(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; return [c, c.getContext("2d")]; }
function tex(c, srgb = true, rep = true) { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; }
function textures() {
  if (TEX) return TEX;
  const rnd = rng(11);
  // piso: grilla
  const [gc, g] = canvas(256, 256);
  g.fillStyle = "#070c1a"; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1400; i++) { const v = 10 + rnd() * 18 | 0; g.fillStyle = `rgba(${v},${v + 6},${v + 22},.6)`; g.fillRect(rnd() * 256, rnd() * 256, 2, 2); }
  const [ec, e] = canvas(256, 256);
  e.fillStyle = "#000"; e.fillRect(0, 0, 256, 256);
  for (const [ctx, a] of [[g, 0.55], [e, 1]]) {
    ctx.strokeStyle = `rgba(0,229,255,${a})`; ctx.lineWidth = 3; ctx.strokeRect(1.5, 1.5, 253, 253);
    ctx.strokeStyle = `rgba(120,80,255,${a * 0.45})`; ctx.lineWidth = 1;
    for (const p of [64, 128, 192]) { ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, 256); ctx.moveTo(0, p); ctx.lineTo(256, p); ctx.stroke(); }
  }
  // ruta: negra, bordes cian, línea central magenta discontinua (u = a lo ancho, v = a lo largo)
  const [rc, r] = canvas(128, 512);
  r.fillStyle = "#0b0d16"; r.fillRect(0, 0, 128, 512);
  for (let i = 0; i < 2500; i++) { const v = 14 + rnd() * 22 | 0; r.fillStyle = `rgb(${v},${v},${v + 10})`; r.fillRect(rnd() * 128, rnd() * 512, 1.5, 1.5); }
  const [lc, l] = canvas(128, 512);
  l.fillStyle = "#000"; l.fillRect(0, 0, 128, 512);
  for (const ctx of [r, l]) {
    ctx.fillStyle = "#00e5ff"; ctx.fillRect(4, 0, 5, 512); ctx.fillRect(119, 0, 5, 512);
    ctx.fillStyle = "#ff2bd6"; for (let y = 0; y < 512; y += 128) ctx.fillRect(61, y + 10, 6, 70);
  }
  // ventanas de los edificios
  const win = (hue) => {
    const [c, x] = canvas(128, 256), [c2, x2] = canvas(128, 256);
    x.fillStyle = "#0a1020"; x.fillRect(0, 0, 128, 256); x2.fillStyle = "#000"; x2.fillRect(0, 0, 128, 256);
    for (let j = 0; j < 32; j++) for (let i = 0; i < 8; i++) {
      const on = rnd() < 0.45, col = on ? (rnd() < 0.2 ? "#ffffff" : hue) : "#18233a";
      x.fillStyle = col; x.fillRect(i * 16 + 3, j * 8 + 2, 10, 4);
      if (on) { x2.fillStyle = col; x2.fillRect(i * 16 + 3, j * 8 + 2, 10, 4); }
    }
    x.fillStyle = hue; x.fillRect(0, 0, 128, 2); x2.fillStyle = hue; x2.fillRect(0, 0, 128, 2);
    return [tex(c), tex(c2)];
  };
  // cielo
  const [sc, s] = canvas(16, 512);
  const gr = s.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0, "#03020c"); gr.addColorStop(0.3, "#120a3a"); gr.addColorStop(0.45, "#3b1470"); gr.addColorStop(0.5, "#ff3fa4"); gr.addColorStop(0.52, "#2a0f4a"); gr.addColorStop(1, "#0a0618");
  s.fillStyle = gr; s.fillRect(0, 0, 16, 512);
  const [stc, st] = canvas(2048, 512);
  for (let i = 0; i < 900; i++) { const y = rnd() * 230, a = 0.3 + rnd() * 0.7; st.fillStyle = `rgba(255,255,255,${a})`; st.fillRect(rnd() * 2048, y, rnd() < 0.1 ? 2 : 1, rnd() < 0.1 ? 2 : 1); }
  TEX = { grid: tex(gc), gridGlow: tex(ec), road: tex(rc), roadGlow: tex(lc), winC: win("#00e5ff"), winM: win("#ff2bd6"), winY: win("#ffd23d"), sky: tex(sc, true, false), stars: tex(stc, true, false) };
  return TEX;
}
function textSign(text, color = "#00e5ff", w = 1024, h = 256) {
  const [c, g] = canvas(w, h);
  g.clearRect(0, 0, w, h);
  g.fillStyle = "rgba(10,10,40,.35)"; g.fillRect(0, 0, w, h);
  g.strokeStyle = color; g.lineWidth = 10; g.strokeRect(8, 8, w - 16, h - 16);
  g.font = `900 ${Math.round(h * 0.42)}px Inter, Arial, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle";
  g.shadowColor = color; g.shadowBlur = 30; g.fillStyle = "#fff"; g.fillText(text, w / 2, h / 2 + 4);
  g.shadowBlur = 0; g.fillStyle = color; g.globalAlpha = 0.35; g.fillText(text, w / 2, h / 2 + 4);
  return tex(c, true, false);
}

// ───────── geometría de la ruta ─────────
function roadMesh(w, rt) { return w.children.find((c) => c.isMesh && c.geometry && c.geometry.attributes.position && c.geometry.attributes.position.count === 2 * rt.n) || null; }
function tangent(rt, i) { const n = rt.n, a = (i - 2 + n) % n, b = (i + 2) % n; const dx = rt.x[b] - rt.x[a], dz = rt.z[b] - rt.z[a], l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l]; }
function nearIndex(rt) {
  const C = 25, m = new Map(), key = (i, j) => i * 100003 + j;
  for (let k = 0; k < rt.n; k++) { const kk = key(Math.floor(rt.x[k] / C), Math.floor(rt.z[k] / C)); let a = m.get(kk); if (!a) m.set(kk, (a = [])); a.push(k); }
  return (x, z, maxR = 150) => {
    const ci = Math.floor(x / C), cj = Math.floor(z / C), rr = Math.ceil(maxR / C); let best = Infinity, bi = -1;
    for (let r = 0; r <= rr; r++) {
      for (let i = ci - r; i <= ci + r; i++) for (let j = cj - r; j <= cj + r; j++) {
        if (r && i > ci - r && i < ci + r && j > cj - r && j < cj + r) continue;
        const a = m.get(key(i, j)); if (!a) continue;
        for (const k of a) { const d = Math.hypot(rt.x[k] - x, rt.z[k] - z); if (d < best) { best = d; bi = k; } }
      }
      if (best < (r - 1) * C) break;
    }
    return [best, bi];
  };
}

// ───────── estado ─────────
let cur = null, lastCheck = 0, last = performance.now();
window.__NEO = { get on() { return !!cur; } };


const PARK = "Social Ride Central Park (6 km)";
let PARK_TEX;
function parkTextures() {
  if (PARK_TEX) return PARK_TEX;
  const rnd = rng(610);
  const [gc,g] = canvas(512,512); g.fillStyle="#747e38";g.fillRect(0,0,512,512);
  for(let i=0;i<55000;i++){g.fillStyle=["#839646","#606e31","#a2a052","#536632","#b59b4b","#7c7736"][i%6];g.globalAlpha=.35+rnd()*.45;g.fillRect(rnd()*512,rnd()*512,1+rnd()*3,1+rnd()*3);}
  g.globalAlpha=1;
  // Seamless meadow color variation baked into the existing texture.
  const meadowRnd=rng(61043);
  for(let i=0;i<90;i++){
    const x=meadowRnd()*512,y=meadowRnd()*512,rad=18+meadowRnd()*48;
    for(const dx of [-512,0,512])for(const dy of [-512,0,512]){
      const px=x+dx,py=y+dy;if(px+rad<0||px-rad>512||py+rad<0||py-rad>512)continue;
      const patch=g.createRadialGradient(px,py,0,px,py,rad);
      patch.addColorStop(0,i%3===0?"rgba(172,151,75,.16)":"rgba(39,70,29,.14)");
      patch.addColorStop(1,"rgba(80,100,45,0)");
      g.fillStyle=patch;g.fillRect(px-rad,py-rad,rad*2,rad*2);
    }
  }
  const [rc,r]=canvas(512,1024);r.fillStyle="#575653";r.fillRect(0,0,512,1024);
  for(let i=0;i<90000;i++){let v=66+rnd()*35|0;r.fillStyle="rgb("+v+","+v+","+v+")";r.fillRect(rnd()*512,rnd()*1024,1,1);}
  // Subtle aggregate patches and wheel tracks, baked once into the existing texture.
  const roadRnd=rng(61042);
  for(let i=0;i<1800;i++){const x=roadRnd()*512,y=roadRnd()*1024,w=2+roadRnd()*7,h=2+roadRnd()*9;r.fillStyle=i%2?"rgba(20,20,18,.045)":"rgba(180,175,165,.045)";r.fillRect(x,y,w,h);if(x+w>512)r.fillRect(x-512,y,w,h);if(y+h>1024)r.fillRect(x,y-1024,w,h);if(x+w>512&&y+h>1024)r.fillRect(x-512,y-1024,w,h);}
  for(const x of [92,184,328,420]){const track=r.createLinearGradient(x-24,0,x+24,0);track.addColorStop(0,"rgba(24,24,22,0)");track.addColorStop(.5,"rgba(24,24,22,.09)");track.addColorStop(1,"rgba(24,24,22,0)");r.fillStyle=track;r.fillRect(x-24,0,48,1024);}
  // Baked shoulder grime: continuous along the repeating road, no extra meshes or draw calls.
  for(const edge of [0,512]){const shoulder=r.createLinearGradient(edge,0,edge===0?42:470,0);shoulder.addColorStop(0,"rgba(48,43,32,.28)");shoulder.addColorStop(.55,"rgba(68,61,46,.12)");shoulder.addColorStop(1,"rgba(68,61,46,0)");r.fillStyle=shoulder;r.fillRect(edge===0?0:470,0,42,1024);}
  r.fillStyle="#eeeae0";r.fillRect(14,0,7,1024);r.fillRect(491,0,7,1024);
  r.fillStyle="#eee9da";r.fillRect(246,0,5,1024);r.fillRect(261,0,5,1024);
  // Deterministic small paint chips, baked into the lane markings only.
  // Subtle longitudinal asphalt repairs, baked into the repeating texture.
  const repairRnd=rng(61044);
  for(let i=0;i<18;i++){const x=32+repairRnd()*448,y=repairRnd()*1024,w=2+repairRnd()*3,h=12+repairRnd()*48;r.fillStyle="rgba(36,35,33,.10)";r.fillRect(x,y,w,h);if(y+h>1024)r.fillRect(x,y-1024,w,h);}
  const paintRnd=rng(61043);
  for(const [left,width] of [[14,7],[491,7],[246,5],[261,5]]){for(let i=0;i<90;i++){const x=left+paintRnd()*(width-1),y=paintRnd()*1024,h=1+paintRnd()*3;r.fillStyle="rgba(87,86,83,.48)";r.fillRect(x,y,1,h);if(y+h>1024)r.fillRect(x,y-1024,1,h);}}
  const [bc,b]=canvas(512,1024);b.fillStyle="#9b9386";b.fillRect(0,0,512,1024);
  for(let y=0;y<1024;y+=64)for(let x=0;x<512;x+=64){b.fillStyle="#5b6469";b.fillRect(x+8,y+6,48,48);const gr=b.createLinearGradient(x,y,x+50,y+50);gr.addColorStop(0,"#a3c2d1");gr.addColorStop(.35,rnd()<.15?"#bcae8d":"#69899e");gr.addColorStop(1,"#3e586a");b.fillStyle=gr;b.fillRect(x+12,y+10,40,40);b.fillStyle="#c5b8a3";b.fillRect(x,y+56,64,3);b.fillRect(x+31,y+10,2,40);}
  
  PARK_TEX={grass:tex(gc),road:tex(rc),windows:tex(bc)};
  return PARK_TEX;
}
function finishPark(st, halfW, near, ry, base) {
  const r=R(),s=S(),rt=st.rt,w=st.world,H=st.H,T=parkTextures(),rnd=rng(6102026);
  st.park=true;st.group.name="rv-central-park";
  const mat=(color,extra={})=>new THREE.MeshStandardMaterial({color,roughness:.86,...extra});
  const add=(geo,m,x,y,z,sx=1,sy=1,sz=1,parent=st.group)=>{const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.userData.neo=true;parent.add(o);return o;};
  const box=new THREE.BoxGeometry(1,1,1), cyl=new THREE.CylinderGeometry(1,1,1,8), sphere=new THREE.IcosahedronGeometry(1,1);
  const stone=mat(0xa59a89),wood=mat(0x785036),iron=mat(0x26332d),cream=mat(0xece5cb),green=mat(0x37672e);
  const m4=new THREE.Matrix4(),q=new THREE.Quaternion(),p=new THREE.Vector3(),sc=new THREE.Vector3();
  const inst=(geo,m,rows)=>{if(!rows.length)return;const im=new THREE.InstancedMesh(geo,m,rows.length);rows.forEach((a,i)=>{p.set(a[0],a[1],a[2]);sc.set(a[3],a[4],a[5]);q.identity();m4.compose(p,q,sc);im.setMatrixAt(i,m4);});im.instanceMatrix.needsUpdate=true;im.userData.neo=true;st.group.add(im);return im;};
  const xs=Array.from(rt.x),zs=Array.from(rt.z),xmin=Math.min(...xs),xmax=Math.max(...xs),zmin=Math.min(...zs),zmax=Math.max(...zs),cx=(xmin+xmax)/2,cz=(zmin+zmax)/2;
  const lakeX=(xmax-xmin)*.29,lakeZ=(zmax-zmin)*.21;
  const li=Math.round(rt.n*.39),[ltx,ltz]=tangent(rt,li),lside=((cx-rt.x[li])*(-ltz)+(cz-rt.z[li])*ltx)>0?1:-1;
  const lx=rt.x[li]-ltz*lside*74,lz=rt.z[li]+ltx*lside*74,lakeAngle=Math.atan2(ltz,ltx),lakeWidth=36,lakeLength=95;
  const closeLake=(x,z,pad=0)=>{const a=(x-lx)*ltx+(z-lz)*ltz,b=-(x-lx)*ltz+(z-lz)*ltx;return (a/(lakeLength+pad))**2+(b/(lakeWidth+pad))**2<1;};
  const insideLake=(x,z,pad=0)=>((x-cx)/(lakeX+pad))**2+((z-cz)/(lakeZ+pad))**2<1;
  // A fictional lake in the interior of the loop; no geometry touches the cycling lane.
  const lake=add(new THREE.CircleGeometry(1,96),mat(0x4a879c,{roughness:.23,metalness:.18}),cx,base+.12,cz,lakeX,lakeZ,1);
  lake.rotation.x=-Math.PI/2;
  const rim=add(new THREE.RingGeometry(1,1.035,96),mat(0xaaa18b),cx,base+.14,cz,lakeX,lakeZ,1);rim.rotation.x=-Math.PI/2;
  const trunks=[], crowns=[[],[],[]],bushes=[],treePoints=[];
  for(let k=0;k<rt.n;k+=5){
    const [tx,tz]=tangent(rt,k);
    for(const side of [-1,1])for(let j=0;j<4;j++){
      const off=halfW+7.5+j*16+rnd()*9,x=rt.x[k]-tz*off*side+(rnd()-.5)*5,z=rt.z[k]+tx*off*side+(rnd()-.5)*5;
      if(near(x,z,65)[0]<halfW+6||insideLake(x,z,12)||closeLake(x,z,7))continue;
      const y=H(x,z),h=8+rnd()*9,rad=2.7+rnd()*2.6;
      treePoints.push({x,y,z,h,ti:trunks.length,ci:crowns[k%3].length,kind:k%3});
      trunks.push([x,y+h*.3,z,.23,h*.6,.23]);
      crowns[k%3].push([x,y+h*.75,z,rad,h*.44,rad*.85],[x+rad*.46,y+h*.63,z-rad*.24,rad*.66,h*.29,rad*.66]);
      if(rnd()<.55)bushes.push([x+1.1,y+.75,z+2,1.3,.85,1.1]);
    }
  }
  const trunkMesh=inst(cyl,wood,trunks), crownMeshes=crowns.map((rows,j)=>inst(sphere,mat([0x55763a,0x6e813e,0x9a7838][j]),rows));inst(sphere,green,bushes);
  // Actual textured tree library already shipped by RutaViva (ez-tree/CC0 assets).
  let hdGroups=[],hdLast=-Infinity,hdNear=[],hdDistance=-Infinity,hdScenic=null;
  const hdUp=new THREE.Vector3(0,1,0),zero=new THREE.Matrix4().makeScale(0,0,0),restore=(mesh,rows,i)=>{if(!mesh)return;const a=rows[i];p.set(a[0],a[1],a[2]);sc.set(a[3],a[4],a[5]);q.identity();m4.compose(p,q,sc);mesh.setMatrixAt(i,m4);mesh.instanceMatrix.needsUpdate=true;};
  Promise.resolve().then(()=>window.__AR?.load()).then(lib=>{
    if(!lib||!st.group.parent)return;
    const keys=['roble','fresno','alamo'].filter(k=>lib[k]);if(!keys.length)keys.push(...Object.keys(lib).filter(k=>!k.includes('pino')).slice(0,3));if(!keys.length)return;
    for(let ki=0;ki<keys.length;ki++){const v=lib[keys[ki]],leaf=v.leafMat.clone();leaf.color.setHex([0x91ad65,0xa6b67c,0xc3a05d][ki%3]);const b=new THREE.InstancedMesh(v.bark,v.barkMat,64),l=new THREE.InstancedMesh(v.leaves,leaf,64);b.count=l.count=0;b.userData.neo=l.userData.neo=true;b.frustumCulled=l.frustumCulled=false;st.group.add(b,l);hdGroups.push({b,l,v});}
    st.group.userData.parkHDTreeLibrary=true;
  }).catch(e=>console.warn('[park trees]',e));
  st.anim.push(t=>{
    const rawDistance=Number.isFinite(s.d)?s.d:0,dNow=((rawDistance%rt.total)+rt.total)%rt.total,scenic=!!window.__rvVRScenic;const delta=Math.abs(dNow-hdDistance),loopDelta=Math.min(delta,Math.abs(rt.total-delta));if(!hdGroups.length||(scenic===hdScenic&&t-hdLast<(scenic?1.2:.7)&&loopDelta<25))return;hdLast=t;hdDistance=dNow;hdScenic=scenic;
    for(const a of hdNear){restore(trunkMesh,trunks,a.ti);restore(crownMeshes[a.kind],crowns[a.kind],a.ci);restore(crownMeshes[a.kind],crowns[a.kind],a.ci+1);}
    const cam=r.Me(dNow),front=r.Me((dNow+65)%rt.total),radius=scenic?85:125,limit=scenic?36:72,radiusSq=radius*radius;const candidates=[];for(const a of treePoints){const dx=a.x-cam.x,dz=a.z-cam.z,fx=a.x-front.x,fz=a.z-front.z;const score=Math.min(dx*dx+dz*dz,(fx*fx+fz*fz)*.5184);if(score<radiusSq)candidates.push([score,a]);}hdNear=candidates.sort((a,b)=>a[0]-b[0]).slice(0,limit).map(v=>v[1]);
    for(const g of hdGroups)g.b.count=g.l.count=0;
    for(const a of hdNear){const g=hdGroups[a.kind%hdGroups.length],i=g.b.count;if(i>=64)continue;const h=a.h/g.v.h;p.set(a.x,a.y-.02,a.z);sc.setScalar(h);q.setFromAxisAngle(hdUp,a.x*.31);m4.compose(p,q,sc);g.b.setMatrixAt(i,m4);g.l.setMatrixAt(i,m4);g.b.count=g.l.count=i+1;trunkMesh.setMatrixAt(a.ti,zero);crownMeshes[a.kind].setMatrixAt(a.ci,zero);crownMeshes[a.kind].setMatrixAt(a.ci+1,zero);}
    trunkMesh.instanceMatrix.needsUpdate=true;for(const m of crownMeshes)if(m)m.instanceMatrix.needsUpdate=true;for(const g of hdGroups)g.b.instanceMatrix.needsUpdate=g.l.instanceMatrix.needsUpdate=true;
    st.group.userData.parkHDTrees=hdNear.length;
  });
  // Soft projected canopy shade on the actual road mesh. A merged ribbon avoids enabling expensive global shadow maps.
  const [shc,shg]=canvas(256,256),sr=rng(197);shg.clearRect(0,0,256,256);
  for(let j=0;j<420;j++){const x=25+sr()*206,y=25+sr()*206,rad=4+sr()*20,edge=Math.max(0,1-Math.hypot((x-128)/125,(y-128)/125));const gr=shg.createRadialGradient(x,y,0,x,y,rad);gr.addColorStop(0,'rgba(32,41,35,'+(.22+edge*.48)+')');gr.addColorStop(1,'rgba(32,41,35,0)');shg.fillStyle=gr;shg.fillRect(x-rad,y-rad,rad*2,rad*2);}
  const sp=[],su=[],si=[];let sn=0;
  for(let k=3;k<rt.n-4;k+=Math.max(4,Math.round(rt.n/420))){const zi=Math.floor(k/rt.n*6),chance=zi===2?.28:zi===3?.95:.77;if(sr()>chance)continue;const len=4+sr()*8,off=(sr()-.5)*halfW,wide=halfW*(.55+sr()*.65);
    for(const [u,v] of [[0,0],[1,0],[0,1],[1,1]]){const kk=Math.max(0,Math.min(rt.n-1,k+Math.round((v-.5)*len))),[tx,tz]=tangent(rt,kk),w=off+(u-.5)*wide*2;
      sp.push(rt.x[kk]-tz*w,ry[kk]+.037,rt.z[kk]+tx*w);su.push(u,v);}
    si.push(sn,sn+1,sn+2,sn+1,sn+3,sn+2);sn+=4;
  }
  const shadeGeo=new THREE.BufferGeometry();shadeGeo.setAttribute('position',new THREE.Float32BufferAttribute(sp,3));shadeGeo.setAttribute('uv',new THREE.Float32BufferAttribute(su,2));shadeGeo.setIndex(si);
  const shade=new THREE.Mesh(shadeGeo,new THREE.MeshBasicMaterial({map:tex(shc,true,false),transparent:true,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1}));shade.userData.neo=true;shade.renderOrder=2;st.group.add(shade);
  // Fallen leaf litter at the verge, distributed in dense little clusters.
  const leafGeo=new THREE.PlaneGeometry(.12,.07);leafGeo.rotateX(-Math.PI/2);const rows=[[],[],[]];
  for(let k=0;k<rt.n;k+=3){const [tx,tz]=tangent(rt,k);for(let j=0;j<3;j++){const side=sr()<.5?1:-1,off=halfW+.45+sr()*1.15,x=rt.x[k]-tz*off*side,z=rt.z[k]+tx*off*side;rows[(j+k)%3].push([x,H(x,z)+.39,z,.6+sr(),1,.6+sr()]);}}
  for(let j=0;j<3;j++)inst(leafGeo,new THREE.MeshBasicMaterial({color:[0xbc8738,0xd5aa52,0x936036][j],side:THREE.DoubleSide}),rows[j]);
  st.group.userData.parkAutumnArt=true;
  // Roadside reservoir with a visible shoreline and animated sun glints.
  const [wc,wg]=canvas(512,512);wg.fillStyle="#367b91";wg.fillRect(0,0,512,512);
  const wrng=rng(892);for(let k=0;k<18000;k++){const x=wrng()*512,y=wrng()*512;wg.fillStyle=k%3===0?"rgba(185,226,229,.12)":"rgba(18,62,81,.13)";wg.fillRect(x,y,2+wrng()*14,.4+wrng()*1.4);}
  const wtex=tex(wc);wtex.repeat.set(18,8);const waterMat=mat(0xffffff,{map:wtex,roughness:.22,metalness:.12,emissive:0x193d46,emissiveIntensity:.12});
  // Put this reservoir above its local basin and carve a sloping bank, instead of burying it below the terrain.
  const waterY=H(lx,lz)+.16,bankY=waterY+.07;
  if(st.terr){const g=st.terr.geometry,p0=g.attributes.position,v=new THREE.Vector3(),mw=st.terr.matrixWorld;st.terr.updateMatrixWorld(true);
    for(let k=0;k<p0.count;k++){v.fromBufferAttribute(p0,k).applyMatrix4(mw);const a=(v.x-lx)*ltx+(v.z-lz)*ltz,b=-(v.x-lx)*ltz+(v.z-lz)*ltx,rr=Math.hypot(a/lakeLength,b/lakeWidth);if(rr<1.2&&near(v.x,v.z,60)[0]>halfW+10){const blend=1-smooth(1.0,1.2,rr);p0.setY(k,p0.getY(k)+(waterY-.42-v.y)*blend);}}
    p0.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere();}

  const water=add(new THREE.CircleGeometry(1,96),waterMat,lx,waterY,lz,lakeLength,lakeWidth,1);water.rotation.set(-Math.PI/2,0,-lakeAngle);
  const shore=add(new THREE.RingGeometry(1,1.05,96),stone,lx,bankY,lz,lakeLength,lakeWidth,1);shore.rotation.copy(water.rotation);
  const rippleMat=new THREE.MeshBasicMaterial({color:0xc3e8ef,transparent:true,opacity:.36,depthWrite:false});
  const rippleRows=[];for(let k=0;k<24;k++){const a=(rnd()-.5)*lakeLength*1.4,b=(rnd()-.5)*lakeWidth*1.3;if((a/lakeLength)**2+(b/lakeWidth)**2>.8)continue;const x=lx+ltx*a-ltz*b,z=lz+ltz*a+ltx*b;rippleRows.push([x,waterY+.05,z,2+rnd()*6,.015,.12]);}
  const rippleMesh=inst(box,rippleMat,rippleRows);if(rippleMesh){const axis=new THREE.Vector3(0,1,0);q.setFromAxisAngle(axis,-lakeAngle);rippleRows.forEach((a,i)=>{p.set(a[0],a[1],a[2]);sc.set(a[3],a[4],a[5]);m4.compose(p,q,sc);rippleMesh.setMatrixAt(i,m4);});rippleMesh.instanceMatrix.needsUpdate=true;rippleMesh.userData.parkWaterRipples=true;}
  st.anim.push(t=>{rippleMat.opacity=.26+.11*Math.sin(t*1.3);wtex.offset.set((t*.006)%1,(t*.003)%1);});

  // Manhattan-inspired skyline beyond the park boundary.
  const windows=mat(0xffffff,{map:T.windows,roughness:.45,metalness:.15});
  const skylineRows=new Map();
  const skylineAdd=(geo,m,x,y,z,sx,sy,sz)=>{const key=geo.uuid+":"+m.uuid;if(!skylineRows.has(key))skylineRows.set(key,{geo,m,rows:[]});skylineRows.get(key).rows.push([x,y,z,sx,sy,sz]);};
  const rooftopMat=mat(0x718e9f);
  for(let side of [-1,1])for(let j=0;j<23;j++){
    const x=cx+side*((xmax-xmin)/2+115+rnd()*90),z=zmin-70+j*(zmax-zmin+140)/22;
    const width=26+rnd()*36,depth=35+rnd()*35,h=55+rnd()*170;
    const style=j%4;
    skylineAdd(box,windows,x,base+h*.4,z,width,h*.8,depth);
    skylineAdd(box,windows,x,base+h*.88,z,width*(style===0?.58:.84),h*.16,depth*.78);
    if(style===0){skylineAdd(box,stone,x,base+h*.99,z,width*.38,h*.11,depth*.4);skylineAdd(cyl,iron,x,base+h*1.10,z,.5,h*.15,.5);}
    else if(style===1){skylineAdd(box,rooftopMat,x,base+h*.96,z,width*.7,2,depth*.72);}
    if(j%3===0)skylineAdd(box,stone,x,base+5,z,width+3,10,depth+2);
  }

  for(const {geo,m,rows} of skylineRows.values())inst(geo,m,rows);
  st.group.userData.parkSkylineBatches=skylineRows.size;

  // Daylight dome, independent of the real-world atmospheric modules.
  const [skyCanvas,skyCtx]=canvas(512,512),skyGrad=skyCtx.createLinearGradient(0,0,0,512);
  skyGrad.addColorStop(0,"#438acb");skyGrad.addColorStop(.38,"#8ec8ef");skyGrad.addColorStop(.51,"#dbeef6");skyGrad.addColorStop(1,"#a5bf9e");
  skyCtx.fillStyle=skyGrad;skyCtx.fillRect(0,0,512,512);
  // Wrap cloud gradients across the longitude seam; preserve the scene RNG sequence.
  for(let k=0;k<35;k++){
    const x=rnd()*512,y=100+rnd()*106,rad=10+rnd()*35;
    for(const dx of [-512,0,512]){
      const px=x+dx;if(px+rad<0||px-rad>512)continue;
      const g=skyCtx.createRadialGradient(px,y,0,px,y,rad);
      g.addColorStop(0,"rgba(255,255,255,.28)");
      g.addColorStop(1,"rgba(255,255,255,0)");
      skyCtx.fillStyle=g;skyCtx.fillRect(px-rad,y-rad,rad*2,rad*2);
    }
  }
  const skyGroup=new THREE.Group(),dome=new THREE.Mesh(new THREE.SphereGeometry(13000,48,24),new THREE.MeshBasicMaterial({map:tex(skyCanvas,true,false),side:THREE.BackSide,fog:false,depthWrite:false,depthTest:false}));
  dome.renderOrder=-.1;dome.frustumCulled=false;skyGroup.add(dome);r.scene.add(skyGroup);st.sky=skyGroup;
  // Original stylized NYC street characters; never enter the bike lane.
  const humanGeo={head:new THREE.SphereGeometry(.125,12,9),body:new THREE.CapsuleGeometry(.18,.30,3,10),limb:new THREE.CapsuleGeometry(.055,.25,3,8),leg:new THREE.CapsuleGeometry(.075,.31,3,8),shoe:new THREE.BoxGeometry(.16,.11,.26)};
  const palette=new Map(),paint=(v)=>{if(!palette.has(v))palette.set(v,mat(v));return palette.get(v)};
  const person=(x,z,angle,type,phase)=>{
    const root=new THREE.Group();root.position.set(x,H(x,z)+.02,z);root.rotation.y=angle;root.userData.neo=true;st.group.add(root);
    const looks={runner:[0x16a2aa,0x283344,0xc78f67],tourist:[0xd7a745,0x334760,0x8c5740],sax:[0x292b37,0x22242c,0x916343],liberty:[0x6aab91,0x6aab91,0x86b9a0],hero:[0xbd2636,0x1c417f,0xbd2636],broadway:[0xe5e2db,0x25232c,0xdfad83],vendor:[0xf0e1ba,0x343c4b,0xa06d49]};
    const [shirt,pants,skin]=looks[type],sm=paint(skin),tm=paint(shirt),pm=paint(pants),black=paint(0x292c30);
    add(humanGeo.head,sm,0,1.62,0,1,1,1,root);
    add(humanGeo.body,tm,0,1.18,0,1,1,.72,root);
    const arms=[],legs=[];
    for(const side of [-1,1]){
      const shoulder=new THREE.Group();shoulder.position.set(side*.22,1.4,0);root.add(shoulder);
      add(humanGeo.limb,tm,0,-.16,0,1,1,1,shoulder);add(humanGeo.head,sm,0,-.34,0,.42,.48,.42,shoulder);arms.push(shoulder);
      const hip=new THREE.Group();hip.position.set(side*.09,.91,0);root.add(hip);add(humanGeo.leg,pm,0,-.22,0,1,1,1,hip);add(humanGeo.leg,pm,0,-.59,0,.83,.85,.83,hip);add(humanGeo.shoe,black,0,-.83,.055,1,1,1,hip);legs.push(hip);
    }
    if(type==="hero"){for(const side of [-1,1]){const eye=add(sphere,cream,side*.055,1.635,.108,.043,.026,.018,root);eye.rotation.z=side*.4;}add(box,black,0,1.23,.145,.07,.1,.016,root);}
    else if(type==="liberty"){add(cyl,tm,0,.58,0,.34,1.12,.34,root);add(cyl,tm,0,1.74,0,.135,.075,.135,root);
      for(let k=0;k<7;k++){const a=k*Math.PI/3,sp=add(new THREE.ConeGeometry(.035,.15,5),tm,Math.sin(a)*.13,1.8,Math.cos(a)*.13,1,1,1,root);sp.rotation.z=-Math.sin(a)*.65;sp.rotation.x=Math.cos(a)*.65;}
      arms[1].rotation.z=2.65;add(cyl,paint(0xd7ae59),.39,1.95,0,.04,.27,.04,root);add(sphere,paint(0xffb741),.39,2.11,0,.07,.10,.07,root);
    }else if(type==="sax"){add(cyl,black,0,1.74,0,.15,.08,.15,root);add(cyl,black,0,1.69,0,.205,.025,.205,root);arms[0].rotation.x=-.8;arms[1].rotation.x=-1.05;const gold=paint(0xd8ac48),tube=new THREE.TorusGeometry(.13,.038,8,20,Math.PI);const sax=add(tube,gold,.06,1.06,.24,1,1,1,root);sax.rotation.z=Math.PI;add(cyl,gold,.17,1.22,.24,.07,.20,.07,root);}
    else if(type==="tourist"){add(box,paint(0xb43e37),0,1.2,-.19,.28,.4,.15,root);}
    else if(type==="broadway"){add(cyl,black,0,1.77,0,.13,.16,.13,root);add(cyl,black,0,1.69,0,.2,.035,.2,root);arms[1].rotation.z=1.2;}
    else {add(sphere,tm,0,1.7,0,.14,.07,.14,root);add(box,tm,0,1.69,.12,.22,.035,.13,root);}
    const walk=type==="runner"||type==="tourist";root.userData.parkCharacter=type;
    st.anim.push(t=>{if(window.__rvVRScenic){root.visible=false;return;}const cam=r.camera.position,dist=Math.hypot(cam.x-root.position.x,cam.z-root.position.z);root.visible=dist<180&&!root.userData.parkReplaced;if(!root.visible)return;const a=Math.sin(t*(type==="runner"?7:3)+phase);if(walk){arms[0].rotation.x=a*.65;arms[1].rotation.x=-a*.65;legs[0].rotation.x=-a*.65;legs[1].rotation.x=a*.65;}else if(type==="hero"||type==="broadway"){arms[1].rotation.z=1.6+a*.32;arms[1].rotation.x=-.3;}else if(type==="sax"){root.rotation.z=.025*a;}});
    return root;
  };

  const zones=[
    {name:"MANHATTAN GATE",people:["tourist","liberty","hero","vendor"],color:0xc8b59a},
    {name:"ARTISTS WALK",people:["sax","broadway","tourist","sax"],color:0xc8a58a},
    {name:"RESERVOIR",people:["tourist","runner","tourist","vendor"],color:0xa4b5b2},
    {name:"NORTH WOODS",people:["runner","tourist","runner"],color:0x8a795d},
    {name:"SPORTS FIELD",people:["runner","runner","vendor","tourist"],color:0x9bb68a},
    {name:"GRAND PLAZA",people:["hero","liberty","broadway","vendor","sax"],color:0xbda998}
  ];
  const at=(d,side,off)=>{const i=Math.min(rt.n-1,Math.round(d/rt.total*(rt.n-1))),[tx,tz]=tangent(rt,i),x=rt.x[i]-tz*off*side,z=rt.z[i]+tx*off*side;return {x,z,y:H(x,z),tx,tz,i};};
  const zoneMat=zones.map(z=>mat(z.color));
  const place=(d,side,off,fn)=>{const a=at(d,side,off);if(near(a.x,a.z,70)[0]<halfW+off*.15)return;const g=new THREE.Group();g.position.set(a.x,a.y,a.z);g.rotation.y=Math.atan2(a.tz*side,-a.tx*side);g.userData.neo=true;st.group.add(g);fn(g,a);};
  // Stone paving strips, aligned with the route; sidewalks stay off the asphalt.
  // Continuous ribbon sidewalks following terrain and bends, no floating rectangular slabs.
  for(const side of [-1,1])for(let zi=0;zi<6;zi++){
    const start=Math.floor(zi*(rt.n-1)/6),end=Math.floor((zi+1)*(rt.n-1)/6),pos=[],uv=[],ix=[];
    for(let k=start;k<=end;k++){const [tx,tz]=tangent(rt,k);for(const off of [halfW+1.7,halfW+4.8]){const x=rt.x[k]-tz*off*side,z=rt.z[k]+tx*off*side;pos.push(x,H(x,z)+.10,z);uv.push((off-halfW)/3,(k-start)*1.6);}if(k>start){const i=(k-start)*2;ix.push(i-2,i-1,i,i-1,i+1,i);}}
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setIndex(ix);geo.computeVertexNormals();zoneMat[zi].side=THREE.DoubleSide;const m=new THREE.Mesh(geo,zoneMat[zi]);m.userData.neo=true;st.group.add(m);
  }
  // Layered planting beds, rock outcrops and iron fences on route-safe shoulders.
  const foliage=[0x527b37,0x729247,0x8ba54f,0x415e35].map(v=>mat(v));
  const blossoms=[0xf3d0bb,0xeabb56,0xb98ac9,0xeef0d2].map(v=>mat(v));
  const shrubRows=[[],[],[],[]],flowerRows=[[],[],[],[]],rockRows=[],railRows=[],postRows=[];
  const step=Math.max(2,Math.round(rt.n/650));
  for(let k=3;k<rt.n-3;k+=step){const [tx,tz]=tangent(rt,k),zone=Math.min(5,Math.floor(k/rt.n*6));for(const side of [-1,1]){
    const off=halfW+6.4+rnd()*3,x=rt.x[k]-tz*off*side,z=rt.z[k]+tx*off*side;
    if(near(x,z,30)[0]<halfW+5||closeLake(x,z,8))continue;
    const y=H(x,z),rad=.55+rnd()*.8,kind=(k+zone)%4;
    if(zone===0||zone===1||zone===5){shrubRows[kind].push([x,y+.32,z,rad,.55,rad*.8]);if(rnd()<.75)for(let j=0;j<5;j++){const a=rnd()*6.28,d=rnd()*.7;flowerRows[(kind+j)%4].push([x+Math.cos(a)*d,y+.48+rnd()*.17,z+Math.sin(a)*d,.13,.11,.13]);}}
    if(zone===3&&rnd()<.48){const d=1+rnd()*2;rockRows.push([x,y+.30,z,d,.45+rnd()*.8,d*.62]);}
    if((zone===2||zone===0||zone===5)&&k%(step*2)<step){const off2=halfW+5.8,xx=rt.x[k]-tz*off2*side,zz=rt.z[k]+tx*off2*side;postRows.push([xx,H(xx,zz)+.50,zz,.045,1,.045]);}
  }}
  for(let j=0;j<4;j++){inst(sphere,foliage[j],shrubRows[j]);inst(sphere,blossoms[j],flowerRows[j]);}inst(new THREE.IcosahedronGeometry(1,1),mat(0x8b8879),rockRows);inst(cyl,iron,postRows);
  // Ribbon kerbs align with the actual road grade; no changes to GPX or resistance.
  for(const side of [-1,1]){
    const pos=[],ix=[];
    for(let k=0;k<rt.n;k++){const [tx,tz]=tangent(rt,k);for(const off of [halfW+.12,halfW+.40]){const x=rt.x[k]-tz*off*side,z=rt.z[k]+tx*off*side;pos.push(x,ry[k]-.04,z);}if(k){const j=2*k;ix.push(j-2,j-1,j,j-1,j+1,j);}}
    const geo=new THREE.BufferGeometry();geo.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));geo.setIndex(ix);geo.computeVertexNormals();const m=new THREE.Mesh(geo,mat(0xc7c4b8,{side:THREE.DoubleSide}));m.userData.neo=true;st.group.add(m);
  }
  // A more readable original skyline: two landmark silhouettes, inspired by New York architecture.
  const landmark=(d,side)=>place(d,side,halfW+65,(g)=>{const facade=windows;
    add(box,facade,0,14,0,24,28,17,g);for(const x of [-7,7]){add(box,facade,x,42,0,9,35,11,g);add(box,stone,x,62,0,11,5,13,g);add(new THREE.ConeGeometry(7,14,4),mat(0x6b7a7b),x,71,0,1,1,1,g);}add(box,stone,0,27,0,25,.9,18,g);});
  landmark(480,-1);landmark(2350,lside===1?-1:1);
  // Feature garden and historic-looking stone bridge beside the road.
  const stoneArch=(g)=>{const rockMat=mat(0x9d9586),cap=mat(0xc2b7a4);const tor=new THREE.TorusGeometry(3.3,.65,9,30,Math.PI);
    for(const z of [-1.5,1.5]){add(tor,rockMat,0,2.3,z,1,1,1,g);for(const x of [-3.3,3.3])add(box,rockMat,x,1.15,z,1.3,2.3,1.3,g);add(box,cap,0,6.0,z,8,.25,.35,g);}
    add(box,rockMat,0,5.55,0,8,.60,3.6,g);for(let j=-3;j<=3;j++)for(const z of [-1.65,1.65])add(box,cap,j,6.35,z,.25,.65,.25,g);};
  place(3340,-1,halfW+17,stoneArch);
  st.group.userData.parkLandscapePremium=true;
  const archGeo=new THREE.TorusGeometry(4,.45,8,36,Math.PI),pillarGeo=new THREE.BoxGeometry(.85,4,.85);
  const arch=(g)=>{for(const x of [-4,4]){add(pillarGeo,stone,x,2,0,1,1,1,g);add(box,cream,x,.22,0,1.15,.44,1.15,g);}add(archGeo,stone,0,3.7,0,1,1,1,g);};
  const gazebo=(g)=>{add(cyl,stone,0,.15,0,4,.3,4,g);for(let j=0;j<8;j++){const a=j*Math.PI/4;add(cyl,cream,Math.cos(a)*3.2,1.8,Math.sin(a)*3.2,.17,3.3,.17,g);}add(new THREE.ConeGeometry(4.2,1.7,8),green,0,4.25,0,1,1,1,g);};
  const fountain=(g)=>{add(cyl,stone,0,.26,0,4,.52,4,g);add(cyl,mat(0x609cae,{roughness:.2}),0,.54,0,3.6,.06,3.6,g);add(cyl,stone,0,.94,0,.48,1.0,.48,g);add(cyl,stone,0,1.4,0,1.45,.24,1.45,g);add(cyl,stone,0,1.75,0,.25,.68,.25,g);
    const jets=[];for(let k=0;k<8;k++){const a=k*Math.PI/4,j=add(sphere,paint(0xb4e1ec),0,1.9,0,.09,.12,.09,g);jets.push([j,a]);}st.anim.push(t=>{if(r.camera.position.distanceTo(g.position)>180)return;for(const [j,a] of jets){const v=(t*.8+a*.12)%1;j.position.set(Math.cos(a)*v*2.6,1.9+3*v*(1-v)-1.4*v,Math.sin(a)*v*2.6);}});
  };
  const stage=(g)=>{add(box,wood,0,.35,0,8,.7,4,g);add(box,iron,0,3.4,-1.6,8,.22,.25,g);for(const x of [-3.7,3.7]){add(box,iron,x,1.9,-1.6,.18,3.8,.18,g);add(box,iron,x*.8,1.25,1.15,.65,1.4,.6,g);}add(box,paint(0x7a344e),0,2,-1.45,7,2.7,.12,g);};
  const court=(g)=>{add(box,paint(0x427866),0,.045,0,12,.09,20,g);for(const z of [-9.7,9.7,0])add(box,cream,0,.1,z,12,.025,.075,g);for(const x of [-5.8,5.8])add(box,cream,x,.1,0,.075,.025,20,g);for(const z of [-8,8]){add(cyl,iron,0,1.65,z,.08,3.3,.08,g);add(box,cream,0,3.1,z*.93,1.8,1.05,.12,g);const rim=add(new THREE.TorusGeometry(.23,.025,6,18),paint(0xe06a36),0,2.88,z*.87,1,1,1,g);rim.rotation.x=Math.PI/2;}};
  place(125,1,halfW+13,g=>arch(g));place(385,-1,halfW+18,g=>gazebo(g));
  place(1160,1,halfW+12,g=>stage(g));place(1550,-1,halfW+16,g=>fountain(g));
  place(2220,1,halfW+15,g=>gazebo(g));place(2580,-1,halfW+12,g=>{for(let k=-3;k<=3;k++){add(box,wood,k*2,.55,0,1.6,.12,.55,g);}});
  place(3210,1,halfW+12,g=>arch(g));place(3650,-1,halfW+18,g=>gazebo(g));
  place(4220,1,halfW+19,g=>court(g));place(4630,-1,halfW+15,g=>court(g));
  place(5280,1,halfW+16,g=>fountain(g));place(5680,-1,halfW+14,g=>stage(g));
  st.zones=zones;
  // A readable scene roughly every 100 metres, not isolated figures a block away.
  const themeColors=[0x355779,0x8e3947,0x438d9e,0x506b38,0x29674d,0x9b6330];
  const label=(g,txt,zi,w=5,h=1.25,y=3.4,z=0)=>{const [can,ctx]=canvas(768,192);ctx.fillStyle="#"+themeColors[zi].toString(16).padStart(6,"0");ctx.fillRect(0,0,768,192);ctx.strokeStyle="#ffeac2";ctx.lineWidth=9;ctx.strokeRect(8,8,752,176);ctx.fillStyle="#fff7e7";ctx.font="bold 57px Arial";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(txt,384,96,720);const m=add(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:tex(can,true,false),side:THREE.DoubleSide}),0,y,z,1,1,1,g);return m;};
  const pavement=mat(0xb9aa92),gold=mat(0xb58a44),red=mat(0xb84537),white=mat(0xe8e4d6),blue=mat(0x3d6795);
  const canopy=(g,zi)=>{add(box,pavement,0,.12,0,6,.24,3.2,g);for(const x of [-2.6,2.6])for(const z of [-1.2,1.2])add(cyl,iron,x,1.65,z,.065,3.3,.065,g);for(let j=0;j<8;j++)add(box,j%2?white:mat(themeColors[zi]),-2.8+j*.8,3.4,0,.8,.15,3.5,g);};
  const subway=(g)=>{add(box,pavement,0,.12,0,6,.24,3.4,g);for(const x of [-2.7,2.7]){add(cyl,iron,x,1.55,0,.09,3.1,.09,g);add(sphere,mat(0x80cb86,{emissive:0x27452b}),x,3.18,0,.22,.22,.22,g);add(box,green,x*.55,.55,0,2.5,1.1,.16,g);}label(g,"SUBWAY · NYC",0,5.3,1.1,2.5,.15);};
  const music=(g)=>{add(box,wood,0,.26,0,6,.52,3.8,g);add(box,red,0,2.1,-1.6,5.8,3.1,.15,g);for(const x of [-2.5,2.5]){add(box,iron,x,1.1,.4,.65,1.4,.5,g);add(cyl,gold,x*.7,1.8,-.4,.045,1.6,.045,g);}label(g,"LIVE JAZZ",1,5.5,1.1,3.8,-1.4);};
  const boathouse=(g)=>{add(box,wood,0,.25,0,7,.5,4,g);for(const x of [-3,3])for(const z of [-1.6,1.6])add(cyl,cream,x,1.6,z,.12,3,.12,g);const roof=add(new THREE.CylinderGeometry(0,1,1,4),green,0,3.55,0,5.2,1.5,3.2,g);roof.rotation.y=Math.PI/4;label(g,"LAKE VIEW",2,5.2,1,2.4,1.7);};
  const woodland=(g)=>{for(const x of [-2.4,2.4]){add(box,stone,x,1.15,0,1.1,2.3,1.4,g);add(box,cream,x,2.35,0,1.35,.2,1.65,g);}add(new THREE.TorusGeometry(2.4,.46,8,28,Math.PI),stone,0,2.2,0,1,1,1,g);label(g,"NORTH WOODS",3,4.8,.8,3.1,.5);};
  const sport=(g)=>{add(box,mat(0x396c56),0,.11,0,6,.22,4,g);for(const z of [-1.8,1.8])add(box,white,0,.24,z,5.8,.025,.06,g);add(cyl,iron,0,1.55,-1.4,.08,3.1,.08,g);add(box,white,0,2.9,-1.25,1.6,.9,.12,g);const rim=add(new THREE.TorusGeometry(.25,.035,6,18),red,0,2.66,-.95,1,1,1,g);rim.rotation.x=Math.PI/2;label(g,"RUN CLUB",4,4.7,.85,3.9,-1.4);};
  const plaza=(g)=>{canopy(g,5);label(g,"BROADWAY · NYC",5,5.5,1.2,3.95,.8);};
  const sceneFns=[subway,music,boathouse,woodland,sport,plaza];
  const sceneCount=[0,0,0,0,0,0];
  for(let zi=0;zi<6;zi++)for(let j=0;j<9;j++){
    const d=zi*1000+65+j*101,side=j%2?1:-1;
    // Place the main landmark on a pavement terrace facing the approach, not hidden behind trees.
    const a=at(d,side,halfW+10.5);
    if(near(a.x,a.z,45)[0]<halfW+6.2)continue;
    const g=new THREE.Group();g.position.set(a.x,a.y+.18,a.z);g.rotation.y=Math.atan2(-a.tx,-a.tz)+side*.42;g.userData.neo=true;g.userData.parkTheme=zi;g.userData.parkThemeDistance=d;st.group.add(g);
    sceneFns[zi](g);sceneCount[zi]++;
    // Crowds are grouped at both ends of the scene, safely outside the cycling lane.
    for(let k=0;k<4;k++){const dd=d-15+k*8,loc=at(dd,side,halfW+2.55+(k%2)*.55);if(near(loc.x,loc.z,30)[0]<halfW+1.5)continue;
      const type=zones[zi].people[(j+k)%zones[zi].people.length];
      const p=person(loc.x,loc.z,Math.atan2(-loc.tx,-loc.tz)+side*.4,type,k+j*.7);
      p.userData.parkTheme=zi;p.userData.parkThemeDistance=dd;
      if(type==="hero"||type==="liberty"||type==="sax")p.scale.setScalar(1.35);
      // Make a thematic performer visible above the crowd in entrance/plaza scenes.
      if((zi===0||zi===5)&&k===2&&j%3===0){const pp=at(d+2,side,halfW+6.6),statue=person(pp.x,pp.z,Math.atan2(-pp.tx,-pp.tz),"liberty",j);statue.scale.setScalar(2.7);statue.userData.parkTheme=zi;statue.userData.parkThemeDistance=d+2;}
    }
  }
  st.group.userData.parkThemeCounts=sceneCount;
  // Use the existing rigged Meshy spectator close to the road; preserve the distinctive costumes.
  const people=[];st.group.traverse(o=>{if(o.userData.parkCharacter&&["runner","tourist","vendor","broadway"].includes(o.userData.parkCharacter))people.push(o);});
  const crowdPool=[];let crowdLast=-Infinity;
  new GLTFLoader().loadAsync("personas/hincha.glb").then(g=>{
    if(!st.group.parent)return;
    const clips=g.animations||[],clip=clips.find(a=>a.name.startsWith("Cheer"))||clips[0];
    for(let k=0;k<16;k++){
      const model=SkeletonUtils.clone(g.scene);model.visible=false;
      const group=new THREE.Group(), fit=new THREE.Group();group.userData.neo=true;group.add(fit);fit.add(model);
      model.traverse(o=>{if(o.isMesh){o.frustumCulled=false;o.userData.neo=true;}});
      const mixer=new THREE.AnimationMixer(model);if(clip){const act=mixer.clipAction(clip);act.play();act.time=k*.19;act.timeScale=.7+k*.025;}
      mixer.update(0);model.updateMatrixWorld(true);
      // Normalize the animated model on an external parent: animation tracks must never overwrite this scale.
      model.traverse(o=>{if(o.isSkinnedMesh){o.skeleton.update();o.computeBoundingBox();}});
      const bb=new THREE.Box3().setFromObject(model),height=bb.max.y-bb.min.y;
      if(!Number.isFinite(height)||height<=0)continue;
      fit.scale.setScalar(1.72/height);fit.position.set(-(bb.min.x+bb.max.x)*.5*fit.scale.x,-bb.min.y*fit.scale.y,-(bb.min.z+bb.max.z)*.5*fit.scale.z);
      st.group.add(group);crowdPool.push({group,model,fit,mixer,source:null,lastFit:0});
    }
    st.group.userData.parkMeshyPeople=crowdPool.length;st.group.userData.parkCrowdScaleFix=true;
  }).catch(e=>console.warn("[park crowd]",e));
  let crowdPrev=0;
  st.anim.push(t=>{
    if(window.__rvVRScenic){for(const q of crowdPool){q.model.visible=false;if(q.source)q.source.userData.parkReplaced=false;q.source=null;}crowdLast=-Infinity;crowdPrev=t;return;}
    if(!crowdPool.length)return;
    const dt=Math.min(.1,Math.max(0,t-crowdPrev));crowdPrev=t;
    if(t-crowdLast>.3||Math.abs((s.d||0)-(st.crowdDistance||0))>25){crowdLast=t;st.crowdDistance=s.d||0;const cam=r.Me((st.crowdDistance+18)%rt.total);
      const near=people.map(o=>[Math.hypot(o.position.x-cam.x,o.position.z-cam.z),o]).filter(a=>a[0]<90).sort((a,b)=>a[0]-b[0]).slice(0,crowdPool.length);
      for(let i=0;i<crowdPool.length;i++){const q=crowdPool[i];if(q.source)q.source.userData.parkReplaced=false;q.source=near[i]?.[1]||null;q.model.visible=!!q.source;if(q.source){q.group.position.copy(q.source.position);q.group.rotation.copy(q.source.rotation);q.source.userData.parkReplaced=true;}}
    }
    for(const e of crowdPool)if(e.source){e.mixer.update(dt);
      if(t-e.lastFit>.45){e.lastFit=t;e.fit.position.set(0,0,0);e.fit.scale.setScalar(1);e.group.updateMatrixWorld(true);e.model.traverse(o=>{if(o.isSkinnedMesh){o.skeleton.update();o.computeBoundingBox();}});
        const bb=new THREE.Box3().setFromObject(e.model),inv=e.group.matrixWorld.clone().invert();bb.applyMatrix4(inv);const h=bb.max.y-bb.min.y;
        if(Number.isFinite(h)&&h>.0001){const scale=1.72/h;e.fit.scale.setScalar(scale);e.fit.position.set(-(bb.min.x+bb.max.x)*.5*scale,-bb.min.y*scale,-(bb.min.z+bb.max.z)*.5*scale);}
      }
      e.source.visible=false;}
  });
  // Four local visual pacers using the real cycling model; no account, ranking or draft.
  st.parkPacers=[];
  if(typeof r.makeRider==="function"&&typeof r.animRider==="function")for(let k=0;k<4;k++){
    const rider=r.makeRider();rider.userData.rvKeep=true;rider.userData.parkPacer=true;rider.userData.parkProfile={gender:k%2?"m":"h",kit:["rojo","celeste","verde","amarillo"][k],skin:["clara","morena","negra","clara"][k]};rider.visible=false;st.group.add(rider);st.parkPacers.push(rider);
    const kits=["rutaviva","azul","celeste","rutaviva"];try{r.fx&&r.fx.dressRider(rider,kits[k]);}catch{}
    const qstate={wheel:0,crank:0,v:7.4+k*.3,ftp:225,cad:85,p:160,grade:0};let lastT=null,d=20+k*13,lastD=s.d||0;
    st.anim.push(t=>{if(window.__rvVRScenic){rider.visible=false;lastT=t;return;}const dt=lastT===null?0:Math.min(.1,Math.max(0,t-lastT));lastT=t;const own=s.d||0;if(Math.abs(own-lastD)>180||Math.abs(d-own)>500)d=(own+20+k*13)%rt.total;lastD=own;d=(d+qstate.v*dt)%rt.total;
      const a=r.Me(d),b=r.Me((d+6)%rt.total),c=r.Me((d+rt.total-6)%rt.total);
      const dx=b.x-c.x,dz=b.z-c.z,l=Math.hypot(dx,dz)||1,lane=(k%2?1:-1)*1.25;
      rider.position.set(a.x-dz/l*lane,a.y+.25,a.z+dx/l*lane);rider.lookAt(rider.position.x+dx/l,rider.position.y+(b.y-c.y)/12,rider.position.z+dz/l);qstate.grade=a.grade||0;
      rider.visible=!!rider.userData.rvPremiumReady&&r.camera.position.distanceTo(rider.position)<220;r.animRider(dt,rider,qstate);
    });
  }

  // Road material remains on the existing physics mesh.
  st.styleRoad=()=>{
    const m=st.road.material;if(!m||m.userData.park)return;
    st.roadOrig=st.roadOrig||{m,map:m.map,bump:m.bumpMap,rough:m.roughnessMap,r:m.roughness,mt:m.metalness,color:m.color&&m.color.clone()};
    if(m.map)T.road.repeat.copy(m.map.repeat);
    m.map=T.road;m.bumpMap=null;m.roughnessMap=null;m.roughness=.86;m.metalness=0;
    if(m.color)m.color.set(0xffffff);m.userData.park=true;m.needsUpdate=true;
  };st.styleRoad();
  // Park lamps and benches; use shared geometry and bounded draw calls.
  const poles=[],bases=[],lights=[],seats=[],backs=[];
  for(let k=0;k<rt.n;k+=12){const [tx,tz]=tangent(rt,k),side=k%24?1:-1,off=halfW+2.5;
    const x=rt.x[k]-tz*off*side,z=rt.z[k]+tx*off*side,y=H(x,z);
    poles.push([x,y+2.25,z,.085,4.5,.085]);bases.push([x,y+.16,z,.24,.32,.24]);lights.push([x,y+4.55,z,.23,.31,.23]);
    if(k%36===0){const o=add(box,wood,x-tz*1.4*side,y+.55,z+tx*1.4*side,2,.12,.55);o.rotation.y=Math.atan2(-tz,tx);const b=add(box,wood,x-tz*1.8*side,y+.95,z+tx*1.8*side,2,.55,.10);b.rotation.y=o.rotation.y;}
  }
  inst(cyl,iron,poles);inst(cyl,stone,bases);inst(sphere,mat(0xfff2c4,{emissive:0x443b19}),lights);
  const signAt=(d,txt,station=false)=>{
    const i=Math.min(rt.n-1,Math.round(d/rt.total*(rt.n-1))),[tx,tz]=tangent(rt,i);
    const group=new THREE.Group();group.position.set(rt.x[i],ry[i],rt.z[i]);group.rotation.y=Math.atan2(-tx,-tz);group.userData.neo=true;
    if(station){group.position.x-=tz*(halfW+5);group.position.z+=tx*(halfW+5);group.position.y=H(group.position.x,group.position.z);
      add(box,stone,0,.55,0,3,1.1,1.2,group);add(box,green,0,2.75,0,3.8,.2,2,group);
      for(const x of [-1.6,1.6])add(cyl,iron,x,1.4,0,.07,2.8,.07,group);
    }else{for(const x of [-halfW-1,halfW+1])add(box,iron,x,2.5,0,.18,5,.18,group);}
    const [can,ctx]=canvas(1024,256);ctx.fillStyle="#244e35";ctx.fillRect(0,0,1024,256);ctx.strokeStyle="#e9e6ca";ctx.lineWidth=12;ctx.strokeRect(9,9,1006,238);ctx.fillStyle="#fff";ctx.font="bold 92px Arial";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(txt,512,128,950);
    add(new THREE.PlaneGeometry(station?3.5:halfW*2+2,station?.9:1.25),new THREE.MeshBasicMaterial({map:tex(can,true,false),side:THREE.DoubleSide}),0,station?3.25:4.8,0,1,1,1,group);
    st.group.add(group);
  };
  signAt(35,"RUTAVIVA · CENTRAL PARK");for(let zi=1;zi<6;zi++)signAt(zi*1000+25,zones[zi].name);for(const d of [1500,4500]){signAt(d,"WATER / AGUA",true);st.stations.push({d,told:-1});}
  if(r.scene.background&&r.scene.background.getHex){st.bg=r.scene.background.getHex();r.scene.background.setHex(0xb8d9f1);}
  if(r.scene.fog){st.fog={c:r.scene.fog.color.getHex(),n:r.scene.fog.near,f:r.scene.fog.far};r.scene.fog.color.setHex(0xb8d9f1);r.scene.fog.near=250;r.scene.fog.far=2200;}
  // Neutral daylight and green ground bounce avoid the strong yellow cast on asphalt and foliage.
  st.group.add(new THREE.HemisphereLight(0xe4efff,0x78866a,.65));const sun=new THREE.DirectionalLight(0xfff1dc,1.15);sun.position.set(-170,260,-110);st.group.add(sun);
  w.add(st.group);
  const hud=document.createElement("div");hud.id="rvNeoHud";hud.style.cssText="position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:30;padding:6px 14px;border-radius:999px;background:rgba(25,58,37,.85);border:1px solid #b8d9a1;color:#fff;font:700 14px/1.2 Inter,system-ui,sans-serif;pointer-events:none;white-space:nowrap";document.body.appendChild(hud);st.hud=hud;
  s.loop=true;s.laps=0;window.__NEO_ON=true;r.toast&&r.toast("Central Park · "+(lang()==="en"?"Endless laps":lang()==="pt"?"Voltas sem fim":"Vueltas ilimitadas"),4000);return st;
}

function build(w, rt) {
  const r = R(), s = S(), T = textures(), rnd = rng(2026), isPark = rt.name.trim() === PARK;
  const road = roadMesh(w, rt); if (!road) return null;
  const halfW = (r.roadWidth || 7) / 2;
  const near = nearIndex(rt);
  const ry = new Float32Array(rt.n);
  { const p = road.geometry.attributes.position; for (let i = 0; i < rt.n; i++) ry[i] = (p.getY(2 * i) + p.getY(2 * i + 1)) / 2; }
  let minY = Infinity; for (let i = 0; i < rt.n; i++) minY = Math.min(minY, ry[i]);
  const base = minY - 0.35;
  // relieve propio: pegado a la ruta, plano lejos
  const H = (x, z) => { const [d, i] = near(x, z, 120); if (i < 0) return base; const k = smooth(halfW + 1.5, halfW + 40, d); if(isPark){const t=i/Math.max(1,rt.n-1),woodland=Math.exp(-((t-.59)**2)/.011),waves=(Math.sin(x*.024+z*.011)*1.6+Math.cos(z*.041-x*.015)*1.2+Math.sin((x+z)*.067)*.42),hill=base+woodland*5.8+waves;return (ry[i]-.35)*(1-k)+hill*k;} return (ry[i] - 0.35) * (1 - k) + base * k; };
  const st = { world: w, rt, road, H, group: new THREE.Group(), anim: [], stations: [], hidden: [], laps: 0, fog: null, hud: null, prevHF: s.heightFn };
  st.group.name = "rv-neo";
  s.heightFn = H;
  // terreno: aplanar y vestir
  const mats = {
    ground: isPark ? new THREE.MeshStandardMaterial({map:parkTextures().grass,roughness:1}) : new THREE.MeshStandardMaterial({ map: T.grid, emissive: 0xffffff, emissiveMap: T.gridGlow, emissiveIntensity: 1.0, roughness: 0.85, metalness: 0.1, envMapIntensity: 0.12 }),
    far: new THREE.MeshStandardMaterial({ color: isPark ? 0x547d37 : 0x060a16, roughness: 0.9, metalness: 0.1, envMapIntensity: 0.1 }),
  };
  st.mats = mats;
  w.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || !o.geometry || o.geometry.type !== "PlaneGeometry") return;
    const p = o.geometry.parameters || {};
    if (o.geometry.attributes.position.count <= 4) { st.far = o; return; }
    if (!st.terr || p.widthSegments * p.heightSegments > st.terr.geometry.parameters.widthSegments * st.terr.geometry.parameters.heightSegments) st.terr = o;
  });
  if (st.terr) {
    const g = st.terr.geometry, p = g.attributes.position;
    st.terr.updateMatrixWorld(); const mw = st.terr.matrixWorld, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(mw); p.setY(i, H(v.x, v.z) - st.terr.position.y); }
    p.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere();
    const prm = g.parameters, rep = [prm.width / 30, prm.height / 30];
    mats.ground.map.repeat.set(...rep); if(mats.ground.emissiveMap) mats.ground.emissiveMap.repeat.set(...rep);
    st.terr.material = mats.ground;
  }
  if (st.far) { st.far.material = mats.far; st.far.position.y = base - 0.6; }
  if(isPark) return finishPark(st, halfW, near, ry, base);
  // niebla y luz
  if (r.scene.background && r.scene.background.getHex) { st.bg = r.scene.background.getHex(); r.scene.background.setHex(0x1a0f3a); }
  if (r.scene.fog) { st.fog = { c: r.scene.fog.color.getHex(), n: r.scene.fog.near, f: r.scene.fog.far }; r.scene.fog.color.setHex(0x1a0f3a); r.scene.fog.near = 350; r.scene.fog.far = 3200; }
  st.group.add(new THREE.HemisphereLight(0x7a6cff, 0x140a2a, 0.55));
  // cielo propio (tapa el cielo celeste)
  const sky = new THREE.Group();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(13000, 32, 16), new THREE.MeshBasicMaterial({ map: T.sky, side: THREE.BackSide, fog: false, depthWrite: false, depthTest: false }));
  dome.renderOrder = -0.9;
  const stars = new THREE.Mesh(new THREE.SphereGeometry(12800, 48, 12, 0, Math.PI * 2, 0, Math.PI * 0.48), new THREE.MeshBasicMaterial({ map: T.stars, side: THREE.BackSide, fog: false, depthWrite: false, transparent: true }));
  stars.renderOrder = -0.8;
  const [pc, pg] = canvas(256, 256); const pgr = pg.createRadialGradient(110, 100, 10, 128, 128, 128);
  pgr.addColorStop(0, "#ffd6f4"); pgr.addColorStop(0.5, "#b04cff"); pgr.addColorStop(0.95, "#2b0f5c"); pgr.addColorStop(1, "rgba(0,0,0,0)");
  pg.fillStyle = pgr; pg.beginPath(); pg.arc(128, 128, 128, 0, 6.283); pg.fill();
  const planet = new THREE.Mesh(new THREE.CircleGeometry(1600, 48), new THREE.MeshBasicMaterial({ map: tex(pc, true, false), transparent: true, fog: false, depthWrite: false }));
  planet.position.set(-6000, 3600, -9000); planet.lookAt(0, 0, 0); planet.renderOrder = -0.7;
  const ring = new THREE.Mesh(new THREE.RingGeometry(2100, 2600, 64), new THREE.MeshBasicMaterial({ color: 0xff7ad9, transparent: true, opacity: 0.35, side: THREE.DoubleSide, fog: false, depthWrite: false }));
  ring.position.copy(planet.position); ring.lookAt(0, 0, 0); ring.rotateX(1.15); ring.renderOrder = -0.6;
  sky.add(dome, stars, planet, ring); sky.frustumCulled = false; dome.frustumCulled = stars.frustumCulled = planet.frustumCulled = ring.frustumCulled = false;
  r.scene.add(sky); st.sky = sky;

  // ruta: líneas de neón encima del asfalto (mismo "pull" de profundidad que el asfalto)
  const glowMat = new THREE.MeshBasicMaterial({ map: T.roadGlow, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -12, fog: false });
  glowMat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace("#include <project_vertex>", `#include <project_vertex>
      { float dist = length(mvPosition.xyz); float pull = clamp((dist - 15.0) * 0.03, 0.0, 4.0) + 0.04;
        vec3 mvPull = mvPosition.xyz * (1.0 - pull / max(dist, 0.001)); gl_Position = projectionMatrix * vec4(mvPull, 1.0); }`);
  };
  glowMat.customProgramCacheKey = () => "neo-road-glow";
  const glow = new THREE.Mesh(road.geometry, glowMat); glow.renderOrder = 2; glow.frustumCulled = false; glow.userData.neo = true;
  st.group.add(glow); st.glow = glow;
  st.styleRoad = () => {
    const m = road.material; if (!m || m.userData.neo) return;
    const src = m.map; const rep = src ? src.repeat : new THREE.Vector2(1, 1);
    T.road.repeat.copy(rep); T.roadGlow.repeat.copy(rep);
    st.roadOrig = st.roadOrig || { m, map: m.map, bump: m.bumpMap, rough: m.roughnessMap, r: m.roughness, mt: m.metalness };
    m.map = T.road; m.bumpMap = null; m.roughnessMap = null; m.roughness = 0.28; m.metalness = 0.35; if (m.color) m.color.set(0xffffff);
    m.userData.neo = true; m.needsUpdate = true;
  };
  st.styleRoad();

  // ── edificios ──
  const box = new THREE.BoxGeometry(1, 1, 1); box.translate(0, 0.5, 0);
  const cyl = new THREE.CylinderGeometry(1, 1, 1, 24, 1); cyl.translate(0, 0.5, 0);
  const cone = new THREE.ConeGeometry(1, 1, 4, 1); cone.translate(0, 0.5, 0);
  const dome2 = new THREE.SphereGeometry(1, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2);
  const torus = new THREE.TorusGeometry(1, 0.05, 8, 48); torus.rotateX(Math.PI / 2);
  const spire = new THREE.CylinderGeometry(0.02, 0.12, 1, 6); spire.translate(0, 0.5, 0);
  const tip = new THREE.SphereGeometry(1, 8, 6);
  const winMat = (w2) => new THREE.MeshStandardMaterial({ map: w2[0], emissive: 0xffffff, emissiveMap: w2[1], emissiveIntensity: 1.2, roughness: 0.35, metalness: 0.6, envMapIntensity: 0.45 });
  const placed = [];
  const free = (x, z, rad) => { const [d] = near(x, z, 60); if (d < halfW + 9 + rad) return false; for (const q of placed) if (Math.hypot(q[0] - x, q[1] - z) < q[2] + rad + 4) return false; return true; };
  const list = { box: [], cyl: [], cone: [], dome: [], ring: [], spire: [], tip: [] };
  for (let k = 0; k < rt.n; k += 2) {
    if (rnd() > 0.55) continue;
    const [tx2, tz2] = tangent(rt, k);
    for (const side of [-1, 1]) {
      if (rnd() < 0.35) continue;
      const off = halfW + 14 + Math.pow(rnd(), 1.6) * 230;
      const x = rt.x[k] - tz2 * off * side + (rnd() - 0.5) * 10, z = rt.z[k] + tx2 * off * side + (rnd() - 0.5) * 10;
      const kind = rnd(), y0 = H(x, z) - 0.3;
      if (kind < 0.45) { const wd = 8 + rnd() * 16, dp = 8 + rnd() * 16, h = 14 + Math.pow(rnd(), 1.5) * (off > 90 ? 120 : 55), rad = Math.hypot(wd, dp) / 2; if (!free(x, z, rad)) continue; placed.push([x, z, rad]); list.box.push([x, y0, z, wd, h, dp, rnd() * 3.14, rnd() * 3 | 0]); if (h > 60) { list.spire.push([x, y0 + h, z, 1, 6 + rnd() * 10, 1]); list.tip.push([x, y0 + h + 14, z]); } }
      else if (kind < 0.7) { const rr = 5 + rnd() * 9, h = 20 + Math.pow(rnd(), 1.4) * 110; if (!free(x, z, rr)) continue; placed.push([x, z, rr]); list.cyl.push([x, y0, z, rr, h, rr, 0, rnd() * 3 | 0]); for (let q = 1; q <= 3; q++) if (rnd() < 0.7) list.ring.push([x, y0 + h * q / 4, z, rr + 2.5 + rnd() * 3, rnd() < 0.5 ? 0 : 1]); }
      else if (kind < 0.85) { const rr = 10 + rnd() * 22; if (!free(x, z, rr)) continue; placed.push([x, z, rr]); list.dome.push([x, y0, z, rr]); }
      else { const rr = 8 + rnd() * 14, h = rr * (1.2 + rnd()); if (!free(x, z, rr)) continue; placed.push([x, z, rr]); list.cone.push([x, y0, z, rr, h, rr, rnd() * 3.14, 0]); }
    }
  }
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e3 = new THREE.Euler(), p3 = new THREE.Vector3(), s3 = new THREE.Vector3();
  const inst = (geo, mat, arr, f) => { if (!arr.length) return null; const im = new THREE.InstancedMesh(geo, mat, arr.length); arr.forEach((a, i) => { f(a); m4.compose(p3, q4, s3); im.setMatrixAt(i, m4); }); im.userData.neo = true; im.frustumCulled = false; st.group.add(im); return im; };
  const wm = [winMat(T.winC), winMat(T.winM), winMat(T.winY)];
  for (let c = 0; c < 3; c++) {
    inst(box, wm[c], list.box.filter((a) => a[7] === c), (a) => { p3.set(a[0], a[1], a[2]); q4.setFromEuler(e3.set(0, a[6], 0)); s3.set(a[3], a[4], a[5]); });
    inst(cyl, wm[(c + 1) % 3], list.cyl.filter((a) => a[7] === c), (a) => { p3.set(a[0], a[1], a[2]); q4.identity(); s3.set(a[3], a[4], a[5]); });
  }
  inst(cone, new THREE.MeshStandardMaterial({ color: 0x1a0c3a, emissive: 0x6a2bff, emissiveIntensity: 0.35, roughness: 0.2, metalness: 0.8 }), list.cone, (a) => { p3.set(a[0], a[1], a[2]); q4.setFromEuler(e3.set(0, a[6], 0)); s3.set(a[3], a[4], a[5]); });
  inst(dome2, new THREE.MeshStandardMaterial({ color: 0x6fd8ff, emissive: 0x0a3a66, roughness: 0.05, metalness: 0.9, transparent: true, opacity: 0.55 }), list.dome, (a) => { p3.set(a[0], a[1], a[2]); q4.identity(); s3.setScalar(a[3]); });
  for (const c of [0, 1]) inst(torus, new THREE.MeshBasicMaterial({ color: c ? 0xff2bd6 : 0x00e5ff }), list.ring.filter((a) => a[4] === c), (a) => { p3.set(a[0], a[1], a[2]); q4.identity(); s3.setScalar(a[3]); });
  inst(spire, new THREE.MeshStandardMaterial({ color: 0x8892a8, metalness: 0.9, roughness: 0.3 }), list.spire, (a) => { p3.set(a[0], a[1], a[2]); q4.identity(); s3.set(8, a[4], 8); });
  const tips = inst(tip, new THREE.MeshBasicMaterial({ color: 0xff3355 }), list.tip, (a) => { p3.set(a[0], a[1], a[2]); q4.identity(); s3.setScalar(0.9); });
  if (tips) st.anim.push((t) => { tips.material.color.setHex(Math.sin(t * 3) > 0 ? 0xff3355 : 0x330a12); });

  // ── arcos de luz sobre la ruta ──
  const arcGeo = new THREE.TorusGeometry(halfW + 2.6, 0.32, 10, 56, Math.PI);
  const arcGeo2 = new THREE.TorusGeometry(halfW + 3.4, 0.12, 8, 56, Math.PI);
  const arcM = [new THREE.MeshBasicMaterial({ color: 0x00e5ff }), new THREE.MeshBasicMaterial({ color: 0xff2bd6 })];
  const arcs = [];
  for (let d = 200, j = 0; d < rt.total - 50; d += 250, j++) {
    const i = Math.round(d / Qn) % rt.n, [tx2, tz2] = tangent(rt, i);
    const a = new THREE.Group(); a.position.set(rt.x[i], ry[i] - 0.1, rt.z[i]); a.rotation.y = Math.atan2(-tx2, -tz2);
    const m1 = new THREE.Mesh(arcGeo, arcM[j % 2]), m2 = new THREE.Mesh(arcGeo2, arcM[(j + 1) % 2]); a.add(m1, m2); st.group.add(a); arcs.push(a);
  }
  st.anim.push((t) => { arcM[0].color.setHSL(0.52, 1, 0.5 + 0.12 * Math.sin(t * 2)); arcM[1].color.setHSL(0.88, 1, 0.55 + 0.12 * Math.sin(t * 2 + 1.5)); });

  // ── puestos de hidratación ──
  const aguaSign = textSign(tx().agua, "#00e5ff", 1024, 256);
  for (const d of [800, 1850, 2900, 3750]) {
    const i = Math.round(d / Qn) % rt.n, [tx2, tz2] = tangent(rt, i), side = 1, off = halfW + 4.2;
    const x = rt.x[i] - tz2 * off * side, z = rt.z[i] + tx2 * off * side, y = H(x, z);
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = Math.atan2(tz2 * side, -tx2 * side);
    const metal = new THREE.MeshStandardMaterial({ color: 0x1b2236, metalness: 0.9, roughness: 0.25 });
    const plat = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.8, 0.25, 32), metal); plat.position.y = 0.12;
    const edge = new THREE.Mesh(new THREE.TorusGeometry(2.7, 0.06, 8, 48), new THREE.MeshBasicMaterial({ color: 0x00e5ff })); edge.rotation.x = Math.PI / 2; edge.position.y = 0.27;
    const counter = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.0, 0.8), new THREE.MeshStandardMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0.35, metalness: 0.6, roughness: 0.05 })); counter.position.set(0, 0.75, 0.9);
    const top = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.06, 0.9), new THREE.MeshBasicMaterial({ color: 0x00e5ff })); top.position.set(0, 1.27, 0.9);
    g.add(plat, edge, counter, top);
    const bottle = new THREE.CylinderGeometry(0.07, 0.07, 0.28, 10), bm = new THREE.MeshStandardMaterial({ color: 0x4fc3ff, emissive: 0x0a4a88, transparent: true, opacity: 0.85, roughness: 0.1 });
    for (let b = 0; b < 10; b++) { const bo = new THREE.Mesh(bottle, bm); bo.position.set(-1.35 + b * 0.3, 1.44, 0.9 + (b % 2 ? 0.15 : -0.15)); g.add(bo); }
    for (const px of [-1.5, 1.5]) { const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.4, 8), metal); pole.position.set(px, 1.7, -0.6); g.add(pole); }
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 0.12, 32), metal); roof.position.set(0, 3.45, 0.2); g.add(roof);
    const rl = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.05, 8, 48), new THREE.MeshBasicMaterial({ color: 0xff2bd6 })); rl.rotation.x = Math.PI / 2; rl.position.set(0, 3.45, 0.2); g.add(rl);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.9), new THREE.MeshBasicMaterial({ map: aguaSign, transparent: true, side: THREE.DoubleSide, depthWrite: false })); sign.position.set(0, 4.1, 0.2); g.add(sign);
    // gota holográfica
    const drop = new THREE.Group();
    const hm = new THREE.MeshBasicMaterial({ color: 0x33e0ff, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false });
    const sph = new THREE.Mesh(new THREE.SphereGeometry(0.55, 24, 16), hm); const cn = new THREE.Mesh(new THREE.ConeGeometry(0.53, 0.95, 24, 1, true), hm); cn.position.y = 0.62;
    const wire = new THREE.Mesh(new THREE.SphereGeometry(0.62, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.25 }));
    drop.add(sph, cn, wire); drop.position.set(0, 5.3, 0.2); g.add(drop);
    st.anim.push((t) => { drop.rotation.y = t * 1.6; drop.position.y = 5.3 + Math.sin(t * 2 + d) * 0.18; });
    g.traverse((o) => (o.userData.neo = true));
    st.group.add(g); st.stations.push({ d, told: -1 });
  }

  // ── carteles holográficos ──
  const signs = tx().sign, cols = ["#00e5ff", "#ff2bd6", "#ffd23d", "#7cff6b", "#b388ff"];
  for (let k = 0; k < 7; k++) {
    const d = (k + 0.5) * rt.total / 7, i = Math.round(d / Qn) % rt.n, [tx2, tz2] = tangent(rt, i), side = k % 2 ? 1 : -1, off = halfW + 28 + rnd() * 25;
    const x = rt.x[i] - tz2 * off * side, z = rt.z[i] + tx2 * off * side;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(26, 6.5), new THREE.MeshBasicMaterial({ map: textSign(signs[k % signs.length], cols[k % cols.length]), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    mesh.position.set(x, H(x, z) + 16 + rnd() * 8, z); mesh.rotation.y = Math.atan2(tz2 * side, -tx2 * side);
    const y0 = mesh.position.y; st.anim.push((t) => { mesh.position.y = y0 + Math.sin(t * 0.8 + k) * 0.6; mesh.material.opacity = 0.75 + 0.25 * Math.sin(t * 3 + k); });
    st.group.add(mesh);
  }

  // ── naves que vuelan ──
  let cx = 0, cz = 0; for (let i = 0; i < rt.n; i++) { cx += rt.x[i]; cz += rt.z[i]; } cx /= rt.n; cz /= rt.n;
  const shipGeo = new THREE.CapsuleGeometry(0.9, 3.2, 4, 10); shipGeo.rotateZ(Math.PI / 2);
  const shipMat = new THREE.MeshStandardMaterial({ color: 0xdfe6f5, metalness: 0.9, roughness: 0.2, emissive: 0x112244 });
  for (let k = 0; k < 14; k++) {
    const ship = new THREE.Group(), body = new THREE.Mesh(shipGeo, shipMat);
    const trail = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.6, 7, 8, 1, true), new THREE.MeshBasicMaterial({ color: k % 2 ? 0xff2bd6 : 0x00e5ff, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }));
    trail.rotation.z = Math.PI / 2; trail.position.x = -5.5; ship.add(body, trail);
    const rad = 250 + rnd() * 650, hgt = base + 35 + rnd() * 70, sp = (0.04 + rnd() * 0.06) * (rnd() < 0.5 ? -1 : 1), ph = rnd() * 6.28;
    st.anim.push((t) => { const a = ph + t * sp; ship.position.set(cx + Math.cos(a) * rad, hgt + Math.sin(t * 0.7 + k) * 3, cz + Math.sin(a) * rad); const vx = -Math.sin(a) * sp, vz = Math.cos(a) * sp; ship.rotation.y = -Math.atan2(vz, vx); });
    st.group.add(ship);
  }
  w.add(st.group);

  // contador de vueltas
  const hud = document.createElement("div"); hud.id = "rvNeoHud";
  hud.style.cssText = "position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:30;padding:6px 14px;border-radius:999px;background:rgba(10,6,30,.72);border:1px solid #00e5ff;color:#fff;font:700 14px/1.2 Inter,system-ui,sans-serif;box-shadow:0 0 14px rgba(0,229,255,.45);pointer-events:none;white-space:nowrap";
  document.body.appendChild(hud); st.hud = hud;
  s.loop = true; s.laps = 0; window.__NEO_ON = true;
  r.toast && r.toast(tx().hello, 4000);
  return st;
}

function under(o, g) { for (let a = o; a; a = a.parent) if (a === g) return true; return false; }
function hideStuff(st) {
  st.world.traverse((o) => {
    if (o.userData.neo || o.userData.rvKeep || under(o,st.group)) return;
    for(let a=o;a;a=a.parent)if(a.userData&&(a.userData.rvKeep||(a.userData.T&&a.userData.legs&&a.userData.arms)))return;
    if (o.isInstancedMesh && o.visible && !under(o, st.group)) { o.visible = false; st.hidden.push(o); }
    const n = (o.name || "").toLowerCase();
    if ((o.isMesh) && o.visible && /poste|delinea|tacha|reflect|guard|bolardo/.test(n)) { o.visible = false; st.hidden.push(o); }
    if ((o.name === "rv-scenery" || o.name === "rv-billboard") && o.visible) { o.visible = false; st.hidden.push(o); }
  });
  // la niebla la vuelve a poner el motor al cargar: la mantenemos
  const theme = st.park ? 0xb8d9f1 : 0x1a0f3a;
  const f = R().scene.fog; if (f && f.color.getHex() !== theme) { f.color.setHex(theme); f.near = st.park ? 250 : 350; f.far = st.park ? 2200 : 3200; }
  const bg = R().scene.background; if (bg && bg.getHex && bg.getHex() !== theme) bg.setHex(theme);
  if (st.terr && st.terr.material !== st.mats.ground) st.terr.material = st.mats.ground;
  if (st.far && st.far.material !== st.mats.far) st.far.material = st.mats.far;
  st.styleRoad();
  const cb = document.getElementById("clBox"); if (cb && cb.style.display !== "none") { cb.style.display = "none"; st.clBox = cb; }
}

function teardown() {
  if (!cur) return;
  const st = cur; cur = null;
  try {
    st.group.parent && st.group.parent.remove(st.group);
    st.sky && st.sky.parent && st.sky.parent.remove(st.sky);
    for (const o of st.hidden) o.visible = true;
    const bg = R().scene.background; if (bg && bg.setHex && st.bg != null) bg.setHex(st.bg);
    const f = R().scene.fog; if (f && st.fog) { f.color.setHex(st.fog.c); f.near = st.fog.n; f.far = st.fog.f; }
    if (st.roadOrig) { const o = st.roadOrig, m = o.m; m.map = o.map; m.bumpMap = o.bump; m.roughnessMap = o.rough; m.roughness = o.r; m.metalness = o.mt; m.userData.neo = false; m.userData.park=false; if(o.color&&m.color)m.color.copy(o.color); m.needsUpdate = true; }
    st.hud && st.hud.remove();
    if (st.clBox) st.clBox.style.display = "";
  } catch (e) { console.warn("[neo]", e); }
  const s = S(); if (s) { if(st.park&&s.heightFn===st.H)s.heightFn=st.prevHF; s.loop = false; s.laps = 0; }
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  const r = R(), s = S(); if (!r || !s) return;
  if (now - lastCheck > 400) {
    lastCheck = now;
    const w = r.world && r.world(), rt = s.route, isNeo = !!(rt && [NAME, PARK].includes((rt.name || "").trim()));
    if (cur && (cur.world !== w || cur.rt !== rt || !isNeo || s.loading)) teardown();
    if (!isNeo && !s.loading && window.__NEO_ON) window.__NEO_ON = false;
    if (!cur && isNeo && w && !s.loading && roadMesh(w, rt)) { try { cur = build(w, rt); } catch (e) { console.warn("[neo]", e); teardown(); } }
    if (cur) hideStuff(cur);
  }
  if (!cur) return;
  const t = now / 1000;
  for (const f of cur.anim) f(t);
  if(cur.sky) cur.sky.position.copy(r.camera.position);
  // vueltas
  const laps = s.laps || 0;
  if (laps !== cur.laps) { if (laps > cur.laps && r.toast) r.toast(tx().lap(laps), 3500); cur.laps = laps; for (const p of cur.stations) p.told = -1; }
  const total = cur.rt.total, d = s.d || 0;
  for (const p of cur.stations) { const ahead = p.d - d; if (ahead > 0 && ahead < 120 && p.told !== laps && s.riding) { p.told = laps; r.toast && r.toast(tx().water, 2500); } }
  if(cur.park&&cur.zones&&cur.hud){const zi=Math.min(5,Math.max(0,Math.floor(d/total*6)));cur.hud.title=cur.zones[zi].name;}
  if (cur.hud) cur.hud.textContent = tx().hud(laps + 1, fmt(d / 1000), fmt((laps * total + d - (s.d0 || 0)) / 1000)).replace(lang()==='en'?'4.0 km':'4,0 km',fmt(total/1000)+' km')+(cur.park&&cur.zones?' · '+cur.zones[Math.min(5,Math.max(0,Math.floor(d/total*6)))].name:'');
}

function start() { requestAnimationFrame(frame); }
if (window.__R) start(); else addEventListener("rodillo-listo", start, { once: true });
