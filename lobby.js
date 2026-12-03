/* RutaViva — "En vivo ahora" en la pantalla de inicio: qué rutas están usando otros ciclistas, con bandera,
   nombre y km. Un canal global (lobby) de Supabase: cada ciclista logueado anuncia la ruta que tiene cargada,
   su nombre, su país (bandera) y su km. Solo se ve a los logueados. Si alguien deja de actualizar más de 15 s, se oculta. */
(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const RV = () => window.__RV || {}, S = () => window.__S, R = () => window.__R;
  const STALE = 15000, EVERY = 4000;
  const lang = () => (["es", "en", "pt"].includes(document.documentElement.lang) ? document.documentElement.lang : "es");
  const TX = {
    es: { title: "🔴 En vivo ahora", none: "Nadie pedaleando ahora.", login: "Iniciá sesión para ver quién está pedaleando.", join: "Unirme", custom: "GPX propio", you: "vos" },
    en: { title: "🔴 Live now", none: "Nobody riding right now.", login: "Sign in to see who is riding.", join: "Join", custom: "Custom GPX", you: "you" },
    pt: { title: "🔴 Ao vivo agora", none: "Ninguém pedalando agora.", login: "Entre para ver quem está pedalando.", join: "Entrar", custom: "GPX próprio", you: "você" },
  };
  const tx = () => TX[lang()] || TX.es;
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // ───────── banderas (mismo mapa que la agenda) ─────────
  const ISO = { argentina: "AR", uruguay: "UY", chile: "CL", brasil: "BR", brazil: "BR", paraguay: "PY", bolivia: "BO", peru: "PE", colombia: "CO", ecuador: "EC", venezuela: "VE", mexico: "MX",
    espana: "ES", spain: "ES", italia: "IT", italy: "IT", francia: "FR", france: "FR", portugal: "PT", alemania: "DE", germany: "DE", "reino unido": "GB", "united kingdom": "GB",
    "estados unidos": "US", "united states": "US", usa: "US", canada: "CA" };
  function flagOf(p) {
    const k = String(p || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim(), c = ISO[k];
    return c ? String.fromCodePoint(...[...c].map((x) => 0x1f1e6 + x.charCodeAt(0) - 65)) : "";
  }
  window.__flagOf = flagOf;

  // ───────── estado ─────────
  let ch = null, myId = null;
  const seen = new Map();      // presence key → { t, at }: última vez que vimos cambiar su mensaje (no depende del reloj de cada uno)
  const libByKey = new Map();  // routeKey → { id, nombre } para rutas de la biblioteca

  // al cargar una ruta de la biblioteca guardamos su id; cuando la ruta termina de cargar, la asociamos a su clave
  function trackLibrary() {
    const p = window.__RV_LIB_PENDING, mj = window.__MJ, s = S();
    if (!p || !mj || !mj.routeKey || !s || !s.route || s.loading) return;
    const rk = mj.routeKey();
    if (!rk || rk === p.prevKey) return;
    libByKey.set(rk, { id: p.id, nombre: p.nombre });
    window.__RV_LIB_PENDING = null;
  }

  function myPayload() {
    const s = S(), mj = window.__MJ, rk = s && s.route && mj && mj.routeKey ? mj.routeKey() : null;
    const lib = rk ? libByKey.get(rk) : null, i = mj && mj.info ? mj.info() : { n: "Ciclista", k: "rutaviva", pais: "" };
    return {
      rk, rid: lib ? lib.id : null,
      rn: s && s.route ? (lib ? lib.nombre : (s.route.name || tx().custom)) : null,
      d: s && s.route ? Math.round(s.d) : 0, total: s && s.route ? Math.round(s.route.total) : 0,
      v: +((s && s.v) || 0).toFixed(2), n: i.n, pais: i.pais, k: i.k, riding: !!(s && s.riding), t: Date.now(),
    };
  }

  function connect() {
    const c = RV().sb; if (!c || !RV().user || ch) return;
    myId = RV().user.id + ":lobby:" + Math.random().toString(36).slice(2, 7);
    ch = c.channel("lobby", { config: { presence: { key: myId } } });
    ch.on("presence", { event: "sync" }, () => { noteChanges(); render(); });
    ch.subscribe((st) => { if (st === "SUBSCRIBED") { push(); setInterval(push, EVERY); } });
  }
  function push() { if (!ch) return; try { ch.track(myPayload()); } catch (e) { console.warn("[lobby]", e); } }

  function noteChanges() {
    const st = ch.presenceState(), now = Date.now();
    for (const [k, metas] of Object.entries(st)) {
      const m = metas[metas.length - 1], prev = seen.get(k);
      if (!prev || prev.t !== m.t) seen.set(k, { t: m.t, at: now });
    }
    for (const k of [...seen.keys()]) if (!st[k]) seen.delete(k);
  }
  // ciclistas en vivo agrupados por ruta (incluido yo, marcado; sin los que llevan más de 15 s sin cambiar)
  function live() {
    const st = ch ? ch.presenceState() : {}, now = Date.now(), out = new Map();
    for (const [k, metas] of Object.entries(st)) {
      const m = metas[metas.length - 1], s = seen.get(k);
      if (!m || !m.rk || !s || now - s.at > STALE) continue;
      if (!out.has(m.rk)) out.set(m.rk, []);
      // a mí también, marcado: así se ve la propia ruta y se puede probar sin nadie más conectado
      out.get(m.rk).push(k === myId ? Object.assign({}, m, { yo: true }) : m);
    }
    for (const arr of out.values()) arr.sort((a, b) => (b.yo ? 1 : 0) - (a.yo ? 1 : 0));
    return out;
  }
  window.__LOBBY_LIVE = live;   // destacadas.js lo usa para marcar qué rutas tienen gente

  async function join(id) {
    const r0 = R(); if (!r0) return;
    try {
      const idx = await (await fetch("rutas/index.json", { cache: "no-cache" })).json();
      const r = idx.find((x) => x.id === id); if (!r) return;
      window.__RV_LIB_PENDING = { id: r.id, nombre: r.nombre.replace(" (aprox.)", ""), prevKey: window.__MJ && window.__MJ.routeKey ? window.__MJ.routeKey() : null };
      const txt = await (await fetch(r.archivo)).text();
      r0.loadGpxFile(new File([txt], r.id + ".gpx", { type: "application/gpx+xml" }));
    } catch (e) { console.warn("[lobby] unirme", e); }
  }

  // ───────── interfaz (dentro del cartel de inicio) ─────────
  function render() {
    const box = $("lobbyLive"); if (!box) return;
    const T = tx();
    if (!RV().sb || !RV().user) { box.textContent = T.login; return; }
    const map = live();
    if (!map.size) { box.textContent = T.none; return; }
    box.innerHTML = "";
    const h = document.createElement("div"); h.className = "lb-title"; h.textContent = T.title; box.appendChild(h);
    for (const [, riders] of map) {
      const m0 = riders[0], row = document.createElement("div"); row.className = "lb-row";
      const names = riders.map((r) => `${flagOf(r.pais)} ${esc(r.n)}${r.yo ? ` <b class="lb-yo">${T.you}</b>` : ""} · ${(r.d / 1000).toFixed(1)} km`).join("<br>");
      row.innerHTML = `<div class="lb-t">${esc(m0.rn || T.custom)}</div><div class="lb-n">${names}</div>`;
      // "Unirme" sólo si hay alguien más en esa ruta: la propia ya está cargada
      if (m0.rid && riders.some((r) => !r.yo)) { const b = document.createElement("button"); b.textContent = T.join; b.onclick = () => join(m0.rid); row.appendChild(b); }
      box.appendChild(row);
    }
  }

  const css = document.createElement("style");
  css.textContent = `
  #lobbyLive{margin:14px 0 4px;font-size:13px;line-height:1.45}
  #lobbyLive .lb-title{font-weight:800;margin-bottom:6px}
  #lobbyLive .lb-row{background:#141b25;border-radius:10px;padding:8px 10px;margin:6px 0;display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center}
  #lobbyLive .lb-t{font-weight:700;flex:1 1 60%}
  #lobbyLive .lb-n{flex:1 1 100%;color:var(--mut,#9aa4b2);font-size:12px}
  #lobbyLive button{padding:5px 12px;font-size:12px}
  #lobbyLive .lb-yo{color:var(--ok,#49d17a);font-weight:800;font-size:11px;text-transform:uppercase;letter-spacing:.3px}`;
  document.head.appendChild(css);

  function mount() {
    const box = $("overlayBox");
    if (box && !$("lobbyLive")) { const d = document.createElement("div"); d.id = "lobbyLive"; d.className = "rv-own"; box.appendChild(d); render(); }
  }

  function tick() {
    mount();
    trackLibrary();
    if (!ch && RV().sb && RV().user) connect();
    render();
  }
  setInterval(tick, 1000);
})();
