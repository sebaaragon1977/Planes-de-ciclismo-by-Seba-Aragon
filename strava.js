/* RutaViva — enlace con Strava: cada usuario conecta su cuenta y sube la rodada.
   El TCX se arma acá con los mismos datos que usa "Exportar TCX" (window.__S.record),
   así que no hace falta tocar el bundle. Los tokens nunca pasan por el navegador:
   todo va contra la edge function "strava". ?str=0 lo apaga. */
(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const RV = () => window.__RV || {}, S = () => window.__S, R = () => window.__R;
  try { if (new URLSearchParams(location.search).get("str") === "0") return; } catch {}

  const lang = () => (["es", "en", "pt"].includes(document.documentElement.lang) ? document.documentElement.lang : "es");
  const TX = {
    es: { con: "🔗 Conectar Strava", sub: "⬆ Subir a Strava", des: "Desconectar", login: "Iniciá sesión para conectar Strava",
      nada: "Todavía no hay datos grabados.", yendo: "Subiendo a Strava…", proc: "Strava está procesando la rodada…",
      ok: "Listo: la rodada está en Strava", listo: "Strava: ", err: "No se pudo subir a Strava: " },
    en: { con: "🔗 Connect Strava", sub: "⬆ Upload to Strava", des: "Disconnect", login: "Sign in to connect Strava",
      nada: "No recorded data yet.", yendo: "Uploading to Strava…", proc: "Strava is processing the ride…",
      ok: "Done: the ride is on Strava", listo: "Strava: ", err: "Could not upload to Strava: " },
    pt: { con: "🔗 Conectar Strava", sub: "⬆ Enviar ao Strava", des: "Desconectar", login: "Entre para conectar o Strava",
      nada: "Ainda não há dados gravados.", yendo: "Enviando ao Strava…", proc: "O Strava está processando…",
      ok: "Pronto: o pedal está no Strava", listo: "Strava: ", err: "Não foi possível enviar: " },
  };
  const tx = () => TX[lang()] || TX.es;
  const avisar = (m, ms) => { try { const t = R() && R().toast; if (t) return t(m, ms); } catch {} console.info("[strava]", m); };

  const llamar = async (body) => {
    const c = RV().sb; if (!c) throw new Error("sin sesión");
    const { data, error } = await c.functions.invoke("strava", { body });
    if (error) throw error;
    if (data && data.error) throw new Error(data.error);
    return data;
  };

  // ───────── TCX, igual que el de "Exportar TCX" ─────────
  const cl = (v, a, b) => Math.max(a, Math.min(b, Math.round(v || 0)));
  function armarTcx() {
    const y = S(); if (!y || !y.record || !y.record.length) return null;
    const iso = (t) => new Date(t).toISOString(), rec = y.record, fin = rec[rec.length - 1];
    const pts = rec.map((o) =>
      `<Trackpoint><Time>${iso(o.t)}</Time><Position><LatitudeDegrees>${o.lat.toFixed(7)}</LatitudeDegrees>` +
      `<LongitudeDegrees>${o.lon.toFixed(7)}</LongitudeDegrees></Position><AltitudeMeters>${o.ele.toFixed(1)}</AltitudeMeters>` +
      `<DistanceMeters>${o.dist.toFixed(1)}</DistanceMeters>${o.hr ? `<HeartRateBpm><Value>${o.hr}</Value></HeartRateBpm>` : ""}` +
      `<Cadence>${cl(o.cad, 0, 254)}</Cadence><Extensions><ns3:TPX><ns3:Speed>${o.spd.toFixed(2)}</ns3:Speed>` +
      `<ns3:Watts>${Math.round(o.power || 0)}</ns3:Watts></ns3:TPX></Extensions></Trackpoint>`).join("\n");
    const nombre = (y.route && y.route.name) || "RutaViva";
    return {
      nombre,
      tcx: `<?xml version="1.0" encoding="UTF-8"?>\n<TrainingCenterDatabase xmlns="http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2" xmlns:ns3="http://www.garmin.com/xmlschemas/ActivityExtension/v2">\n` +
        `<Activities><Activity Sport="Biking"><Id>${iso(rec[0].t)}</Id>\n<Lap StartTime="${iso(rec[0].t)}">` +
        `<TotalTimeSeconds>${Math.round(y.elapsed || 0)}</TotalTimeSeconds><DistanceMeters>${fin.dist.toFixed(1)}</DistanceMeters>` +
        `<Calories>0</Calories><Intensity>Active</Intensity><TriggerMethod>Manual</TriggerMethod><Track>\n${pts}\n</Track></Lap>` +
        `<Notes>RutaViva — ${nombre}</Notes></Activity></Activities></TrainingCenterDatabase>`,
    };
  }

  // ───────── subir ─────────
  let subiendo = false;
  async function subir() {
    if (subiendo) return; const T = tx();
    const d = armarTcx(); if (!d) return avisar(T.nada);
    subiendo = true; pintar();
    try {
      avisar(T.yendo, 4000);
      const r = await llamar({ accion: "subir", tcx: d.tcx, nombre: "RutaViva · " + d.nombre });
      if (!r || !r.id) throw new Error("Strava no devolvió el id de la subida");
      avisar(T.proc, 6000);
      for (let i = 0; i < 25; i++) {                 // Strava tarda unos segundos; no se consulta más de 1 por segundo
        await new Promise((s) => setTimeout(s, 1600));
        const e = await llamar({ accion: "subida", id: r.id });
        if (e && e.listo) {
          if (e.error) throw new Error(e.error);
          avisar(T.ok, 9000);
          if (e.url) { const a = document.createElement("a"); a.href = e.url; a.target = "_blank"; a.rel = "noopener"; a.textContent = e.url; avisar(T.ok + ": " + e.url, 12000); }
          return;
        }
      }
      avisar(T.proc, 8000);
    } catch (e) { console.warn("[strava]", e); avisar(tx().err + (e && e.message ? e.message : e), 9000); }
    finally { subiendo = false; pintar(); }
  }

  // ───────── interfaz, al lado de "Exportar TCX" ─────────
  const css = document.createElement("style");
  css.textContent = `#rvStrava{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:6px 0}
  #rvStrava .st-n{font-size:12px;color:var(--mut,#9aa4b2)}
  #rvStrava .st-on{color:#fc5200;font-weight:700}`;
  document.head.appendChild(css);

  let fila = null, cuenta = null, pedido = false, configurada = null;
  function montar() {
    const b = $("btnTcx"); if (!b || !b.parentElement) return false;
    if (!fila || !fila.isConnected) {
      if (!fila) { fila = document.createElement("div"); fila.id = "rvStrava"; fila.className = "rv-own"; }
      b.parentElement.insertAdjacentElement("afterend", fila); pedido = true;
    }
    return true;
  }
  function pintar() {
    if (!fila) return;
    const T = tx(), hayRec = !!(S() && S().record && S().record.length);
    fila.innerHTML = "";
    // Mientras no sepamos que la function está configurada (hace falta la app de Strava y
    // sus dos secretos), no se muestra nada: más vale ausente que un botón que falla.
    if (configurada !== true) return;
    if (!RV().user) { const s = document.createElement("span"); s.className = "st-n"; s.textContent = T.login; fila.appendChild(s); return; }
    if (!cuenta || !cuenta.conectado) {
      const bc = document.createElement("button"); bc.textContent = T.con;
      bc.onclick = async () => { try { const r = await llamar({ accion: "conectar" }); if (r && r.url) location.href = r.url; }
        catch (e) { avisar(T.err + (e.message || e), 9000); } };
      fila.appendChild(bc); return;
    }
    const n = document.createElement("span"); n.className = "st-n";
    n.innerHTML = `<span class="st-on">${T.listo}</span>${(cuenta.atleta || "").replace(/[<>&]/g, "")}`;
    const bs = document.createElement("button"); bs.textContent = T.sub; bs.disabled = !hayRec || subiendo; bs.onclick = subir;
    const bd = document.createElement("button"); bd.textContent = T.des;
    bd.onclick = async () => { try { await llamar({ accion: "desconectar" }); cuenta = null; pintar(); } catch (e) { avisar(T.err + (e.message || e), 7000); } };
    fila.appendChild(n); fila.appendChild(bs); fila.appendChild(bd);
  }

  async function estado() {
    if (!RV().sb || !RV().user) { cuenta = null; return; }
    try { cuenta = await llamar({ accion: "estado" }); configurada = true; }
    catch (e) {
      const m = String((e && e.message) || e);
      if (/no configurado|503/i.test(m)) { configurada = false; console.info("[strava] sin configurar: no muestro el botón"); }
      else console.warn("[strava] estado", e);
    }
    pintar();
  }

  // vuelta del enlace: la function redirige con #strava=...
  (function volvio() {
    const h = location.hash || "";
    if (!/strava=/.test(h)) return;
    const v = h.replace(/^#/, "").split("=")[1];
    history.replaceState(null, "", location.pathname + location.search);
    setTimeout(() => avisar(v === "ok" ? "Strava conectado 👍" : "No se pudo conectar Strava (" + v + ")", 8000), 1200);
  })();

  let ultimoUser = null, ultimaFirma = "";
  setInterval(() => {
    try {
      if (!montar()) return;
      const u = RV().user ? RV().user.id : null;
      if (u !== ultimoUser) { ultimoUser = u; cuenta = null; pedido = true; estado(); }
      // sólo repinta si cambió algo de verdad: no reconstruir el DOM cada vuelta
      const hayRec = !!(S() && S().record && S().record.length);
      const firma = [u, configurada, cuenta && cuenta.conectado ? cuenta.atleta : "", hayRec, subiendo, lang()].join("|");
      if (pedido || firma !== ultimaFirma) { pedido = false; ultimaFirma = firma; pintar(); }
    } catch (e) { console.warn("[strava]", e); }
  }, 1500);

  console.info("[strava] activo · ?str=0 lo apaga");
})();
