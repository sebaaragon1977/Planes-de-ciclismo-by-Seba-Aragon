/* RutaViva / Alpe d'Huez — ambientación D211, edición 4: detalles de montaña, arquitectura y carretera.
   Referencias: alpedhuez.com/en/activities/summer-activities/bike/the-21-bends/
   La Garde y Huez: núcleos conocidos, arquitectura representativa, no edificios georreferenciados.
   Módulo compartido con la vertiente oeste del Tourmalet (ruta-tourmalet.js); no cambia relieve, distancias ni física.
   ?alpe=0 permite comparar con la versión estándar. */
(() => {
  "use strict";
  const R=window.__R,T=R&&R.T;
  if(!R||!T)return;
  const allowAlpe=new URLSearchParams(location.search).get("alpe")!=="0";
  const pyr=window.__RV_TOURMALET;
  let tour=false,plan=null;
  const isAlpe=s=>allowAlpe&&s&&s.route&&!s.isDemo&&/^alpe\s+d['’\s]?huez$/i.test(String(s.route.name||"").trim());
  const CELL=24,STEP=90;
  let route=null,world=null,group=null,mesh={},textures=[],grid=null,chunk=null,ver=-1,quality="",adsState=null,archPos=null,stats={};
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
      // Mampostería irregular: juntas profundas, piedra natural y variación mineral.
      c.fillStyle="#514d45";c.fillRect(0,0,512,256);
      for(let y=-8,row=0;y<256;y+=27,row++)for(let x=-(row%2?22:0);x<512;){
        const w=28+r()*51,h=22+r()*3,g=115+r()*49,pts=[[x+3,y+5+r()*3],[x+w*.34,y+1+r()*3],[x+w-4,y+4+r()*3],[x+w-2,y+h-4],[x+w*.70,y+h],[x+4,y+h-1]];
        c.beginPath();pts.forEach(([u,v],i)=>i?c.lineTo(u,v):c.moveTo(u,v));c.closePath();
        const grad=c.createLinearGradient(x,y,x+w,y+h);grad.addColorStop(0,"rgb("+Math.round(g+20)+","+Math.round(g+16)+","+Math.round(g+8)+")");grad.addColorStop(1,"rgb("+Math.round(g-15)+","+Math.round(g-19)+","+Math.round(g-27)+")");c.fillStyle=grad;c.fill();
        c.save();c.clip();for(let k=0;k<42;k++){c.fillStyle=r()<.5?"#e5dfd023":"#27251e24";c.fillRect(x+r()*w,y+r()*h,.8+r()*2.3,.7+r()*1.7);}c.restore();
        c.strokeStyle="#25241f45";c.lineWidth=1.1;c.stroke();x+=w;
      }
    }else if(kind==="rock"){
      // Roca alpina gris, vetas minerales y pequeñas áreas de líquenes.
      c.fillStyle="#85817a";c.fillRect(0,0,512,256);
      for(let i=0;i<110;i++){const x=r()*512,y=r()*256,sz=8+r()*57,gr=c.createRadialGradient(x,y,0,x,y,sz);gr.addColorStop(0,i%4===0?"#b4ae9a88":"#45474255");gr.addColorStop(1,"#77766d00");c.fillStyle=gr;c.fillRect(x-sz,y-sz,sz*2,sz*2);}
      for(let i=0;i<36;i++){const y=r()*256,x=r()*512;c.strokeStyle=i%3===0?"#bcb5a177":"#4a4a4260";c.lineWidth=.5+r()*2;c.beginPath();c.moveTo(x,y);c.lineTo(x+26+r()*60,y-3-r()*18);c.lineTo(x+100+r()*40,y-18-r()*13);c.stroke();}
      for(let i=0;i<220;i++){const x=r()*512,y=r()*256,sz=.5+r()*3;c.fillStyle=i%3===0?"#a1a17a65":"#484c3860";c.beginPath();c.ellipse(x,y,sz,sz*.6,r()*Math.PI,0,Math.PI*2);c.fill();}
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
  // Cartelería decorativa: nombres tipográficos, sin afirmar patrocinio oficial.
  const brandNames=["sponsorRV","sponsorORL","sponsorSpecialized","sponsorQuickPro","sponsorGiant"];
  function graphic(w,h,draw){
    const cv=document.createElement("canvas");cv.width=w;cv.height=h;const ctx=cv.getContext("2d");draw(ctx,w,h);
    const t=new T.CanvasTexture(cv);t.colorSpace=T.SRGB;try{t.anisotropy=Math.min(8,R.renderer.capabilities.getMaxAnisotropy());}catch{}textures.push(t);return t;
  }
  function brandTexture(name){
    const palette={Specialized:["#b41d2b","#fff6f2"],"Quick Pro":["#15232c","#e6f4b0"],Giant:["#17468a","#f5f8ff"]};
    return graphic(1024,384,(c,w,h)=>{
      const [base,fg]=palette[name];c.fillStyle=base;c.fillRect(0,0,w,h);
      c.fillStyle="#ffffff15";c.beginPath();c.moveTo(0,h);c.lineTo(w*.58,0);c.lineTo(w*.79,0);c.lineTo(w*.21,h);c.fill();
      c.fillStyle=fg;c.fillRect(0,0,w,12);c.fillRect(0,h-12,w,12);
      c.textAlign="center";c.textBaseline="middle";c.font="italic 900 "+(name==="Specialized"?118:154)+"px Arial, sans-serif";
      c.fillText(name.toUpperCase(),w/2,h/2,934);
      for(let i=0;i<13;i++){c.fillStyle=i%2?"#ffffff09":"#0000000a";c.fillRect(28+i*79,18,2,h-36);}
    });
  }
  function flagTexture(country){
    return graphic(768,480,(c,w,h)=>{
      if(country==="FR"){
        for(const [i,col] of ["#183b74","#fffdf6","#cf3040"].entries()){
          c.fillStyle=col;c.fillRect(i*w/3,0,w/3,h);
        }
      }else if(country==="AR"){
        c.fillStyle="#75bce8";c.fillRect(0,0,w,h);c.fillStyle="#f6f6ef";c.fillRect(0,h/3,w,h/3);
        c.save();c.translate(w/2,h/2);c.fillStyle="#dca72e";
        for(let k=0;k<32;k++){c.save();c.rotate(k*Math.PI/16);c.beginPath();c.moveTo(-3,-25);c.lineTo(0,-49);c.lineTo(3,-25);c.fill();c.restore();}
        c.beginPath();c.arc(0,0,27,0,Math.PI*2);c.fill();c.strokeStyle="#95651f";c.lineWidth=1.5;c.stroke();c.restore();
      }else{
        c.fillStyle="#b51828";c.fillRect(0,0,w,h);c.fillStyle="#f4c33c";c.fillRect(0,h/4,w,h/2);
        // Escudo gráfico simplificado en la posición de la enseña española.
        c.save();c.translate(w*.30,h*.50);c.fillStyle="#9e2836";c.fillRect(-16,-34,32,8);
        c.fillStyle="#f8e1a1";c.strokeStyle="#8b3428";c.lineWidth=3;c.beginPath();c.moveTo(-17,-24);c.lineTo(17,-24);c.lineTo(17,12);c.quadraticCurveTo(15,27,0,32);c.quadraticCurveTo(-15,27,-17,12);c.closePath();c.fill();c.stroke();
        c.fillStyle="#b72030";c.fillRect(-13,-20,12,16);c.fillRect(1,-3,12,15);c.fillStyle="#bd8a26";c.fillRect(2,-19,10,13);c.fillRect(-12,-2,10,14);c.restore();
      }
    });
  }
  function clothGeo(){
    const p=[],uv=[],ix=[],nx=12,ny=5;
    for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){const u=i/nx,v=j/ny;p.push(u-.5,v-.5,.10*u*Math.sin(u*Math.PI*2.6+v*1.5));uv.push(u,v);}
    for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const a=j*(nx+1)+i,b=a+1,d=a+nx+1;ix.push(a,b,d,b,d+1,d);}
    const g=new T.BufferGeometry();g.setAttribute("position",new T.BufferAttribute(new Float32Array(p),3));g.setAttribute("uv",new T.BufferAttribute(new Float32Array(uv),2));g.setIndex(ix);g.computeVertexNormals();return g;
  }
  function wayfindingTexture(){
    return graphic(768,416,(c,w,h)=>{
      c.fillStyle="#18382d";c.fillRect(0,0,w,h);c.strokeStyle="#e6e0c7";c.lineWidth=12;c.strokeRect(12,12,w-24,h-24);
      c.strokeStyle="#e6e0c7";c.lineWidth=8;c.lineJoin="round";c.beginPath();c.moveTo(260,114);c.lineTo(318,44);c.lineTo(360,95);c.lineTo(410,38);c.lineTo(487,114);c.stroke();
      c.fillStyle="#f5f2e2";c.textAlign="center";c.font="bold 76px Arial";c.fillText("ALPE D'HUEZ",w/2,218,690);
      c.font="bold 47px Arial";c.fillText("21 VIRAGES",w/2,292);
      c.font="30px Arial";c.fillText("D211  ·  ROUTE ALPINE",w/2,356);
    });
  }
  function paintTexture(words){
    return graphic(1024,1024,(c,w,h)=>{
      c.clearRect(0,0,w,h);c.textAlign="center";c.textBaseline="middle";
      c.fillStyle="#f3f0df";c.font="900 171px Arial, sans-serif";
      words.forEach((word,i)=>c.fillText(word,w/2,195+i*305,950));
      // Imperfecciones del esténcil: deja ver el árido del pavimento.
      c.globalCompositeOperation="destination-out";const r=rnd(1824);
      for(let i=0;i<11000;i++){c.fillStyle="rgba(0,0,0,"+(.12+r()*.55)+")";c.fillRect(r()*w,r()*h,.6+r()*3,1+r()*4);}
      c.globalCompositeOperation="source-over";
    });
  }
  function addRoadPaint(start=30,words=["LAS MALVINAS","SON","ARGENTINAS"]){
    // Tres líneas sobre una cinta triangulada siguiendo la rasante real (malla de ruta: ele + .25).
    if(route.total<75)return;
    const length=15,width=Math.min(R.roadWidth*.82,4.9),p=[],uv=[],ix=[],n=30;
    for(let i=0;i<=n;i++){
      const d=start+length*i/n,f=R.Me(d),a=R.Me(Math.max(0,d-2)),b=R.Me(Math.min(route.total,d+2));
      const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz)||1,nx=-dz/len,nz=dx/len;
      for(const side of [-1,1]){p.push(f.x+nx*width*.5*side,f.y+.268,f.z+nz*width*.5*side);uv.push((side+1)/2,i/n);}
      if(i<n){const k=i*2;ix.push(k,k+2,k+1,k+1,k+2,k+3);}
    }
    const g=new T.BufferGeometry();g.setAttribute("position",new T.BufferAttribute(new Float32Array(p),3));g.setAttribute("uv",new T.BufferAttribute(new Float32Array(uv),2));g.setIndex(ix);g.computeVertexNormals();
    const material=new T.MeshLambertMaterial({map:paintTexture(words),transparent:true,alphaTest:.18,depthWrite:false,side:2,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
    // Mismo ajuste de profundidad que la carretera PBR, para no perder la pintura a distancia.
    material.onBeforeCompile=sh=>{sh.vertexShader=sh.vertexShader.replace("#include <project_vertex>",`#include <project_vertex>
      {float dist=length(mvPosition.xyz);float pull=clamp((dist-15.0)*0.03,0.0,4.0)+0.014;
       gl_Position=projectionMatrix*vec4(mvPosition.xyz*(1.0-pull/max(dist,0.001)),1.0);}`);};
    material.customProgramCacheKey=()=>"rv-alpe-paint-pull-v4";
    material.polygonOffsetFactor=-5;material.polygonOffsetUnits=-10;
    const decal=new T.Mesh(g,material);decal.name=tour?"rv-tourmalet-paint":"rv-alpe-road-paint";decal.renderOrder=2;decal.receiveShadow=true;group.add(decal);
  }
  function rockGeo(){
    const g=new T.SphereGeometry(1,12,8),p=g.attributes.position,r=rnd(121),seen=new Map();
    for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=[x,y,z].map(v=>v.toFixed(4)).join(",");
      if(!seen.has(k))seen.set(k,.79+r()*.32);
      const f=seen.get(k);p.setXYZ(i,x*f,y*f,z*f);
    }g.computeVertexNormals();return g;
  }
  function create(){
    group=new T.Group();group.name=tour?"rv-tourmalet":"rv-alpe-dhuez";
    const mat=(o)=>new T.MeshLambertMaterial(o);
    // PBR del motor de RutaViva: relieve fino y reflexión difusa controlada, con respaldo Lambert.
    const stone=texture("stone"),facade=texture("house"),roof=texture("roof"),rock=texture("rock");
    for(const t of [stone,facade,roof,rock])try{t.anisotropy=Math.min(8,R.renderer.capabilities.getMaxAnisotropy());}catch{}
    function surface(map,roughness,bumpScale,color=0xffffff){
      const opts={color,map,roughness,metalness:0,bumpMap:map,bumpScale,envMapIntensity:.38};
      return R.fx&&R.fx.std?R.fx.std(opts):mat({color,map});
    }
    function add(name,geo,material,cap){
      const m=new T.InstancedMesh(geo,material,cap);m.name=name;m.count=0;m.frustumCulled=false;m.receiveShadow=true;
      mesh[name]={m,cap,n:0};group.add(m);
    }
    add("wall",new T.BoxGeometry(1,1,1),surface(stone,.94,.065),120);
    add("cap",new T.BoxGeometry(1,1,1),mat({color:0x9c978b}),120);
    add("rock",rockGeo(),surface(rock,.96,.09),100);
    add("house",new T.BoxGeometry(1,1,1),surface(facade,.86,.035),12);
    // Gable infill closes the triangular wall under the two roof panels.
    const gable=new T.BufferGeometry();
    gable.setAttribute("position",new T.BufferAttribute(new Float32Array([
      -.5,0,-.5,.5,0,-.5,0,1,-.5,
      .5,0,.5,-.5,0,.5,0,1,.5,
      -.5,0,-.5,0,1,-.5,0,1,.5, -.5,0,-.5,0,1,.5,-.5,0,.5,
      .5,0,.5,0,1,.5,0,1,-.5, .5,0,.5,0,1,-.5,.5,0,-.5
    ]),3));gable.computeVertexNormals();
    add("gable",gable,mat({color:0x84705d,side:2}),12);
    add("roof",new T.BoxGeometry(1,1,1),surface(roof,.83,.045),24);
    add("chimney",new T.BoxGeometry(1,1,1),mat({color:0x8f8071}),12);
    // Paneles de 2,8 m con bastidor metálico y dos patas. Dos texturas para todas las vallas.
    add("sponsorRV",new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:sponsorTexture(false),side:2}),24);
    add("sponsorORL",new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:sponsorTexture(true),side:2}),24);
    for(const [name,label] of [["sponsorSpecialized","Specialized"],["sponsorQuickPro","Quick Pro"],["sponsorGiant","Giant"]])add(name,new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:brandTexture(label),side:2}),30);
    // Bastidores con capacidad para la salida completa y los sectores intermedios.
    add("sponsorRail",new T.BoxGeometry(1,1,1),mat({color:0x92999a}),220);
    add("sponsorFoot",new T.BoxGeometry(1,1,1),mat({color:0x686e70}),110);
    add("flagAR",clothGeo(),mat({map:flagTexture("AR"),side:2}),16);
    add("flagES",clothGeo(),mat({map:flagTexture("ES"),side:2}),16);
    add("flagPole",new T.CylinderGeometry(.035,.05,1,7),mat({color:0xaeb8b9}),32);
    add("flagFinial",new T.SphereGeometry(1,6,4),mat({color:0xd8bd75}),32);
    if(tour){
      add("flagFR",clothGeo(),mat({map:flagTexture("FR"),side:2}),24);
      // Se reutilizan las mismas caras al avanzar, sin texturas nuevas por kilómetro.
      for(let i=0;i<6;i++)add("board"+i,new T.PlaneGeometry(1,1),
        new T.MeshBasicMaterial({map:graphic(512,288,()=>{})}),1);
      for(const side of [-1,1]) add("bend"+side,new T.PlaneGeometry(1,1),
        new T.MeshBasicMaterial({map:graphic(384,160,(c,w,h)=>pyr.chevron(c,w,h,side===1))}),12);
      add("signBack",new T.BoxGeometry(1,1,1),mat({color:0x777f84}),20);
      add("signPost",new T.CylinderGeometry(.043,.055,1,8),mat({color:0xbac2c5}),40);
    }else add("waySign",new T.PlaneGeometry(1,1),mat({map:wayfindingTexture(),side:2}),8);
    if(!tour)add("woodPost",new T.BoxGeometry(1,1,1),mat({color:0x695441}),16);
    add("flowerLeaf",new T.SphereGeometry(1,5,3),mat({color:0xffffff,flatShading:true}),160);
    add("flowerBloom",new T.SphereGeometry(1,6,4),mat({color:0xffffff,flatShading:true}),240);
    add("alpineShrub",new T.SphereGeometry(1,9,6),mat({color:0xffffff}),80);
    // Vigas, balcones, canaletas, barandas y defensas metálicas con geometría propia.
    const metal=R.fx&&R.fx.std?R.fx.std({color:0xa5adb0,roughness:.56,metalness:.63,envMapIntensity:.7}):mat({color:0x91999b});
    add("guard",new T.BoxGeometry(1,1,1),metal,128);
    add("guardPost",new T.BoxGeometry(1,1,1),mat({color:0x81898b}),96);
    add("reflector",new T.BoxGeometry(1,1,1),mat({color:0xece9dd,emissive:0x26251e}),96);
    add("bollard",new T.BoxGeometry(1,1,1),mat({color:0xe4dfd0}),48);
    add("bollardTop",new T.BoxGeometry(1,1,1),mat({color:0x843b35}),48);
    add("drain",new T.BoxGeometry(1,1,1),surface(stone,.97,.025,0x8a8981),90);
    add("balconyWood",new T.BoxGeometry(1,1,1),mat({color:0x655043}),160);
    add("windowBox",new T.BoxGeometry(1,1,1),mat({color:0x85513c}),32);
    add("windowGreen",new T.SphereGeometry(1,7,4),mat({color:0x526f3a}),32);
    add("windowFlowers",new T.SphereGeometry(1,6,4),mat({color:0xbd5658}),90);
    add("roofEdge",new T.BoxGeometry(1,1,1),mat({color:0x4c514f}),28);
    if(tour){
      plan=pyr.plan(route.total,R.Me);
      group.add(pyr.verge(T,route,R.roadWidth/2,graphic(256,512,pyr.gravel),roadClear));
      addRoadPaint(30,["ALLEZ","TOURMALET","ALLEZ"]);
      addRoadPaint(route.total-1026,["1 KM","AU","SOMMET"]);
      addRoadPaint(route.total-83,["¡VAMOS!","¡VAMOS!","¡VAMOS!"]);
    }else addRoadPaint();
    R.scene.add(group);
  }
  function clear(){
    if(group){R.scene.remove(group);for(const m of group.children){m.geometry.dispose();m.material.dispose();if(m.dispose)m.dispose();}}
    for(const t of textures)t.dispose();textures=[];mesh={};group=null;stats={};grid=null;plan=null;
  }
  const villages=[{lat:45.068865,lon:6.048316,r:240},{lat:45.08166,lon:6.05748,r:330},{lat:45.0910,lon:6.0685,r:480}];
  const urban=p=>tour?pyr.urban(p):villages.some(v=>Math.hypot((p.lat-v.lat)*111195,(p.lon-v.lon)*78600)<v.r);
  function fill(start,low){
    const o=new T.Object3D(),col=new T.Color(),soil=window.__SUELO,half=R.roadWidth/2;
    const placed=[];
    for(const item of Object.values(mesh))item.n=0;
    function put(name,x,y,z,w,h,l,angle=0,tilt=0,tint,pitch=0){
      const item=mesh[name];if(item.n>=item.cap||![x,y,z,w,h,l,angle,tilt,pitch].every(Number.isFinite)||Math.min(w,h,l)<=0)return;
      o.position.set(x,y,z);o.rotation.set(pitch,angle,tilt,"YXZ");o.scale.set(w,h,l);o.updateMatrix();
      item.m.setMatrixAt(item.n,o.matrix);
      if(tint){col.setRGB(...tint);item.m.setColorAt(item.n,col);}
      item.n++;
    }
    function point(d){return R.Me(Math.max(0,Math.min(route.total,d)));}
    function frame(d){const p=point(d),a=point(d-2),b=point(d+2),dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz);
      return l>.01?{p,ux:dx/l,uz:dz/l,nx:-dz/l,nz:dx/l,angle:Math.atan2(dx,dz)}:null;}
    const begin=Math.max(0,start-90),end=Math.min(route.total,start+(low?240:420));
    // Vallas ordenadas en pequeños grupos, evitando una sucesión de anuncios sin pausa.
    const advertising=document.getElementById("chkAds")?.checked!==false;
    const startD=window.__ARCOS?.startD??0;
    const inCrowd=d=>tour&&(d>route.total-51||Math.abs(d-startD)<32);
    function sponsorAt(d,side,brand){
      if(inCrowd(d))return;
      const f=frame(d);if(!f)return;
      const {p,ux,uz,nx,nz,angle}=f,off=half+.86,x=p.x+nx*off*side,z=p.z+nz*off*side;
      const y=soil.at(x,z),a=soil.at(x-ux*1.45,z-uz*1.45),b=soil.at(x+ux*1.45,z+uz*1.45);
      if(![y,a,b].every(Number.isFinite)||Math.abs(a-b)>.85||Math.abs(y-p.y)>1.35)return;
      if(![-1.45,0,1.45].every(k=>roadClear(x+ux*k,z+uz*k,half+.30)))return;
      const base=Math.max(y,a,b,tour?p.y+.2:-Infinity),yaw=angle+side*Math.PI/2;
      if(tour&&placed.some(v=>Math.hypot(v.x-x,v.z-z)<v.radius+1.58))return;
      const slope=tour?Math.max(-.20,Math.min(.20,p.grade||0)):0;
      const pitch=Math.atan(slope);
      put(brand,x,base+.62,z,2.70,.88,1,yaw,-side*pitch);
      for(const h of [.14,1.08])put("sponsorRail",x,base+h,z,.065,.055,2.84,angle,0,null,-pitch);
      for(const k of [-1,1]){
        const px=x+ux*k*1.39,pz=z+uz*k*1.39,ground=k<0?a:b;
        const top=base+1.11+k*1.39*slope;
        put("sponsorRail",px,(ground+top)/2,pz,.065,top-ground,.065,angle);
        put("sponsorFoot",px,ground+.04,pz,.48,.08,.22,angle);
      }
      placed.push({x,z,radius:1.65});
    }
    if(tour){
      let slot=0;
      // Las señales tienen prioridad sobre los anuncios, los muros y la vegetación.
      function board(d,side,kind,sign){
        const f=frame(d);if(!f||inCrowd(d))return false;
        const bend=kind==="bend",big=kind==="place"||kind==="summit";
        const w=big?2.75:bend?1.95:1.85,h=bend ? .81 : w*.5625;
        const look=frame(d-(bend?16:3))||f;
        const yaw=look.angle+Math.PI;
        const ux=Math.cos(yaw),uz=-Math.sin(yaw);
        for(const off of [half+w*.5+.74,half+w*.5+1.5]){
          const x=f.p.x+f.nx*side*off,z=f.p.z+f.nz*side*off;
          if(!roadClear(x,z,half+w*.5+.3)||placed.some(v=>Math.hypot(v.x-x,v.z-z)<v.radius+w*.5+.5))continue;
          const feet=[-1,1].map(k=>{
            const px=x+k*ux*w*.36,pz=z+k*uz*w*.36;
            return {x:px,z:pz,y:soil.at(px,pz)};
          });
          if(feet.some(p=>!Number.isFinite(p.y)||Math.abs(p.y-f.p.y)>2.3))continue;
          const bottom=Math.max(f.p.y+.87,...feet.map(p=>p.y+.7));
          let name="bend"+side;
          if(!bend){
            if(slot>=6)return false;
            name="board"+slot++;
            const item=mesh[name],map=item.m.material.map;
            if(item.sign!==sign){
              pyr.face(map.image.getContext("2d"),512,288,sign);
              item.sign=sign;map.needsUpdate=true;
            }
          }
          put(name,x+Math.sin(yaw)*.049,bottom+h/2,z+Math.cos(yaw)*.049,w,h,1,yaw);
          put("signBack",x,bottom+h/2,z,w,h,.085,yaw);
          for(const foot of feet)put("signPost",foot.x,(foot.y+bottom)/2,foot.z,1,bottom-foot.y+.08,1);
          placed.push({x,z,radius:w*.55});return true;
        }
        return false;
      }
      for(const sign of plan.signs)if(sign.d>=begin&&sign.d<=end){
        if(!board(sign.d,1,sign.kind,sign))board(sign.d,-1,sign.kind,sign);
      }
      for(const bend of plan.bends)if(bend.d>=begin&&bend.d<=end){
        const side=Math.sign(bend.turn);
        if(!board(bend.d,side,"bend"))board(bend.d-6,side,"bend");
      }
    }
    if(advertising){
      for(let d=6;d<=110;d+=5.5)if(d>=begin&&d<=end)for(const side of [-1,1]){
        const i=(Math.round((d-6)/5.5)+(side===1?2:0))%brandNames.length;
        sponsorAt(d,side,brandNames[i]);
      }
      if(tour){
        // Corredor final hasta donde comienzan las vallas y el público del arco.
        for(let left=55;left<=185;left+=5.5){
          const d=route.total-left;
          if(d<begin||d>end)continue;
          for(const side of [-1,1])sponsorAt(d,side,brandNames[(Math.round(left/5.5)+side+1)%5]);
        }
      }
      // Pequeñas zonas de animación cada 1,15 km; no llenar toda la montaña de anuncios.
      for(let k=1;k*1150<route.total;k++){
        const center=k*1150+30;if(tour&&center>route.total-230)continue;if(center+20<begin||center-20>end)continue;
        for(let i=0;i<5;i++){const d=center+i*5.5-11;if(d>=begin&&d<=end)sponsorAt(d,k%2?1:-1,brandNames[(i+k)%5]);}
      }
    }
    function flagAt(d,side,country){
      if(inCrowd(d))return;
      const f=frame(d);if(!f)return;
      const {p,nx,nz,angle}=f,off=half+(tour?3.2:2.2),x=p.x+nx*off*side,z=p.z+nz*off*side,y=soil.at(x,z);
      const fx=x+nx*side*.78,fz=z+nz*side*.78;
      if(!Number.isFinite(y)||Math.abs(y-p.y)>2.2||!roadClear(x,z,half+1.4)||!roadClear(fx,fz,half+1.5))return;
      if(tour&&placed.some(v=>Math.hypot(v.x-x,v.z-z)<v.radius+.4))return;
      put("flagPole",x,y+1.74,z,1,3.48,1);put("flagFinial",x,y+3.52,z,.085,.085,.085);
      put("flag"+country,fx,y+2.92,fz,1.56,.97,1,angle+(side===1?Math.PI:0));
      placed.push({x,z,radius:.8});
    }
    if(tour){
      for(const offset of [71,93,115,137,159,181]){
        const d=route.total-offset;
        if(d>=begin&&d<=end){
          flagAt(d,-1,"FR");flagAt(d,1,offset%4===1?"AR":"ES");
        }
      }
    }
    for(const d of (tour?[36,52,74,96,118]:[12,25,55,78,104]))if(d>=begin&&d<=end){
      flagAt(d,-1,"AR");flagAt(d,1,tour?"FR":"ES");
    }
    for(let k=1;k*1150<route.total;k++){
      const d=k*1150+15;if(d>=begin&&d<=end&&(!tour||d<route.total-220)){flagAt(d,-1,k%2?"ES":"AR");flagAt(d+8,1,tour?"FR":k%2?"AR":"ES");}
    }
    // Señalética alpina pequeña, orientada hacia quien sube.
    if(!tour)for(let d=135;d<route.total;d+=1900){
      if(d<begin||d>end)continue;const f=frame(d);if(!f)continue;
      const {p,nx,nz,ux,uz,angle}=f,side=1,off=half+3.15,x=p.x+nx*off,z=p.z+nz*off,y=soil.at(x,z);
      if(!Number.isFinite(y)||Math.abs(y-p.y)>2.1||!roadClear(x,z,half+1.7))continue;
      put("waySign",x,y+1.63,z,1.48,.80,1,angle+Math.PI);
      for(const v of [-.62,.62])put("woodPost",x+nx*v,y+.85,z+nz*v,.10,1.7,.10,angle);
      placed.push({x,z,radius:1.15});
    }
    // Flores alpinas en pequeños macizos y arbustos bajos; paleta natural, no saturada.
    for(let d=Math.ceil(begin/8)*8;d<end;d+=low?24:8){
      const f=frame(d);if(!f)continue;const {p,nx,nz,ux,uz,angle}=f,r=rnd(Math.round(d)*101+971),side=r()<.5?-1:1;
      const off=half+2.0+r()*2.8,x=p.x+nx*off*side,z=p.z+nz*off*side,y=soil.at(x,z);
      if(!Number.isFinite(y)||Math.abs(y-p.y)>2.5||!roadClear(x,z,half+1.0)||placed.some(v=>Math.hypot(v.x-x,v.z-z)<v.radius+1))continue;
      if(r()<.26){const size=.28+r()*.37;put("alpineShrub",x,y+.19,z,size,.30+r()*.15,size*.8,angle,0,[.22,.34,.19]);}
      if(r()<.68){
        put("flowerLeaf",x,y+.10,z,.28,.14,.24,angle,0,[.24,.39,.20]);
        const tint=[[.94,.85,.57],[.75,.67,.87],[.94,.93,.83]][Math.floor(r()*3)];
        for(let i=0;i<(low?2:4);i++){const a=r()*Math.PI*2,rad=.08+r()*.18;put("flowerBloom",x+Math.cos(a)*rad,y+.18+r()*.09,z+Math.sin(a)*rad,.053,.042,.053,0,0,tint);}
      }
    }
    // Mojones reflectantes discretos; solo segmentos abiertos, nunca sobre la calzada.
    for(let d=Math.ceil(Math.max(155,begin)/32)*32;d<end;d+=32){
      const f=frame(d);if(!f||inCrowd(d)||urban(f.p))continue;
      for(const side of [-1,1]){
        const {p,nx,nz,angle}=f,off=half+.78,x=p.x+nx*off*side,z=p.z+nz*off*side,y=soil.at(x,z);
        if(!Number.isFinite(y)||Math.abs(y-p.y)>1.0||!roadClear(x,z,half+.35)||placed.some(v=>Math.hypot(v.x-x,v.z-z)<v.radius+.65))continue;
        const top=tour?Math.max(y,p.y+.18):y;
        put("bollard",x,(top+y)/2+.43,z,.16,top-y+.86,.16,angle);
        put("bollardTop",x,top+.72,z,.173,.20,.18,angle);
        put("reflector",x,top+.73,z,.177,.10,.184,angle);
        placed.push({x,z,radius:.15});
      }
    }
    // Parapetos bajos solo en bordes con caída; muros de contención donde la ladera sube.
    for(let d=Math.ceil(begin/5)*5;d<end;d+=5){
      const f=frame(d);if(!f||d<450||inCrowd(d)||urban(f.p))continue;
      const {p,ux,uz,nx,nz,angle}=f,r=rnd(Math.round(d)*11+42);
      for(const side of [-1,1]){
        const off=half+1.05,x=p.x+nx*off*side,z=p.z+nz*off*side;
        const farX=p.x+nx*(off+(tour?7:3.0))*side,farZ=p.z+nz*(off+(tour?7:3.0))*side;
        const y=soil.at(x,z),far=soil.at(farX,farZ);
        if(placed.some(v=>v.radius>.2&&Math.hypot(v.x-x,v.z-z)<v.radius+2.6)||!Number.isFinite(y)||!Number.isFinite(far)||Math.abs(y-p.y)>1.2||!roadClear(x,z,half+.75)||!roadClear(x+ux*2.4,z+uz*2.4,half+.55)||!roadClear(x-ux*2.4,z-uz*2.4,half+.55))continue;
        const slope=far-y;
        if(slope<-.70&&d%70<35){
          // Tramos discontinuos, no barrera universal. Cuerpo de piedra y coronamiento.
          const base=Math.min(y,p.y-.08),h=p.y+.65-base;
          put("wall",x,base+h/2,z,.48,h,4.8,angle);
          put("cap",x,base+h+.07,z,.59,.14,4.8,angle);
        }else if(slope<-.50&&d%105>=45&&d%105<85){
          // Defensas de acero discontinuas: adaptar orientación y altura a la curva y pendiente.
          const a=frame(d-2.25),b=frame(d+2.25);
          if(a&&b){
            const ax=a.p.x+a.nx*off*side,az=a.p.z+a.nz*off*side,bx=b.p.x+b.nx*off*side,bz=b.p.z+b.nz*off*side;
            const ay=tour?a.p.y+.2:soil.at(ax,az),by=tour?b.p.y+.2:soil.at(bx,bz),len=Math.hypot(bx-ax,bz-az),mx=(ax+bx)/2,mz=(az+bz)/2;
            if(len>1&&len<6&&[ay,by].every(Number.isFinite)&&Math.abs(ay-by)<1.3&&roadClear(mx,mz,half+.48)&&roadClear(ax,az,half+.48)&&roadClear(bx,bz,half+.48)){
              const yaw=Math.atan2(bx-ax,bz-az),pitch=-Math.atan2(by-ay,len),length=Math.hypot(len,by-ay),mid=(ay+by)/2;
              put("guard",mx,mid+.76,mz,.13,.30,length,yaw,0,null,pitch);
              put("guard",mx,mid+.91,mz,.16,.075,length,yaw,0,null,pitch);
              put("guard",mx,mid+.61,mz,.16,.075,length,yaw,0,null,pitch);
              const foot=tour?Math.min(ay,soil.at(ax,az)):ay;
              put("guardPost",ax,(ay+foot)/2+.40,az,.12,ay-foot+.80,.16,yaw);
              put("reflector",ax,ay+.94,az,.14,.075,.11,yaw);
            }
          }
        }else if(slope>1.25&&d%95<45){
          const h=Math.min(2.5,Math.max(.65,slope*.60));
          put("wall",x,y+h/2-.15,z,.63,h,4.8,angle);
          put("cap",x,y+h-.10,z,.72,.12,4.8,angle);
        }
        if(slope>.35&&d%60<20&&roadClear(x,z,half+.5))put("drain",x,y+.035,z,.38,.075,4.4,angle,0,null,-Math.atan(f.p.grade||0));
        if(!low&&d%15===0&&Math.abs(slope)>1.05&&r()<.60&&roadClear(farX,farZ,half+2.4)){
          const size=.52+r()*1.30,g=soil.at(farX,farZ);
          put("rock",farX,g+.20*size,farZ,size,size*(.55+r()*.68),size*(.78+r()*.64),r()*6.28,(r()-.5)*.2,[.83+r()*.13,.81+r()*.13,.77+r()*.13]);
          if(r()<.30&&roadClear(farX+nx*side*1.8,farZ+nz*side*1.8,half+3.2)){
            const bx=farX+nx*side*1.8,bz=farZ+nz*side*1.8,bh=soil.at(bx,bz),large=1.3+r()*1.6;
            if(Number.isFinite(bh)&&Math.abs(bh-p.y)<5)put("rock",bx,bh+.35*large,bz,large,large*.75,large*1.12,angle,(r()-.5)*.25,[.86,.84,.80]);
          }
        }
      }
    }
    // Pedreras de altura y pastos bajos en la vertiente expuesta.
    if(tour)for(let d=Math.ceil(begin/15)*15;d<end;d+=low?30:15){
      const f=frame(d);if(!f||f.p.y<1620||inCrowd(d))continue;
      const r=rnd(17*d+5),side=r()<.5?-1:1;
      for(let j=0;j<(low?1:3);j++){
        const t=half+6+r()*11,k=r()*5-2.5;
        const x=f.p.x+f.nx*side*t+f.ux*k,z=f.p.z+f.nz*side*t+f.uz*k,y=soil.at(x,z);
        const size=.34+r()**2*1.65;
        if(!Number.isFinite(y)||!roadClear(x,z,half+size*1.6+2)||Math.abs(y-f.p.y)>12)continue;
        put("rock",x,y+.12*size,z,size,.63*size,.86*size,r()*6.28,r()*.28,[.82,.84,.87]);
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
      for(const k of [-1,1])put("roofEdge",x+nx*k*(w*.5+.20),top-.04,z+nz*k*(w*.5+.20),.13,.17,l+.62,angle);
      // Balcón de madera en la fachada hacia el camino y jardineras en las casas.
      if(!low){
        const toward=-side,face=w*.5,by=floor+bh*.54,bx=x+nx*toward*(face+.52),bz=z+nz*toward*(face+.52);
        put("balconyWood",bx,by,bz,1.06,.18,l*.64,angle);
        const rx=x+nx*toward*(face+1.0),rz=z+nz*toward*(face+1.0);
        put("balconyWood",rx,by+.89,rz,.10,.10,l*.64,angle);
        for(let j=0;j<7;j++){const u=(j/6-.5)*l*.60;put("balconyWood",rx+ux*u,by+.46,rz+uz*u,.09,.88,.09,angle);}
        for(const k of [-1,1]){
          const xx=x+nx*toward*(face+.22)+ux*k*l*.19,zz=z+nz*toward*(face+.22)+uz*k*l*.19;
          put("windowBox",xx,by+1.0,zz,.42,.25,.93,angle);
          put("windowGreen",xx,by+1.18,zz,.22,.13,.43,angle);
          for(let j=-1;j<=1;j++)put("windowFlowers",xx+ux*j*.23,by+1.30,zz+uz*j*.23,.095,.075,.10);
        }
      }
      placed.push({x,z,radius});
    }
    stats={paint:tour?3:1};
    const shadows=new Set(["wall","cap","rock","house","gable","roof","chimney","sponsorRail","sponsorFoot","flagPole","waySign","woodPost","guard","guardPost","bollard","balconyWood","roofEdge",...brandNames,"flagAR","flagES"]);
    for(const [name,item] of Object.entries(mesh)){
      item.m.count=item.n;item.m.instanceMatrix.needsUpdate=true;
      item.m.visible=item.n>0;item.m.castShadow=!low&&(shadows.has(name)||name==="flagFR"||name==="signBack");item.m.receiveShadow=true;
      if(item.m.instanceColor)item.m.instanceColor.needsUpdate=true;stats[name]=item.n;
    }
  }
  function tick(){
    const s=window.__S,w=R.world(),check=document.getElementById("chkScenery");
    const isTour=!!pyr?.matches(s);
    if((!isAlpe(s)&&!isTour)||!w||s.loading||!check||!check.checked||!window.__SUELO||window.__NEO_ON){if(group)clear();route=null;world=null;return;}
    if(route!==s.route||world!==w){clear();tour=isTour;route=s.route;world=w;grid=buildIndex(route);chunk=null;ver=-1;}
    if(!group){create();chunk=null;}
    const next=Math.floor((s.d||0)/STEP)*STEP,v=window.__SUELO.version,q=(window.rvPerf||{}).calidad||"media";
    const ads=document.getElementById("chkAds")?.checked!==false;
    const arch=tour?window.__ARCOS?.startD:null;
    if(next!==chunk||v!==ver||q!==quality||ads!==adsState||arch!==archPos){archPos=arch;fill(next,q==="baja");chunk=next;ver=v;quality=q;adsState=ads;}
  }
  setInterval(()=>{try{tick();}catch(e){console.warn("[RutaViva montaña]",e);clear();route=null;world=null;}},1100);
  window.__RV_ALPE={get active(){return !!group&&!tour;},get instances(){return tour?{}:{...stats};}};
  if(pyr)Object.defineProperties(pyr,{
    active:{get:()=>!!group&&tour},instances:{get:()=>tour?{...stats}:{}}
  });
})();
