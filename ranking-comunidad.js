/* RutaViva: comunidad de rutas. Comparte únicamente apodo, país y tiempos con consentimiento. */
(() => {
  "use strict";
  const $=id=>document.getElementById(id), RV=()=>window.__RV||{};
  const L={
    es:{title:"🏆 Rutas de la comunidad",sub:"Rodadas registradas · tiempos completos y parciales separados",view:"Ver resultados",settings:"Mi visibilidad",loading:"Cargando…",empty:"Todavía no hay rodadas válidas.",error:"No pudimos cargar los resultados.",retry:"Reintentar",login:"Ingresá para ver las rodadas.",rides:"rodadas",riders:"ciclistas",finished:"completas desde el km 0",full:"🏆 Mejores tiempos completos",partial:"Rodadas parciales (sin clasificación)",nofull:"Todavía no hay un tiempo completo visible desde el km 0.",nopart:"No hay rodadas parciales visibles.",hidden:"Los resultados de otros ciclistas se muestran solo si autorizaron compartirlos.",name:"Apodo",consent:"Mostrar mi apodo, bandera del país, distancia y tiempos de mis rodadas de rutas a otros usuarios registrados. Incluye las anteriores. Puedo desactivarlo en cualquier momento.",save:"Guardar",saved:"Preferencia guardada.",you:"Vos",start:"Inicio",km:"km",route:"Historial de esta ruta",choose:"Elegí una ruta de la biblioteca.",all:"Todas las rutas utilizadas",back:"Volver",limit:"Hasta 200 rodadas parciales recientes por ruta."},
    en:{title:"🏆 Community routes",sub:"Recorded rides · full and partial times separated",view:"View results",settings:"My visibility",loading:"Loading…",empty:"No valid rides yet.",error:"Could not load the results.",retry:"Retry",login:"Sign in to view rides.",rides:"rides",riders:"riders",finished:"completed from km 0",full:"🏆 Best full-route times",partial:"Partial rides (unranked)",nofull:"No visible full-route time from km 0 yet.",nopart:"No visible partial rides.",hidden:"Other riders' results are shown only if they chose to share them.",name:"Nickname",consent:"Share my nickname, country flag, distance and route ride times with other registered users, including past rides. I can turn this off at any time.",save:"Save",saved:"Preference saved.",you:"You",start:"Start",km:"km",route:"Route ride history",choose:"Choose a route from the library.",all:"All ridden routes",back:"Back",limit:"Up to 200 recent partial rides per route."},
    pt:{title:"🏆 Rotas da comunidade",sub:"Pedaladas registradas · tempos completos e parciais separados",view:"Ver resultados",settings:"Minha visibilidade",loading:"Carregando…",empty:"Ainda não há pedaladas válidas.",error:"Não foi possível carregar os resultados.",retry:"Tentar novamente",login:"Entre para ver as pedaladas.",rides:"pedaladas",riders:"ciclistas",finished:"completas desde o km 0",full:"🏆 Melhores tempos completos",partial:"Pedaladas parciais (sem classificação)",nofull:"Ainda não há tempo completo visível desde o km 0.",nopart:"Não há pedaladas parciais visíveis.",hidden:"Resultados de outros ciclistas aparecem somente com autorização.",name:"Apelido",consent:"Compartilhar meu apelido, bandeira do país, distância e tempos das minhas pedaladas de rotas com outros usuários registrados, incluindo as anteriores. Posso desativar a qualquer momento.",save:"Salvar",saved:"Preferência salva.",you:"Você",start:"Início",km:"km",route:"Histórico desta rota",choose:"Escolha uma rota da biblioteca.",all:"Todas as rotas percorridas",back:"Voltar",limit:"Até 200 pedaladas parciais recentes por rota."}
  };
  const T=()=>L[document.documentElement.lang.slice(0,2)]||L.es;
  const norm=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/\s*\(aprox\.\)\s*$/,"").trim();
  const codes={argentina:"AR",espana:"ES",spain:"ES",espanha:"ES",brasil:"BR",brazil:"BR",uruguay:"UY",chile:"CL",colombia:"CO",mexico:"MX",peru:"PE",paraguay:"PY",bolivia:"BO",ecuador:"EC",venezuela:"VE",francia:"FR",france:"FR",franca:"FR",italia:"IT",italy:"IT",portugal:"PT",alemania:"DE",germany:"DE",alemanha:"DE",canada:"CA","estados unidos":"US","united states":"US",usa:"US",eeuu:"US","reino unido":"GB","united kingdom":"GB",uk:"GB",belgica:"BE",belgium:"BE",holanda:"NL","paises bajos":"NL",netherlands:"NL",suiza:"CH",switzerland:"CH",andorra:"AD",australia:"AU",japon:"JP",japan:"JP","costa rica":"CR",panama:"PA","republica dominicana":"DO",guatemala:"GT",honduras:"HN","el salvador":"SV",nicaragua:"NI","puerto rico":"PR",cuba:"CU",irlanda:"IE",ireland:"IE",polonia:"PL",poland:"PL",suecia:"SE",sweden:"SE",noruega:"NO",norway:"NO",dinamarca:"DK",denmark:"DK",austria:"AT",china:"CN","nueva zelanda":"NZ","new zealand":"NZ",sudafrica:"ZA","south africa":"ZA"};
  function flag(country){const k=norm(country),c=codes[k]||(/^[a-z]{2}$/.test(k)?k.toUpperCase():"");return c?String.fromCodePoint(...Array.from(c,x=>0x1f1e6+x.charCodeAt(0)-65)):"🏳️";}
  function time(m){const s=Math.max(0,Math.round(Number(m)*60)||0);return [Math.floor(s/3600),Math.floor(s/60)%60,s%60].map(x=>String(x).padStart(2,"0")).join(":");}
  const km=n=>(Number(n)||0).toLocaleString(document.documentElement.lang||"es",{minimumFractionDigits:2,maximumFractionDigits:2});
  function el(tag,cls,txt){const n=document.createElement(tag);if(cls)n.className=cls;if(txt!=null)n.textContent=txt;return n;}
  function btn(txt,fn,cls){const b=el("button",cls,txt);b.type="button";b.onclick=fn;return b;}
  let lib=[],libPromise=null,summary=[],home=null,session="",lastLoad=0,loading=false,err=false,langKey="",generation=0;
  function catalog(){if(libPromise)return libPromise;libPromise=fetch("rutas/index.json",{cache:"no-cache"}).then(r=>{if(!r.ok)throw Error(r.status);return r.json();}).then(a=>{lib=Array.isArray(a)?a:a.rutas||[];return lib;}).catch(e=>{libPromise=null;throw e;});return libPromise;}
  function routeById(id){return lib.find(r=>r.id===id);}
  function routeName(id){return routeById(id)?.nombre||id;}
  async function rpc(id){const {sb,user}=RV();if(!sb||!user)throw Error("not signed in");const {data,error}=await sb.rpc("ranking_comunidad",{p_ruta_id:id||null});if(error)throw error;return Array.isArray(data)?data:[];}
  const style=el("style");
  style.textContent=`
  #rvCommunityHome{margin:13px 0 6px;text-align:left;border-top:1px solid #ffffff20;padding-top:12px}
  #rvCommunityHome .rvc-list{max-height:180px;overflow:auto;overscroll-behavior:contain}
  #overlayBox:has(#rvCommunityHome){max-height:88vh;overflow:auto;overscroll-behavior:contain}
  .rvc-head{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
  .rvc-title{font-weight:800;font-size:14px;color:#f3f6fa}
  .rvc-muted{font-size:12px;line-height:1.4;color:var(--mut,#9fb0c3);margin:5px 0 9px}
  .rvc-list{display:flex;flex-direction:column;gap:5px}
  .rvc-row{display:flex;justify-content:space-between;align-items:center;gap:8px;width:100%;text-align:left;background:#17212e;border:1px solid #ffffff15;border-radius:8px;padding:7px 8px}
  .rvc-row strong{font-size:12px;display:block;overflow-wrap:anywhere}
  .rvc-row small{font-size:11px;color:#a7b8c9;display:block;margin-top:3px}
  .rvc-chevron{color:#ff9b6e;font-size:16px}
  .rvc-lib-row{display:flex;align-items:center;gap:5px}
  .rvc-lib-row .rv-lib-item{flex:1;min-width:0;width:auto}
  .rvc-lib-row .rvc-lib-rank{flex:none;min-height:38px}
  #rvCommunityModal{z-index:1110}
  #rvCommunityModal .rv-card{width:min(600px,100%);max-height:90vh}
  #rvCommunityModal h3{font-size:14px;margin:17px 0 8px}
  .rvc-result{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;align-items:center;border-bottom:1px solid #ffffff12;padding:8px 0}
  .rvc-result strong{font-size:14px;overflow-wrap:anywhere}
  .rvc-result .rvc-time{font-size:15px;font-weight:750;font-variant-numeric:tabular-nums;color:#ffae87;text-align:right}
  .rvc-result small{display:block;font-size:11px;color:var(--mut,#9fb0c3);margin-top:3px}
  .rvc-optin{display:flex;align-items:flex-start;gap:10px;font-size:14px;line-height:1.5;margin:13px 0}
  .rvc-optin input{flex:none;margin-top:4px;width:18px;height:18px;accent-color:#ff6a2b}
  #rvCommunityModal .rvc-input{width:100%;padding:9px;color:#fff;background:#1a2634;border:1px solid #33415a;border-radius:8px}
  `;document.head.appendChild(style);
  function close(){ $("rvCommunityModal")?.remove(); }
  function modal(title){close();const m=el("div","rv-modal rv-own");m.id="rvCommunityModal";const c=el("div","rv-card wide");c.setAttribute("role","dialog");c.setAttribute("aria-modal","true");c.setAttribute("aria-label",title);const x=btn("✕",close,"rv-close");x.setAttribute("aria-label","Close");c.append(x,el("h2",null,title));m.append(c);document.body.append(m);m.onclick=e=>{if(e.target===m)close();};m.addEventListener("keydown",e=>{if(e.key==="Escape")close();e.stopPropagation();});m.addEventListener("keyup",e=>e.stopPropagation());x.focus();return {m,c};}
  function ordered(){return summary.filter(r=>routeById(r.ruta_id)).slice().sort((a,b)=>Number(b.salidas)-Number(a.salidas)||routeName(a.ruta_id).localeCompare(routeName(b.ruta_id)));}
  function routeList(target){const t=T();target.replaceChildren();if(loading&&!summary.length){target.append(el("div","rvc-muted",t.loading));return;}if(err){target.append(el("div","rvc-muted",t.error),btn(t.retry,()=>refresh(true)));return;}const rows=ordered();if(!rows.length){target.append(el("div","rvc-muted",t.empty));return;}for(const r of rows){const b=btn("",()=>openRoute(r.ruta_id,true),"rvc-row"),info=el("span");info.append(el("strong",null,routeName(r.ruta_id)),el("small",null,r.salidas+" "+t.rides+" · "+r.ciclistas+" "+t.riders+" · "+r.completas+" "+t.finished));b.append(info,el("span","rvc-chevron","›"));target.append(b);}}
  function renderHome(){if(!home)return;const t=T(),head=el("div","rvc-head");head.append(el("div","rvc-title",t.title),btn(t.settings,openSettings));const list=el("div","rvc-list");home.replaceChildren(head,el("div","rvc-muted",t.sub),list,btn(t.all,openAll));routeList(list);}
  async function refresh(force=false){if(!RV().user||!RV().sb||loading)return;if(!force&&Date.now()-lastLoad<60000)return;const token=generation;loading=true;err=false;renderHome();try{await catalog();const result=await rpc(null);if(token!==generation)return;summary=result;lastLoad=Date.now();}catch(e){if(token!==generation)return;err=true;lastLoad=Date.now();console.warn("[comunidad]",e);}finally{if(token===generation){loading=false;renderHome();const list=$("rvCommunityAllList");if(list)routeList(list);}}}
  async function openAll(){const t=T();if(!RV().user){return;}const {m,c}=modal(t.title);c.append(el("div","rvc-muted",t.sub),btn(t.settings,openSettings));const list=el("div","rvc-list");list.id="rvCommunityAllList";c.append(list);routeList(list);if(!lastLoad)await refresh(true);if(m.isConnected)routeList(list);}
  function resultRow(r){const t=T(),node=el("div","rvc-result"),a=el("div"),b=el("div","rvc-time",time(r.minutos));const pos=r.completa?(r.posicion===1?"🥇 ":r.posicion===2?"🥈 ":r.posicion===3?"🥉 ":"#"+r.posicion+" "):"";a.append(el("strong",null,pos+flag(r.pais)+" "+r.apodo+(r.es_mio?" · "+t.you:"")),el("small",null,km(r.km)+" "+t.km+(r.completa?"":" · "+t.start+" "+km(r.km_inicio)+" "+t.km)));node.append(a,b);return node;}
  async function openRoute(id,back=false){const t=T();if(!RV().user)return;try{await catalog();}catch{}const {m,c}=modal(id?routeName(id):t.route);if(!id||!routeById(id)){c.append(el("p","rvc-muted",t.choose),btn(t.all,openAll));return;}if(back)c.append(btn(t.back,openAll));c.append(el("p","rvc-muted",t.hidden),btn(t.settings,openSettings));const body=el("div","rvc-muted",t.loading);c.append(body);try{const rows=await rpc(id);if(!m.isConnected)return;body.className="";body.replaceChildren();const full=rows.filter(r=>r.completa),partial=rows.filter(r=>!r.completa);body.append(el("h3",null,t.full));if(!full.length)body.append(el("p","rvc-muted",t.nofull));else full.forEach(r=>body.append(resultRow(r)));body.append(el("h3",null,t.partial));if(!partial.length)body.append(el("p","rvc-muted",t.nopart));else partial.forEach(r=>body.append(resultRow(r)));body.append(el("div","rvc-muted",t.limit));}catch(e){if(m.isConnected){body.replaceChildren(el("p","rvc-muted",t.error),btn(t.retry,()=>openRoute(id,back)));}}}
  async function openSettings(){const t=T(),{sb,user}=RV();if(!sb||!user)return;const {m,c}=modal(t.settings),msg=el("div","rvc-muted",t.loading);c.append(msg);const {data,error}=await sb.from("perfiles").select("apodo,ranking_visible").eq("id",user.id).maybeSingle();if(!m.isConnected)return;if(error||!data){msg.textContent=t.error;return;}msg.remove();const label=el("label",null,t.name),input=el("input","rvc-input");input.maxLength=24;input.value=data.apodo||"";label.append(input);const opt=el("label","rvc-optin"),check=el("input");check.type="checkbox";check.checked=data.ranking_visible===true;opt.append(check,el("span",null,t.consent));const status=el("div","rvc-muted"),save=btn(t.save,async()=>{if(RV().user?.id!==user.id)return;save.disabled=true;const patch={apodo:input.value.trim()||null,ranking_visible:check.checked};const {data:updated,error:e}=await sb.from("perfiles").update(patch).eq("id",user.id).select("apodo,ranking_visible").maybeSingle();save.disabled=false;if(e||!updated){status.textContent=t.error;return;}if(RV().profile&&RV().user?.id===user.id)Object.assign(RV().profile,updated);status.textContent=t.saved;lastLoad=0;refresh(true);},"primary");c.append(label,opt,save,status);}
  function mount(){const box=$("overlayBox");if(!box)return;try{if(box.dataset.prev?.includes('id="rvCommunityHome"')){const tmp=el("div");tmp.innerHTML=box.dataset.prev;tmp.querySelector("#rvCommunityHome")?.remove();box.dataset.prev=tmp.innerHTML;}}catch{}const copy=$("rvCommunityHome");if(copy&&copy!==home)copy.remove();if(!home){home=el("section","rv-own");home.id="rvCommunityHome";renderHome();}if(!home.isConnected)box.append(home);}
  function currentRoute(){const route=window.__S?.route;if(!route)return null;return lib.find(r=>norm(r.nombre)===norm(route.name))?.id||null;}
  function addRouteButtons(){const t=T();const old=$("btnRanking");if(old&&!$("btnCommunityRanking")){const b=btn(t.route,()=>openRoute(currentRoute()),"rv-own");b.id="btnCommunityRanking";old.after(b);}const b=$("btnCommunityRanking");if(b){b.textContent=t.route;b.disabled=!window.__S?.route;b.hidden=!RV().user;}const list=$("rvLibList");if(list&&RV().user){for(const item of list.querySelectorAll("button.rv-lib-item[data-id]")){if(item.parentElement?.classList.contains("rvc-lib-row"))continue;const id=item.dataset.id;const wrapper=el("div","rvc-lib-row");item.before(wrapper);const rb=btn("🏆",()=>openRoute(id),"rvc-lib-rank");rb.title=t.view;rb.setAttribute("aria-label",t.view+" "+routeName(id));wrapper.append(item,rb);}}}
  // Compact records HUD, opposite the controls.
  const sideText={es:["🏆 Récords","¡Sé el primero!","Historial","Minimizar","Expandir","Sin conexión"],en:["🏆 Records","Be the first!","History","Minimize","Expand","Unavailable"],pt:["🏆 Recordes","Seja o primeiro!","Histórico","Minimizar","Expandir","Indisponível"]};
  const sideWords=()=>sideText[document.documentElement.lang.slice(0,2)]||sideText.es;
  const sideCss=el("style");sideCss.textContent=`
  #rvRouteRecords{position:fixed;z-index:24;right:14px;top:224px;width:176px;max-width:42vw;padding:5px 7px;border:1px solid #ffffff24;border-radius:7px;background:rgba(9,15,22,.76);color:#f1f5f9;font-size:10px;box-sizing:border-box;text-align:left;overflow:auto}
  #rvRouteRecords[hidden]{display:none!important}
  @media(min-width:1050px){body.rv-menu-right #rvRouteRecords{left:14px;right:auto}}
  #rvRouteRecords .rr-head{display:flex;align-items:center;justify-content:space-between;gap:5px;font-weight:700;font-size:10px}
  #rvRouteRecords button{font-size:9px;padding:3px 5px;border-radius:4px;line-height:1.1}
  #rvRouteRecords .rr-head button{font-size:12px;min-width:22px;min-height:20px}
  #rvRouteRecords .rr-route{font-size:9px;color:#b3c1cf;white-space:nowrap;text-overflow:ellipsis;overflow:hidden;margin:3px 0}
  #rvRouteRecords .rr-list{max-height:116px;overflow:auto;overscroll-behavior:contain;scrollbar-width:thin}
  #rvRouteRecords .rr-row{display:grid;grid-template-columns:17px minmax(0,1fr) auto;gap:3px;align-items:center;padding:4px 0;border-bottom:1px solid #ffffff15;font-size:10px}
  #rvRouteRecords .rr-row.me{background:#ff6a2b25}
  #rvRouteRecords .rr-name{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  #rvRouteRecords .rr-time{font-size:10px;font-weight:700;font-variant-numeric:tabular-nums;color:#ffb18b}
  #rvRouteRecords .rr-empty{padding:5px 0;font-size:10px;color:#c0ccd8;line-height:1.3}
  #rvRouteRecords .rr-footer{display:flex;justify-content:flex-end;margin-top:3px}
  #rvRouteRecords.rr-mini{width:max-content;padding:3px 6px}
  #rvRouteRecords.rr-mini .rr-content{display:none}
  @media(max-width:700px){#rvRouteRecords{width:150px;right:8px}}
  `;document.head.appendChild(sideCss);
  let sideBox=null,sideRows=[],sideKey="",sideAt=0,sideBusy=false,sideError=false,sideToken=0,sideLang="",sideMini=false;
  try{sideMini=localStorage.getItem("rv_records_mini")==="1";}catch{}
  function renderSide(){
    if(!sideBox)return;const w=sideWords(),head=el("div","rr-head"),toggle=btn(sideMini?"+":"−",()=>{sideMini=!sideMini;try{localStorage.setItem("rv_records_mini",sideMini?"1":"0");}catch{}renderSide();});
    toggle.title=sideMini?w[4]:w[3];toggle.setAttribute("aria-label",toggle.title);toggle.setAttribute("aria-expanded",String(!sideMini));head.append(el("span",null,w[0]),toggle);
    const content=el("div","rr-content"),name=el("div","rr-route",routeName(sideKey)),list=el("div","rr-list");
    name.title=routeName(sideKey);content.append(name,list);
    if(sideError)list.append(el("div","rr-empty",w[5]));
    else if(!sideAt)list.append(el("div","rr-empty",T().loading));
    else if(!sideRows.length)list.append(el("div","rr-empty",w[1]));
    else for(const row of sideRows.slice(0,30)){
      const rank=Number(row.posicion),n=el("div","rr-row"+(row.es_mio?" me":""));
      const who=el("span","rr-name",flag(row.pais)+" "+row.apodo);who.title=String(row.apodo||"")+" · "+String(row.pais||"");
      n.append(el("span",null,rank===1?"🥇":rank===2?"🥈":rank===3?"🥉":String(rank)),who,el("span","rr-time",time(row.minutos)));list.append(n);
    }
    const footer=el("div","rr-footer");footer.append(btn(w[2],()=>openRoute(sideKey)));content.append(footer);
    sideBox.classList.toggle("rr-mini",sideMini);sideBox.replaceChildren(head,content);
  }
  function clearSide(){sideToken++;sideKey="";sideRows=[];sideAt=0;sideBusy=false;sideError=false;if(sideBox){sideBox.remove();sideBox=null;}}
  function sideTick(){
    const id=RV().user&&currentRoute(),s=window.__S;
    if(!id||!s||s.loading||s.isDemo){if(sideBox)sideBox.hidden=true;if(sideKey)clearSide();return;}
    if(!sideBox){sideBox=el("aside","rv-own");sideBox.id="rvRouteRecords";document.body.append(sideBox);}
    sideBox.hidden=false;
    let top=14;const map=$("minimap"),wo=$("wo"),profile=$("profileWrap");
    for(const n of [map,wo])if(n&&n.getClientRects().length&&getComputedStyle(n).visibility!=="hidden"){const rect=n.getBoundingClientRect();if(rect.height>0)top=Math.max(top,rect.bottom+6);}
    const floor=profile&&profile.getClientRects().length?profile.getBoundingClientRect().top-8:innerHeight-12;
    if(floor-top<38)top=Math.max(8,floor-38);
    sideBox.style.top=Math.round(top)+"px";sideBox.style.maxHeight=Math.max(28,Math.floor(floor-top))+"px";
    if(id!==sideKey){sideKey=id;sideRows=[];sideAt=0;sideBusy=false;sideError=false;sideToken++;renderSide();}
    if(sideLang!==document.documentElement.lang){sideLang=document.documentElement.lang;renderSide();}
    if(sideBusy||Date.now()-sideAt<60000)return;
    const token=sideToken,uid=RV().user.id;sideBusy=true;
    rpc(id).then(rows=>{if(token!==sideToken||RV().user?.id!==uid)return;sideRows=rows.filter(r=>r.completa===true&&Number(r.minutos)>0).sort((a,b)=>Number(a.posicion)-Number(b.posicion));sideError=false;sideAt=Date.now();renderSide();}).catch(()=>{if(token!==sideToken||RV().user?.id!==uid)return;sideRows=[];sideAt=Date.now();sideError=true;renderSide();}).finally(()=>{if(token===sideToken)sideBusy=false;});
  }
  function tick(){const id=RV().user?.id||"";if(id!==session){clearSide();session=id;generation++;summary=[];lastLoad=0;loading=false;err=false;close();if(home){home.remove();home=null;}}if(!id){addRouteButtons();return;}mount();const l=document.documentElement.lang;if(l!==langKey){langKey=l;renderHome();}addRouteButtons();refresh();sideTick();}
  window.__RV_RANKING={open:openRoute,all:openAll,refresh:()=>{sideAt=0;refresh(true);sideTick();}};
  tick();setInterval(tick,900);
})();