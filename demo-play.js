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
 #rvDemoPlay{position:fixed;bottom:178px;right:14px;left:auto;width:166px;padding:7px;z-index:27;background:rgba(12,16,22,.94);border:1px solid #ff8649;box-shadow:0 3px 12px #0005;border-radius:7px;text-align:center}
 @media(min-width:1050px){body.rv-menu-right #rvDemoPlay{right:318px}body.rv-menu-right:has(#panel.hidden) #rvDemoPlay{right:14px}}
 #rvDemoPlay[hidden]{display:none!important}
 #rvDemoPlay .head{display:flex;align-items:center;gap:4px;margin-bottom:5px}
 #rvDemoPlay .mode{flex:1;text-align:left;font-size:9px;letter-spacing:.045em;color:#ffc9a9;font-weight:750}
 #rvDemoPlay .min{flex:none;width:24px;height:24px;padding:0;font-size:16px;line-height:1;border-radius:4px}
 #rvDemoPlay .play{display:block;width:100%;min-height:33px;padding:5px 4px;font-size:12px;font-weight:750;color:#fff;background:#c7440d;border:1px solid #ff8d55;border-radius:5px}
 #rvDemoPlay .play:hover{background:#b63706}
 #rvDemoPlay .power{display:flex;align-items:center;justify-content:center;gap:5px;margin-top:5px;font-size:11px;color:#cbd5e1}
 #rvDemoPlay .power button{min-width:27px;min-height:25px;padding:2px 5px;font-size:14px;border-radius:4px}
 #rvDemoPlay .power span{flex:1;line-height:1.2}
 #rvDemoPlay.compact{width:128px;padding:5px}
 #rvDemoPlay.compact .head{margin-bottom:3px}
 #rvDemoPlay.compact .power{display:none}
 #rvDemoPlay.compact .play{min-height:28px;font-size:11px}
 #rvDemoPlay button:focus-visible{outline:2px solid #fff;outline-offset:2px}
 @media(max-height:560px){#rvDemoPlay{bottom:165px}}
 `;document.head.appendChild(css);
 const box=document.createElement("section");box.id="rvDemoPlay";box.className="rv-own";box.hidden=true;
 box.innerHTML='<div class="head"><div class="mode"></div><button type="button" class="min" aria-expanded="true">−</button></div><button type="button" class="play"></button><div class="power"><button type="button" class="less">−</button><span></span><button type="button" class="more">+</button></div>';
 document.body.appendChild(box);
 const mode=box.querySelector(".mode"),play=box.querySelector(".play"),less=box.querySelector(".less"),more=box.querySelector(".more"),value=box.querySelector(".power span");
 let busy=false,compact=false;
 const min=box.querySelector(".min");
 try{compact=localStorage.getItem("rv_demo_compact")==="1";}catch{}
 const minLabels={es:["Minimizar","Expandir"],en:["Minimize","Expand"],pt:["Minimizar","Expandir"]};
 function compactUI(){const t=minLabels[document.documentElement.lang]||minLabels.es;box.classList.toggle("compact",compact);set(min,compact?"+":"−");min.title=compact?t[1]:t[0];min.setAttribute("aria-label",min.title);min.setAttribute("aria-expanded",String(!compact));}
 min.onclick=()=>{compact=!compact;try{localStorage.setItem("rv_demo_compact",compact?"1":"0");}catch{}compactUI();};
 const words=()=>labels[document.documentElement.lang]||labels.es;
 const set=(el,v)=>{if(el.textContent!==v)el.textContent=v;};
 function sync(){
  const s=window.__S,t=words();if(!s)return;
  const connected=!!s.trainer||!!($("dTrainer")&&$("dTrainer").classList.contains("on"));
  box.hidden=connected;document.body.classList.toggle("rv-demo-visible",!connected);
  if(connected)return;
  compactUI();
  const erg=s.workout&&!s.workout.done,loaded=!!(s.route||s.workout);
  set(mode,t[0]);set(play,busy||s.loading?t[5]:s.riding?t[4]:!loaded?t[1]:s.d>0&&!s.finished?t[3]:t[2]);
  play.disabled=busy||!!s.loading||(loaded&&start.disabled);less.disabled=more.disabled=!!erg;
  set(value,erg?t[7]:power.value+" W");value.title=erg?t[7]:t[6];less.setAttribute("aria-label",t[8]);more.setAttribute("aria-label",t[9]);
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
