/* RutaViva: control de simulación sin rodillo, independiente del menú. */
(() => {
 "use strict";
 const $=id=>document.getElementById(id),start=$("btnStart"),demo=$("btnDemo"),power=$("rngSim");
 if(!start||!demo||!power)return;
 const labels={
 es:["MODO SIN RODILLO","▶ Probar circuito demo","▶ Iniciar simulación","▶ Continuar simulación","⏸ Pausar","Cargando recorrido…","Potencia simulada","Potencia del entrenamiento","Reducir potencia","Aumentar potencia"],
 en:["TRAINER-FREE MODE","▶ Try demo route","▶ Start simulation","▶ Resume simulation","⏸ Pause","Loading route…","Simulated power","Workout power","Reduce power","Increase power"],
 pt:["MODO SEM ROLO","▶ Testar percurso demo","▶ Iniciar simulação","▶ Continuar simulação","⏸ Pausar","Carregando percurso…","Potência simulada","Potência do treino","Reduzir potência","Aumentar potência"]};
 const css=document.createElement("style");css.textContent=`
 #rvDemoPlay{position:fixed;bottom:178px;left:50%;transform:translateX(-50%);width:min(310px,calc(100vw - 28px));padding:9px 12px;z-index:16;background:rgba(12,16,22,.94);border:1px solid #ff8649;box-shadow:0 5px 22px #0005;border-radius:13px;text-align:center}
 #rvDemoPlay[hidden]{display:none!important}
 #rvDemoPlay .mode{font-size:10px;letter-spacing:.13em;color:#ffc9a9;font-weight:750;margin-bottom:5px}
 #rvDemoPlay .play{display:block;width:100%;min-height:43px;font-size:16px;font-weight:800;color:#fff;background:#c7440d;border:1px solid #ff8d55;border-radius:9px}
 #rvDemoPlay .play:hover{background:#b63706}
 #rvDemoPlay .power{display:flex;align-items:center;justify-content:center;gap:9px;margin-top:6px;font-size:12px;color:#cbd5e1}
 #rvDemoPlay .power button{min-width:34px;min-height:28px;padding:3px 8px;font-size:16px}
 #rvDemoPlay button:focus-visible{outline:2px solid #fff;outline-offset:2px}
 body.rv-demo-visible #toast{bottom:302px}
 @media(max-height:560px){#rvDemoPlay{bottom:165px;padding:5px 8px}body.rv-demo-visible #toast{bottom:276px}}
 `;document.head.appendChild(css);
 const box=document.createElement("section");box.id="rvDemoPlay";box.className="rv-own";box.hidden=true;
 box.innerHTML='<div class="mode"></div><button type="button" class="play"></button><div class="power"><button type="button" class="less">−</button><span></span><button type="button" class="more">+</button></div>';
 document.body.appendChild(box);
 const mode=box.querySelector(".mode"),play=box.querySelector(".play"),less=box.querySelector(".less"),more=box.querySelector(".more"),value=box.querySelector(".power span");
 let busy=false;
 const words=()=>labels[document.documentElement.lang]||labels.es;
 const set=(el,v)=>{if(el.textContent!==v)el.textContent=v;};
 function sync(){
  const s=window.__S,t=words();if(!s)return;
  const connected=!!s.trainer||!!($("dTrainer")&&$("dTrainer").classList.contains("on"));
  box.hidden=connected;document.body.classList.toggle("rv-demo-visible",!connected);
  if(connected)return;
  const erg=s.workout&&!s.workout.done,loaded=!!(s.route||s.workout);
  set(mode,t[0]);set(play,busy||s.loading?t[5]:s.riding?t[4]:!loaded?t[1]:s.d>0&&!s.finished?t[3]:t[2]);
  play.disabled=busy||!!s.loading||(loaded&&start.disabled);less.disabled=more.disabled=!!erg;
  set(value,erg?t[7]:t[6]+" · "+power.value+" W");less.setAttribute("aria-label",t[8]);more.setAttribute("aria-label",t[9]);
 }
 play.addEventListener("click",async()=>{
  const s=window.__S;if(!s||s.trainer||busy||s.loading)return;
  busy=true;sync();
  try{
   if(!s.route&&!s.workout){await Promise.resolve(demo.onclick());}
   if(!s.trainer&&!s.loading&&!start.disabled)start.click();
  }catch(e){console.warn("[demo-play]",e);}finally{busy=false;sync();}
 });
 function change(delta){const s=window.__S;if(!s||s.trainer||s.workout&&!s.workout.done)return;power.value=String(Math.max(+power.min,Math.min(+power.max,+power.value+delta)));power.dispatchEvent(new Event("input",{bubbles:true}));sync();}
 less.onclick=()=>change(-10);more.onclick=()=>change(10);
 setInterval(sync,250);sync();
})();
