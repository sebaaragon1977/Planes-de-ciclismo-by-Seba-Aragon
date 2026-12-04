/* RutaViva: menú plegable; conserva elementos, IDs y eventos del motor. */
(() => {
  "use strict";
  if (new URLSearchParams(location.search).get("menu") === "0") return;
  const panel = document.getElementById("panel");
  if (!panel) return;
  const $ = id => document.getElementById(id);
  const defaults = {route:true,graphics:false,sensors:true,training:false,simulation:false,ride:true,account:false,multi:false};
  let state = {...defaults}, right = true;
  try { const s = JSON.parse(localStorage.getItem("rv_menu_v1") || "{}"); state = {...defaults,...s.sections}; if(typeof s.right==="boolean") right=s.right; } catch {}
  const save = () => { try { localStorage.setItem("rv_menu_v1",JSON.stringify({sections:state,right})); } catch {} };
  const lang = () => ["es","en","pt"].includes(document.documentElement.lang) ? document.documentElement.lang : "es";
  const words = {
    es:{graphics:"Paisaje y gráficos",left:"Mover a izquierda",right:"Mover a derecha",expand:"Abrir todo",collapse:"Plegar todo"},
    en:{graphics:"Scenery and graphics",left:"Move left",right:"Move right",expand:"Expand all",collapse:"Collapse all"},
    pt:{graphics:"Paisagem e gráficos",left:"Mover à esquerda",right:"Mover à direita",expand:"Abrir tudo",collapse:"Recolher tudo"}
  };
  const style=document.createElement("style");
  style.textContent=`
    #panel.rv-compact{padding:12px;scrollbar-width:thin;scrollbar-color:#52647a transparent}
    #panel.rv-compact .rv-menu-heading{display:flex;align-items:center;justify-content:space-between;gap:8px;cursor:pointer;user-select:none;color:var(--fg,#f3f6fa);font-size:12px;font-weight:650;letter-spacing:.035em;margin:9px 0 4px;padding:10px 9px;background:rgba(255,255,255,.055);border:1px solid rgba(255,255,255,.075);border-radius:8px;min-height:36px}
    #panel.rv-compact .rv-menu-heading::after{content:"▸";font-size:15px;color:var(--mut,#9fb0c3);flex:none}
    #panel.rv-compact .rv-menu-heading[aria-expanded="true"]::after{content:"▾";color:var(--acc,#ff6a2b)}
    #panel.rv-compact .rv-menu-heading:focus-visible,#rvMenuTools button:focus-visible{outline:2px solid var(--acc,#ff6a2b);outline-offset:2px}
    #panel.rv-compact .rv-menu-closed{display:none!important}
    #rvMenuTools{display:flex;gap:5px;margin:9px 0 6px}
    #rvMenuTools button{flex:1;font-size:11px;padding:6px 5px;line-height:1.2}
    @media(min-width:1050px){
      body.rv-menu-right #panel{left:auto;right:14px;z-index:25}
      body.rv-menu-right #panel.hidden{transform:translateX(320px)}
      body.rv-menu-right #togglePanel{left:auto;right:316px;z-index:26;transition:right .25s}
      body.rv-menu-right #togglePanel.moved{left:auto;right:14px}
      body.rv-menu-right #minimap,body.rv-menu-right #wo{right:auto;left:14px}
    }
  `;
  document.head.appendChild(style);
  panel.classList.add("rv-compact");
  const tools=document.createElement("div"); tools.id="rvMenuTools"; tools.className="rv-own";
  const all=document.createElement("button"),side=document.createElement("button"); all.type=side.type="button"; tools.append(all,side);
  const first=panel.querySelector("h2"); if(first) first.before(tools); else panel.prepend(tools);
  // Etiquetas estables según controles, no según traducciones.
  const graphics=document.createElement("h2"); graphics.className="rv-own"; graphics.id="rvGraphicsHeading";
  const tile=$("chkTiles"); if(tile){const row=tile.closest(".row"); if(row){const info=$("routeInfo"); if(info&&info.parentElement===panel) row.before(info); row.before(graphics);}}
  const anchors={route:"btnGpx",sensors:"btnTrainer",training:"btnWo",simulation:"rngDiff",ride:"btnStart"};
  function headerFor(id){
    let node=$(id); if(!node)return null;
    while(node.parentElement && node.parentElement!==panel) node=node.parentElement;
    if(node.parentElement!==panel)return null;
    let h=node.previousElementSibling; while(h && h.tagName!=="H2") h=h.previousElementSibling; return h;
  }
  const headingKeys=new WeakMap();
  for(const [key,id] of Object.entries(anchors)){const h=headerFor(id);if(h)headingKeys.set(h,key);}
  headingKeys.set(graphics,"graphics");
  // Plan de entrenamiento se inserta delante del h2 original; mantenerlo accesible en entrenamiento.
  const always=new Set([tools,$("routeInfo")]);
  function bind(h,key){
    if(!h)return;
    if(!h.classList.contains("rv-menu-heading")){
      h.classList.add("rv-menu-heading");h.setAttribute("role","button");h.tabIndex=0;
      const toggle=()=>{state[key]=!state[key];save();refresh();};
      h.addEventListener("click",toggle);
      h.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();e.stopPropagation();toggle();}});
    }
    h.setAttribute("aria-expanded",String(!!state[key]));
  }
  function refresh(){
    const w=words[lang()];
    if(graphics.textContent!==w.graphics)graphics.textContent=w.graphics;
    document.body.classList.toggle("rv-menu-right",right);
    const allText=Object.values(state).every(Boolean)?w.collapse:w.expand;
    if(all.textContent!==allText)all.textContent=allText;
    const sideText=right?w.left:w.right;if(side.textContent!==sideText)side.textContent=sideText;
    let key=null;
    for(const node of Array.from(panel.children)){
      if(node.tagName==="H2"){key=headingKeys.get(node)||null;if(key)bind(node,key);node.classList.remove("rv-menu-closed");continue;}
      if(node.id==="rvAccount"||node.id==="rvMulti"){
        const k=node.id==="rvAccount"?"account":"multi",h=node.querySelector("h2,h3");
        node.classList.remove("rv-menu-closed");bind(h,k);
        for(const child of Array.from(node.children))if(child!==h)child.classList.toggle("rv-menu-closed",!state[k]);
        continue;
      }
      let own=key;
      if(node.querySelector("#btnPlan")||node.querySelector("#btnPremium"))own="training";
      if(always.has(node)||node.id==="btWarn")own=null;
      node.classList.toggle("rv-menu-closed",!!own&&!state[own]);
    }
  }
  all.addEventListener("click",()=>{const open=!Object.values(state).every(Boolean);for(const k of Object.keys(defaults))state[k]=open;save();refresh();});
  side.addEventListener("click",()=>{right=!right;save();refresh();});
  let pending=false;
  const schedule=()=>{if(pending)return;pending=true;requestAnimationFrame(()=>{pending=false;refresh();});};
  new MutationObserver(schedule).observe(panel,{childList:true,subtree:true});
  new MutationObserver(schedule).observe(document.documentElement,{attributes:true,attributeFilter:["lang"]});
  refresh();
})();
