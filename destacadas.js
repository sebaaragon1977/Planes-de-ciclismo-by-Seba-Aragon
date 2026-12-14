/* RutaViva — "Tus rutas" en la pantalla de inicio: las 4 que más usás, como botones
   con relieve y con el trazado real de la ruta dibujado desde su GPX.
   Las que tienen gente pedaleando ahora llevan la marca de en vivo.

   Se apoya en window.__R (loadGpxFile), window.__RV (sesión y Supabase) y, si está,
   en window.__LOBBY_LIVE para saber quién está en vivo.
   El conteo es propio: localStorage + tus salidas. Nada global todavía.
   ?dest=0 lo apaga. */
(() => {
  "use strict";
  if (window.__rvPreview) return;

  const $ = (id) => document.getElementById(id);
  const R = () => window.__R, RV = () => window.__RV || {};
  const USOS = "rv_usos", PREV = "rv_prev_";
  const ICONICAS = ["alpe-dhuez", "mont-ventoux", "tourmalet", "gf-buenos-aires"];
  const CUANTAS = 4;

  try { if (new URLSearchParams(location.search).get("dest") === "0") return; } catch {}

  const lang = () => (["es", "en", "pt"].includes(document.documentElement.lang) ? document.documentElement.lang : "es");
  const TX = {
    es: { title: "⭐ Tus rutas", vivo: "en vivo", km: "km", sug: "Para empezar" },
    en: { title: "⭐ Your routes", vivo: "live", km: "km", sug: "To get started" },
    pt: { title: "⭐ Suas rotas", vivo: "ao vivo", km: "km", sug: "Para começar" },
  };
  const tx = () => TX[lang()] || TX.es;
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const flagOf = (p) => (window.__flagOf ? window.__flagOf(p) : "");

  // ───────── conteo propio ─────────
  const leerUsos = () => { try { return JSON.parse(localStorage.getItem(USOS) || "{}") || {}; } catch { return {}; } };
  const guardarUsos = (u) => { try { localStorage.setItem(USOS, JSON.stringify(u)); } catch {} };
  function contar(id) {
    if (!id) return;
    const u = leerUsos(); u[id] = (u[id] || 0) + 1; guardarUsos(u); pedirPintado();
  }

  // Las salidas ya guardadas valen como historial real: se suman una sola vez.
  let salidasListas = false;
  async function sumarSalidas() {
    const c = RV().sb, user = RV().user;
    if (salidasListas || !c || !user) return;
    salidasListas = true;
    try {
      const { data } = await c.from("salidas").select("ruta_id").eq("user_id", user.id).limit(500);
      if (!data || !data.length) return;
      const u = leerUsos(), prev = u.__salidas || {};
      const tally = {};
      for (const r of data) if (r.ruta_id) tally[r.ruta_id] = (tally[r.ruta_id] || 0) + 1;
      // guardamos el conteo de salidas aparte, así relanzar la app no lo duplica
      for (const k of Object.keys(tally)) u[k] = (u[k] || 0) - (prev[k] || 0) + tally[k];
      u.__salidas = tally;
      guardarUsos(u); pedirPintado();
    } catch (e) { console.warn("[destacadas] salidas", e); }
  }

  // ───────── biblioteca de rutas ─────────
  let idx = null, pidiendoIdx = null;
  function biblioteca() {
    if (idx) return Promise.resolve(idx);
    if (!pidiendoIdx) pidiendoIdx = fetch("rutas/index.json", { cache: "no-cache" })
      .then((r) => r.json()).then((j) => { idx = j; return j; })
      .catch((e) => { console.warn("[destacadas] index", e); return []; });
    return pidiendoIdx;
  }

  // ───────── trazado de la ruta dibujado en canvas ─────────
  // Los GPX no traen altimetría, así que la "print" es la forma del recorrido:
  // el Alpe d'Huez se reconoce por sus curvas, un gran fondo por su silueta.
  function dibujar(pts, w, h) {
    const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
    const g = cv.getContext("2d");
    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, "#1d2937"); bg.addColorStop(1, "#0d131b");
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    if (!pts || pts.length < 2) return cv;

    let la = 0; for (const p of pts) la += p[0]; la /= pts.length;
    const kx = Math.cos((la * Math.PI) / 180);
    const xs = pts.map((p) => p[1] * kx), ys = pts.map((p) => -p[0]);
    const x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs);
    const y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
    const pad = 14, sw = w - pad * 2, sh = h - pad * 2;
    const sc = Math.min(sw / Math.max(1e-9, x1 - x0), sh / Math.max(1e-9, y1 - y0));
    const ox = pad + (sw - (x1 - x0) * sc) / 2, oy = pad + (sh - (y1 - y0) * sc) / 2;
    const X = (i) => ox + (xs[i] - x0) * sc, Y = (i) => oy + (ys[i] - y0) * sc;

    const traza = () => { g.beginPath(); g.moveTo(X(0), Y(0)); for (let i = 1; i < pts.length; i++) g.lineTo(X(i), Y(i)); };
    g.lineJoin = g.lineCap = "round";
    traza(); g.strokeStyle = "rgba(0,0,0,.55)"; g.lineWidth = 6; g.stroke();   // relieve del trazo
    const lg = g.createLinearGradient(0, 0, w, h);
    lg.addColorStop(0, "#5bd0ff"); lg.addColorStop(1, "#49d17a");
    traza(); g.strokeStyle = lg; g.lineWidth = 3; g.stroke();
    g.beginPath(); g.arc(X(0), Y(0), 3.6, 0, Math.PI * 2);
    g.fillStyle = "#fff"; g.fill();
    return cv;
  }

  async function preview(r, w, h) {
    const k = PREV + r.id + "_" + w + "x" + h;
    try { const c = localStorage.getItem(k); if (c) return c; } catch {}
    const txt = await (await fetch(r.archivo, { cache: "force-cache" })).text();
    const pts = [];
    const re = /<trkpt[^>]*lat="(-?[\d.]+)"[^>]*lon="(-?[\d.]+)"/g;
    let m; while ((m = re.exec(txt))) pts.push([+m[1], +m[2]]);
    const url = dibujar(pts, w, h).toDataURL("image/png");
    try { localStorage.setItem(k, url); } catch {}   // si no entra, se redibuja y listo
    return url;
  }

  // ───────── quién está en vivo, por id de ruta de la biblioteca ─────────
  function enVivo() {
    const out = new Set();
    try {
      const f = window.__LOBBY_LIVE; if (!f) return out;
      for (const [, riders] of f()) for (const r of riders) if (r.rid && !r.yo) out.add(r.rid);
    } catch {}
    return out;
  }

  // ───────── cargar una ruta ─────────
  async function cargar(r) {
    const r0 = R(); if (!r0 || !r0.loadGpxFile) return;
    try {
      window.__RV_LIB_PENDING = { id: r.id, nombre: String(r.nombre || "").replace(" (aprox.)", ""),
        prevKey: window.__MJ && window.__MJ.routeKey ? window.__MJ.routeKey() : null };
      const txt = await (await fetch(r.archivo)).text();
      contar(r.id);
      r0.loadGpxFile(new File([txt], r.id + ".gpx", { type: "application/gpx+xml" }));
    } catch (e) { console.warn("[destacadas] cargar", e); }
  }

  // ───────── interfaz ─────────
  const css = document.createElement("style");
  css.textContent = `
  #rvDestacadas{margin:14px 0 4px}
  #rvDestacadas .dz-title{font-weight:800;font-size:13px;margin-bottom:8px}
  #rvDestacadas .dz-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}
  @media (max-width:420px){#rvDestacadas .dz-grid{grid-template-columns:1fr}}
  #rvDestacadas .dz-card{position:relative;display:block;width:100%;text-align:left;padding:0;overflow:hidden;cursor:pointer;
    border:1px solid rgba(255,255,255,.10);border-radius:14px;background:linear-gradient(180deg,#1b2532 0%,#121922 100%);
    box-shadow:0 5px 0 #0a0f16, 0 10px 20px rgba(0,0,0,.45), inset 0 1px 0 rgba(255,255,255,.14);
    transition:transform .08s ease, box-shadow .08s ease}
  #rvDestacadas .dz-card:hover{transform:translateY(-1px);box-shadow:0 6px 0 #0a0f16, 0 14px 26px rgba(0,0,0,.5), inset 0 1px 0 rgba(255,255,255,.18)}
  #rvDestacadas .dz-card:active{transform:translateY(4px);box-shadow:0 1px 0 #0a0f16, 0 4px 10px rgba(0,0,0,.4), inset 0 2px 6px rgba(0,0,0,.45)}
  #rvDestacadas .dz-img{display:block;width:100%;height:84px;object-fit:cover;background:#0d131b}
  #rvDestacadas .dz-body{padding:8px 10px 10px}
  #rvDestacadas .dz-n{font-weight:700;font-size:12.5px;line-height:1.25;color:#e9eef5}
  #rvDestacadas .dz-m{margin-top:3px;font-size:11px;color:var(--mut,#9aa4b2)}
  #rvDestacadas .dz-live{position:absolute;top:7px;right:7px;background:#c0392b;color:#fff;font-size:10px;font-weight:800;
    text-transform:uppercase;letter-spacing:.3px;padding:2px 7px;border-radius:999px;box-shadow:0 2px 6px rgba(0,0,0,.5)}`;
  document.head.appendChild(css);

  let nodo = null, firma = "", pintando = false, pedido = false;
  const pedirPintado = () => { pedido = true; };

  function montar() {
    const box = $("overlayBox"); if (!box) return false;

    // index.html, al cargar una ruta, guarda overlayBox.innerHTML en dataset.prev y después
    // lo restaura (función is()). Si nuestro bloque quedó dentro de ese snapshot, vuelve como
    // HTML congelado y sin handlers de clic. Lo sacamos del snapshot para que no reviva.
    try {
      const prev = box.dataset.prev;
      if (prev && (prev.indexOf('id="rvDestacadas"') >= 0 || prev.indexOf('id="lobbyLive"') >= 0)) {
        const tmp = document.createElement("div"); tmp.innerHTML = prev;
        const a = tmp.querySelector("#rvDestacadas"); if (a) a.remove();
        const b = tmp.querySelector("#lobbyLive"); if (b) b.remove();
        box.dataset.prev = tmp.innerHTML;
      }
    } catch {}

    const muerto = $("rvDestacadas");
    if (muerto && muerto !== nodo) muerto.remove();          // copia restaurada por is()
    if (!nodo) { nodo = document.createElement("div"); nodo.id = "rvDestacadas"; nodo.className = "rv-own"; }
    if (!nodo.isConnected) { box.appendChild(nodo); pedido = true; }   // el nodo vivo conserva sus clics

    const lob = $("lobbyLive");   // el bloque de en vivo va debajo
    if (lob && nodo.compareDocumentPosition(lob) & Node.DOCUMENT_POSITION_PRECEDING) box.insertBefore(nodo, lob);
    return true;
  }

  async function pintar() {
    if (pintando) return; pintando = true;
    try {
      const lib = await biblioteca(); if (!lib.length) return;
      const usos = leerUsos(), vivos = enVivo(), T = tx();
      const porId = new Map(lib.map((r) => [r.id, r]));

      const propias = Object.keys(usos).filter((k) => k !== "__salidas" && usos[k] > 0 && porId.has(k))
        .sort((a, b) => usos[b] - usos[a]);
      const elegidas = propias.slice(0, CUANTAS);
      const hayHistorial = elegidas.length > 0;
      for (const id of ICONICAS) { if (elegidas.length >= CUANTAS) break; if (porId.has(id) && !elegidas.includes(id)) elegidas.push(id); }
      for (const r of lib) { if (elegidas.length >= CUANTAS) break; if (!elegidas.includes(r.id)) elegidas.push(r.id); }

      const f = elegidas.join(",") + "|" + [...vivos].sort().join(",") + "|" + lang() + "|" + hayHistorial;
      if (f === firma) return;
      firma = f;

      const frag = document.createDocumentFragment();
      const h = document.createElement("div"); h.className = "dz-title";
      h.textContent = hayHistorial ? T.title : T.title + " · " + T.sug;
      frag.appendChild(h);
      const grid = document.createElement("div"); grid.className = "dz-grid"; frag.appendChild(grid);

      for (const id of elegidas) {
        const r = porId.get(id); if (!r) continue;
        const card = document.createElement("button");
        card.type = "button"; card.className = "dz-card";
        const nombre = String(r.nombre || "").replace(" (aprox.)", "");
        card.innerHTML =
          `<img class="dz-img" alt="">` +
          (vivos.has(id) ? `<span class="dz-live">🔴 ${esc(T.vivo)}</span>` : "") +
          `<div class="dz-body"><div class="dz-n">${esc(nombre)}</div>` +
          `<div class="dz-m">${flagOf(r.pais)} ${esc(r.tipo || "")} · ${(+r.km || 0).toFixed(1)} ${esc(T.km)}</div></div>`;
        card.onclick = () => cargar(r);
        grid.appendChild(card);
        preview(r, 320, 168).then((u) => { const im = card.querySelector(".dz-img"); if (im) im.src = u; })
          .catch((e) => console.warn("[destacadas] preview", r.id, e));
      }
      nodo.innerHTML = ""; nodo.appendChild(frag);
    } finally { pintando = false; }
  }

  // una carga desde la biblioteca hecha por otro módulo (el lobby, por ejemplo) también cuenta
  let ultimoPend = null;
  function mirarBiblioteca() {
    const p = window.__RV_LIB_PENDING;
    if (p && p.id && p.id !== ultimoPend) { ultimoPend = p.id; contar(p.id); }
    if (!p) ultimoPend = null;
  }

  function tick() {
    try {
      if (!montar()) return;
      mirarBiblioteca();
      sumarSalidas();
      if (pedido) { pedido = false; firma = ""; }
      pintar();
    } catch (e) { console.warn("[destacadas]", e); }
  }
  tick();                  // sin esperar el primer segundo
  setInterval(tick, 1000);

  console.info("[destacadas] activo · ?dest=0 lo apaga");
})();
