/* RutaViva • primera visita y vista interactiva del Tourmalet.
   La demo usa el motor de la app sin iniciar sesión ni registrar salidas. */
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const get = k => { try { return localStorage.getItem(k); } catch { return null; } };
  const set = k => { try { localStorage.setItem(k, "1"); } catch {} };
  const params = new URLSearchParams(location.search);
  const phone = /iPhone|iPod|Android.+Mobile/i.test(navigator.userAgent) ||
    (navigator.maxTouchPoints > 0 && Math.min(screen.width, screen.height) < 600);
  const direct = ["code","error","encuentro","entrar","ruta","route","gpx","vr","strava","type","token_hash"].some(k=>params.has(k));
  const first = phone && !get("rutaviva-auth") && !get("rv_pending");
  const preview = !location.hash && !direct && (params.get("demo")==="1" || params.get("avisoMovil")==="1" || (first && !params.has("demo")));
  // Explicit demo links retain their route. First-time mobile visitors see Central Park.
  const parkPreview = params.get("park") === "1" || (first && !params.has("demo") && !params.has("park"));
  const previewRoute = parkPreview
    ? {file:"rutas/real-central-park-social.gpx",name:"Real Central Park Social",title:"Central Park · New York",url:"?demo=1&park=1",credit:"GPS RutaViva · NYC Open Data"}
    : {file:"rutas/tourmalet.gpx",name:"Col du Tourmalet (desde Luz-Saint-Sauveur)",title:"Col du Tourmalet",url:"?demo=1",credit:"© OpenStreetMap · ODbL · Copernicus DEM"};
  window.__rvPreview = preview;
  const copy = {
    es: ["Ver el Tourmalet en 3D sin registrarme", "Entrar", "Demo sin rodillo", "Cargando la ruta…", "Pausa", "Seguir", "Cámara", "Subí o bajá los vatios y mirá cómo cambia la velocidad.", "Para conectar el rodillo, abrí RutaViva en la compu.", "Compartir enlace", "Enlace copiado", "Conectar por Bluetooth", "Encendé el rodillo, cerrá otras apps que lo usen y elegilo en la lista.", "Elegir ruta", "Conectado", "Probá Chrome o Edge en una compu con Bluetooth.", "No se pudo abrir la vista 3D.", "Reintentar", "Pendiente", "Iniciar", "Ver encuentro", "Tu primera salida", "Cerrar", "Volver a empezar", "Potencia simulada", "Recorrido de sierras", "Entrar o registrarme", "Abrí la ruta y tocá Iniciar cuando estés listo.", "Velocidad"],
    en: ["Preview the Tourmalet in 3D without signing up", "Sign in", "Trainer-free demo", "Loading route…", "Pause", "Resume", "Camera", "Adjust watts to see your speed change.", "To connect your trainer, open RutaViva on a computer.", "Share link", "Link copied", "Connect via Bluetooth", "Wake your trainer, close other apps using it and select it from the list.", "Choose a route", "Connected", "Try Chrome or Edge on a computer with Bluetooth.", "Could not open the 3D preview.", "Try again", "Grade", "Start", "View group ride", "Your first ride", "Close", "Restart", "Power", "Hill circuit", "Sign in or register", "Load a route and press Start when ready.", "Speed"],
    pt: ["Ver o Tourmalet em 3D sem cadastro", "Entrar", "Demo sem rolo", "Carregando percurso…", "Pausar", "Continuar", "Câmera", "Ajuste os watts e veja a velocidade mudar.", "Para conectar o rolo, abra o RutaViva no computador.", "Compartilhar link", "Link copiado", "Conectar por Bluetooth", "Ligue o rolo, feche outros apps que o usam e escolha o dispositivo.", "Escolher percurso", "Conectado", "Use Chrome ou Edge em um computador com Bluetooth.", "Não foi possível abrir a prévia 3D.", "Tentar de novo", "Inclinação", "Iniciar", "Ver encontro", "Sua primeira pedalada", "Fechar", "Recomeçar", "Potência simulada", "Circuito de serras", "Entrar ou cadastrar", "Carregue uma rota e toque em Iniciar quando estiver pronto.", "Velocidade"]
  };
  const tx = () => copy[document.documentElement.lang] || copy.es;
  const style = document.createElement("style");
  style.textContent = `
    #rv-login{z-index:12000}
    #rvTry,.rvFirst a,#rvTour a{color:inherit;text-decoration:none}
    #rvTry{display:block;margin:12px 0;padding:13px 8px;border:1px solid #ff854f;color:#ffd1b7;background:#40251d;border-radius:10px;text-align:center;font-weight:650;font-size:14px}
    #rv-login input{font-size:16px}
    .rvFirst{position:fixed;inset:0;z-index:11000;background:#070e19bf;display:grid;place-items:center;padding:12px}
    .rvFirst article{width:min(100%,390px);max-height:100%;overflow:auto;padding:20px;border-radius:20px;background:#121e2c;border:1px solid #34465c}
    .rvFirst h2{font-size:21px;margin:5px 0 14px}.rvFirst p{font-size:14px;line-height:1.45;color:#d2ddeb}
    .rvFirst button,.rvFirst a,#rvTour button,#rvTour a{display:flex;align-items:center;justify-content:center;gap:5px;min-height:44px;padding:9px 12px;border:1px solid #ffffff30;border-radius:13px;background:#233247;color:#fff;font:650 14px system-ui;text-align:center;touch-action:manipulation}
    .rvFirst button,.rvFirst a{margin-top:9px;width:100%}.rvFirst .close{width:44px;float:right;margin:-9px -7px 0 0;font-size:19px;background:transparent}
    .rvFirst .primary,#rvTour .go{background:#ff7b42;color:#111921;border-color:transparent}
    .rvFirst .ride{color:#ffc4a2;background:#312324;line-height:1.5}
    #rvFast{margin:7px 0;width:100%;min-height:38px}
    body.rv-preview>:not(#view):not(#rvTour){display:none!important}
    #rvTour{position:fixed;inset:0;z-index:15000;display:flex;flex-direction:column;justify-content:space-between;align-items:center;pointer-events:none;background:linear-gradient(#091524bd,transparent 28%,transparent 55%,#05101de8)}
    #rvTour>*{pointer-events:auto;width:min(100%,480px);padding:12px 14px}
    #rvTour header{padding-top:max(12px,env(safe-area-inset-top))}
    #rvTour footer{padding-bottom:max(12px,env(safe-area-inset-bottom))}
    #rvTour .row3{display:flex;align-items:center;justify-content:space-between;gap:8px}
    #rvTour .brand{font-size:18px;font-weight:850;letter-spacing:-.5px}
    #rvTour .brand span{color:#ff8b52}
    #rvTour small{display:block;font-size:11px;font-weight:650;color:#e1ebf8;letter-spacing:.03em}
    #rvTour .routes{display:flex;gap:6px;margin-top:7px} #rvTour .routes a{flex:1;min-height:32px;padding:3px 6px;font-size:12px} #rvTour .routes a[aria-current="page"]{border-color:#ff8549;color:#ffd1b7;background:#40251d}
    #rvTour .box{background:#0a1627e8;border:1px solid #ffffff27;border-radius:17px;padding:12px 14px;margin-top:10px;box-shadow:0 4px 18px #00112526}
    #rvTour .numbers{margin-top:8px;font-size:clamp(19px,6vw,27px);font-variant-numeric:tabular-nums}
    #rvTour .numbers span{font-size:12px;color:#bbcde0}
    #rvTour strong{font-size:15px}
    #rvTour progress{display:block;width:100%;height:4px;appearance:none;-webkit-appearance:none;accent-color:#ff8549;background:#415167;border:none;border-radius:8px;margin-top:9px}
    #rvTour progress::-webkit-progress-bar{background:#415167;border-radius:8px}
    #rvTour progress::-webkit-progress-value{background:#ff8549;border-radius:8px}
    #rvTour .statsLabel{font-size:11px;letter-spacing:.02em;color:#b9cbdf;margin-top:2px;font-weight:500}
    #rvTour .controls button{flex:1;min-width:44px}
    #rvTour .controls .step{flex:0 0 46px;font-size:20px;padding:6px}
    #rvTour p{color:#d9e6f4;font-size:13px;line-height:1.35;margin:0 0 10px}
    #rvTour .help{margin:10px 0 0}
    #rvTour .share{font-size:13px;background:transparent;padding:5px 10px;margin:0 auto;border:0;text-decoration:underline}
    #rvTour .credit{text-align:center;font-size:10px;letter-spacing:0}
    .rvFirst [hidden],#rvTour [hidden]{display:none!important}
    @media(max-height:500px) and (orientation:landscape){
      #rvTour{flex-direction:row;align-items:flex-start}
      #rvTour header{width:38%;max-width:290px;padding:8px}
      #rvTour footer{width:45%;max-width:350px;align-self:flex-end;padding:8px}
      #rvTour header a{font-size:12px;padding:6px 8px}#rvTour .numbers{font-size:19px}#rvTour .box{margin-top:5px;padding:9px}
      #rvTour .help{margin-top:5px}#rvTour .credit{display:none}
    }
    @media(max-width:365px){#rvTour .controls{gap:4px}#rvTour .controls button{font-size:12px;padding:6px}#rvTour .controls .step{flex-basis:44px}}
    @media(max-height:730px) and (orientation:portrait){#rvTour footer{padding:6px 10px}#rvTour .box{padding:8px 10px}#rvTour p{font-size:12px;margin-bottom:5px}#rvTour .help{margin:6px 0 0}#rvTour .share{min-height:32px}#rvTour .credit{font-size:9px}#rvTour header a{font-size:12px;padding:6px}}
    @media(max-height:580px){#rvTour .statsLabel{display:none}#rvTour p{font-size:12px}#rvTour .share{min-height:34px}}
  `;
  document.head.append(style);

  function share(button, suffix = "") {
    const url = location.origin + location.pathname + suffix;
    button.onclick = async () => {
      try {
        if (navigator.share) return await navigator.share({ title:"RutaViva", url });
        await navigator.clipboard.writeText(url);
        button.textContent = tx()[10];
      } catch (e) { if (e.name !== "AbortError") prompt("RutaViva", url); }
    };
  }
  if (preview) {
    document.body.classList.add("rv-preview");
    window.addEventListener("DOMContentLoaded", showPreview, { once:true });
    return;
  }

  window.addEventListener("rv-login-ready", () => {
    const tabs = document.querySelector("#rv-login .rv-tabs");
    if (!tabs || $("rvTry")) return;
    const link = document.createElement("a");
    link.id = "rvTry"; link.href = "?demo=1"; link.textContent = "▶  " + tx()[0];
    tabs.before(link);
  });
  new MutationObserver(() => {
    if ($("rvTry")) $("rvTry").textContent = "▶  " + tx()[0];
    if ($("rvFast")) $("rvFast").textContent = tx()[21];
  }).observe(document.documentElement,{attributes:true,attributeFilter:["lang"]});

  window.addEventListener("rv-session-ready", () => {
    const rv = window.__RV;
    const key = "rv_first_ride_" + rv.user.id;
    const shortcut = document.createElement("button");
    shortcut.id = "rvFast"; shortcut.textContent = tx()[21];
    $("panel").querySelector("h1").after(shortcut);
    const open = () => {
      if ($("rvFirst") || window.__S?.riding || window.__S?.loading) return;
      const t = tx(), box = document.createElement("section");
      box.id = "rvFirst"; box.className = "rvFirst rv-own";
      box.setAttribute("role","dialog"); box.setAttribute("aria-labelledby","rvFirstTitle");
      box.innerHTML = `<article><button class="close" aria-label="${t[22]}">×</button>
        <h2 id="rvFirstTitle">${t[21]}</h2>
        <p id="rvAdvice"></p>
        <button class="primary" id="rvConnect"></button>
        <button id="rvSelect">${t[13]}</button>
        <a href="?demo=1" id="rvExplore">▶ ${t[2]} · Tourmalet</a>
        <button class="ride" hidden></button></article>`;
      document.body.append(box);
      const close = () => { clearInterval(timer); box.remove(); set(key); };
      const connect = $("rvConnect"), hint = $("rvAdvice");
      let connecting = false;
      const status = () => {
        if (window.__S?.riding) return close();
        const linked = window.__S?.trainer || $("dTrainer")?.classList.contains("on");
        const ready = linked && window.__S?.route && !$("btnStart").disabled;
        const text = linked ? (ready ? "▶ " + t[19] : "✓ " + t[14]) : navigator.bluetooth ? t[11] : t[9];
        if (connect.textContent !== text) connect.textContent = text;
        connect.disabled = !!linked && !ready;
        const msg = linked ? t[27] : connecting && $("stTrainer").textContent ? $("stTrainer").textContent : navigator.bluetooth ? t[12] : phone ? t[8] : t[15];
        if (hint.textContent !== msg) hint.textContent = msg;
        $("rvExplore").hidden = !!(window.__S?.route || window.__S?.workout);
      };
      const timer = setInterval(status,500); status();
      if (!navigator.bluetooth && !window.__S?.trainer) share(connect);
      else connect.onclick = () => {
        if (window.__S?.trainer || $("dTrainer")?.classList.contains("on")) { close(); $("btnStart").click(); }
        else if (navigator.bluetooth) { connecting = true; $("btnBle").click(); }

      };
      $("rvSelect").onclick = () => { close(); $("btnLib").click(); };
      box.querySelector(".close").onclick = close;
      box.addEventListener("keydown", e => { e.stopPropagation(); if (e.key === "Escape") close(); });
      box.querySelector(".close").focus();
      if (rv.profile?.pais === "España") {
        rv.sb.rpc("agenda_encuentros").then(({data}) => {
          if (!box.isConnected || !Array.isArray(data)) return;
          const event = data.filter(e=>e.ruta_id==="neo-circuito" && Date.parse(e.fecha)>Date.now())
            .sort((a,b)=>Date.parse(a.fecha)-Date.parse(b.fecha))[0];
          if (!event) return;
          const when = new Date(event.fecha).toLocaleString(document.documentElement.lang,{weekday:"long",day:"numeric",month:"short",hour:"2-digit",minute:"2-digit",timeZoneName:"short"});
          const button = box.querySelector(".ride");
          button.textContent = "Neo City · 4 km · " + when + " · " + t[20] + " →";
          button.hidden = false;
          button.onclick = () => { close(); window.__AG.open(event.id); };
        }).catch(()=>{});
      }
    };
    shortcut.onclick = open;
    if (!get(key) && (!direct || params.has("entrar")) && !location.hash && !window.__S?.route) {
      if (document.readyState === "loading") addEventListener("DOMContentLoaded",open,{once:true}); else open();
    }
  });

  async function showPreview() {
    const t = tx(), s = window.__S, r = window.__R;
    const ui = document.createElement("main");
    ui.id = "rvTour"; ui.className = "rv-own";
    ui.innerHTML = `<header>
      <div class="row3"><div class="brand">Ruta<span>Viva</span><small>${t[2]}</small></div>
      <a class="go" href="?entrar=1">${t[26]} →</a></div>
      <div class="box">
        <div class="row3"><strong id="rvRouteName">${previewRoute.title}</strong><small id="rvMeters"></small></div>
        <div class="row3 numbers">
          <div><b id="rvWatts">–</b> <span>W</span><small class="statsLabel">${t[24].split(" ")[0]}</small></div>
          <div><b id="rvSpeed">–</b> <span>km/h</span><small class="statsLabel">${t[28]}</small></div>
          <div title="${t[18]}"><b id="rvSlope">–</b> <span>%</span><small class="statsLabel">${t[18]}</small></div>
        </div>
        <progress id="rvProgress" value="0" max="1" aria-label="km"></progress>
        <nav class="routes" aria-label="${t[13]}"><a href="?demo=1&park=1" ${parkPreview?'aria-current="page"':""}>Central Park</a><a href="?demo=1" ${!parkPreview?'aria-current="page"':""}>Tourmalet</a></nav>
      </div></header>
      <footer><div class="box">
        <p id="rvHint" role="status">${t[3]}</p>
        <div class="row3 controls" hidden>
          <button id="rvMinus" class="step" aria-label="− 25 W">−</button>
          <button id="rvPlus" class="step" aria-label="+ 25 W">+</button>
          <button id="rvPause" class="go"></button>
          <button id="rvCamera">${t[6]}</button>
        </div>
        <p class="help">${t[8]}</p><button class="share">${t[9]}</button>
        <small class="credit">${previewRoute.credit}</small>
      </div></footer>`;
    document.body.append(ui);
    share(ui.querySelector(".share"), previewRoute.url);
    if (phone) set("rv_intro_3d");
    if (innerWidth < 365 || innerHeight < 500) ui.querySelector("header a").textContent = t[1] + " →";
    const fail = () => {
      ui.querySelector(".controls").hidden = true;
      $("rvHint").textContent = t[16];
      const retry = document.createElement("a");
      retry.href = previewRoute.url; retry.textContent = t[17];
      $("rvHint").after(retry);
    };
    if (!s || !r) return fail();
    try {
      // El motor de calidad administra resolución y sombras; no desactivar el arte final.
      for(const id of ["chkTiles","chkTrees","chkScenery","chkAds"])if($(id))$(id).checked=true;
      let points;
      const abort = new AbortController(), timeout = setTimeout(()=>abort.abort(),15000);
      try {
        const res = await fetch(previewRoute.file,{signal:abort.signal});
        if (!res.ok) throw Error("GPX");
        const doc = new DOMParser().parseFromString(await res.text(),"application/xml");
        points = Array.from(doc.getElementsByTagName("trkpt")).map(p=>({
          lat:parseFloat(p.getAttribute("lat")),lon:parseFloat(p.getAttribute("lon")),ele:parseFloat(p.getElementsByTagName("ele")[0]?.textContent)
        })).filter(p=>Object.values(p).every(Number.isFinite));
      } catch {} finally { clearTimeout(timeout); }
      if (!points || points.length<100) throw Error("GPX incompleto");
      // Ruta real, completa, para activar señalética y decoración de la versión principal.
      // __rvPreview mantiene el aislamiento de cuentas y registro de salidas.
      await r.loadPoints(points,previewRoute.name,{tiles:true,demo:false});
      if (!s.route || s.loading || $("btnStart").disabled) throw Error("3D");
      window.__M3D?.updateSun?.();
      const credit=$("attrib")?.textContent?.trim();if(credit)ui.querySelector(".credit").textContent=credit+" · "+previewRoute.credit;
      const power = $("rngSim");
      const adjust = delta => {
        power.value = Math.max(50,Math.min(500,Number(power.value)+delta));
        power.dispatchEvent(new Event("input",{bubbles:true}));
        $("rvMinus").disabled = +power.value<=50; $("rvPlus").disabled = +power.value>=500;
        $("rvWatts").textContent = power.value;
      };
      adjust(275-Number(power.value));
      $("rvMinus").onclick = () => adjust(-25);
      $("rvPlus").onclick = () => adjust(25);
      $("rvCamera").onclick = () => $("btnCam").click();
      const paint = () => {
        $("rvWatts").textContent = power.value;
        $("rvSpeed").textContent = $("vSpd").textContent;
        $("rvSlope").textContent = $("vGrade").textContent;
        $("rvMeters").textContent = (parkPreview ? (document.documentElement.lang === "en" ? "Lap " : document.documentElement.lang === "pt" ? "Volta " : "Vuelta ") + ((s.laps||0)+1) + " · " : "") + Math.round(s.d||0) + " / " + Math.round(s.route.total) + " m";
        $("rvProgress").value = (s.d||0)/s.route.total;
        $("rvPause").textContent = s.finished ? t[23] : s.riding ? t[4] : s.startTime===null ? t[19] : t[5];
      };
      $("rvPause").onclick = () => { $("btnStart").click(); paint(); };
      $("rvHint").textContent = t[7];
      ui.querySelector(".controls").hidden = false;
      if (!matchMedia("(prefers-reduced-motion: reduce)").matches && !document.hidden && !s.riding) $("btnStart").click();
      paint(); setInterval(paint,250);
      document.addEventListener("visibilitychange",()=>{if (document.hidden && s.riding) $("btnStart").click();});
      r.renderer.domElement.addEventListener("webglcontextlost",fail,{once:true});
    } catch(e) {console.warn("[RutaViva demo]",e); fail();}
  }
})();
