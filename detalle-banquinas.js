/* RutaViva — detalle de banquinas en una ventana móvil de 200 m.
   Instancias de pasto y piedras sobre la altura visible; no modifica la ruta ni la física.
   ?banquina=0 permite comparar/desactivar. */
(() => {
  "use strict";
  if(new URLSearchParams(location.search).get("banquina")==="0")return;
  const R=window.__R,T=R&&R.T;
  if(!R||!T)return;
  let world=null,rt=null,group=null,grass=null,stones=null,grid=null,chunk=null,version=-1,previousQuality="";
  const CELL=12,CAP=1000,STEP=48;
  const key=(x,z)=>Math.floor(x/CELL)+","+Math.floor(z/CELL);
  function random(seed){let n=(seed>>>0)||1;return()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};}
  function bladeGeometry(){
    const p=[],r=random(4812);
    for(let i=0;i<7;i++){
      const a=r()*Math.PI*2,h=.55+r()*.45,w=.045+r()*.035;
      const dx=Math.cos(a),dz=Math.sin(a),sx=-dz*w,sz=dx*w;
      const x=dx*.13,z=dz*.13,mx=x+dx*.08,mz=z+dz*.08,tx=x+dx*.23,tz=z+dz*.23;
      const A=[x+sx,0,z+sz],B=[x-sx,0,z-sz],C=[mx+sx*.58,h*.62,mz+sz*.58],D=[mx-sx*.58,h*.62,mz-sz*.58],E=[tx,h,tz];
      p.push(...A,...B,...C,...B,...D,...C,...C,...D,...E);
    }
    const g=new T.BufferGeometry();g.setAttribute("position",new T.BufferAttribute(new Float32Array(p),3));g.computeVertexNormals();return g;
  }
  function create(){
    const material=(opts)=>new T.MeshLambertMaterial(opts);
    grass=new T.InstancedMesh(bladeGeometry(),material({color:0xffffff,side:2}),CAP);
    const rock=new T.SphereGeometry(1,7,5);
    const a=rock.attributes.position,r=random(881);
    // Variar el contorno sin abrir costuras de vértices duplicados.
    const cache=new Map();
    for(let i=0;i<a.count;i++){const x=a.getX(i),y=a.getY(i),z=a.getZ(i),k=[x,y,z].map(n=>n.toFixed(4)).join(",");if(!cache.has(k))cache.set(k,.78+r()*.35);const f=cache.get(k);a.setXYZ(i,x*f,y*f,z*f);}
    rock.computeVertexNormals();
    stones=new T.InstancedMesh(rock,material({color:0xffffff}),CAP);
    group=new T.Group();group.name="rv-banquina-detalle";group.add(grass,stones);
    for(const m of [grass,stones]){m.count=0;m.frustumCulled=false;m.receiveShadow=true;}
    R.scene.add(group);
  }
  function clear(){if(group){R.scene.remove(group);for(const m of [grass,stones]){m.geometry.dispose();m.material.dispose();if(m.dispose)m.dispose();}}group=null;grass=null;stones=null;}
  function index(route){
    const g=new Map();
    if(!route.x||!route.z)return g;
    for(let i=0;i<Math.min(route.x.length,route.z.length);i++){
      const x=route.x[i],z=route.z[i],k=key(x,z);let a=g.get(k);if(!a)g.set(k,a=[]);a.push(i);
    }return g;
  }
  function clearOfRoad(x,z,half){
    if(!grid||!grid.size)return true;
    const cx=Math.floor(x/CELL),cz=Math.floor(z/CELL),limit=(half+.36)**2;
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      const a=grid.get((cx+i)+","+(cz+j));if(!a)continue;
      for(const k of a)if((rt.x[k]-x)**2+(rt.z[k]-z)**2<limit)return false;
    }return true;
  }
  function fill(s,start,low){
    let ng=0,ns=0;
    const m=new T.Matrix4(),pos=new T.Vector3(),q=new T.Quaternion(),sc=new T.Vector3(),up=new T.Vector3(0,1,0),c=new T.Color();
    const half=(R.roadWidth||6)/2,soil=window.__SUELO,trail=!!(window.__TIERRA&&window.__TIERRA.on);
    const first=Math.max(0,start-50),end=Math.min(rt.total,start+180);
    for(let d=Math.ceil(first/2)*2;d<end;d+=low?4:2){
      const a=R.Me(Math.max(0,d-2)),b=R.Me(Math.min(rt.total,d+2)),p=R.Me(d);
      const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);if(len<.01)continue;
      const r=random(Math.round(d*100)+1987);
      for(const side of [-1,1])for(let j=0;j<(low?1:3);j++){
        const along=(r()-.5)*1.8,off=(half+.65+r()*5.2)*side;
        const x=p.x+dx/len*along-dz/len*off,z=p.z+dz/len*along+dx/len*off;
        if(!clearOfRoad(x,z,half))continue;
        const y=soil.at(x,z);if(!Number.isFinite(y))continue;
        const rock=r()<(trail?.31:.16);
        if(rock&&ns<CAP){
          const size=.04+r()*.17;
          pos.set(x,y+size*.23,z);q.setFromAxisAngle(up,r()*Math.PI*2);sc.set(size,size*(.30+r()*.35),size*(.65+r()*.5));
          m.compose(pos,q,sc);stones.setMatrixAt(ns,m);c.setHSL(.075+r()*.05,.10+r()*.12,.28+r()*.28);stones.setColorAt(ns++,c);
        }else if(ng<CAP){
          const size=.14+r()*.40;
          pos.set(x,y-.025,z);q.setFromAxisAngle(up,r()*Math.PI*2);sc.set(size*(.7+r()*.5),size,size);
          m.compose(pos,q,sc);grass.setMatrixAt(ng,m);
          const dry=r()<.25;c.setHSL(dry?.11+r()*.07:.20+r()*.08,.27+r()*.27,.24+r()*.20);grass.setColorAt(ng++,c);
        }
      }
    }
    for(const [m,n] of [[grass,ng],[stones,ns]]){m.count=n;m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;}
  }
  function tick(){
    const s=window.__S,w=R.world(),enabled=document.getElementById("chkScenery");
    if(!s||!s.route||s.loading||!w||!enabled||!enabled.checked||!window.__SUELO||window.__NEO_ON){clear();world=null;return;}
    if(w!==world||rt!==s.route){clear();world=w;rt=s.route;grid=index(rt);chunk=null;version=-1;}
    if(!group){create();chunk=null;}
    const n=Math.floor((s.d||0)/STEP)*STEP,v=window.__SUELO.version,quality=(window.rvPerf||{}).calidad||"media";
    if(n!==chunk||v!==version||quality!==previousQuality){fill(s,n,quality==="baja");chunk=n;version=v;previousQuality=quality;}
  }
  const run=()=>{try{tick();}catch(e){console.warn("[banquina]",e);clear();}};
  setInterval(run,850);
  addEventListener("rv-suelo",()=>{version=-1;});
})();
