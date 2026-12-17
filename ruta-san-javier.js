/* RutaViva • Yerba Buena–San Javier / Yungas 3D v1
 * Art direction based on the RP338 landscape: subtropical forest, ferns,
 * humid cut banks, roadside signs and valley openings. Procedural recreation,
 * not a survey of individual trees or road furniture. No change to GPX/physics.
 * References: https://sanjavierturismo.ar/como-llegar-en-auto-al-cerro-san-javier-tucuman/
 * https://www.tucumanturismo.gob.ar/articulos/articulo/429/sendero-yerba-buena-san-javier-villa-nougues-yerba-buena
 * ?yungas=0 disables this layer. Instanced meshes, pooled and localized.
 */
import * as T from "three";
const R=()=>window.__R,S=()=>window.__S;
const enabled=new URLSearchParams(location.search).get("yungas")!=="0";
const mobile=/iPhone|iPod|Android.+Mobile/i.test(navigator.userAgent);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const random=seed=>{let x=seed>>>0;return()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296);};
const match=s=>enabled&&s?.route&&!s.isDemo&&/yerba\s+buena.*san\s+javier/i.test(s.route.name||"")&&s.route.lat?.[0]<-26.7&&s.route.lat[0]>-26.95&&s.route.lon?.[0]<-65.2&&s.route.lon[0]>-65.5;
let current=null, stats=null;
function texture(size,draw){
 const c=document.createElement("canvas");c.width=c.height=size;draw(c.getContext("2d"),size);
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;
 t.anisotropy=Math.min(8,R().renderer.capabilities.getMaxAnisotropy()||1);return t;
}
function leaf(g,x,y,length,width,angle,color){
 g.save();g.translate(x,y);g.rotate(angle);
 const p=g.createLinearGradient(-width,0,width,0);
 p.addColorStop(0,"#182d12");p.addColorStop(.46,color);p.addColorStop(1,"#8a9a45");
 g.fillStyle=p;g.beginPath();g.moveTo(0,0);g.bezierCurveTo(-width,-length*.22,-width*.85,-length*.73,0,-length);
 g.bezierCurveTo(width*.85,-length*.73,width,-length*.22,0,0);g.fill();
 g.strokeStyle="#a4ad6360";g.lineWidth=.7;g.beginPath();g.moveTo(0,0);g.lineTo(0,-length*.92);g.stroke();g.restore();
}
function fernTex(){return texture(512,(g,n)=>{
 const r=random(91);
 for(let k=0;k<12;k++){
  const angle=-1.37+k*2.74/11+(r()-.5)*.12, len=140+r()*90;
  g.save();g.translate(n*.5,n*.94);g.rotate(angle);
  g.strokeStyle="#8e9e48";g.lineWidth=2.4;g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(15,-len*.6,0,-len);g.stroke();
  for(let i=1;i<15;i++){const f=i/15,x=30*f*(1-f),y=-len*f,l=(15+42*Math.sin(Math.PI*f))*(.8+r()*.3);
   for(const sign of [-1,1])leaf(g,x,y,l,l*.13,sign*(.68+.5*f),["#386320","#5b812b","#779b37"][Math.floor(r()*3)]);
  }g.restore();
 }
});}
function foliageTex(){return texture(512,(g,n)=>{
 const r=random(627);for(let i=0;i<260;i++){
  const a=r()*Math.PI*2,rad=Math.sqrt(r())*228,x=256+Math.cos(a)*rad,y=260+Math.sin(a)*rad*.89;
  const len=16+r()*30;leaf(g,x,y,len,len*(.20+r()*.19),r()*Math.PI*2,["#385f24","#456f2a","#64823b","#294d22","#739241"][Math.floor(r()*5)]);
 }
});}
function rockTex(){return texture(256,(g,n)=>{
 const r=random(333);g.fillStyle="#534d3d";g.fillRect(0,0,n,n);
 for(let i=0;i<2200;i++){const x=r()*n,y=r()*n,w=1+r()*13,h=1+r()*4,v=52+Math.floor(r()*65);
  g.fillStyle="rgba("+v+","+(v+Math.floor(r()*13))+","+(v-15)+",.6)";g.fillRect(x,y,w,h);}
 for(let i=0;i<45;i++){const x=r()*n,y=r()*n;g.strokeStyle="#262b1e66";g.beginPath();g.moveTo(x,y);g.lineTo(x+20+r()*35,y+3+r()*8);g.stroke();}
});}
function signTex(title,sub){return texture(512,(g,n)=>{
 g.fillStyle="#22513b";g.fillRect(0,120,n,272);g.strokeStyle="#e4e9d6";g.lineWidth=8;g.strokeRect(10,130,n-20,252);
 g.textAlign="center";g.textBaseline="middle";g.fillStyle="#f1f0df";
 let size=52;g.font="bold "+size+"px sans-serif";while(g.measureText(title).width>470&&size>21){size--;g.font="bold "+size+"px sans-serif";}
 g.fillText(title,256,220);g.font="bold 32px sans-serif";g.fillText(sub,256,303);
});}
const CELL=32;
function index(rt){
 const grid=new Map();for(let i=0;i<rt.x.length-1;i++){
  const a=rt.x[i],b=rt.z[i],c=rt.x[i+1],d=rt.z[i+1];if(![a,b,c,d].every(Number.isFinite))continue;
  for(let x=Math.floor(Math.min(a,c)/CELL);x<=Math.floor(Math.max(a,c)/CELL);x++)
   for(let z=Math.floor(Math.min(b,d)/CELL);z<=Math.floor(Math.max(b,d)/CELL);z++){
    const k=x+","+z;if(!grid.has(k))grid.set(k,[]);grid.get(k).push([a,b,c,d]);
   }
 }return grid;
}
function clearRoad(st,x,z,r){
 const cx=Math.floor(x/CELL),cz=Math.floor(z/CELL),n=Math.ceil(r/CELL)+1;
 for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++)for(const [a,b,c,d] of st.grid.get((cx+i)+","+(cz+j))||[]){
  const u=c-a,v=d-b,t=clamp(((x-a)*u+(z-b)*v)/(u*u+v*v||1),0,1);
  if((x-a-t*u)**2+(z-b-t*v)**2<r*r)return false;
 }return true;
}
function setup(rt,w){
 const group=new T.Group();group.name="rv-yungas-san-javier";R().scene.add(group);
 const st={rt,w,group,grid:index(rt),items:{},textures:[],materials:[],geos:[],key:""};
 const tex=t=>(st.textures.push(t),t),mat=o=>{const m=new T.MeshStandardMaterial(o);st.materials.push(m);return m;};
 const geo=g=>(st.geos.push(g),g);
 const cards=map=>mat({map:tex(map),side:T.DoubleSide,alphaTest:.48,roughness:.95});
 const foliage=cards(foliageTex()),fern=cards(fernTex());
 const plane=geo(new T.PlaneGeometry(1,1)),cube=geo(new T.BoxGeometry(1,1,1));
 const trunk=geo(new T.CylinderGeometry(.32,.56,1,7));
 const rock=geo(new T.IcosahedronGeometry(1,1));
 const bark=mat({color:0x514e35,roughness:1});
 const stone=mat({map:tex(rockTex()),color:0xa4a18b,roughness:1});
 const steel=mat({color:0x949a96,metalness:.55,roughness:.64});
 const pole=mat({color:0x666d62,roughness:.9});
 function pool(id,g,m,cap){
  const obj=new T.InstancedMesh(g,m,cap);obj.count=0;obj.name="yungas-"+id;obj.frustumCulled=false;obj.receiveShadow=true;obj.castShadow=false;group.add(obj);st.items[id]={obj,cap,n:0};
 }
 pool("fern",plane,fern,1100);pool("leaves",plane,foliage,1500);
 pool("trunk",trunk,bark,220);pool("rock",rock,stone,240);
 pool("guard",cube,steel,90);pool("post",cube,pole,110);
 for(const [i,a] of [["0",["YERBA BUENA","RP 338 • SAN JAVIER"]],["1",["SIERRA DE SAN JAVIER","SELVA DE YUNGAS"]],["2",["SAN JAVIER","TUCUMÁN • ARGENTINA"]]]){
  pool("sign"+i,plane,mat({map:tex(signTex(...a)),side:T.DoubleSide,transparent:true,alphaTest:.5,roughness:.85}),1);
 }
 return st;
}
function dispose(){
 if(!current)return;const s=current;current=null;stats=null;s.group.removeFromParent();
 for(const i of Object.values(s.items))i.obj.dispose?.();
 for(const g of s.geos)g.dispose();for(const m of s.materials)m.dispose();for(const t of s.textures)t.dispose();
}
function fill(st,chunk,low,vr){
 const rt=st.rt,half=(R().roadWidth||6)/2,ground=window.__SUELO,o=new T.Object3D(),c=new T.Color();
 for(const p of Object.values(st.items))p.n=0;
 const point=d=>R().Me(clamp(d,0,rt.total));
 function frame(d){const p=point(d),a=point(d-3),b=point(d+3),dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz);return l>.01?{p,ux:dx/l,uz:dz/l,nx:-dz/l,nz:dx/l}:null;}
 function put(id,x,y,z,w,h,l,yaw=0,tint=null,tilt=0,pitch=0){
  const k=st.items[id];if(k.n>=k.cap||![x,y,z,w,h,l,yaw,tilt,pitch].every(Number.isFinite)||Math.min(w,h,l)<=0)return;
  o.position.set(x,y,z);o.rotation.set(pitch,yaw,tilt,"YXZ");o.scale.set(w,h,l);o.updateMatrix();
  k.obj.setMatrixAt(k.n,o.matrix);if(tint!==null){c.setHex(tint);k.obj.setColorAt(k.n,c);}
  k.n++;
 }
 const begin=Math.max(0,chunk-(low?50:110)),end=Math.min(rt.total,chunk+(low?220:vr?300:440));
 const step=low?12:vr?10:7;
 const greens=[0xe0e9b7,0xbecb9e,0x9fb482,0xf1edbd,0xd1dcb8];
 for(let d=Math.ceil(begin/step)*step;d<=end;d+=step){
  const f=frame(d);if(!f)continue;
  const {p,ux,uz,nx,nz}=f,r=random(7919+Math.floor(d)*8191);
  const forest=clamp((p.y-570)/150,0,1),high=p.y>1110;
  for(const side of [-1,1]){
   const edge=half+1.7+r()*1.8;
   // More open at the valley entrance; forest dominates the climb.
   if(r()<.20+forest*.75)for(let j=0;j<(low?2:3);j++){
    const off=edge+j*2.7+r()*2,x=p.x+nx*side*off+ux*(r()-.5)*4,z=p.z+nz*side*off+uz*(r()-.5)*4;
    const y=ground.at(x,z);if(!Number.isFinite(y)||!clearRoad(st,x,z,half+1.05))continue;
    const h=.6+r()*(high?.9:1.45),w=h*(1.1+r()*.45),yaw=r()*Math.PI,t=greens[Math.floor(r()*greens.length)];
    put("fern",x,y+h*.47,z,w,h,1,yaw,t);if(!low)put("fern",x,y+h*.47,z,w,h,1,yaw+Math.PI/2,t);
   }
   const off=half+5+r()*5,x=p.x+nx*side*off,z=p.z+nz*side*off,y=ground.at(x,z);
   if(Number.isFinite(y)&&clearRoad(st,x,z,half+2)){
    if(y-p.y>1.25&&r()<.56){const h=.35+r()*Math.min(1.9,y-p.y);put("rock",x,y+h*.12,z,.6+r()*.9,h,.7+r()*1.1,r()*6.28,0xc4c5ac);}
    // Keep the downhill view open on occasional high-elevation bends.
    const opening=high&&y<p.y-2&&Math.sin(d/105)>.1;
    if(!opening&&forest>.25&&r()<forest*.80){
     for(let row=0;row<(low?1:2);row++){
      const q=half+9+row*12+r()*7,tx=p.x+nx*side*q+ux*(r()-.5)*5,tz=p.z+nz*side*q+uz*(r()-.5)*5,ty=ground.at(tx,tz);
      if(!Number.isFinite(ty)||!clearRoad(st,tx,tz,half+5))continue;
      const h=(high?5:7)+r()*(high?7:10),radius=h*(.25+r()*.10),yaw=r()*Math.PI,t=greens[Math.floor(r()*greens.length)];
      put("trunk",tx,ty+h*.37,tz,.28+r()*.26,h*.74,.35,yaw);
      for(let a=0;a<(low?2:3);a++)put("leaves",tx,ty+h*.73,tz,radius*2.3,h*.72,1,yaw+a*Math.PI/(low?2:3),t);
      if(!low)put("leaves",tx+radius*.28,ty+h*.98,tz,radius*1.7,h*.49,1,yaw+1.1,t);
     }
    }
   }
   // A short guardrail only where the sampled downhill edge is steep; not a surveyed inventory.
   if(d% (step*2)===0&&forest>.5){
    const off=half+.85,x=p.x+nx*side*off,z=p.z+nz*side*off,y=ground.at(x,z),dy=ground.at(x+nx*side*3,z+nz*side*3);
    if(Number.isFinite(y)&&Number.isFinite(dy)&&Math.abs(y-p.y)<1&&y-dy>1.9&&clearRoad(st,x,z,half+.45)){
     const yaw=Math.atan2(ux,uz);put("post",x,y+.43,z,.12,.86,.12,yaw);
     // Short independent rail, leaves gaps instead of crossing tight hairpins.
     if([-2,2].every(k=>clearRoad(st,x+ux*k,z+uz*k,half+.25)))put("guard",x,y+.77,z,.12,.22,4,yaw);
    }
   }
  }
 }
 const signDistances=[65,Math.min(2800,rt.total*.28),rt.total-90];
 for(let i=0;i<3;i++){
  const d=signDistances[i];if(d<begin||d>end)continue;const f=frame(d);if(!f)continue;
  for(const side of [1,-1]){
   const off=half+2.4,x=f.p.x+f.nx*off*side,z=f.p.z+f.nz*off*side,y=ground.at(x,z);
   if(!Number.isFinite(y)||Math.abs(y-f.p.y)>1.4||!clearRoad(st,x,z,half+1.8))continue;
   const yaw=Math.atan2(-f.ux,-f.uz);
   put("post",x,y+1.13,z,.10,2.26,.10,yaw);
   put("sign"+i,x,y+2.0,z,2.25,2.25,1,yaw);break;
  }
 }
 stats={quality:low?"low":vr?"vr":"high",start:begin,end};
 for(const [id,k] of Object.entries(st.items)){
  k.obj.count=k.n;k.obj.visible=k.n>0;k.obj.instanceMatrix.needsUpdate=true;if(k.obj.instanceColor)k.obj.instanceColor.needsUpdate=true;stats[id]=k.n;
 }
}
function tick(){
 const s=S(),r=R(),w=r?.world?.(),scenery=document.getElementById("chkScenery");
 if(!match(s)||!w||s.loading||!window.__SUELO||scenery?.checked===false||window.__NEO_ON){dispose();return;}
 if(!current||current.rt!==s.route||current.w!==w){dispose();current=setup(s.route,w);}
 const vr=!!(window.__rvVRScenic||r.renderer?.xr?.isPresenting),low=mobile||window.rvPerf?.calidad==="baja";
 const chunk=Math.floor((s.d||0)/70)*70,key=[chunk,window.__SUELO.version,low,vr].join(":");
 if(key!==current.key){fill(current,chunk,low,vr);current.key=key;}
}
window.__RV_YUNGAS={get active(){return !!current;},get stats(){return stats?{...stats}:null;}};
setInterval(()=>{try{tick();}catch(e){console.warn("[RutaViva Yungas]",e);dispose();}},900);
