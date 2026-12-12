/* RutaViva · vertiente oeste del Tourmalet. El kilometraje y el perfil son los
   del recorrido cargado. La señalización y las construcciones son recreaciones. */
(() => {
  "use strict";
  const enabled = new URLSearchParams(location.search).get("tourmalet") !== "0";
  function matches(s) {
    const r = s?.route;
    if (!enabled || !r || s.isDemo || !/\btourmalet\b/i.test(r.name)) return false;
    const last = r.lat?.length - 1;
    return r.total > 12000 && r.lon?.[0] < .065 &&
      Math.abs(r.lat[last] - 42.908) < .006 && Math.abs(r.lon[last] - .145) < .008;
  }
  const urban = p => (p.lon >= .052 && p.lon <= .071) || (p.lon >= .095 && p.lon < .101);
  function plan(total, point) {
    const signs = [], bends = [];
    const add = (d,title,sub,kind="place") => signs.push({d,title,sub,kind});
    add(128,"COL DU TOURMALET","D 918   •   PYRÉNÉES");
    // Buscar los accesos por la posición sobre el trazado, no por tiempo de marcha.
    for (const [lon,title] of [[.052,"BARÈGES"],[.095,"TOURNABOUP"],[.123,"SUPER-BARÈGES"]]) {
      let d = 0;
      while (d < total && point(d).lon < lon) d += 5;
      if (d > 250 && d < total-1000) add(d,title,"D 918   •   "+Math.round(point(d).y)+" m");
    }
    for (let left=1000;left<=total-75;left+=1000) {
      const d=total-left, h=point(d).y, grade=(point(d+1000).y-h)/10;
      add(d,left/1000+" km",grade.toFixed(1).replace(".",",")+" %", "km");
    }
    for (const left of [500,250,100]) add(total-left,left+" m","SOMMET","final");
    add(total-62,"COL DU TOURMALET","ALT. 2 115 m","summit");
    // Máximos locales de giro: flecha en la cara exterior, mirando al acceso.
    for (let d=100;d<total-90;d+=5) {
      const a=point(d-30), b=point(d), c=point(d+30);
      const u=b.x-a.x,v=b.z-a.z,x=c.x-b.x,z=c.z-b.z;
      const turn=Math.atan2(v*x-u*z,u*x+v*z);
      if (Math.abs(turn)<1.04) continue;
      const prev=bends[bends.length-1];
      if (prev && d-prev.d<65) {
        if (Math.abs(turn)>Math.abs(prev.turn)) Object.assign(prev,{d,turn});
      } else bends.push({d,turn});
    }
    return {signs:signs.sort((a,b)=>a.d-b.d),bends};
  }
  function face(c,w,h,sign) {
    const {title,sub,kind}=sign;
    const rect=(color,x,y,a,b)=>{c.fillStyle=color;c.fillRect(x*w,y*h,a*w,b*h);};
    function line(str,y,size,color,max=.92) {
      c.fillStyle=color;c.textAlign="center";c.textBaseline="middle";
      c.font="900 "+Math.round(size*h)+"px Arial, sans-serif";
      c.fillText(str,w/2,y*h,max*w);
    }
    const ink="#102338",white="#fffdf3",yellow="#ffcc32";
    rect(ink,0,0,1,1);rect(white,.012,.023,.976,.954);
    if (kind==="km") {
      rect(yellow,.025,.048,.95,.245);
      line("D 918   •   TOURMALET",.18,.15,ink);
      line(title,.505,.39,ink);
      rect(ink,.025,.72,.95,.23);
      line("1 km   ↗   "+sub,.843,.18,white);
    } else if (kind==="final") {
      rect("#bc212b",.025,.05,.95,.90);
      line(sub,.245,.205,white);line(title,.665,.47,white);
    } else {
      rect(kind==="summit"?ink:"#114636",.024,.047,.952,.906);
      rect(yellow,.42,.145,.16,.042);
      line(title,.425,.30,white,.90);line(sub,.759,.19,yellow);
    }
  }
  function chevron(c,w,h,left) {
    c.fillStyle="#fff";c.fillRect(0,0,w,h);
    c.fillStyle="#1353a1";c.fillRect(6,6,w-12,h-12);
    c.fillStyle="#fff";
    for (let i=0;i<3;i++){
      c.beginPath();
      for(const [x,y] of [[0,.12],[.125,.12],[.285,.5],[.125,.88],[0,.88],[.16,.5]]){
        const u=.05+i*.303+x;c.lineTo((left?1-u:u)*w,y*h);
      }
      c.closePath();c.fill();
    }
  }
  // Dos bandas de grava siguiendo los mismos vértices que el asfalto. El terreno
  // se rebaja bajo la carretera; cerrar ese desnivel sin tocar el perfil del GPX.
  function verge(T,rt,half,map,clear) {
    const xyz=[],uv=[],indices=[];
    const last=rt.x.length-1;
    for (const side of [-1,1]) {
      let prev=-1;
      for (let i=0;i<=last;i++) {
        const a=Math.max(0,i-1),b=Math.min(last,i+1);
        const dx=rt.x[b]-rt.x[a],dz=rt.z[b]-rt.z[a],len=Math.hypot(dx,dz)||1;
        const nx=-dz/len*side,nz=dx/len*side;
        const wide=clear(rt.x[i]+nx*(half+2.2),rt.z[i]+nz*(half+2.2),half+.3);
        const k=xyz.length/3;
        for(const [off,h,u] of [[0,.246,0],[.86,.181,.34],[wide?2.2:1,-.87,1]]){
          xyz.push(rt.x[i]+nx*(half+off),rt.ele[i]+h,rt.z[i]+nz*(half+off));
          uv.push(u,i*1.5);
        }
        if(prev>=0)for(let j=0;j<2;j++){
          const m=prev+j,n=k+j;
          if(side>0)indices.push(m,m+1,n,n,m+1,n+1);
          else indices.push(m,n,m+1,n,n+1,m+1);
        }
        prev=k;
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute("position",new T.BufferAttribute(new Float32Array(xyz),3));
    g.setAttribute("uv",new T.BufferAttribute(new Float32Array(uv),2));
    g.setIndex(indices);g.computeVertexNormals();
    map.wrapT=1000;
    const m=new T.Mesh(g,new T.MeshLambertMaterial({map,side:2}));
    m.name="rv-tourmalet-grava";m.receiveShadow=true;
    return m;
  }
  function gravel(c,w,h) {
    const img=c.createImageData(w,h);
    let seed=101;
    for(let i=0;i<w*h;i++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const k=i*4,u=(i%w)/w,val=88+(seed>>>26)+23*u;
      img.data[k]=val;img.data[k+1]=val-5;img.data[k+2]=val-13;img.data[k+3]=255;
    }
    c.putImageData(img,0,0);
  }
  window.__RV_TOURMALET={matches,urban,plan,face,chevron,gravel,verge};
})();
