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
  const javierPreview = params.get("javier") === "1";
  const parkPreview = !javierPreview && (params.get("park") === "1" || (phone && !params.has("tour") && !params.has("park")));
  const previewRoute = javierPreview
    ? {file:"rutas/yerba-buena-san-javier.gpx",name:"Yerba Buena – San Javier (Tucumán)",title:"Yerba Buena · San Javier",url:"?demo=1&javier=1",credit:"GPS RutaViva · Tucumán"}
    : parkPreview
    ? {file:"rutas/real-central-park-social.gpx",name:"Real Central Park Social",title:"Central Park · New York",url:"?demo=1&park=1",credit:"GPS RutaViva · NYC Open Data"}
    : {file:"rutas/tourmalet.gpx",name:"Col du Tourmalet (desde Luz-Saint-Sauveur)",title:"Col du Tourmalet",url:"?demo=1&tour=1",credit:"© OpenStreetMap · ODbL · Copernicus DEM"};
  window.__rvPreview = preview;
  const copy = {
    es: ["Ver Central Park en 3D sin registrarme", "Entrar", "Demo sin rodillo", "Cargando la ruta…", "Pausa", "Seguir", "Cámara", "Subí o bajá los vatios y mirá cómo cambia la velocidad.", "Para conectar el rodillo, abrí RutaViva en la compu.", "Compartir enlace", "Enlace copiado", "Conectar por Bluetooth", "Encendé el rodillo, cerrá otras apps que lo usen y elegilo en la lista.", "Elegir ruta", "Conectado", "Probá Chrome o Edge en una compu con Bluetooth.", "No se pudo abrir la vista 3D.", "Reintentar", "Pendiente", "Iniciar", "Ver encuentro", "Tu primera salida", "Cerrar", "Volver a empezar", "Potencia simulada", "Recorrido de sierras", "Entrar o registrarme", "Abrí la ruta y tocá Iniciar cuando estés listo.", "Velocidad"],
    en: ["Preview Central Park in 3D without signing up", "Sign in", "Trainer-free demo", "Loading route…", "Pause", "Resume", "Camera", "Adjust watts to see your speed change.", "To connect your trainer, open RutaViva on a computer.", "Share link", "Link copied", "Connect via Bluetooth", "Wake your trainer, close other apps using it and select it from the list.", "Choose a route", "Connected", "Try Chrome or Edge on a computer with Bluetooth.", "Could not open the 3D preview.", "Try again", "Grade", "Start", "View group ride", "Your first ride", "Close", "Restart", "Power", "Hill circuit", "Sign in or register", "Load a route and press Start when ready.", "Speed"],
    pt: ["Ver o Central Park em 3D sem cadastro", "Entrar", "Demo sem rolo", "Carregando percurso…", "Pausar", "Continuar", "Câmera", "Ajuste os watts e veja a velocidade mudar.", "Para conectar o rolo, abra o RutaViva no computador.", "Compartilhar link", "Link copiado", "Conectar por Bluetooth", "Ligue o rolo, feche outros apps que o usam e escolha o dispositivo.", "Escolher percurso", "Conectado", "Use Chrome ou Edge em um computador com Bluetooth.", "Não foi possível abrir a prévia 3D.", "Tentar de novo", "Inclinação", "Iniciar", "Ver encontro", "Sua primeira pedalada", "Fechar", "Recomeçar", "Potência simulada", "Circuito de serras", "Entrar ou cadastrar", "Carregue uma rota e toque em Iniciar quando estiver pronto.", "Velocidade"]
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
    html body.rv-preview>:not(#view):not(#rvTour){display:none!important}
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
    #rvTour .gpsPreview{padding:0 14px;flex:1;min-height:0;display:flex;flex-direction:column;justify-content:center;gap:6px}
    #rvTour .gpsPreview canvas{display:block;width:100%;height:clamp(100px,37vh,330px);border:1px solid #ffffff27;border-radius:14px;background:#16251f}
    #rvTour .gpsPreview input{width:100%;accent-color:#ff8549} #rvTour .gpsPreview small{color:#fff;text-align:center}
    @media(max-height:500px) and (orientation:landscape){#rvTour.is-fallback{display:grid;grid-template-columns:minmax(180px,36%) 1fr;gap:8px;align-items:start;overflow-y:auto}#rvTour.is-fallback header,#rvTour.is-fallback footer{width:100%;max-width:none;grid-column:1}#rvTour.is-fallback .gpsPreview{grid-column:2;grid-row:1 / span 2;width:100%;align-self:center}#rvTour.is-fallback .gpsPreview canvas{height:55vh}}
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
    #rvTour.rv-phone{background:none;display:block;overflow:hidden}
    #rvTour.rv-phone>.rv-bar{position:absolute;top:max(8px,env(safe-area-inset-top));right:max(10px,env(safe-area-inset-right));display:flex;gap:6px;width:auto;padding:0;z-index:2}
    #rvTour .rv-bar button{min-width:44px;background:#0b182bd9;border-radius:24px;padding:0 13px;font-size:13px;box-shadow:0 1px 6px #0003}
    #rvTour.rv-phone>.rv-sheet{position:absolute;right:max(8px,env(safe-area-inset-right));top:calc(max(8px,env(safe-area-inset-top)) + 52px);bottom:auto;max-height:calc(100% - max(8px,env(safe-area-inset-top)) - 64px - env(safe-area-inset-bottom));width:min(370px,calc(100% - 16px - env(safe-area-inset-left) - env(safe-area-inset-right)));padding:8px;overflow:auto;overscroll-behavior:contain;background:#091525ed;border-radius:18px}
    #rvTour.rv-phone .rv-sheet header,#rvTour.rv-phone .rv-sheet footer{width:100%;max-width:none;padding:0}
    #rvTour.rv-phone .rv-sheet .box{margin-top:6px;padding:9px}
    #rvTour.rv-phone .rv-sheet .help,#rvTour.rv-phone .rv-sheet .credit{display:none}
    #rvTour.rv-phone .rv-sheet .routes a{min-height:42px}
    #rvTour.rv-phone:has(>.rv-sheet[hidden]) #rvRecorder:not(.active):has(.rv-rec-result[hidden]){display:none!important}
    #rvTour.rv-phone #rvRecorder{top:auto;bottom:max(12px,env(safe-area-inset-bottom));right:max(10px,env(safe-area-inset-right))}
    #rvTour.rv-phone:not(.is-fallback)>.rv-sheet{max-height:calc(100% - max(8px,env(safe-area-inset-top)) - 126px - env(safe-area-inset-bottom))}
    #rvTour.rv-phone.is-fallback #rvRecorder:not(.active):has(.rv-rec-result[hidden]){display:none!important}
    #rvTour.rv-phone>.rv-source{position:absolute;bottom:max(4px,env(safe-area-inset-bottom));left:max(6px,env(safe-area-inset-left));width:auto;max-width:90%;padding:2px 5px;background:#0715229c;border-radius:5px;font-size:10px;pointer-events:none}
    #rvTour.rv-phone>.rv-loading{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:auto;background:#071522cf;border-radius:12px}
    #rvTour.rv-phone.is-fallback{background:#101d2a;overflow:auto;padding-top:calc(56px + env(safe-area-inset-top))}
    #rvTour.rv-phone.is-fallback .gpsPreview{width:100%;max-width:600px;margin:auto}
    #rvTour.rv-phone.is-fallback .rv-sheet{z-index:1}
    #rvTour.rv-phone.is-fallback .rv-source{display:none} #rvTour.rv-phone.is-fallback .rv-sheet .credit{display:block}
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
    link.id = "rvTry"; link.href = "?demo=1&park=1"; link.textContent = "▶  " + tx()[0];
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
        <a href="?demo=1&park=1" id="rvExplore">▶ ${t[2]} · Central Park</a>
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

  async function getPreviewPoints(file) {
    const abort=new AbortController(), timeout=setTimeout(()=>abort.abort(),15000);
    try {
      const res=await fetch(file,{signal:abort.signal});if(!res.ok)throw Error("GPX");
      const doc=new DOMParser().parseFromString(await res.text(),"application/xml");
      const points=Array.from(doc.getElementsByTagName("trkpt")).map(p=>({
        lat:parseFloat(p.getAttribute("lat")),lon:parseFloat(p.getAttribute("lon")),ele:parseFloat(p.getElementsByTagName("ele")[0]?.textContent)
      })).filter(p=>Object.values(p).every(Number.isFinite));
      if(points.length<100)throw Error("GPX incompleto");return points;
    } finally {clearTimeout(timeout);}
  }
  function gpsMetrics(points) {
    const rad=Math.PI/180,distances=[0];let ascent=0;
    for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],h=Math.sin((b.lat-a.lat)*rad/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin((b.lon-a.lon)*rad/2)**2;
      distances.push(distances.at(-1)+6371000*2*Math.asin(Math.sqrt(Math.min(1,h))));ascent+=Math.max(0,b.ele-a.ele);}
    return {distances,total:distances.at(-1),ascent};
  }
  function showGpsPreview(ui,points,t) {
    if($("rvGpsPreview"))return;
    const lang=document.documentElement.lang, label=lang==="en"?"GPS route preview · 2D":lang==="pt"?"Prévia do percurso GPS · 2D":"Vista del recorrido GPS · 2D";
    const section=document.createElement("section");section.id="rvGpsPreview";section.className="gpsPreview";section.innerHTML='<canvas aria-label="'+label+'" role="img"></canvas><small id="rvGpsInfo"></small><input type="range" min="0" max="1000" value="0" aria-label="'+label+'">';
    ui.classList.add("is-fallback");(ui.querySelector(".rv-sheet")||ui.querySelector("footer")).before(section);
    const cv=section.querySelector("canvas"),slider=section.querySelector("input"),metrics=gpsMetrics(points);
    const rad=Math.PI/180,avg=points.reduce((a,p)=>a+p.lat,0)/points.length,xScale=Math.cos(avg*rad);
    const xs=points.map(p=>p.lon*xScale),ys=points.map(p=>-p.lat),xmin=Math.min(...xs),xmax=Math.max(...xs),ymin=Math.min(...ys),ymax=Math.max(...ys);
    const elev=points.map(p=>p.ele),emin=Math.min(...elev),emax=Math.max(...elev);
    const draw=()=>{
      const box=cv.getBoundingClientRect(),w=box.width,h=box.height;if(w<10||h<10)return;
      const dpr=Math.min(2,devicePixelRatio||1);cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr);
      const ctx=cv.getContext("2d");if(!ctx)return;ctx.scale(dpr,dpr);
      const target=metrics.total*Number(slider.value)/1000, index=metrics.distances.findIndex(d=>d>=target),i=index<0?points.length-1:index;
      const top=14,mapH=h*.68,scale=Math.min((w-36)/Math.max(xmax-xmin,1e-9),(mapH-25)/Math.max(ymax-ymin,1e-9));
      const px=k=>(w-(xmax-xmin)*scale)/2+(xs[k]-xmin)*scale,py=k=>top+(mapH-25-(ymax-ymin)*scale)/2+(ys[k]-ymin)*scale;
      ctx.fillStyle="#14251e";ctx.fillRect(0,0,w,h);ctx.strokeStyle="#284236";ctx.lineWidth=1;for(let x=0;x<w;x+=24){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,mapH);ctx.stroke();}for(let y=0;y<mapH;y+=24){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();}
      const route=()=>{ctx.beginPath();points.forEach((_,k)=>k?ctx.lineTo(px(k),py(k)):ctx.moveTo(px(k),py(k)));};
      ctx.lineJoin=ctx.lineCap="round";route();ctx.strokeStyle="#16211b";ctx.lineWidth=8;ctx.stroke();route();ctx.strokeStyle="#77df9d";ctx.lineWidth=4;ctx.stroke();
      ctx.fillStyle="#fff";ctx.beginPath();ctx.arc(px(i),py(i),6,0,Math.PI*2);ctx.fill();ctx.strokeStyle="#ff8549";ctx.lineWidth=3;ctx.stroke();
      const chartY=mapH+8,chartH=Math.max(10,h-chartY-16);ctx.beginPath();points.forEach((p,k)=>{const x=14+(w-28)*metrics.distances[k]/metrics.total,y=chartY+chartH*(1-(p.ele-emin)/Math.max(1,emax-emin));k?ctx.lineTo(x,y):ctx.moveTo(x,y);});ctx.strokeStyle="#f2b77b";ctx.lineWidth=2;ctx.stroke();
      const cx=14+(w-28)*metrics.distances[i]/metrics.total;ctx.strokeStyle="#fff9";ctx.beginPath();ctx.moveTo(cx,chartY);ctx.lineTo(cx,chartY+chartH);ctx.stroke();
      $("rvGpsInfo").textContent=label+" · "+(metrics.distances[i]/1000).toFixed(2)+" / "+(metrics.total/1000).toFixed(2)+" km · "+Math.round(points[i].ele)+" m";
      $("rvMeters").textContent=(metrics.total/1000).toFixed(2)+" km";
      $("rvProgress").value=target/metrics.total;
    };
    slider.addEventListener("input",draw);window.addEventListener("resize",draw);requestAnimationFrame(draw);
  }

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
        <nav class="routes" aria-label="${t[13]}"><a href="?demo=1&park=1" ${parkPreview?'aria-current="page"':""}>Central Park</a><a href="?demo=1&javier=1" ${javierPreview?'aria-current="page"':""}>San Javier</a><a href="?demo=1&tour=1" ${!parkPreview&&!javierPreview?'aria-current="page"':""}>Tourmalet</a></nav>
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
    let compact;
    if (phone) {
      set("rv_intro_3d");
      const labels=({en:["Menu","Close"],pt:["Menu","Fechar"]})[document.documentElement.lang]||["Menú","Cerrar"];
      ui.classList.add("rv-phone");
      const sheet=document.createElement("div"),bar=document.createElement("div");
      sheet.id="rvDemoPanel";sheet.className="rv-sheet";sheet.hidden=true;
      sheet.append(ui.querySelector("header"),ui.querySelector("footer"));
      bar.className="rv-bar";
      const toggle=document.createElement("button"),play=document.createElement("button");
      play.hidden=true;play.onclick=()=>$("rvPause").click();
      toggle.setAttribute("aria-controls",sheet.id);
      const expand=open=>{
        sheet.hidden=!open;toggle.setAttribute("aria-expanded",String(open));
        toggle.textContent=labels[Number(open)];
      };
      toggle.onclick=()=>expand(sheet.hidden);expand(false);
      ui.addEventListener("keydown",e=>{if(e.key==="Escape"){expand(false);toggle.focus();}});
      const source=document.createElement("small"),loading=document.createElement("small");
      source.className="rv-source";source.textContent=previewRoute.credit;
      loading.className="rv-loading";loading.textContent=t[3];loading.setAttribute("role","status");
      bar.append(play,toggle);ui.append(sheet,bar,source,loading);
      compact={play,source,loading,expand};
    }
    if (innerWidth < 365 || innerHeight < 500) ui.querySelector("header a").textContent = t[1] + " →";
    let points, fallbackStarted=false;
    const fail = async () => {
      if(fallbackStarted)return;fallbackStarted=true;
      ui.querySelector(".controls").hidden = true;
      if(compact){compact.play.hidden=true;compact.loading.hidden=true;compact.expand(true);}
      $("rvHint").textContent = t[16];
      try { points=points||await getPreviewPoints(previewRoute.file);showGpsPreview(ui,points,t);
        compact?.expand(false);
        $("rvHint").textContent = document.documentElement.lang==="en"?"3D is unavailable on this device. Explore the GPS route below.":document.documentElement.lang==="pt"?"3D indisponível neste dispositivo. Explore o percurso GPS.":"La vista 3D no está disponible en este dispositivo. Explorá el recorrido GPS.";
      } catch {} 
      const retry = document.createElement("a");
      retry.href = previewRoute.url; retry.textContent = t[17];
      $("rvHint").after(retry);
    };
    if (!s || !r) return fail();
    try {
      // El motor de calidad administra resolución y sombras; no desactivar el arte final.
      for(const id of ["chkTiles","chkTrees","chkScenery","chkAds"])if($(id))$(id).checked=true;
      points = await getPreviewPoints(previewRoute.file);
      // Ruta real, completa, para activar señalética y decoración de la versión principal.
      // __rvPreview mantiene el aislamiento de cuentas y registro de salidas.
      await r.loadPoints(points,previewRoute.name,{tiles:true,demo:false});
      if (!s.route || s.loading || $("btnStart").disabled) throw Error("3D");
      window.__M3D?.updateSun?.();
      const credit=$("attrib")?.textContent?.trim();if(credit)ui.querySelector(".credit").textContent=credit+" · "+previewRoute.credit;
      if(compact){compact.loading.hidden=true;compact.source.textContent=ui.querySelector(".credit").textContent;compact.play.hidden=false;}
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
        if(compact && compact.play.textContent!==$("rvPause").textContent)compact.play.textContent=$("rvPause").textContent;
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
