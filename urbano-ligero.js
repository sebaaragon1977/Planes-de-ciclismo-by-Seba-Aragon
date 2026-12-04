/* RutaViva: mobiliario urbano esquemático, solo en sectores de rutas públicas conocidos.
   Sin consultas externas ni envío de coordenadas. No reproduce posiciones exactas de OSM.
   ?urbano=0 desactiva. */
(() => {
 "use strict";
 if(new URLSearchParams(location.search).get("urbano")==="0")return;
 const R=window.__R,T=R&&R.T;if(!R||!T)return;
 // Cajas aproximadas de barrios/localidades. No se crean edificios inventados.
 const zones=[
  {route:/Gran Fondo Buenos Aires/i,b:[-34.59,-34.46,-58.53,-58.38]},
  {route:/Gran Fondo Punta del Este/i,b:[-34.98,-34.90,-54.98,-54.86]},
  {route:/Gran Fondo Villa Carlos Paz/i,b:[-31.44,-31.40,-64.52,-64.48]},
  {route:/Yerba Buena/i,b:[-26.83,-26.79,-65.34,-65.27]},
  {route:/Tandil/i,b:[-37.35,-37.30,-59.17,-59.11]}
 ];
 let group=null,world=null,route=null,chunk=null,version=-1;
 const CAP=14,step=80;
 function clear(){if(group){R.scene.remove(group);for(const m of group.children){m.geometry.dispose();m.material.dispose();if(m.dispose)m.dispose();}}group=null;}
 function create(){
  group=new T.Group();group.name="rv-mobiliario-urbano";
  const mat=(c)=>new T.MeshLambertMaterial({color:c});
  const meshes=[
   [new T.CylinderGeometry(.045,.075,1,7),mat(0x656c70)],
   [new T.BoxGeometry(1,1,1),mat(0x70777b)],
   [new T.BoxGeometry(1,1,1),mat(0xd2d2bc)],
   [new T.CylinderGeometry(.12,.14,1,7),mat(0x8e9394)]
  ];
  for(const [g,m] of meshes){const a=new T.InstancedMesh(g,m,CAP);a.count=0;a.frustumCulled=false;group.add(a);}
  R.scene.add(group);
 }
 const inside=(p,z)=>p.lat>=z.b[0]&&p.lat<=z.b[1]&&p.lon>=z.b[2]&&p.lon<=z.b[3];
 function safe(rt,x,z,half,d){
  // Comprobar los puntos de toda la ruta; se evalúa cada 80 m, nunca por frame.
  if(!rt.x||!rt.z)return false;
  const limit=(half+.65)**2;
  for(let i=0;i<rt.x.length;i+=2)if((rt.x[i]-x)**2+(rt.z[i]-z)**2<limit)return false;
  return true;
 }
 function fill(s,start,zone){
  const meshes=group.children,counts=[0,0,0,0],half=(R.roadWidth||6)/2;
  const obj=new T.Object3D();
  function add(k,x,y,z,sx,sy,sz,rot=0){
   if(counts[k]>=CAP)return;
   obj.position.set(x,y,z);obj.scale.set(sx,sy,sz);obj.rotation.set(0,rot,0);obj.updateMatrix();meshes[k].setMatrixAt(counts[k]++,obj.matrix);
  }
  const end=Math.min(route.total,start+200);
  for(let d=Math.max(0,Math.ceil((start-60)/40)*40);d<end;d+=40){
   const p=R.Me(d);if(!inside(p,zone))continue;
   const a=R.Me(Math.max(0,d-3)),b=R.Me(Math.min(route.total,d+3)),dx=b.x-a.x,dz=b.z-a.z,L=Math.hypot(dx,dz);
   if(L<.01)continue;
   const side=Math.floor(d/40)%2===0?1:-1,off=(half+2.1)*side,nx=-dz/L*side,nz=dx/L*side;
   const x=p.x-dz/L*off,z=p.z+dx/L*off;
   if(!safe(route,x,z,half,d))continue;
   const y=window.__SUELO.at(x,z);if(!Number.isFinite(y)||Math.abs(y-p.y)>2.5)continue;
   // Una farola por 40 m, alternando lados; algunos bolardos, sin bloquear el camino.
   const angle=Math.atan2(nx,nz),h=4.3;
   add(0,x,y+h/2,z,1,h,1);
   add(1,x-nx*.36,y+h,z-nz*.36,.11,.10,.8,angle);
   add(2,x-nx*.76,y+h-.055,z-nz*.76,.25,.13,.34,angle);
   if(Math.floor(d/40)%3===0){const bx=x+dx/L*2,bz=z+dz/L*2,by=window.__SUELO.at(bx,bz);if(Number.isFinite(by)&&safe(route,bx,bz,half,d))add(3,bx,by+.42,bz,1,.84,1);}
  }
  for(let i=0;i<meshes.length;i++){meshes[i].count=counts[i];meshes[i].instanceMatrix.needsUpdate=true;}
 }
 function tick(){
  const s=window.__S,w=R.world(),check=document.getElementById("chkScenery");
  const zone=s&&s.route&&!s.isDemo&&zones.find(z=>z.route.test(s.route.name||""));
  if(!zone||!w||s.loading||!window.__SUELO||!check||!check.checked||window.__NEO_ON||window.__TIERRA&&window.__TIERRA.on){clear();world=null;return;}
  if(w!==world||route!==s.route){clear();world=w;route=s.route;chunk=null;version=-1;}
  if(!group){create();chunk=null;}
  const next=Math.floor((s.d||0)/step)*step,v=window.__SUELO.version;
  if(chunk!==next||version!==v){fill(s,next,zone);chunk=next;version=v;}
 }
 setInterval(()=>{try{tick();}catch(e){console.warn("[urbano]",e);clear();}},1100);
})();
