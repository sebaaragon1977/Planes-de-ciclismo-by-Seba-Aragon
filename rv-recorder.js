/* RutaViva Recorder: local, clean 9:16 video of the actual WebGL route. */
(() => {
  "use strict";
  if (window.__rvRecorderFrame) return;
  const $ = id => document.getElementById(id);
  const copy = {
    es: {ready:"Grabar ruta (video vertical)",stop:"Detener grabación",load:"Cargá una ruta antes de grabar.",vr:"Salí de VR para grabar un clip.",title:"Tu clip de RutaViva",save:"Descargar video",share:"Compartir / guardar",close:"Cerrar",processing:"Guardando clip…",recording:"Grabando",unsupported:"Este navegador no permite grabar la ruta directamente. En iPhone, abrí el Centro de control y tocá Grabación de pantalla. En computadora, probá Chrome o Edge.",failed:"No se pudo generar el clip. Probá grabar la pantalla del dispositivo.",silent:"Video 9:16 · hasta 30 s · sin audio",webm:"Formato WebM: puede requerir conversión a MP4 para Instagram."},
    en: {ready:"Record route (vertical video)",stop:"Stop recording",load:"Load a route before recording.",vr:"Exit VR before recording a clip.",title:"Your RutaViva clip",save:"Download video",share:"Share / save",close:"Close",processing:"Saving clip…",recording:"Recording",unsupported:"This browser cannot record the route directly. On iPhone, open Control Center and tap Screen Recording. On desktop, try Chrome or Edge.",failed:"Could not generate the clip. Try your device's screen recorder.",silent:"9:16 video · up to 30 s · no audio",webm:"WebM format: Instagram may require MP4 conversion."},
    pt: {ready:"Gravar rota (vídeo vertical)",stop:"Parar gravação",load:"Carregue uma rota antes de gravar.",vr:"Saia do VR antes de gravar.",title:"Seu vídeo RutaViva",save:"Baixar vídeo",share:"Compartilhar / salvar",close:"Fechar",processing:"Salvando vídeo…",recording:"Gravando",unsupported:"Este navegador não permite gravar a rota diretamente. No iPhone, abra a Central de Controle e toque em Gravação de Tela. No computador, use Chrome ou Edge.",failed:"Não foi possível gerar o vídeo. Tente gravar a tela do dispositivo.",silent:"Vídeo 9:16 · até 30 s · sem áudio",webm:"Formato WebM: o Instagram pode exigir conversão para MP4."}
  };
  const t = () => copy[document.documentElement.lang] || copy.es;
  const style = document.createElement("style");
  style.textContent = `
    #rvRecorder{position:fixed;z-index:1001;bottom:174px;left:50%;transform:translateX(-50%);width:auto;padding:0;pointer-events:auto;font:12px system-ui}
    #rvRecorder button,#rvRecorder a{font:650 12px system-ui;cursor:pointer;touch-action:manipulation}
    #rvRecorder .rv-rec-toggle{display:flex;align-items:center;gap:6px;min-height:40px;min-width:64px;padding:6px 9px;border:1px solid #ffffff45;border-radius:9px;background:#172131ed;color:white;white-space:nowrap}
    #rvRecorder .rv-rec-dot{display:inline-block;width:9px;height:9px;border-radius:50%;background:#ff525c;flex:none}
    #rvRecorder.active .rv-rec-toggle{background:#8a2026;border-color:#ff777e}
    #rvRecorder.active .rv-rec-dot{border-radius:2px;background:white}
    #rvRecorder .rv-rec-toggle:focus-visible,#rvRecorder a:focus-visible{outline:2px solid #fff;outline-offset:3px}
    #rvRecorder .rv-rec-result{position:fixed;bottom:48px;left:50%;transform:translateX(-50%);width:min(310px,83vw);padding:13px;background:#111d2bf5;border:1px solid #ffffff40;border-radius:13px;color:white;text-align:center;box-shadow:0 6px 25px #0006}
    #rvRecorder .rv-rec-result[hidden],#rvRecorder [hidden]{display:none!important}
    #rvRecorder .rv-rec-result p{line-height:1.5;margin:7px 0;color:#cdd8e4;font-size:12px}
    #rvRecorder .rv-rec-result video{display:block;max-width:100%;max-height:min(240px,35vh);margin:8px auto;border-radius:6px;background:#050a10}
    #rvRecorder .rv-rec-actions{display:flex;flex-wrap:wrap;gap:6px;justify-content:center}
    #rvRecorder .rv-rec-actions a,#rvRecorder .rv-rec-actions button{display:inline-flex;align-items:center;justify-content:center;text-decoration:none;color:#fff;background:#283a4b;border:1px solid #ffffff24;border-radius:7px;padding:9px;min-height:38px}
    #rvRecorder .rv-rec-actions a{background:#c6471a}
    #rvTour #rvRecorder{z-index:15001;left:auto;right:max(10px,env(safe-area-inset-right));top:42%;bottom:auto;transform:none;width:auto;padding:0}
    #rvTour #rvRecorder .rv-rec-toggle{padding:6px 9px;min-height:44px;min-width:65px}
    #rvTour #rvRecorder .rv-rec-result{top:50%;bottom:auto;left:50%;transform:translate(-50%,-50%)}
    @media(max-height:500px){#rvTour #rvRecorder{top:20%;}#rvRecorder .rv-rec-result video{max-height:25vh}}
    @media(max-width:700px){body:not(.rv-preview) #rvRecorder{bottom:174px;left:50%;}}
  `;
  document.head.append(style);
  const box = document.createElement("section");
  box.id="rvRecorder"; box.className="rv-own";
  box.innerHTML='<button type="button" class="rv-rec-toggle" aria-pressed="false"><span class="rv-rec-dot" aria-hidden="true"></span><span class="rv-rec-label">REC</span></button><section class="rv-rec-result" role="dialog" aria-label="RutaViva" hidden><strong></strong><p role="status"></p><video muted controls playsinline hidden></video><div class="rv-rec-actions"><a hidden></a><button type="button" class="share" hidden></button><button type="button" class="close"></button></div></section>';
  document.body.append(box);
  const btn=box.querySelector(".rv-rec-toggle"), label=box.querySelector(".rv-rec-label"), result=box.querySelector(".rv-rec-result"), note=result.querySelector("p"), vid=result.querySelector("video"), download=result.querySelector("a"), share=result.querySelector(".share"), close=result.querySelector(".close");
  let job=null, mediaFile=null, url=null;
  function mount(){const tour=$("rvTour");if(tour && box.parentNode!==tour)tour.append(box);}
  if(document.readyState==="loading")addEventListener("DOMContentLoaded",mount,{once:true});else mount();
  const sync=()=>{btn.title=job?t().stop:t().ready;btn.setAttribute("aria-label",btn.title);close.textContent=t().close;download.textContent=t().save;share.textContent=t().share;};
  new MutationObserver(sync).observe(document.documentElement,{attributes:true,attributeFilter:["lang"]}); sync();
  function clearClip(){
    result.hidden=true;vid.pause();vid.removeAttribute("src");vid.load();vid.hidden=true;download.hidden=true;share.hidden=true;
    if(url){URL.revokeObjectURL(url);url=null;}mediaFile=null;
  }
  function show(msg){result.querySelector("strong").textContent=t().title;note.textContent=msg;result.hidden=false;sync();}
  close.onclick=clearClip;
  function resetUI(){box.classList.remove("active");btn.disabled=false;btn.setAttribute("aria-pressed","false");label.textContent="REC";sync();}
  function release(j){clearTimeout(j.timer);clearInterval(j.clock);j.stream?.getTracks().forEach(track=>track.stop());j.canvas.width=j.canvas.height=1;}
  function finish(j){
    if(job!==j)return;job=null;release(j);resetUI();
    if(j.error||!j.chunks.length){show(t().failed);return;}
    const mime=j.chunks[0].type||j.rec.mimeType||"video/webm";
    const blob=new Blob(j.chunks,{type:mime});
    if(!blob.size){show(t().failed);return;}
    const ext=mime.includes("mp4")?"mp4":"webm";
    const name="RutaViva-"+new Date().toISOString().replace(/[:.]/g,"-")+"."+ext;
    mediaFile=new File([blob],name,{type:mime.split(";")[0]});
    url=URL.createObjectURL(blob);download.href=url;download.download=name;download.hidden=false;
    vid.src=url;vid.hidden=false;
    try{share.hidden=!(navigator.share && navigator.canShare && navigator.canShare({files:[mediaFile]}));}catch{}
    show(t().silent+(ext==="webm"?" · "+t().webm:""));
  }
  share.onclick=async()=>{if(!mediaFile)return;try{await navigator.share({files:[mediaFile],title:"RutaViva"});}catch(e){if(e.name!=="AbortError")note.textContent=t().save;}};
  function stop(){
    const j=job;if(!j||j.stopping)return;j.stopping=true;clearTimeout(j.timer);clearInterval(j.clock);
    btn.disabled=true;label.textContent="…";btn.setAttribute("aria-label",t().processing);
    try{if(j.rec.state!=="inactive")j.rec.stop();else finish(j);}catch(e){j.error=true;finish(j);}
  }
  function createRecorder(stream){
    const types=["video/mp4;codecs=avc1.42001f","video/mp4","video/webm;codecs=vp8","video/webm"];
    for(const mimeType of types){
      try{if(!MediaRecorder.isTypeSupported||MediaRecorder.isTypeSupported(mimeType))return new MediaRecorder(stream,{mimeType,videoBitsPerSecond:3000000});}catch{}
    }
    return new MediaRecorder(stream,{videoBitsPerSecond:3000000});
  }
  function start(){
    clearClip();mount();
    const R=window.__R,S=window.__S,source=R?.renderer?.domElement;
    if(window.__rvVRScenic || R?.renderer?.xr?.isPresenting){show(t().vr);return;}
    if(!S?.route||S.loading||!source?.width){show(t().load);return;}
    const canvas=document.createElement("canvas");canvas.width=720;canvas.height=1280;
    if(!canvas.captureStream||!window.MediaRecorder){show(t().unsupported);return;}
    let j;
    try{
      const ctx=canvas.getContext("2d",{alpha:false});if(!ctx)throw Error("canvas");
      ctx.fillStyle="#121a24";ctx.fillRect(0,0,720,1280);
      const stream=canvas.captureStream(24);
      j={canvas,ctx,source,stream,route:S.route,chunks:[],rec:null,start:performance.now(),last:-Infinity,error:false,stopping:false};
      j.rec=createRecorder(stream);job=j;
      j.rec.ondataavailable=e=>{if(e.data?.size)j.chunks.push(e.data);};
      j.rec.onerror=()=>{j.error=true;stop();};
      j.rec.onstop=()=>finish(j);
      j.rec.start();box.classList.add("active");btn.setAttribute("aria-pressed","true");sync();
      label.textContent="00:00";
      j.clock=setInterval(()=>{const seconds=Math.min(30,Math.floor((performance.now()-j.start)/1000));label.textContent="00:"+String(seconds).padStart(2,"0");},250);
      j.timer=setTimeout(stop,30000);
    }catch(e){if(j)release(j);job=null;resetUI();show(t().unsupported);console.warn("[RutaViva REC]",e);}
  }
  btn.onclick=()=>{if(job)stop();else start();};
  // Invoked immediately after each completed WebGL render. No extra scene render,
  // no preserveDrawingBuffer, no HUD/sensor capture, no microphone permission.
  window.__rvRecorderFrame=()=>{
    const j=job;if(!j||j.stopping)return;
    if(document.hidden||window.__rvVRScenic||window.__S?.route!==j.route){stop();return;}
    const now=performance.now();if(now-j.last<1000/24-2)return;j.last=now;
    const {ctx,source}=j,w=source.width,h=source.height;if(!w||!h)return;
    const ratio=720/1280,sw=Math.min(w,h*ratio),sh=Math.min(h,w/ratio);
    try{
      ctx.drawImage(source,(w-sw)/2,(h-sh)/2,sw,sh,0,0,720,1280);
      const g=ctx.createLinearGradient(0,0,0,190);g.addColorStop(0,"rgba(6,12,20,.72)");g.addColorStop(1,"rgba(6,12,20,0)");ctx.fillStyle=g;ctx.fillRect(0,0,720,190);
      ctx.fillStyle="#ffffff";ctx.font="bold 40px system-ui,sans-serif";ctx.textAlign="left";ctx.fillText("Ruta",38,77);const offset=ctx.measureText("Ruta").width;ctx.fillStyle="#ff7739";ctx.fillText("Viva",38+offset,77);
      ctx.fillStyle="#ffffff";ctx.font="600 19px system-ui,sans-serif";ctx.fillText("RIDE THE WORLD",40,109);
      const attribution=$("attrib")?.textContent?.trim()||"Copernicus DEM";
      const credit=attribution.includes("OpenStreetMap")?attribution:attribution+" · © OpenStreetMap · ODbL";
      ctx.fillStyle="rgba(0,0,0,.55)";ctx.fillRect(0,1245,720,35);ctx.fillStyle="#fff";ctx.font="13px system-ui,sans-serif";ctx.textAlign="center";ctx.fillText(credit.slice(0,115),360,1267,680);
    }catch(e){j.error=true;stop();console.warn("[RutaViva REC]",e);}
  };
  document.addEventListener("visibilitychange",()=>{if(document.hidden)stop();});
  window.addEventListener("pagehide",()=>{if(job)stop();});
})();
