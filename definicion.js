/* RutaViva — definición: tone mapping real (ACES), nitidez de texturas y sombras,
   cielo con degradé y niebla del mismo color, y calidad adaptativa.

   Se carga DESPUÉS de mejoras3d.js y se apoya en window.__R.
   No reemplaza nada de mejoras3d.js: sólo agrega lo que ahí no estaba.
   Cada bloque va en su propio try/catch: si uno falla, la app sigue igual.

   ?def=0                  → apaga el módulo entero
   ?def=alta|media|baja    → fija la calidad y desactiva el ajuste automático
   window.rvPerf           → {fps, ms, calidad} para mirar en la consola
*/
(() => {
  "use strict";

  const R = window.__R;
  if (!R || !R.T || !R.renderer || !R.scene) { console.warn("[definicion] no encontré la escena"); return; }

  const T = R.T, ren = R.renderer, sc = R.scene, cam = R.camera;

  let qs = null;
  try { qs = new URLSearchParams(location.search); } catch {}
  const pedido = qs ? (qs.get("def") || "") : "";
  if (pedido === "0" || pedido === "off") { console.info("[definicion] apagado por ?def=0"); return; }

  const paso = (nombre, fn) => { try { fn(); } catch (e) { console.warn("[definicion] " + nombre, e); } };

  const HORIZONTE = "#dfe9f2";   // el cielo cerca del suelo y la niebla comparten este color
  const CENIT     = "#4a86c8";

  // ─────────── 1. Tone mapping real, en lugar del filtro CSS ───────────
  // mejoras3d.js simula el grado de color con un filtro CSS sobre el canvas.
  // Con ACES de verdad eso se duplicaría y quemaría los claros, así que lo dejamos suave.
  paso("tonemapping", () => {
    ren.toneMapping = 4;              // ACESFilmicToneMapping
    ren.toneMappingExposure = 1.05;
    ren.outputColorSpace = "srgb";    // three recompila los materiales solo al cambiar el tone mapping
    const suave = "saturate(1.05) contrast(1.02)";
    const fijar = () => { try { ren.domElement.style.filter = suave; } catch {} };
    fijar(); setTimeout(fijar, 1200); setTimeout(fijar, 4000);
  });

  // ─────────── 2. Nitidez de texturas (lo que más se nota en la ruta) ───────────
  // El asfalto y el terreno se ven lavados en diagonal porque les falta filtrado
  // anisotrópico. mejoras3d sólo se lo pone a las texturas que crea él.
  const RANURAS = ["map", "normalMap", "roughnessMap", "metalnessMap", "emissiveMap",
                   "aoMap", "alphaMap", "bumpMap", "specularMap"];
  const vistas = new WeakSet();
  let maxAniso = 1, webgl2 = false;
  paso("capacidades", () => {
    maxAniso = ren.capabilities.getMaxAnisotropy() || 1;
    webgl2 = ren.capabilities.isWebGL2 !== false;
  });

  const afilarTex = (t) => {
    if (!t || vistas.has(t)) return 0;
    vistas.add(t);
    let toco = 0;
    if (typeof t.anisotropy === "number" && t.anisotropy < maxAniso) { t.anisotropy = maxAniso; toco = 1; }
    // Mipmaps sólo en WebGL2: en WebGL1 una textura que no es potencia de dos queda negra.
    if (webgl2 && t.image && t.generateMipmaps !== false && t.minFilter !== 1008) {
      t.minFilter = 1008;             // LinearMipmapLinearFilter
      t.generateMipmaps = true;
      toco = 1;
    }
    if (toco) t.needsUpdate = true;
    return toco;
  };

  const barrer = () => {
    let n = 0;
    sc.traverse((o) => {
      const m = o.material; if (!m) return;
      const lista = Array.isArray(m) ? m : [m];
      for (const mat of lista) for (const k of RANURAS) if (mat[k]) n += afilarTex(mat[k]);
    });
    if (sc.fog && sc.fog.color) sc.fog.color.set(HORIZONTE);   // el mundo se rearma al cargar un GPX
    return n;
  };
  paso("nitidez", barrer);
  setInterval(() => paso("nitidez", barrer), 2500);

  // ─────────── 3. Cielo con degradé y niebla del mismo color ───────────
  // R.T no expone ShaderMaterial, así que el degradé va pintado en un canvas.
  paso("cielo", () => {
    const c = document.createElement("canvas"); c.width = 8; c.height = 256;
    const cx = c.getContext("2d");
    const g = cx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, CENIT); g.addColorStop(0.55, "#9fc4e4"); g.addColorStop(1, HORIZONTE);
    cx.fillStyle = g; cx.fillRect(0, 0, 8, 256);

    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGB; tex.minFilter = 1006; tex.generateMipmaps = false;
    vistas.add(tex);   // que el barrido no le toque el filtrado

    // La esfera arranca por el polo norte, así que el arriba del canvas cae en el cenit.
    const domo = new T.Mesh(
      new T.SphereGeometry(16000, 32, 16),
      new T.MeshBasicMaterial({ map: tex, side: 1, depthWrite: false, fog: false })
    );
    domo.frustumCulled = false; domo.renderOrder = -1;
    sc.add(domo);

    if (sc.fog && sc.fog.color) sc.fog.color.set(HORIZONTE);
    if (sc.background && sc.background.set) sc.background.set(HORIZONTE);

    const seguir = () => { try { if (cam) domo.position.copy(cam.position); } catch {} requestAnimationFrame(seguir); };
    requestAnimationFrame(seguir);
  });

  // ─────────── 4. Calidad adaptativa ───────────
  // Subimos el mapa de sombras a 4096 (texel de 2,4 cm en vez de 4,9 cm) y lo bajamos
  // solo si la máquina no da. 4096 mantiene el "snap" de texel de mejoras3d alineado,
  // porque su paso de 100/2048 es múltiplo exacto del de 100/4096. Tocar el ancho (SH)
  // en cambio rompería ese snap y volvería el temblor de las sombras.
  paso("calidad", () => {
    const dpr = window.devicePixelRatio || 1;
    const NIV = [
      { n: "alta",  pr: Math.min(dpr, 2),   sombra: 4096 },
      { n: "media", pr: Math.min(dpr, 1.5), sombra: 2048 },
      { n: "baja",  pr: 1,                  sombra: 1024 },
    ];
    window.rvPerf = { fps: 0, ms: 0, calidad: NIV[0].n };

    let nivel = 0;
    const aplicar = (k) => {
      nivel = Math.max(0, Math.min(NIV.length - 1, k));
      const L = NIV[nivel];
      try { ren.setPixelRatio(L.pr); ren.setSize(innerWidth, innerHeight); } catch {}
      try {
        const sh = R.sun && R.sun.shadow;
        if (sh && sh.mapSize.width !== L.sombra) {
          if (sh.map) { sh.dispose(); sh.map = null; }      // three lo rearma solo en el próximo frame
          sh.mapSize.set(L.sombra, L.sombra);
        }
      } catch {}
      window.rvPerf.calidad = L.n;
      console.info("[definicion] calidad " + L.n);
    };

    const forzado = NIV.findIndex((L) => L.n === pedido);
    if (forzado >= 0) { aplicar(forzado); return; }   // ?def=media → sin ajuste automático
    aplicar(0);

    // En una pantalla de 60 Hz el intervalo nunca baja de ~16,7 ms, así que el umbral
    // para volver a subir tiene que estar apenas por encima de eso, no en 14 ms.
    const BAJAR = 24, SUBIR = 17.5, BUF = 60;
    let t0 = 0, acc = 0, n = 0, malo = 0, bueno = 0, saltar = 40, ultimo = -1e9;

    const tick = (ahora) => {
      requestAnimationFrame(tick);
      if (!t0) { t0 = ahora; return; }
      const dt = ahora - t0; t0 = ahora;
      if (saltar > 0) { saltar--; return; }            // warm-up: la primera compilación de shaders miente
      if (dt > 500) { malo = 0; bueno = 0; return; }   // pestaña en segundo plano
      acc += dt; n++;
      if (n < BUF) return;
      const ms = acc / n; acc = 0; n = 0;
      window.rvPerf.ms = Math.round(ms * 10) / 10;
      window.rvPerf.fps = Math.round(1000 / ms);
      if (ms > BAJAR) { malo += ms * BUF; bueno = 0; } else if (ms < SUBIR) { bueno += ms * BUF; malo = 0; } else { malo = 0; bueno = 0; }
      if (ahora - ultimo < 4000) return;
      if (malo > 3000 && nivel < NIV.length - 1) { aplicar(nivel + 1); ultimo = ahora; malo = 0; saltar = 10; }
      else if (bueno > 8000 && nivel > 0)        { aplicar(nivel - 1); ultimo = ahora; bueno = 0; saltar = 10; }
    };
    requestAnimationFrame(tick);
  });

  console.info("[definicion] activo · window.rvPerf para ver FPS · ?def=0 lo apaga");
})();
