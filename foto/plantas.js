/* Modo foto (PC) — pasto, matas y piedras en la GPU: más de 40.000 instancias que "dan la vuelta" alrededor
   de la cámara, así avanzar no cuesta nada en la CPU. Leen los mapas: no crecen en la ruta, en el agua ni en
   lo empinado, y se juntan donde la erosión depositó tierra. Además: guardarraíl, chevrones y pájaros. */
import * as THREE from "three";
import { COMUN } from "./post.js";
const rng = (s) => () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);

function geoPasto(n, abre, simple) { // n hojas curvas por mata (5 vértices cada una; 3 a lo lejos)
  const p = [], h = [], ix = [], r = rng(n * 77 + 5);
  for (let i = 0; i < n; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * abre, x = Math.cos(a) * d, z = Math.sin(a) * d, b = r() * 6.283, cx = Math.cos(b), cz = Math.sin(b), al = .55 + r() * .45, w = (simple ? .034 : .017) + r() * .012, cu = .12 + r() * .38, k = p.length / 3;
    const P = (t, s) => [x + cx * cu * t * t * al - cz * w * s * (1 - t * .75), al * t * (1 - cu * .35 * t), z + cz * cu * t * t * al + cx * w * s * (1 - t * .75)];
    if (simple) { p.push(...P(0, 1), ...P(0, -1), ...P(1, 0)); h.push(0, 0, 1); ix.push(k, k + 1, k + 2); }
    else { p.push(...P(0, 1), ...P(0, -1), ...P(.5, 1), ...P(.5, -1), ...P(1, 0)); h.push(0, 0, .5, .5, 1); ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2, k + 2, k + 3, k + 4); } }
  return [p, h, ix];
}
function geoMata(n, seed) { // arbusto: hojas repartidas en ramas, no una bola
  const p = [], h = [], ix = [], r = rng(seed);
  for (let b = 0; b < 10; b++) { const a = b * 2.4 + r(), inc = .25 + r() * 1.0, L = .6 + r() * .5;
    for (let i = 0; i < n; i++) { const t = .2 + .8 * Math.sqrt(r()), e = .22 * t + .05, x = Math.cos(a) * Math.sin(inc) * L * t + (r() - .5) * e * 2, y = Math.max(.02, Math.cos(inc) * L * t * .95 + (r() - .5) * e * 1.6), z = Math.sin(a) * Math.sin(inc) * L * t + (r() - .5) * e * 2;
      const u = [r() - .5, r() - .5, r() - .5], v = [r() - .5, r() - .5, r() - .5], s = .075 + r() * .06, lu = Math.hypot(...u), lv = Math.hypot(...v), U = u.map((q) => q / lu * s), V = v.map((q) => q / lv * s * .55), k = p.length / 3;
      p.push(x - U[0], y - U[1], z - U[2], x + V[0], y + V[1], z + V[2], x + U[0], y + U[1], z + U[2], x - V[0], y - V[1], z - V[2]); ix.push(k, k + 1, k + 2, k, k + 2, k + 3); const q = Math.min(1, y * .75 + Math.hypot(x, z) * .3); h.push(q, q, q, q); } }
  return [p, h, ix];
}
function geoPiedra() { const g = new THREE.IcosahedronGeometry(1, 1), a = g.attributes.position, r = rng(9), c = []; for (let i = 0; i < 9; i++) c.push(new THREE.Vector3(r() - .5, r() - .5, r() - .5).normalize()); const v = new THREE.Vector3(), p = [], h = [], ix = [], ver = new Map();
  for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i); const cl = [v.x, v.y, v.z].map((q) => q.toFixed(3)).join(); if (!ver.has(cl)) { ver.set(cl, p.length / 3); let k = 1; for (const n of c) k = Math.min(k, .68 / Math.max(.68, v.dot(n))); v.multiplyScalar(k); p.push(v.x, v.y * .7, v.z * .85); h.push(.5 + v.y * .5); } ix.push(ver.get(cl)); } return [p, h, ix]; }

export function crearPlantas(U, R) {
  const grupo = new THREE.Group(); grupo.name = "rv-foto-plantas"; const S = R.fx.MeshStandardMaterial, lotes = [];
  U.tSat = { value: null }; U.uSat = { value: new THREE.Vector4() }; U.uSat2 = { value: new THREE.Vector4() }; U.uHaySat = { value: 0 }; U.uViento = { value: .5 }; U.uSeco = { value: .35 }; U.uCic2 = { value: new THREE.Vector3() };
  function lote([p, h, ix], n, radio, tipo) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(p), 3)); g.setAttribute("aH", new THREE.BufferAttribute(new Float32Array(h), 1)); g.setIndex(ix); g.computeVertexNormals();
    const o = new Float32Array(n * 4), r = rng(n + tipo * 13); for (let i = 0; i < o.length; i++) o[i] = r(); g.setAttribute("aO", new THREE.InstancedBufferAttribute(o, 4)); g.instanceCount = n;
    const m = new S({ color: 0xffffff, roughness: tipo === 2 ? .92 : .82, side: tipo === 2 ? 0 : 2, envMapIntensity: .9 });
    m.onBeforeCompile = (s) => { Object.assign(s.uniforms, U, { uRad: { value: radio } });
      s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>
        attribute vec4 aO; attribute float aH; uniform float uNieve,uRad,uT,uViento,uMedia2,uHaySat,uSeco; uniform vec3 uCam,uCic2; uniform vec4 uSat,uSat2; uniform sampler2D tSat; varying vec3 vCol; varying vec3 vFw;` + COMUN + "\nvec3 fPos; vec3 fNor;")
        .replace("#include <beginnormal_vertex>", `
          float w=uRad*2.; vec2 o=aO.xy*w, q=uCam.xz+mod(o-uCam.xz+uRad,w)-uRad; vec4 l=mapaL(q); vec3 g=mapaG(q); float Ny=1.-l.b; vec3 N=vec3(0.,1.,0.);
          float dist=distance(q,uCam.xz), ori=l.r-uMedia2, r1=aO.z, r2=aO.w; vec4 m=textureLod(tRuido,q/43.,0.), mg=textureLod(tRuido,q/310.,0.), mf=textureLod(tRuido,q/9.,0.); float T=enLocal(uvL(q))*step(l.a,.02)*(1.-smoothstep(uRad*.72,uRad*.98,dist+r2*uRad*.15));
          vec3 sat=vec3(.13,.14,.06); if(uHaySat>.5){ vec2 su=vec2(dot(uSat.xy,q)+uSat.z,dot(uSat2.xy,q)+uSat2.z); sat=textureLod(tSat,su,2.).rgb; }
          float an=r1*6.2832*7., cs=cos(an), sn=sin(an); vec3 P=position; P.xz=mat2(cs,-sn,sn,cs)*P.xz; float esc;
          ${tipo === 0 ? `
          float fr=smoothstep(.22,.55,m.g*.6+mf.g*.3+g.g*.35+smoothstep(0.,3.,l.g)*.15); esc=(.10+.30*fr*r2+.10*fr)*(.65+.7*mg.g); esc*=smoothstep(.15,.9+mf.g*1.2,ori)*step(.12+.75*(1.-fr),r1*.999+.0005+fr*.2); esc*=1.+.55*(1.-smoothstep(.6,3.,ori)); T*=smoothstep(.72,.86,Ny);
          float vi=uViento*(.05+.13*textureLod(tRuido,q/23.+uT*.05,0.).g+.03*sin(uT*3.+r1*40.)); vec2 pa=q-uCic2.xz; vi+=0.; P.xz+=vec2(.8,.6)*vi*aH*aH*2.2+normalize(pa+1e-3)*.25*aH*exp(-dot(pa,pa)/3.);
          vec3 ver=mix(vec3(.050,.066,.020),vec3(.175,.180,.060),aH), sec=mix(vec3(.11,.085,.040),vec3(.33,.275,.15),aH); vCol=mix(ver,sec,clamp(uSeco*.75+(r2-.5)*.7+(m.a-.5)*.5,0.,1.)*.85);`
          : tipo === 1 ? `
          float fr=smoothstep(.50,.66,m.g*.55+mg.g*.4+g.r*.22+(r2-.5)*.10); esc=(.35+1.25*r2*r2)*(.7+.6*mg.g)*fr; esc*=smoothstep(1.6,4.5,ori); T*=smoothstep(.70,.84,Ny); P.xz+=vec2(.8,.6)*uViento*.035*aH*sin(uT*2.2+r1*30.+P.y*3.);
          vCol=mix(vec3(.026,.034,.013),mix(vec3(.12,.135,.048),vec3(.21,.185,.085),r1),aH*aH);`
          : `
          float fr=smoothstep(.35,.7,m.b*.35+mf.g*.4+g.g*.7+(1.-Ny)*1.6); float bq=exp(-pow((ori-.7)/.8,2.)); esc=mix(.02,.34*pow(r2,9.)+.03,fr)+.025*bq; esc*=step(.80-.42*fr-.55*bq,r1)*smoothstep(.05,.3,ori); P*=vec3(1.+r1*.4,.75+.4*r2,1.); 
          vCol=mix(vec3(.12,.112,.10),vec3(.29,.275,.25),fract(r1*17.))*(.55+.5*aH);`}
          vCol=mix(vCol,vCol*clamp(sat/max(dot(sat,vec3(.3,.6,.1)),.03),vec3(.6),vec3(1.5)),uHaySat*${tipo === 2 ? '.15' : '.6'})*(.8+.4*mg.g);
          float alY=altura(q); esc*=T*(1.-.93*smoothstep(uNieve-150.,uNieve+10.,alY)); P*=esc; ${tipo === 2 ? "P.y-=esc*.12;" : "P.y-=.02;"} P.y+=0.; fPos=vec3(q.x,esc>.002?alY:-1e4,q.y)+P; ${tipo === 2 ? "vec3 nn=normal; nn.xz=mat2(cs,-sn,sn,cs)*nn.xz; fNor=normalize(nn);" : tipo === 1 ? "fNor=normalize(vec3(P.x,abs(P.y)*.8+.35*esc,P.z)/max(esc,.01)+.001);" : "fNor=normalize(N+vec3(P.x,0.,P.z)*.7);"}
          vec3 objectNormal=fNor;
          #ifdef USE_TANGENT
            vec3 objectTangent=vec3(1.,0.,0.);
          #endif`)
        .replace("#include <begin_vertex>", "vec3 transformed=fPos; vFw=fPos;");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vCol; varying vec3 vFw; uniform vec3 uSol,uSolC;")
        .replace("#include <map_fragment>", "diffuseColor.rgb=vCol;")
        .replace("#include <normal_fragment_begin>", "float faceDirection=gl_FrontFacing?1.:-1.; vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;")
        .replace("#include <opaque_fragment>", tipo === 2 ? "#include <opaque_fragment>" : `{ float tr=pow(max(dot(normalize(vFw-cameraPosition),uSol),0.),3.); outgoingLight+=vCol*uSolC*tr*.85; }
        #include <opaque_fragment>`); };
    m.customProgramCacheKey = () => "foto-pl5-" + tipo;
    const me = new THREE.Mesh(g, m); me.frustumCulled = false; me.receiveShadow = true; me.castShadow = false; me.userData.max = n; me.userData.tipo = tipo; grupo.add(me); lotes.push(me); return me;
  }
  lote(geoPasto(7, .2), 26000, 26, 0); lote(geoPasto(8, .6, true), 12000, 90, 0); lote(geoMata(14, 21), 700, 110, 1); lote(geoPiedra(), 1700, 34, 2);
  R.scene.add(grupo);

  // color del satélite: relación afín entre mundo y UV del relieve
  function satelite(malla) { const m = malla && malla.material; U.uHaySat.value = 0; if (!m || !m.map || !m.map.image || m.map.image.width < 600) return; const p = malla.geometry.attributes.position, uv = malla.geometry.attributes.uv, q = malla.geometry.parameters, a = 0, b = q.widthSegments, c = (q.widthSegments + 1) * q.heightSegments;
    const x0 = p.getX(a), z0 = p.getZ(a), dx = p.getX(b) - x0, dz = p.getZ(c) - z0; const k = (o, f) => { const v = f(uv, a), sx = (f(uv, b) - v) / dx, sz = (f(uv, c) - v) / dz; o.set(sx, sz, v - sx * x0 - sz * z0, 0); };
    k(U.uSat.value, (t, i) => t.getX(i)); k(U.uSat2.value, (t, i) => t.getY(i)); if (m.map.flipY === false) { /* igual */ } U.tSat.value = m.map; U.uHaySat.value = 1; }

  // ───── guardarraíl y chevrones: solo donde el terreno cae de verdad o la curva cierra ─────
  const vial = new THREE.Group(); vial.name = "rv-foto-vial"; R.scene.add(vial);
  const chapa = (() => { const pf = [[-.16, .0], [-.13, .055], [-.075, .055], [-.03, .0], [.03, .0], [.075, .055], [.13, .055], [.16, .0]], p = [], n = [], ix = []; pf.forEach(([y, x], i) => { const a = pf[Math.max(0, i - 1)], b = pf[Math.min(7, i + 1)], dy = b[0] - a[0], dx = b[1] - a[1], l = Math.hypot(dx, dy); for (const z of [-2.02, 2.02]) { p.push(x, y, z); n.push(dy / l, -dx / l, 0); } }); for (let i = 0; i < 7; i++) { const k = 2 * i; ix.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(n, 3)); g.setIndex(ix); return g; })();
  const oxido = (c, met, clave) => { const m = new S({ color: c, metalness: met, roughness: .5, side: 2, envMapIntensity: 1 }); m.onBeforeCompile = (s) => { s.uniforms.tRuido = U.tRuido; s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vFl,vFw;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvFl=position; vFw=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;"); s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vFl,vFw; uniform sampler2D tRuido; float fO;").replace("#include <map_fragment>", "float a=texture2D(tRuido,vec2(vFw.x+vFw.z,vFw.y*.18)/1.7).g, b=texture2D(tRuido,vFw.xz/5.+vFw.y).a; fO=smoothstep(.55,.85,a*.7+b*.4); diffuseColor.rgb*=.75+.4*b; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.075,.035),fO*.75);").replace("#include <roughnessmap_fragment>", "float roughnessFactor=mix(roughness,.95,fO);").replace("#include <metalnessmap_fragment>", "float metalnessFactor=metalness*(1.-fO);"); }; m.customProgramCacheKey = () => "foto-ox-" + clave; return m; };
  const CAP = 260, riel = new R.T.InstancedMesh(chapa, oxido(0xa9adb0, .75, "r"), CAP), poste = new R.T.InstancedMesh(new THREE.BoxGeometry(.09, 1.05, .13).translate(-.05, -.18, 0), oxido(0x8d9194, .6, "p"), CAP);
  const cv = document.createElement("canvas"); cv.width = 128; cv.height = 128; { const g = cv.getContext("2d"); g.fillStyle = "#c99a12"; g.fillRect(0, 0, 128, 128); g.fillStyle = "#16150f"; g.beginPath(); g.moveTo(30, 8); g.lineTo(66, 8); g.lineTo(104, 64); g.lineTo(66, 120); g.lineTo(30, 120); g.lineTo(68, 64); g.fill(); for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(60,48,30,${Math.random() * .22})`; g.fillRect(Math.random() * 128, Math.random() * 128, 1 + Math.random() * 3, 1 + Math.random() * 8); } }
  const tCh = new R.T.CanvasTexture(cv); tCh.colorSpace = R.T.SRGB; const cartel = new R.T.InstancedMesh(new THREE.BoxGeometry(.6, .6, .02), new S({ map: tCh, roughness: .55 }), 40), pie = new R.T.InstancedMesh(new THREE.CylinderGeometry(.03, .03, 1.9, 8), new S({ color: 0x8b8f92, metalness: .6, roughness: .5 }), 40);
  for (const m of [riel, poste, cartel, pie]) { m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.count = 0; vial.add(m); }
  let tramo = null;
  function vialidad(s, mapas, permitido) {
    const t = Math.floor(s.d / 60); if (t === tramo) return; tramo = t; let nr = 0, nc = 0; const o = new R.T.Object3D(), half = R.roadWidth / 2;
    if (permitido) for (let d = Math.max(4, t * 60 - 80); d < Math.min(s.route.total - 4, t * 60 + 520) && nr < CAP; d += 4) { const a = R.Me(d - 2), b = R.Me(d + 2), dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz); if (L < .5) continue; const ux = dx / L, uz = dz / L, p = R.Me(d), p2 = R.Me(Math.min(s.route.total, d + 26)), p1 = R.Me(Math.max(0, d - 26)), giro = Math.atan2((p2.z - p.z) * (p.x - p1.x) - (p2.x - p.x) * (p.z - p1.z), (p2.x - p.x) * (p.x - p1.x) + (p2.z - p.z) * (p.z - p1.z));
      for (const l of [-1, 1]) { const nx = -uz * l, nz = ux * l, off = half + .75, x = p.x + nx * off, z = p.z + nz * off; const y5 = mapas.suelo(p.x + nx * (half + 9), p.z + nz * (half + 9));
        if (p.y - y5 > 3.2 && mapas.distRuta(x, z) > half + .45 && mapas.distRuta(p.x + nx * (half + 9), p.z + nz * (half + 9)) > half + 3) { o.position.set(x, p.y + .78, z); o.rotation.set(0, 0, 0); o.lookAt(x + ux * 10, p.y + .78 + (b.y - a.y) / L * 10, z + uz * 10); if (l > 0) o.rotateZ(0); o.scale.set(l > 0 ? 1 : -1, 1, 1); o.updateMatrix(); riel.setMatrixAt(nr, o.matrix); poste.setMatrixAt(nr++, o.matrix); }
        if (nc < 40 && Math.abs(giro) > .42 && Math.sign(giro) === -l && d % 12 === 0) { const q = half + 1.9, X = p.x + nx * q, Z = p.z + nz * q; if (mapas.distRuta(X, Z) < half + 1.2) continue; const Y = mapas.suelo(X, Z); if (Math.abs(Y - p.y) > 2.2) continue; o.scale.set(1, 1, 1); o.position.set(X, Y + 1.55, Z); o.lookAt(X - ux * 5, Y + 1.55, Z - uz * 5); if (giro < 0) o.rotateZ(Math.PI); o.updateMatrix(); cartel.setMatrixAt(nc, o.matrix); o.position.set(X + ux * .04, Y + .85, Z + uz * .04); o.rotation.set(0, 0, 0); o.updateMatrix(); pie.setMatrixAt(nc++, o.matrix); } } }
    riel.count = poste.count = nr; cartel.count = pie.count = nc; for (const m of [riel, poste, cartel, pie]) m.instanceMatrix.needsUpdate = true;
  }

  // ───── bandada: aletean en el shader ─────
  const gb = new THREE.InstancedBufferGeometry(), NB = 26; gb.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, .16, 0, 0, -.2, .55, 0, -.05, 0, 0, -.2, 0, 0, .16, -.55, 0, -.05, 0, .01, .24, .05, 0, 0, -.05, 0, 0, .05, 0, 0, 0, 0, -.34, -.05, 0, 0], 3)); { const r = rng(4), a = new Float32Array(NB * 4); for (let i = 0; i < a.length; i++) a[i] = r(); gb.setAttribute("aO", new THREE.InstancedBufferAttribute(a, 4)); gb.instanceCount = NB; }
  const aves = new THREE.Mesh(gb, new THREE.ShaderMaterial({ uniforms: U, side: 2, vertexShader: `attribute vec4 aO; uniform float uT; void main(){ float v=uT*.11, a=v+aO.x*.55, R=95.+aO.y*26.; vec3 c=vec3(cos(a)*R,(aO.z-.5)*16.+sin(uT*.3+aO.w*6.)*2.,sin(a)*R); vec3 f=vec3(-sin(a),0.,cos(a)), s=vec3(cos(a),0.,sin(a)); float al=sin(uT*(8.+aO.w*3.)+aO.x*40.)*step(.25,fract(uT*.13+aO.y)); vec3 p=position*(.75+.4*aO.w); p.y+=abs(p.x)*al*.8; gl_Position=projectionMatrix*viewMatrix*vec4((modelMatrix*vec4(c+s*p.x+vec3(0.,p.y,0.)+f*p.z,1.)).xyz,1.); }`, fragmentShader: "uniform vec3 uCieloC; void main(){ gl_FragColor=vec4(vec3(.03,.032,.036)+uCieloC*.03,1.); }" }));
  aves.frustumCulled = false; grupo.add(aves); let posAves = -1e9;
  return { grupo, vial, satelite, vialidad, reiniciar() { tramo = null; posAves = -1e9; }, nivel(k) { for (const m of lotes) m.geometry.instanceCount = Math.round(m.userData.max * k); }, mostrar(pl, vi) { for (const m of lotes) m.visible = pl; vial.visible = vi; },
    aves(s) { if (Math.abs(s.d - posAves) > 500) { posAves = s.d; const p = R.Me(Math.min(s.route.total, s.d + 230)); aves.position.set(p.x + 60, p.y + 46, p.z + 30); aves.updateMatrixWorld(); } } };
}
