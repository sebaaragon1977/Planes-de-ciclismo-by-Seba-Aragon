/* Real Central Park Social — independent georeferenced NYC route.
 * Building footprints/height: NYC OTI BUILDING_view, NYC Open Data.
 * Water polygons: NYC OTI Hydrography_2022. Geometry and heights from public
 * records; facade materials and park furniture are artistic approximations.
 * No personal data or account details are sent to the map services. */
import * as THREE from "three";
const NAME="Real Central Park Social";
const BUILD="https://services6.arcgis.com/yG5s3afENB5iO9fj/ArcGIS/rest/services/BUILDING_view/FeatureServer/0/query";
const WATER="https://services6.arcgis.com/yG5s3afENB5iO9fj/ArcGIS/rest/services/Hydrography_2022/FeatureServer/8/query";
const bounds=[-73.987,40.761,-73.946,40.805];
let cur=null;
const R=()=>window.__R,S=()=>window.__S;
const mobile=/iPhone|iPod|Android.+Mobile/i.test(navigator.userAgent);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const wrap=(x,n)=>((x%n)+n)%n;
const seed=n=>{let x=n>>>0;return()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296)};
const T=(es,en,pt)=>({es,en,pt})[document.documentElement.lang.slice(0,2)]||en;
const fmt=t=>{const s=Math.floor(Math.max(0,t)||0);return [Math.floor(s/3600),Math.floor(s/60)%60,s%60].map(x=>String(x).padStart(2,"0")).join(":")};
function canvas(w,h,draw){const c=document.createElement("canvas");c.width=w;c.height=h;draw(c.getContext("2d"),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=Math.min(mobile?2:8,R().renderer.capabilities.getMaxAnisotropy()||1);return t;}
function facade(kind){
 return canvas(mobile?128:256,mobile?128:256,(c,w,h)=>{const rand=seed(731+kind),pal=[["#b9ac98","#5c625e","#d2c3a8"],["#92796b","#414f57","#b9a295"],["#a1adb3","#345461","#c3cbd0"]][kind];
 if(mobile){c.scale(.5,.5);w*=2;h*=2;}
 c.fillStyle=pal[0];c.fillRect(0,0,w,h);
 for(let i=0;i<4000;i++){c.fillStyle=rand()<.5?"#ffffff13":"#19242a12";c.fillRect(rand()*w,rand()*h,1+rand()*2,1+rand()*2);}
 for(let y=0;y<h;y+=64){c.fillStyle=pal[2];c.fillRect(0,y+1,w,3);for(let x=0;x<w;x+=64){c.fillStyle="#292b2b65";c.fillRect(x+12,y+10,42,43);c.fillStyle=pal[2];c.fillRect(x+13,y+9,36,42);const g=c.createLinearGradient(x+17,y+13,x+46,y+48);g.addColorStop(0,"#b5c9d1");g.addColorStop(.35,pal[1]);g.addColorStop(1,"#253b49");c.fillStyle=g;c.fillRect(x+17,y+13,28,34);c.fillStyle=pal[2];c.fillRect(x+30,y+13,2,34);c.fillRect(x+17,y+31,28,2);c.fillRect(x+10,y+49,42,4);}}
 });
}
function setup(rt,w){
 const group=new THREE.Group();group.name="rv-real-central-park";group.userData.rvKeep=true;w.add(group);
 const m=R().renderer.capabilities.getMaxAnisotropy();
 const maps=[0,1,2].map(facade);
 const mats=maps.map(map=>new THREE.MeshStandardMaterial({map,roughness:.77,metalness:.05,bumpMap:map,bumpScale:.035}));
 const roof=new THREE.MeshStandardMaterial({color:0x777a76,roughness:.94});
 const water=new THREE.MeshStandardMaterial({color:0x477879,roughness:.24,metalness:.23,transparent:true,opacity:.83,side:THREE.DoubleSide,depthWrite:false});
 const uniforms={time:{value:0},rippleStrength:{value:.035}};
 water.onBeforeCompile=sh=>{sh.uniforms.rvTime=uniforms.time;sh.uniforms.rvRippleStrength=uniforms.rippleStrength;sh.vertexShader="varying vec2 rvWater;\n"+sh.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\n rvWater=position.xz;");sh.fragmentShader="uniform float rvTime; uniform float rvRippleStrength; varying vec2 rvWater;\n"+sh.fragmentShader.replace("#include <color_fragment>","#include <color_fragment>\n if(rvRippleStrength>0.0){float ripple=sin(rvWater.x*1.4+rvWater.y*.9+rvTime*.8)*sin(rvWater.y*2.1-rvTime*.6); diffuseColor.rgb*=.98+rvRippleStrength*ripple;}");};
 water.customProgramCacheKey=()=>"real-park-water-2";
 const lat0=rt.lat[0],lon0=rt.lon[0],x0=rt.x[0],z0=rt.z[0],midLat=(Math.min(...rt.lat)+Math.max(...rt.lat))/2;
 const project=(lon,lat)=>[(lon-lon0)*111194.9266*Math.cos(midLat*Math.PI/180)+x0,-(lat-lat0)*111194.9266+z0];
 const soil=(x,z)=>{const a=window.__SUELO?.at?.(x,z);if(Number.isFinite(a))return a;return Number(S().heightFn?.(x,z))||0;};
 const grid=new Map(),cell=50,key=(a,b)=>a+","+b;
 for(let i=0;i<rt.n-1;i++){const x=rt.x[i],z=rt.z[i],u=rt.x[i+1],v=rt.z[i+1];for(let a=Math.floor(Math.min(x,u)/cell);a<=Math.floor(Math.max(x,u)/cell);a++)for(let b=Math.floor(Math.min(z,v)/cell);b<=Math.floor(Math.max(z,v)/cell);b++){const k=key(a,b);if(!grid.has(k))grid.set(k,[]);grid.get(k).push(i);}}
 function distance(x,z){const a=Math.floor(x/cell),b=Math.floor(z/cell);let best=1e12;for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const k of grid.get(key(a+i,b+j))||[]){const dx=rt.x[k+1]-rt.x[k],dz=rt.z[k+1]-rt.z[k],t=clamp(((x-rt.x[k])*dx+(z-rt.z[k])*dz)/(dx*dx+dz*dz||1),0,1);best=Math.min(best,(x-rt.x[k]-t*dx)**2+(z-rt.z[k]-t*dz)**2);}return Math.sqrt(best);}
 const hud=document.createElement("div");hud.id="rvRealParkHud";hud.className="rv-own glass";hud.style.cssText="position:fixed;top:148px;left:50%;transform:translateX(-50%);z-index:24;padding:5px 10px;font:600 11px system-ui;white-space:nowrap;pointer-events:none";document.body.append(hud);
 const attr=document.createElement("div");attr.id="rvRealParkCredit";attr.className="rv-own";attr.style.cssText="position:fixed;left:14px;bottom:170px;font:10px system-ui;color:#eee;background:#101820b0;padding:2px 5px;border-radius:4px;pointer-events:none;z-index:20";attr.textContent="NYC Open Data • edificios y agua";document.body.append(attr);
 const st={rt,w,group,maps,mats,roof,water,uniforms,project,soil,distance,hud,attr,controllers:new Set(),tiles:new Map(),pending:false,laps:0,lapStart:0,best:null,lastElapsed:0,lastD:0,status:"loading",buildings:0,waterBodies:0,closed:false};
 return st;
}
async function query(st,service,bbox,where,fields,limit){
 const ac=new AbortController();st.controllers.add(ac);const timer=setTimeout(()=>ac.abort(),14000);
 const params=new URLSearchParams({f:"json",where,geometry:bbox.join(","),geometryType:"esriGeometryEnvelope",inSR:"4326",outSR:"4326",spatialRel:"esriSpatialRelIntersects",outFields:fields,returnGeometry:"true",geometryPrecision:"6",resultRecordCount:String(limit)});
 if(service===BUILD)params.set("orderByFields","HEIGHT_ROOF DESC");
 try{const res=await fetch(service+"?"+params,{signal:ac.signal,credentials:"omit"});if(!res.ok)throw Error("HTTP "+res.status);const json=await res.json();if(json.error||!Array.isArray(json.features))throw Error("NYC GIS");return json.features;}finally{clearTimeout(timer);st.controllers.delete(ac);}
}
function ringPoints(st,ring){if(!Array.isArray(ring)||ring.length<4||ring.length>4000)return [];const out=[];for(const p of ring){if(!Number.isFinite(p[0])||!Number.isFinite(p[1])||Math.abs(p[0])>180||Math.abs(p[1])>90)return [];const v=st.project(p[0],p[1]);if(!out.length||Math.hypot(v[0]-out.at(-1)[0],v[1]-out.at(-1)[1])>.09)out.push(v);}if(out.length>2&&Math.hypot(out[0][0]-out.at(-1)[0],out[0][1]-out.at(-1)[1])<.15)out.pop();return out;}
function batch(){return {p:[],u:[]};}
function vertex(b,p,u,v){b.p.push(...p);b.u.push(u,v);}
function mesh(b,mat,name){if(!b.p.length)return null;const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(b.p,3));g.setAttribute("uv",new THREE.Float32BufferAttribute(b.u,2));g.computeVertexNormals();g.computeBoundingSphere();const o=new THREE.Mesh(g,mat);o.name=name;o.receiveShadow=true;return o;}
function addBuildings(st,features,box,parent){
 const batches=[batch(),batch(),batch()],top=batch();let count=0;const max=mobile?500:1100,clear=R().roadWidth/2+2;
 for(const f of features){
  const a=f.attributes||{},h=Number(a.HEIGHT_ROOF)*.3048;if(!(h>2&&h<550))continue;
  for(const ring of (f.geometry?.rings||[]).slice(0,5)){
   const p=ringPoints(st,ring);if(p.length<3||p.length>140)continue;let x=0,z=0;for(const q of p){x+=q[0];z+=q[1];}x/=p.length;z/=p.length;
   if(box){const ll=ring[0];const lon=ll[0],lat=ll[1];if(lon<box[0]||lat<box[1]||lon>=box[2]||lat>=box[3])continue;}
   const rad=Math.max(...p.map(q=>Math.hypot(q[0]-x,q[1]-z)));if(st.distance(x,z)<rad+clear||p.some(q=>st.distance(q[0],q[1])<clear))continue;
   const y=st.soil(x,z)-.4,year=Number(a.CONSTRUCTION_YEAR),kind=year>1985?2:year>1940?0:1,b=batches[kind];const vv=Math.max(.5,h/12);
   for(let i=0;i<p.length;i++){const q=p[i],n=p[(i+1)%p.length],u=Math.hypot(n[0]-q[0],n[1]-q[1])/12;if(u<.02)continue;const A=[q[0],y,q[1]],B=[n[0],y,n[1]],C=[n[0],y+h,n[1]],D=[q[0],y+h,q[1]];for(const [v,s,t] of [[A,0,0],[B,u,0],[C,u,vv],[A,0,0],[C,u,vv],[D,0,vv]])vertex(b,v,s,t);}
   const shape=p.map(q=>new THREE.Vector2(...q));for(const tri of THREE.ShapeUtils.triangulateShape(shape,[])){for(const j of tri){const q=p[j];vertex(top,[q[0],y+h,q[1]],q[0]/10,q[1]/10);}}
   count++;if(count>=max)break;
  }if(count>=max)break;
 }
 for(let i=0;i<3;i++){const o=mesh(batches[i],st.mats[i],"nyc-facades");if(o){o.material.side=THREE.DoubleSide;parent.add(o);}}
 const r=mesh(top,st.roof,"nyc-roofs");if(r){r.material.side=THREE.DoubleSide;parent.add(r);}return count;
}
function addWater(st,features){
 for(const f of features){
  const rings=f.geometry?.rings||[];
  for(const ring of rings.slice(0,8)){
   const p=ringPoints(st,ring);if(p.length<3||p.length>4000)continue;
   const center=p.reduce((v,q)=>[v[0]+q[0]/p.length,v[1]+q[1]/p.length],[0,0]);
   if(st.distance(center[0],center[1])<R().roadWidth+6)continue;
   if(p.some(q=>st.distance(q[0],q[1])<R().roadWidth/2+2))continue;
   const area=Math.abs(THREE.ShapeUtils.area(p.map(q=>new THREE.Vector2(...q))));if(area<120||area>800000)continue;
   // Mantener satélite debajo; una lámina sobre la superficie real sin excavar el terreno.
   const y=st.soil(center[0],center[1])+.15,b=batch();
   for(const tri of THREE.ShapeUtils.triangulateShape(p.map(q=>new THREE.Vector2(...q)),[])){for(const j of tri){const q=p[j];vertex(b,[q[0],y,q[1]],q[0]/10,q[1]/10);}}
   const o=mesh(b,st.water,"nyc-water");if(o){o.receiveShadow=false;st.group.add(o);st.waterBodies++;}
  }
 }
}
function disposeGroup(o){o.traverse(m=>{if(m.geometry)m.geometry.dispose();});o.removeFromParent();}
async function loadWide(st){
 try{const f=await query(st,BUILD,bounds,"HEIGHT_ROOF >= 160 AND FEATURE_CODE = 2100","HEIGHT_ROOF,CONSTRUCTION_YEAR",mobile?800:1600);if(st.closed)return;const g=new THREE.Group();st.group.add(g);st.buildings+=addBuildings(st,f,null,g);st.status=st.buildings?"ready":"unavailable";}catch(e){if(!st.closed){st.status="unavailable";console.warn("[real park] NYC skyline",e);}}
}
async function loadWater(st){
 try{const f=await query(st,WATER,[-73.983,40.765,-73.95,40.802],"1=1","*",100);if(!st.closed)addWater(st,f);}catch(e){if(!st.closed)console.warn("[real park] hydrography",e);}
}
async function nearby(st){
 if(st.closed)return;
 if(window.__rvVRScenic){for(const [key,t] of st.tiles){if(t.g){disposeGroup(t.g);st.buildings-=t.n;st.tiles.delete(key);}}return;}
 if(st.pending)return;
 const p=R().Me(S().d||0);
 if(!Number.isFinite(p?.lat)||!Number.isFinite(p?.lon)||p.lon<bounds[0]||p.lat<bounds[1]||p.lon>bounds[2]||p.lat>bounds[3])return;
 const step=.004,lat=Math.floor(p.lat/step),lon=Math.floor(p.lon/step);
 const order=[[0,0],[0,-1],[0,1],[-1,0],[1,0],[-1,-1],[-1,1],[1,-1],[1,1]],max=mobile?5:9;
 const desired=new Set(order.slice(0,max).map(([a,b])=>(lat+a)+":"+(lon+b)));
 for(const [key,t] of st.tiles)if(!desired.has(key)){if(t.g){disposeGroup(t.g);st.buildings-=t.n;}st.tiles.delete(key);}
 const want=order.slice(0,max).map(([a,b])=>[lat+a,lon+b]).find(([a,b])=>{const t=st.tiles.get(a+":"+b);return !t||(t.failed&&performance.now()>=t.retryAt);});if(!want)return;
 const [a,b]=want,key=a+":"+b,box=[b*step,a*step,(b+1)*step,(a+1)*step];st.pending=true;st.tiles.set(key,{});
 try{const f=await query(st,BUILD,box,"HEIGHT_ROOF >= 8 AND HEIGHT_ROOF < 160 AND FEATURE_CODE = 2100","HEIGHT_ROOF,CONSTRUCTION_YEAR",mobile?140:300);if(st.closed)return;if(window.__rvVRScenic){st.tiles.delete(key);return;}const current=R().Me(S().d||0);if(!Number.isFinite(current?.lat)||!Number.isFinite(current?.lon)||!order.slice(0,max).some(([da,db])=>Math.floor(current.lat/step)+da===a&&Math.floor(current.lon/step)+db===b)||current.lon<bounds[0]||current.lat<bounds[1]||current.lon>bounds[2]||current.lat>bounds[3]){st.tiles.delete(key);return;}const g=new THREE.Group();st.group.add(g);const n=addBuildings(st,f,box,g);st.tiles.set(key,{g,n});st.buildings+=n;}catch(e){if(!st.closed){if(window.__rvVRScenic){st.tiles.delete(key);}else{st.tiles.set(key,{failed:true,retryAt:performance.now()+60000});console.warn("[real park] buildings",e);}}}finally{st.pending=false;}
}
function teardown(){if(!cur)return;const st=cur;cur=null;st.closed=true;for(const a of st.controllers)a.abort();disposeGroup(st.group);for(const m of [...st.mats,st.roof,st.water])m.dispose();for(const t of st.maps)t.dispose();st.hud.remove();st.attr.remove();}
function tick(){
 const s=S(),r=R();if(!s||!r)return;const rt=s.route,w=r.world();
 if(cur&&(cur.rt!==rt||cur.w!==w||s.loading))teardown();
 if(!rt||rt.name!==NAME||s.loading||!w)return;
 if(!cur){cur=setup(rt,w);loadWide(cur);loadWater(cur);}
 const st=cur;const elapsed=s.elapsed||0,d=s.d||0,laps=s.laps||0;
 if(elapsed<st.lastElapsed||laps<st.laps){st.lapStart=0;st.best=null;st.laps=0;}
 if(laps>st.laps){const current=elapsed-st.lapStart;if((s.d0||0)<5||st.laps>0)st.best=st.best===null?current:Math.min(st.best,current);st.lapStart=elapsed;st.laps=laps;}
 st.lastElapsed=elapsed;st.lastD=d;
 if(!mobile&&!window.__rvVRScenic)st.uniforms.time.value=performance.now()/1000;
 // Keep geographic water surfaces in scenic VR, but skip animated ripples on constrained devices.
 st.uniforms.rippleStrength.value=(mobile||window.__rvVRScenic)?0:.035;
 const dist=Math.max(0,laps*rt.total+d-(s.d0||0))/1000;
 st.hud.textContent=T("Vuelta","Lap","Volta")+" "+(laps+1)+" · "+(d/1000).toFixed(2)+"/"+(rt.total/1000).toFixed(2)+" km · "+T("Total","Total","Total")+" "+dist.toFixed(2)+" km · "+fmt(elapsed-st.lapStart)+(st.best!==null?" · "+T("Mejor","Best","Melhor")+" "+fmt(st.best):"");
 st.hud.hidden=!!window.__rvVRScenic;
 st.attr.textContent="NYC Open Data • "+(st.buildings?st.buildings+" "+T("edificios","buildings","edifícios"):T("cargando mapa urbano","loading city map","carregando mapa urbano"))+(st.status==="unavailable"&&!st.buildings?" · "+T("sin datos","unavailable","indisponível"):"");
 nearby(st);
}
setInterval(()=>{try{tick();}catch(e){console.warn("[real park]",e);}},1000);
window.__RV_REAL_PARK={get active(){return !!cur;},get stats(){return cur?{buildings:cur.buildings,waterBodies:cur.waterBodies,status:cur.status}:null;}};
