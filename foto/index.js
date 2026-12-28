/* RutaViva — modo foto (solo PC).
   Mejora la imagen sin tocar controles, física, potencia ni velocidad. No se carga en celulares, tablets ni
   visores; con el VR encendido se aparta y dibuja el VR de siempre. Si la compu no llega, baja sola de nivel.
   Selector Real / Estándar en el panel, o tecla F.   ?foto=0 lo apaga · ?foto=1|2|3 fija el nivel · window.rvFoto */
import { crearVisibilidad } from "./visibilidad.js?v=foto4";
const ua = navigator.userAgent, q = new URLSearchParams(location.search), pedido = q.get("foto");
const visor = /OculusBrowser|Quest|Pico|\bVR\b|Vive|SteamVR/i.test(ua);
const movil = /iPhone|iPod|iPad|Android|Mobile|Tablet/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) || matchMedia("(hover: none), (pointer: coarse)").matches;
if (pedido !== "0" && !visor && !movil && !window.__rvPreview) {
  const ir = () => arrancar().catch((e) => console.warn("[foto] no arrancó; queda el dibujo de siempre", e));
  if (window.__R) ir(); else addEventListener("rodillo-listo", ir, { once: true });
}

async function arrancar() {
  const R = window.__R, S = window.__S, ren = R.renderer, gl = ren.getContext();
  if (!R.fx || !ren.capabilities.isWebGL2 || !gl.getExtension("EXT_color_buffer_float") || !gl.getExtension("OES_texture_float_linear")) { console.info("[foto] esta placa no alcanza; queda el dibujo de siempre"); return; }
  const v = "?v=foto1", THREE = await import("three"), [{ crearPost }, { crearCielo, entorno }, { crearMapas }, { crearSuelo }, { crearPlantas }, { crearParticulas }, { crearLejanos }] = await Promise.all(["post", "cielo", "mapas", "suelo", "plantas", "particulas", "lejanos"].map((n) => import(`./${n}.js?v=foto4`)));

  // El vidrio esmerilado de los paneles obliga a redifuminar la imagen 3D en cada cuadro: en una MacBook M2 costaba
  // 8 ms (de 60 a 40 cuadros por segundo). En PC va un fondo más sólido.
  { const st = document.createElement("style"); st.id = "rv-foto-paneles"; st.textContent = "*,*::before,*::after{backdrop-filter:none!important;-webkit-backdrop-filter:none!important}.glass{background-color:rgba(13,18,26,.84)!important}.rv-nudge{background-color:rgb(13,18,26)!important}.rv-modal{background:rgba(5,8,12,.9)!important}"; document.head.append(st); }

  // ───── hilo de cálculo ─────
  const cod = await (await fetch(new URL("./obrero.js" + v, import.meta.url))).text(), ob = new Worker(URL.createObjectURL(new Blob([cod], { type: "text/javascript" }))), espera = new Map(); let nid = 0;
  ob.onmessage = ({ data }) => { const f = espera.get(data.id); espera.delete(data.id); f && f(data.r); }; ob.onerror = (e) => console.warn("[foto] obrero", e.message);
  const pedir = (m) => new Promise((ok) => { m.id = ++nid; espera.set(m.id, ok); ob.postMessage(m); });

  const U = { uT: { value: 0 }, uFoto: { value: 0 }, uTierra: { value: 0 }, uNieve: { value: 1e5 }, uNoche: { value: 0 }, uMojado: { value: 0 }, uMedia2: { value: (R.roadWidth || 6) / 2 }, uSol: { value: new THREE.Vector3(.8, .31, .5).normalize() }, uSolC: { value: new THREE.Color(1, .8, .55) }, uCieloC: { value: new THREE.Color(.3, .42, .62) }, tRuido: { value: null }, tRuido3: { value: null }, tCielo: { value: null } };
  const [ru] = await Promise.all([pedir({ op: "ruido" })]);
  { const t = new THREE.DataTexture(ru.n2, 512, 512, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = Math.min(8, ren.capabilities.getMaxAnisotropy()); t.needsUpdate = true; U.tRuido.value = t;
    const d = new THREE.Data3DTexture(ru.n3, 48, 48, 48); d.format = THREE.RGFormat; d.minFilter = d.magFilter = THREE.LinearFilter; d.wrapS = d.wrapT = d.wrapR = THREE.RepeatWrapping; d.unpackAlignment = 1; d.needsUpdate = true; U.tRuido3.value = d; }

  const mapas = crearMapas(U, pedir), suelo = crearSuelo(U), post = crearPost(ren, U, 3), cielo = crearCielo(U), plantas = crearPlantas(U, R), part = crearParticulas(U, R), lejanos = crearLejanos(R);
  R.scene.add(cielo);
  const propios = [cielo, plantas.grupo, plantas.vial, part.malla], visibilidad = crearVisibilidad(propios);

  // ───── nivel ─────
  const NIV = [null, { ms: 0, px: 1.7e6, ao: false, niebla: false, mov: true, pasos: 12, plantas: .45 }, { ms: 0, px: 2.2e6, ao: true, niebla: true, mov: true, pasos: 10, plantas: .75 }, { ms: 2, px: 3.4e6, ao: true, niebla: true, mov: true, pasos: 16, plantas: 1 }];
  const fijo = /^[123]$/.test(pedido || ""), LS = "rv_foto", LSN = "rv_foto_nivel"; const leer = (k) => { try { return localStorage.getItem(k); } catch { return null; } }, guardar = (k, x) => { try { localStorage.setItem(k, x); } catch {} };
  let escala = 1, techo = 1; let on = leer(LS) !== "0", nivel = fijo ? +pedido : Math.max(0, Math.min(3, +(leer(LSN) ?? 2))), color = true; if (nivel === 0 && !fijo) nivel = 1;
  const ponerNivel = (n) => { nivel = n; plantas.nivel(n ? NIV[n].plantas : 0); if (!fijo) guardar(LSN, String(n)); }; ponerNivel(nivel);

  // ───── sol y cielo ─────
  const sol = U.uSol.value, ultimo = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0); let bruma0 = -1, noche = false, pidiendo = false, irr = [.17, .3, .54], entViejo = R.scene.environment, entNuevo = null, solRuta = null, rutaSol = null;
  function elegirSol() {
    const modo = (document.getElementById("rvSol") || {}).value || "auto", C = window.__CLIMA, el = window.__M3D && window.__M3D.solarElevation, info = document.getElementById("rvSunInfo"), gpx = info && /GPX/.test(info.textContent), vivo = C && C.on && C.wx;
    noche = vivo ? C.wx.is_day === 0 : isFinite(el) && el < -3;
    if (modo === "auto" && !gpx && (!vivo || noche)) { noche = false; // de noche en la ruta: igual se ve con luz de foto; hora de foto: sol a 18° y a un costado del recorrido
      if (rutaSol !== S.route) { rutaSol = S.route; const a = R.Me(S.d || 0), b = R.Me(Math.min(S.route.total, (S.d || 0) + 1500)), an = Math.atan2(b.z - a.z, b.x - a.x) + 1.15, e = 18 * Math.PI / 180; solRuta = new THREE.Vector3(Math.cos(an) * Math.cos(e), Math.sin(e), Math.sin(an) * Math.cos(e)); }
      sol.copy(solRuta); return; }
    if (R.sun) { sol.set(R.sun.position.x - R.sun.target.position.x, R.sun.position.y - R.sun.target.position.y, R.sun.position.z - R.sun.target.position.z).normalize(); if (sol.lengthSq() < .5) sol.set(.8, .31, .5).normalize(); }
  }
  function actualizarCielo() {
    const C = window.__CLIMA, vivo = C && C.on && C.wx, nub = q.has("nub") ? +q.get("nub") : vivo ? Math.min(1, (C.wx.cloud_cover || 0) / 100) : .34, h = 1 + nub * 1.6 + (vivo ? (C.fog || 0) * 3 : 0); U.uNubes.value = nub; U.uNoche.value = noche ? 1 : 0;
    mapas.sombra(sol); if (pidiendo || (ultimo.dot(sol) > .99998 && Math.abs(h - bruma0) < .05 && entNuevo && entNuevo.userData.noche === noche)) return;
    pidiendo = true; const s = sol.clone(), nn = noche; pedir({ op: "cielo", sun: [s.x, Math.max(s.y, .03), s.z], haze: h }).then((r) => { pidiendo = false; ultimo.copy(s); bruma0 = h; irr = r.irr;
      const n = r.W * r.H * 4, d = new Uint16Array(n); for (let i = 0; i < n; i++) d[i] = THREE.DataUtils.toHalfFloat(Math.min(200, r.data[i])); const t = new THREE.DataTexture(d, r.W, r.H, THREE.RGBAFormat, THREE.HalfFloatType); t.wrapS = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; U.tCielo.value && U.tCielo.value.dispose(); U.tCielo.value = t;
      U.uSolC.value.setRGB(...r.sun); if (nn) U.uSolC.value.setRGB(.05, .07, .13); const e = entorno(r.data, r.W, r.H, nn, nub); e.userData = { noche: nn }; const vie = entNuevo; entNuevo = e; if (vie) setTimeout(() => vie.dispose(), 500); });
  }

  // ───── enganchar materiales del mundo ─────
  let mundo = null, mallaRel = null, firma = "", matas = [], viejosFx = [], ultBarrido = -1e9;
  function barrer() {
    const w = R.world(); if (!w) return; if (w !== mundo) { visibilidad.apagar(); mundo = w; mallaRel = null; firma = ""; mapas.reiniciar(); plantas.reiniciar(); if (S.route) mapas.indexar(S.route); media.t = -1e9; rutaSol = null; }
    let mejor = null; matas = []; const arb = [];
    R.scene.traverse((o) => { if (!o.isMesh || !o.material || Array.isArray(o.material) || propios.includes(o.parent) || o === cielo) return; const m = o.material, g = o.geometry;
      if (g && g.type === "PlaneGeometry" && g.parameters.widthSegments > 9 && g.attributes.position.count > 200 && (!mejor || g.attributes.position.count > mejor.geometry.attributes.position.count) && !o.isInstancedMesh && w.getObjectById(o.id)) mejor = o;
      if (o.isInstancedMesh && o.parent && o.parent.name === "rv-scenery" && g.type === "SphereGeometry") matas.push(o);
      if (o.userData.rvFotoLejos) return; if (o.isInstancedMesh && (o.userData.rvTree || o.userData.rvTrunk) && !window.__RV_PARK_ART) arb.push(o);
      if (!m.isMeshStandardMaterial) return; const ya = m.onBeforeCompile && m.onBeforeCompile.rvFoto;
      if (m.normalScale && m.normalMap && Math.abs(m.roughness - .13) < 1e-6 && m.color.getHex() === 0x0b3d55) { m.userData.rvAguaFoto = true; if (!ya) suelo.agua(m); return; }
      if (ya) return;
      if (m.userData.rvRoadTheme) suelo.ruta(m);
      else if (o.name === "rv-corredor" || (g.type === "PlaneGeometry" && o === mejor) || (g.type === "PlaneGeometry" && g.attributes.position.count <= 4 && g.parameters.width > 5e4)) suelo.terreno(m, !!(m.map && m.map.image && m.map.image.width > 600)); 
      else if (o.userData.rvTree) suelo.follaje(m);
      else if (/^rv-hojas-/.test(o.name)) { if (!m.userData.fotoC) m.userData.fotoC = m.color.clone(); m.userData.fotoHoja || (m.userData.fotoHoja = 1, hojas.push(m), activo && m.color.multiply(tono)); } });
    if (window.__RV_PARK_ART || (S.route && S.route.realPark)) lejanos.limpiar(null); else { lejanos.limpiar(w); for (const o of arb) lejanos.sumar(o); }
    if (mejor && mejor !== mallaRel && mejor.material.isMeshStandardMaterial) { mallaRel = mejor; mapas.global(mejor); }
    if (mallaRel) { const f = mallaRel.uuid + (mallaRel.material.map ? mallaRel.material.map.uuid : ""); if (f !== firma) { firma = f; plantas.satelite(mallaRel); media.t = -1e9; } }
  }
  const hojas = [], tono = new THREE.Color(.72, .66, .5);

  // ───── sombra mediana: mapa de 480 m que se rehace cada tanto (los árboles no se mueven) ─────
  const media = { t: -1e9, c: new THREE.Vector3(1e9, 0, 0), s: new THREE.Vector3() }, MR = 240;
  { const d = new THREE.DepthTexture(2048, 2048, THREE.UnsignedIntType); d.minFilter = d.magFilter = THREE.NearestFilter; media.rt = new THREE.WebGLRenderTarget(2048, 2048, { depthTexture: d, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); media.cam = new THREE.OrthographicCamera(-MR, MR, MR, -MR, 1, 1400); media.mat = new R.T.MeshBasicMaterial({ color: 0 }); media.mat.side = 2; U.tMedia.value = d; }
  function sombraMedia(t) {
    const p = R.rider.position; if (nivel < 2 || (p.distanceTo(media.c) < 60 && media.s.dot(sol) > .9999 && t - media.t < 15000) || t - media.t < 700) return;
    media.t = t; media.c.copy(p); media.s.copy(sol); const c = media.cam; c.position.copy(p).addScaledVector(sol, 700); c.up.copy(Y); c.lookAt(p.x, p.y, p.z); c.updateMatrixWorld(); c.updateProjectionMatrix();
    const esc = [], w = R.world(); w.traverse((o) => { if (o.isMesh && o.visible && ((!o.isInstancedMesh && o.geometry.boundingSphere && o.geometry.boundingSphere.radius > 60) || o.userData.rvAguaFoto || o.isSprite)) { esc.push(o); o.visible = false; } });
    const pv = plantas.grupo.visible, cv = cielo.visible, rv = R.rider.visible, pa = part.malla.visible, at = R.scene.getObjectByName("rv-atmosphere"), av = at && at.visible, fondo = R.scene.background, som = ren.shadowMap.autoUpdate; plantas.grupo.visible = cielo.visible = R.rider.visible = part.malla.visible = false; if (at) at.visible = false; R.scene.background = null; R.scene.overrideMaterial = media.mat; ren.shadowMap.autoUpdate = false;
    try { ren.setRenderTarget(media.rt); ren.clear(); ren.render(R.scene, c); U.uMedia.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); U.uHayMedia.value = 1; } finally { ren.setRenderTarget(null); R.scene.overrideMaterial = null; R.scene.background = fondo; ren.shadowMap.autoUpdate = som; for (const o of esc) o.visible = true; plantas.grupo.visible = pv; cielo.visible = cv; R.rider.visible = rv; part.malla.visible = pa; if (at) at.visible = av; }
  }

  // ───── cámara montada en una moto ─────
  const cam = R.camera, cc = { fov: 62, vib: 0, lat: 0, x: new THREE.Vector3(), rumbo: null, golpe: 0, prox: 0 }, D = new THREE.Vector3(), LAT = new THREE.Vector3();
  function camara(dt, t) {
    const u = R.rider.userData, v = S.v || 0, k = 1 - Math.exp(-dt * 1.8), mot = S.camMode === 0, tierra = !!(window.__TIERRA && window.__TIERRA.on), obj = (S.camMode === 0 || S.camMode === 1 || S.camMode === 3) ? 50 + 12 * Math.min(1, Math.max(0, (v - 5) / 11)) : 62;
    cc.fov += (obj - cc.fov) * k; if (Math.abs(cam.fov - cc.fov) > .01) { cam.fov = cc.fov; cam.updateProjectionMatrix(); }
    if (S.camMode === 2) return; const seg = t / 1000; cc.prox -= dt * v; if (cc.prox <= 0 && v > 2) { cc.prox = tierra ? 6 + Math.random() * 16 : 45 + Math.random() * 130; cc.golpe = Math.min(1, v / 12) * (tierra ? 1 : .6); } cc.golpe *= Math.exp(-dt * 7);
    if (mot) { const g = u.rvTurn || 0; cc.lat += (Math.max(-1.1, Math.min(1.1, g * 2.2)) - cc.lat) * (1 - Math.exp(-dt * 1.4)); LAT.set(1, 0, 0).applyQuaternion(cam.quaternion); cam.position.addScaledVector(LAT, cc.lat + .75); cam.position.y -= .85; const h = mapas.localListo ? mapas.suelo(cam.position.x, cam.position.z) + .9 : -1e9; if (cam.position.y < h) cam.position.y = h; const p = R.rider.position; D.set(0, 0, 1).applyQuaternion(R.rider.quaternion); cam.lookAt(p.x + D.x * 9, p.y + 1.15 + D.y * 9, p.z + D.z * 9); }
    const a = (.0009 + .0011 * Math.min(1, v / 14)) * (tierra ? 2.6 : 1) * Math.min(1, v / 3), n = (f, o) => Math.sin(seg * f + o) * .6 + Math.sin(seg * f * 1.73 + o * 2.1) * .4;
    cam.rotateX(n(17, 0) * a + Math.sin(seg * 46) * cc.golpe * .0045); cam.rotateY(n(13, 2) * a * .7); cam.rotateZ(-(u.rvBank || 0) / 3 * (mot || S.camMode === 1 ? 1 : 0) + n(11, 4) * a);
  }

  // ───── cuadro ─────
  const VP = new THREE.Matrix4(), cicPrev = new THREE.Matrix4(), tmp = new THREE.Matrix4(), camPrev = new THREE.Vector3(1e9, 0, 0); let tPrev = 0, girPrev = 0, hayPrev = false, activo = false, fallas = 0;
  const gris = new THREE.Color(.40, .42, .46), luz = { sc: null, si: 0, hc: null, hi: 0, tm: 0 };
  function puede() { const w = R.world(); return on && nivel > 0 && S.route && !S.loading && w && !window.__NEO_ON && !window.__rvVRScenic && !ren.xr.isPresenting && w === mundo && U.tCielo.value; }
  function apagar() {
    if (!activo) return;
    activo = false; lejanos.poner(false); U.uFoto.value = 0; visibilidad.apagar();
    R.scene.environment = entViejo; ren.toneMapping = luz.tm;
    if (cam.fov !== luz.fov) { cam.fov = luz.fov; cam.updateProjectionMatrix(); }
    for (const m of hojas) if (m.userData.fotoC) m.color.copy(m.userData.fotoC);
    ren.domElement.style.filter = luz.filtro;
    if (R.hemi && luz.hc) R.hemi.color.copy(luz.hc);
    if (window.__M3D && window.__M3D.updateSun) window.__M3D.updateSun();
    hayPrev = false;
  }
  function encender() {
    if (activo) return;
    activo = true; lejanos.poner(true); U.uFoto.value = 1;
    luz.tm = ren.toneMapping; luz.fov = cam.fov; luz.filtro = ren.domElement.style.filter;
    luz.hc = R.hemi && R.hemi.color.clone();
    if (R.scene.environment !== entNuevo) entViejo = R.scene.environment;
    for (const m of hojas) if (m.userData.fotoC) m.color.copy(m.userData.fotoC).multiply(tono);
    cc.fov = 56;
  }

  function cuadro() {
    const t = performance.now(), dt = Math.min(.1, (t - tPrev) / 1000 || .016), N = NIV[nivel], sc = R.scene, C = window.__CLIMA, vivo = C && C.on && C.wx; tPrev = t; U.uT.value = (t / 1000) % 3600;
    const parque = !!window.__RV_PARK_ART, tierra = !!(window.__TIERRA && window.__TIERRA.on), lluvia = vivo ? C.rain || 0 : 0; U.uTierra.value = tierra ? 1 : 0; U.uMojado.value += ((q.has("mojado") ? 1 : Math.min(1, lluvia * 1.6)) - U.uMojado.value) * Math.min(1, dt); U.uViento.value = vivo ? Math.min(1.4, (C.wx.wind_speed_10m || 6) / 18) : .45;
    const pc = R.rider.position; mapas.local(pc.x, pc.z); lejanos.paso(R.rider); U.uCic2.value.copy(pc); U.uCicPos.value.copy(pc); plantas.mostrar(mapas.localListo && !parque, mapas.localListo && !parque); if (mapas.localListo) { plantas.vialidad(S, mapas, !parque && !tierra); } plantas.aves(S);
    camara(dt, t); part.paso(U.uT.value, dt, S, { ripio: tierra, mojado: U.uMojado.value, frio: vivo && (C.wx.temperature_2m ?? 20) < 9, viento: U.uViento.value });
    // luz: sol cálido y sombra azul unas seis veces más débil
    const sun = R.sun, hemi = R.hemi, nub = U.uNubes.value, cub = Math.max(.12, 1 - Math.max(0, nub - .45) * 1.5), e0 = sun.intensity, h0 = hemi.intensity; luz.sc = luz.sc || sun.color.clone(); luz.sc.copy(sun.color); const hc = hemi.color.clone(), gc = hemi.groundColor.clone();
    sun.color.copy(U.uSolC.value); sun.intensity = noche ? .5 : 6.6 * cub; hemi.color.setRGB(irr[0] * 1.5, irr[1] * 1.5, irr[2] * 1.5); hemi.groundColor.setRGB(.16, .13, .09); hemi.intensity = noche ? .05 : .55 + 1.5 * Math.max(0, nub - .45); U.uSolK.value = cub; hemi.color.lerp(gris, Math.max(0, nub - .45) * 1.5); { const n = mallaRel && mallaRel.material.userData.rvSnow; U.uNieve.value = n ? n.value : 1e5; } const cl = Math.max(.3, cub); U.uCieloC.value.setRGB(irr[0] * 1.1, irr[1] * 1.05, irr[2]).lerp(gris, Math.max(0, nub - .45) * 1.4).multiplyScalar(noche ? .05 : 1); 
    { const MAPA = sun.shadow.mapSize.x || 2048, tx = 100 / MAPA, r = new THREE.Vector3().crossVectors(Y, sol).normalize(), up = new THREE.Vector3().crossVectors(sol, r).normalize(), c = new THREE.Vector3().copy(pc); D.set(0, 0, 1).applyQuaternion(R.rider.quaternion); c.addScaledVector(D, 18); const a = Math.round(c.dot(r) / tx) * tx, b = Math.round(c.dot(up) / tx) * tx, z = c.dot(sol); c.copy(r).multiplyScalar(a).addScaledVector(up, b).addScaledVector(sol, z); sun.target.position.copy(c); sun.position.copy(c).addScaledVector(sol, 400); sun.target.updateMatrixWorld(); sun.updateMatrixWorld(); }
    U.uCicPos.value.copy(sun.target.position);
    const at = sc.getObjectByName("rv-atmosphere"), bd = sc.getObjectByName("rv-banquina-detalle"), fn = sc.fog.near, ff = sc.fog.far, nf = vivo ? C.fog || 0 : 0; for (const o of propios) o.visible = o === plantas.vial ? o.visible : true; visibilidad.ocultar(at); if (mapas.localListo && !parque) visibilidad.ocultar(bd); else visibilidad.restaurar(bd); for (const m of matas) { if (mapas.localListo) visibilidad.ocultar(m); else visibilidad.restaurar(m); } visibilidad.ocultar(R.rider.userData.rvShadow);
    sc.fog.near = 1e7; sc.fog.far = 2e7; cielo.position.copy(cam.position); if (entNuevo && sc.environment !== entNuevo) sc.environment = entNuevo; ren.domElement.style.filter = "none";
    U.uBruma.value = 1 + nub * .25 + lluvia * .9 + nf * 5; U.uHayNiebla.value = noche ? 0 : S.camMode === 2 ? .5 : Math.min(1.6, (.55 + nf * 1.2) * (sol.y > .5 ? .35 : 1) * (1 - .35 * nub)); { const l = mapas.luzEn(pc.x, pc.z), ob = (noche ? 2.2 : 1.26 * (1 + .45 * Math.max(0, nub - .45))) * (1 + .75 * (1 - l) * cub); U.uExpo.value += (ob - U.uExpo.value) * Math.min(1, dt * .9); } U.uPaso.value = color ? 1 : 0;
    if (S.camMode !== 4) sombraMedia(t); sombraMedia.x = 0;
    // tamaño interno: tope de píxeles según el nivel
    const cw = gl.drawingBufferWidth, ch = gl.drawingBufferHeight, k = Math.min(1, Math.sqrt(N.px / (cw * ch))) * escala; post.medir(Math.round(cw * k) & ~1, Math.round(ch * k) & ~1, N.ms);
    try {
      cam.updateMatrixWorld(); U.uCam.value.setFromMatrixPosition(cam.matrixWorld); ren.setRenderTarget(post.base); ren.render(sc, cam);
      R.rider.updateMatrixWorld(); U.uCamM.value.copy(cam.matrixWorld); U.uProyInv.value.copy(cam.projectionMatrixInverse); U.uNear.value = cam.near; U.uFar.value = cam.far;
      tmp.copy(R.rider.matrixWorld).invert(); U.uCicInv.value.copy(tmp); const g = S.wheel || 0, u = R.rider.userData; if (u.wheels) U.uEjes.value.set(.335, .335, u.wheels[0].position.z, u.wheels[1].position.z);
      const salto = !hayPrev || camPrev.distanceTo(cam.position) > 4 || dt > .09; U.uObt.value = salto ? 0 : .25; U.uVPant.value.copy(hayPrev ? VP : VP.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); U.uCicMov.value.multiplyMatrices(hayPrev ? cicPrev : R.rider.matrixWorld, tmp); let dg = g - girPrev; dg = Math.atan2(Math.sin(dg), Math.cos(dg)); U.uGiro.value = dg; girPrev = g;
      ren.setRenderTarget(null); post.pasar({ ao: N.ao, niebla: N.niebla, mov: N.mov, pasos: N.pasos });
      VP.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); cicPrev.copy(R.rider.matrixWorld); camPrev.copy(cam.position); hayPrev = true; fallas = 0;
    } finally { ren.setRenderTarget(null); sc.fog.near = fn; sc.fog.far = ff; sun.color.copy(luz.sc); sun.intensity = e0; hemi.intensity = h0; hemi.color.copy(hc); hemi.groundColor.copy(gc); }
  }

  // El VR y el dibujo de siempre quedan intactos: solo los reemplazamos cuando corresponde.
  const antes = window.__rvXRRender || (() => ren.render(R.scene, cam));
  window.__rvXRRender = () => { if (puede()) { try { encender(); cuadro(); return; } catch (e) { console.warn("[foto]", e); if (++fallas > 3) { on = false; pintar(); } } } apagar(); antes(); };
  setInterval(() => { try { if (S.route && !S.loading && R.world() && !window.__NEO_ON && on && !window.__rvVRScenic) { barrer(); elegirSol(); actualizarCielo(); } } catch (e) { console.warn("[foto] barrido", e); } }, 900);

  // ───── si la compu no llega, baja sola ─────
  let a0 = 0, suma = 0, cant = 0, malo = 0, calma = 0, bien = 0, tope = 0, prueba = null, sobra = 0, probe3 = nivel === 3; const est = window.rvFoto = { get on() { return on; }, set on(x) { on = !!x; guardar(LS, on ? "1" : "0"); pintar(); }, get nivel() { return nivel; }, set nivel(n) { ponerNivel(n); }, get activo() { return activo; }, ms: 0, fps: 0, mapas, U, NIV, plantas, post, media, lejanos, get erosion() { return mapas.erosionLista; } };
  (function medir(t) { requestAnimationFrame(medir); const d = t - a0; a0 = t; if (!activo || document.hidden || d > 400) { calma = 0; return; } if (++calma < 90) return; suma += d; if (++cant < 60) return; est.ms = +(suma / cant).toFixed(1); est.fps = Math.round(1000 / est.ms); suma = cant = 0; est.escala = escala;
    // Tope del navegador (ahorro de batería, pantalla de 30/50 Hz): si bajar no cambia nada, se vuelve arriba y no se insiste.
    if (prueba) { prueba.n++; if (est.ms < prueba.ms * .94) prueba = null; else if (prueba.n >= 3 && !(Math.abs(est.ms - 33.35) < .7 || Math.abs(est.ms - 20) < .5)) prueba = null; else if (prueba.n >= 3) { tope = Math.max(tope, est.ms * 1.08); escala = techo = 1; if (prueba.nivel !== nivel) ponerNivel(prueba.nivel); prueba = null; malo = 0; calma = 0; est.tope = tope; console.info("[foto] el navegador limita los cuadros; mantengo la calidad"); return; } }
    if (tope && est.ms < tope * .8) tope = est.tope = 0; const lim = Math.max(17.8, tope);
    if (est.ms > lim && escala > .72) { prueba = prueba || { ms: est.ms, n: 0, nivel }; techo = Math.max(.72, escala - .04); escala = Math.max(.72, escala - .1); calma = 40; return; } // primero baja apenas la resolución interna
    if (est.ms < 17 && escala < techo - .001 && ++bien > 5) { bien = 0; escala = Math.min(techo, escala + .04); calma = 40; return; }
    if (!fijo && nivel === 2 && !probe3 && escala > .99) { sobra = est.ms < 17.2 ? sobra + 1 : 0; if (sobra >= 8) { probe3 = true; ponerNivel(3); calma = 0; return; } } // sobra margen: una sola prueba con el máximo
    if (fijo) return; malo = est.ms > Math.max(19.5, tope) ? malo + 1 : Math.max(0, malo - 1);
    if (malo >= 3) { malo = 0; calma = 0; if (nivel > 1) { ponerNivel(nivel - 1); escala = techo = 1; console.info("[foto] bajo a nivel", nivel); } else if (est.ms > 34) { on = false; console.info("[foto] esta compu no llega: vuelvo al dibujo de siempre"); pintar(); } } })(0);

  // ───── tecla F y selector Real / Estándar ─────
  addEventListener("keydown", (e) => { const n = e.target.tagName; if (n === "INPUT" || n === "TEXTAREA" || n === "SELECT" || e.metaKey || e.ctrlKey || e.altKey) return; if (e.key === "f" || e.key === "F") { if (e.shiftKey) color = !color; else elegir(!on); R.toast(e.shiftKey ? (color ? "Color: ✓" : "Color: ✗") : `${tx().t}: ${on ? tx().r : tx().e}`, 1500); } });
  // Selector al principio del panel de configuración: siempre a la vista. Real = modo foto · Estándar = los gráficos de siempre.
  const TX = {
    es: { t: "Gráficos", r: "Real", e: "Estándar", a: "Luz, niebla y paisaje realistas. Tecla F para cambiar.", b: "Los gráficos de siempre. Tecla F para cambiar." },
    en: { t: "Graphics", r: "Real", e: "Standard", a: "Realistic light, mist and scenery. Press F to switch.", b: "The classic graphics. Press F to switch." },
    pt: { t: "Gráficos", r: "Real", e: "Padrão", a: "Luz, neblina e paisagem realistas. Tecla F para trocar.", b: "Os gráficos de sempre. Tecla F para trocar." } };
  const tx = () => TX[document.documentElement.lang] || TX.es;
  function pintar() {
    const c = document.getElementById("rvFotoModo"); if (!c) return; const w = tx(), [r, e] = c.querySelectorAll("button");
    c.querySelector("b").textContent = w.t; c.querySelector("small").textContent = on ? w.a : w.b; r.textContent = w.r; e.textContent = w.e;
    r.setAttribute("aria-checked", String(on)); e.setAttribute("aria-checked", String(!on)); c.querySelector("[role=radiogroup]").setAttribute("aria-label", w.t);
  }
  function elegir(x) { if (x && nivel < 2 && !fijo) ponerNivel(2); est.on = x; }
  { const st = document.createElement("style"); st.textContent = `#rvFotoModo{margin:9px 0 6px}#rvFotoModo b{display:block;font-size:12px;margin:0 0 5px}#rvFotoModo [role=radiogroup]{display:flex;gap:3px;padding:3px;border-radius:11px;background:rgba(255,255,255,.07)}#rvFotoModo button{flex:1;margin:0;padding:9px 6px;border:0;border-radius:8px;background:transparent;color:inherit;font-family:inherit;font-size:13px;font-weight:600;cursor:pointer}#rvFotoModo button[aria-checked=true]{background:var(--acc,#ff6a2b);color:#fff}#rvFotoModo button:focus-visible{outline:2px solid #fff;outline-offset:1px}#rvFotoModo small{display:block;margin-top:5px;font-size:11px;line-height:1.35;color:var(--mut,#9fb0c3)}`; document.head.append(st); }
  const selector = () => {
    if (document.getElementById("rvFotoModo")) return; const p = document.getElementById("panel"); if (!p) return; const men = document.getElementById("rvMenuTools"), h = p.querySelector("h2");
    const c = document.createElement("div"); c.id = "rvFotoModo"; c.className = "rv-own"; c.innerHTML = `<b></b><div role="radiogroup"><button type="button" role="radio"></button><button type="button" role="radio"></button></div><small aria-live="polite"></small>`;
    if (men && men.parentElement === p) men.after(c); else if (h && h.parentElement === p) h.before(c); else p.prepend(c);
    const [r, e] = c.querySelectorAll("button"); r.onclick = () => elegir(true); e.onclick = () => elegir(false); pintar();
  };
  selector(); setInterval(selector, 2000); new MutationObserver(pintar).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  console.info("[foto] listo, nivel", nivel);
}
