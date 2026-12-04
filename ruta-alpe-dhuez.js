/* RutaViva / Alpe d'Huez — ambientación D211, edición 1.
   Referencias: alpedhuez.com/en/activities/summer-activities/bike/the-21-bends/
   La Garde y Huez: núcleos conocidos, arquitectura representativa, no edificios georreferenciados.
   Solo afecta al GPX de Alpe d'Huez; no cambia relieve, distancias ni física.
   ?alpe=0 permite comparar con la versión estándar. */
(() => {
  "use strict";
  const R=window.__R,T=R&&R.T;
  if(!R||!T||new URLSearchParams(location.search).get("alpe")==="0")return;
  const isAlpe=s=>s&&s.route&&!s.isDemo&&/^alpe\s+d['’\s]?huez$/i.test(String(s.route.name||"").trim());
  const CELL=24,STEP=90;
  let route=null,world=null,group=null,mesh={},textures=[],grid=null,chunk=null,ver=-1,quality="",stats={};
  const rnd=seed=>{let n=seed>>>0;return()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;}};
  const key=(i,j)=>i+","+j;
  function buildIndex(rt){
    const map=new Map();
    for(let i=0;i<rt.x.length-1;i++){
      const a=rt.x[i],b=rt.z[i],c=rt.x[i+1],d=rt.z[i+1];
      for(let x=Math.floor(Math.min(a,c)/CELL);x<=Math.floor(Math.max(a,c)/CELL);x++)
        for(let z=Math.floor(Math.min(b,d)/CELL);z<=Math.floor(Math.max(b,d)/CELL);z++){
          const k=key(x,z);if(!map.has(k))map.set(k,[]);map.get(k).push([a,b,c,d]);
        }
    }return map;
  }
  function roadClear(x,z,radius){
    const cx=Math.floor(x/CELL),cz=Math.floor(z/CELL),n=Math.ceil(radius/CELL)+1,limit=radius*radius;
    for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++){
      for(const [a,b,c,d] of grid.get(key(cx+i,cz+j))||[]){
        const u=c-a,v=d-b,l=u*u+v*v||1,t=Math.max(0,Math.min(1,((x-a)*u+(z-b)*v)/l));
        if((x-a-t*u)**2+(z-b-t*v)**2<limit)return false;
      }
    }return true;
  }
  function texture(kind){
    const cv=document.createElement("canvas");cv.width=512;cv.height=256;
    const c=cv.getContext("2d"),r=rnd(kind==="stone"?804:541);
    c.fillStyle=kind==="stone"?"#6c685f":kind==="roof"?"#555c60":"#c6baa3";c.fillRect(0,0,512,256);
    if(kind==="stone"){
      for(let y=0;y<256;y+=22){for(let x=-(y%44?30:0);x<512;){
        const w=24+Math.floor(r()*42),g=110+Math.floor(r()*55);
        c.fillStyle="rgb("+g+","+(g-5)+","+(g-12)+")";
        c.fillRect(x+1,y+1,w-2,20);c.fillStyle="#ffffff19";c.fillRect(x+3,y+2,w-6,2);
        c.fillStyle="#25211c35";c.fillRect(x+2,y+19,w-4,2);x+=w;
      }}
    }else if(kind==="roof"){
      for(let y=0;y<256;y+=16){c.fillStyle="#22282d55";c.fillRect(0,y,512,2);
        for(let x=(y%32?12:0);x<512;x+=24){c.fillStyle="#c6d0d018";c.fillRect(x,y+2,1,14);}}
    }else{
      // Revestimiento mineral abajo, madera y ventanas con postigos arriba.
      c.fillStyle="#8d8270";c.fillRect(0,176,512,80);
      for(let y=176;y<256;y+=14){c.strokeStyle="#aaa090";c.beginPath();c.moveTo(0,y);c.lineTo(512,y);c.stroke();}
      c.fillStyle="#685342";c.fillRect(0,0,512,17);
      for(let x=12;x<512;x+=20){c.fillStyle="#7b624a28";c.fillRect(x,0,2,176);}
      for(const y of [44,119])for(const x of [66,220,374]){
        c.fillStyle="#5a4532";c.fillRect(x-17,y-3,88,53);
        c.fillStyle="#ac977b";c.fillRect(x,y,54,47);
        c.fillStyle="#33434b";c.fillRect(x+4,y+4,46,39);
        c.fillStyle="#bcb3a0";c.fillRect(x+26,y+4,3,39);c.fillRect(x+4,y+22,46,3);
        c.fillStyle="#3d3024";c.fillRect(x-17,y,14,47);c.fillRect(x+57,y,14,47);
        c.fillStyle="#55402c";c.fillRect(x-4,y+47,62,4);
      }
    }
    for(let i=0;i<12000;i++){c.fillStyle=r()<.5?"#fff0df0c":"#100c080b";c.fillRect(r()*512,r()*256,1+r()*2,1);}
    const t=new T.CanvasTexture(cv);t.colorSpace=T.SRGB;textures.push(t);return t;
  }
  // Lonas publicitarias de salida: dos diseños propios, texturas compartidas.
  function sponsorTexture(medical){
    const cv=document.createElement("canvas");cv.width=1024;cv.height=384;
    const c=cv.getContext("2d");
    c.fillStyle=medical?"#f3f7f7":"#102234";c.fillRect(0,0,1024,384);
    c.fillStyle=medical?"#087e88":"#ff6a2b";c.fillRect(0,0,1024,14);c.fillRect(0,365,1024,19);
    c.save();c.translate(150,190);c.strokeStyle=medical?"#087e88":"#ff823d";c.lineWidth=12;c.lineCap="round";c.lineJoin="round";
    if(medical){
      // Perfil nasal estilizado y flujo aéreo; no es un logo institucional.
      c.beginPath();c.moveTo(-23,-112);c.bezierCurveTo(12,-92,13,-47,38,-15);
      c.lineTo(62,15);c.quadraticCurveTo(70,28,46,36);c.lineTo(25,39);
      c.quadraticCurveTo(17,53,-2,55);c.quadraticCurveTo(-14,78,8,99);c.stroke();
      c.lineWidth=7;for(let k=0;k<3;k++){c.beginPath();c.moveTo(-93,16+k*20);c.bezierCurveTo(-65,2+k*20,-50,32+k*20,-21,19+k*20);c.stroke();}
    }else{
      c.beginPath();c.moveTo(-105,65);c.lineTo(-35,-60);c.lineTo(8,5);c.lineTo(55,-80);c.lineTo(105,65);c.stroke();
      c.beginPath();c.moveTo(-85,95);c.quadraticCurveTo(-10,32,78,95);c.stroke();
    }c.restore();
    c.fillStyle=medical?"#143747":"#ffffff";c.textBaseline="middle";
    c.font=medical?"bold 64px Arial":"bold 112px Arial";c.fillText(medical?"Aragón Sebastián":"RutaViva",280,medical?111:142,700);
    c.font=medical?"bold 46px Arial":"bold 35px Arial";c.fillStyle=medical?"#087e88":"#ff9a60";c.fillText(medical?"OTORRINOLARINGOLOGÍA":"TU RUTA REAL, EN EL RODILLO",284,medical?197:249,692);
    if(medical){c.fillStyle="#335665";c.font="38px Arial";c.fillText("Rinología",284,271,680);}
    // Pequeñas arrugas de la lona, sin afectar la legibilidad.
    for(let i=0;i<12;i++){c.fillStyle=i%2?"#ffffff0b":"#00000009";c.fillRect(20+i*88,20,2,339);}
    const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGB;
    try{tex.anisotropy=Math.min(8,R.renderer.capabilities.getMaxAnisotropy());}catch{}
    textures.push(tex);return tex;
  }
  function rockGeo(){
    const g=new T.SphereGeometry(1,7,5),p=g.attributes.position,r=rnd(121),seen=new Map();
    for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=[x,y,z].map(v=>v.toFixed(4)).join(",");
      if(!seen.has(k))seen.set(k,.65+r()*.55);
      const f=seen.get(k);p.setXYZ(i,x*f,y*f,z*f);
    }g.computeVertexNormals();return g;
  }
  function create(){
    group=new T.Group();group.name="rv-alpe-dhuez";
    const mat=(o)=>new T.MeshLambertMaterial(o);
    const stone=texture("stone"),facade=texture("house"),roof=texture("roof");
    function add(name,geo,material,cap){
      const m=new T.InstancedMesh(geo,material,cap);m.count=0;m.frustumCulled=false;m.receiveShadow=true;
      mesh[name]={m,cap,n:0};group.add(m);
    }
    add("wall",new T.BoxGeometry(1,1,1),mat({color:0xffffff,map:stone}),120);
    add("cap",new T.BoxGeometry(1,1,1),mat({color:0x9c978b}),120);
    add("rock",rockGeo(),mat({color:0xffffff,flatShading:true}),100);
    add("house",new T.BoxGeometry(1,1,1),mat({color:0xffffff,map:facade}),12);
    // Gable infill closes the triangular wall under the two roof panels.
    const gable=new T.BufferGeometry();
    gable.setAttribute("position",new T.BufferAttribute(new Float32Array([
      -.5,0,-.5,.5,0,-.5,0,1,-.5,
      .5,0,.5,-.5,0,.5,0,1,.5,
      -.5,0,-.5,0,1,-.5,0,1,.5, -.5,0,-.5,0,1,.5,-.5,0,.5,
      .5,0,.5,0,1,.5,0,1,-.5, .5,0,.5,0,1,-.5,.5,0,-.5
    ]),3));gable.computeVertexNormals();
    add("gable",gable,mat({color:0x84705d,side:2}),12);
    add("roof",new T.BoxGeometry(1,1,1),mat({color:0xffffff,map:roof}),24);
    add("chimney",new T.BoxGeometry(1,1,1),mat({color:0x8f8071}),12);
    // Paneles de 2,8 m con bastidor metálico y dos patas. Dos texturas para todas las vallas.
    add("sponsorRV",new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:sponsorTexture(false),side:2}),24);
    add("sponsorORL",new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:sponsorTexture(true),side:2}),24);
    add("sponsorRail",new T.BoxGeometry(1,1,1),mat({color:0x8b9296}),96);
    add("sponsorFoot",new T.BoxGeometry(1,1,1),mat({color:0x6d767c}),48);
    R.scene.add(group);
  }
  function clear(){
    if(group){R.scene.remove(group);for(const m of group.children){m.geometry.dispose();m.material.dispose();if(m.dispose)m.dispose();}}
    for(const t of textures)t.dispose();textures=[];mesh={};group=null;stats={};
  }
  const villages=[{lat:45.068865,lon:6.048316,r:240},{lat:45.08166,lon:6.05748,r:330},{lat:45.0910,lon:6.0685,r:480}];
  const urban=p=>villages.some(v=>Math.hypot((p.lat-v.lat)*111195,(p.lon-v.lon)*78600)<v.r);
  function fill(start,low){
    const o=new T.Object3D(),col=new T.Color(),soil=window.__SUELO,half=R.roadWidth/2;
    const placed=[];
    for(const item of Object.values(mesh))item.n=0;
    function put(name,x,y,z,w,h,l,angle=0,tilt=0,tint){
      const item=mesh[name];if(item.n>=item.cap||![x,y,z,w,h,l,angle,tilt].every(Number.isFinite)||Math.min(w,h,l)<=0)return;
      o.position.set(x,y,z);o.rotation.set(0,angle,tilt,"YXZ");o.scale.set(w,h,l);o.updateMatrix();
      item.m.setMatrixAt(item.n,o.matrix);
      if(tint){col.setRGB(...tint);item.m.setColorAt(item.n,col);}
      item.n++;
    }
    function point(d){return R.Me(Math.max(0,Math.min(route.total,d)));}
    function frame(d){const p=point(d),a=point(d-2),b=point(d+2),dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz);
      return l>.01?{p,ux:dx/l,uz:dz/l,nx:-dz/l,nz:dx/l,angle:Math.atan2(dx,dz)}:null;}
    const begin=Math.max(0,start-90),end=Math.min(route.total,start+(low?240:420));
    // Zona de partida: vallas laterales como en una prueba ciclista; fuera de la calzada.
    if(begin<115){
      for(let d=6;d<=110;d+=5.5){
        if(d<begin||d>end)continue;
        const f=frame(d);if(!f)continue;
        const {p,ux,uz,nx,nz,angle}=f;
        for(const side of [-1,1]){
          const off=half+.80,x=p.x+nx*off*side,z=p.z+nz*off*side;
          const y=soil.at(x,z),a=soil.at(x-ux*1.45,z-uz*1.45),b=soil.at(x+ux*1.45,z+uz*1.45);
          if(![y,a,b].every(Number.isFinite)||Math.abs(a-b)>.7||Math.abs(y-p.y)>1.1)continue;
          if(![-1.45,0,1.45].every(k=>roadClear(x+ux*k,z+uz*k,half+.30)))continue;
          const base=Math.max(y,a,b),medical=(Math.round((d-6)/5.5)+(side===1?1:0))%2===1;
          // PlaneGeometry local X runs along the road, front normal faces the rider.
          const yaw=angle+side*Math.PI/2;
          put(medical?"sponsorORL":"sponsorRV",x,base+.60,z,2.70,.86,1,yaw);
          for(const h of [.14,1.06])put("sponsorRail",x,base+h,z,.065,.055,2.84,angle);
          for(const k of [-1,1]){
            const px=x+ux*k*1.39,pz=z+uz*k*1.39,ground=k<0?a:b;
            put("sponsorRail",px,(ground+base+1.09)/2,pz,.065,base+1.09-ground,.065,angle);
            put("sponsorFoot",px,ground+.04,pz,.48,.08,.22,angle);
          }
        }
      }
    }
    // Parapetos bajos solo en bordes con caída; muros de contención donde la ladera sube.
    for(let d=Math.ceil(begin/5)*5;d<end;d+=5){
      const f=frame(d);if(!f||d<450||urban(f.p))continue;
      const {p,ux,uz,nx,nz,angle}=f,r=rnd(Math.round(d)*11+42);
      for(const side of [-1,1]){
        const off=half+1.05,x=p.x+nx*off*side,z=p.z+nz*off*side;
        const farX=p.x+nx*(off+3.0)*side,farZ=p.z+nz*(off+3.0)*side;
        const y=soil.at(x,z),far=soil.at(farX,farZ);
        if(!Number.isFinite(y)||!Number.isFinite(far)||Math.abs(y-p.y)>1.2||!roadClear(x,z,half+.75)||!roadClear(x+ux*2.4,z+uz*2.4,half+.55)||!roadClear(x-ux*2.4,z-uz*2.4,half+.55))continue;
        const slope=far-y;
        if(slope<-.70&&d%70<35){
          // Tramos discontinuos, no barrera universal. Cuerpo de piedra y coronamiento.
          const base=Math.min(y,p.y-.08),h=p.y+.65-base;
          put("wall",x,base+h/2,z,.48,h,4.8,angle);
          put("cap",x,base+h+.07,z,.59,.14,4.8,angle);
        }else if(slope>1.25&&d%95<45){
          const h=Math.min(2.5,Math.max(.65,slope*.60));
          put("wall",x,y+h/2-.15,z,.63,h,4.8,angle);
          put("cap",x,y+h-.10,z,.72,.12,4.8,angle);
        }
        if(!low&&d%15===0&&Math.abs(slope)>1.05&&r()<.60&&roadClear(farX,farZ,half+2.4)){
          const size=.45+r()*1.05,g=soil.at(farX,farZ);
          put("rock",farX,g+.2*size,farZ,size,size*(.65+r()*.7),size*(.7+r()*.8),r()*6.28,0,[.64+r()*.17,.60+r()*.12,.55+r()*.12]);
        }
      }
    }
    // Arquitectura alpina representativa solamente cerca de localidades existentes.
    for(let d=Math.ceil(begin/55)*55;d<end;d+=55){
      const f=frame(d);if(!f||!urban(f.p)||mesh.house.n>=(low?4:10))continue;
      const {p,ux,uz,nx,nz,angle}=f,r=rnd(Math.round(d)*71+301),side=r()<.5?-1:1;
      const w=6+r()*2,l=7+r()*3,h=4.3+r()*1.8,off=half+8+w/2;
      const x=p.x+nx*side*off,z=p.z+nz*side*off,y=soil.at(x,z);
      const radius=Math.hypot(w,l)/2;
      if(!Number.isFinite(y)||Math.abs(y-p.y)>5||!roadClear(x,z,half+radius+1.3)||placed.some(v=>Math.hypot(v.x-x,v.z-z)<v.radius+radius+2))continue;
      const heights=[];for(const a of [-1,1])for(const b of [-1,1])heights.push(soil.at(x+nx*a*w/2+ux*b*l/2,z+nz*a*w/2+uz*b*l/2));
      if(!heights.every(Number.isFinite)||Math.max(...heights)-Math.min(...heights)>2.8)continue;
      const floor=Math.min(y,...heights)-.15,top=Math.max(y,...heights)+h,bh=top-floor;
      put("house",x,floor+bh/2,z,w,bh,l,angle);
      const run=w/4+.28,rise=run*.55,roofLen=Math.hypot(w/2+.56,(w/2+.56)*.55);
      put("gable",x,top,z,w,w*.275,l,angle);
      for(const k of [-1,1])put("roof",x+nx*k*run,top+rise,z+nz*k*run,roofLen,.23,l+.65,angle,k*Math.atan(.55));
      put("chimney",x+ux*l*.23,top+rise*2+.35,z+uz*l*.23,.65,1.1,.65,angle);
      placed.push({x,z,radius});
    }
    stats={};for(const [name,item] of Object.entries(mesh)){item.m.count=item.n;item.m.instanceMatrix.needsUpdate=true;if(item.m.instanceColor)item.m.instanceColor.needsUpdate=true;stats[name]=item.n;}
  }
  function tick(){
    const s=window.__S,w=R.world(),check=document.getElementById("chkScenery");
    if(!isAlpe(s)||!w||s.loading||!check||!check.checked||!window.__SUELO||window.__NEO_ON){if(group)clear();route=null;world=null;return;}
    if(route!==s.route||world!==w){clear();route=s.route;world=w;grid=buildIndex(route);chunk=null;ver=-1;}
    if(!group){create();chunk=null;}
    const next=Math.floor((s.d||0)/STEP)*STEP,v=window.__SUELO.version,q=(window.rvPerf||{}).calidad||"media";
    if(next!==chunk||v!==ver||q!==quality){fill(next,q==="baja");chunk=next;ver=v;quality=q;}
  }
  setInterval(()=>{try{tick();}catch(e){console.warn("[Alpe d'Huez]",e);clear();}},1100);
  window.__RV_ALPE={get active(){return !!group;},get instances(){return {...stats};}};
})();
