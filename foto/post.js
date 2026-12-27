/* Modo foto (PC) — pasos de pantalla: oclusión, niebla con rayos, aire, sombras medianas y del relieve,
   desenfoque de movimiento y color final. Trabaja en HDR y termina en el canvas. */
import * as THREE from "three";

const VS = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;
export const COMUN = `
uniform highp sampler2D tGlobal, tLocal; uniform sampler2D tCielo, tGlobal2, tLocal2, tRuido; uniform vec4 uGlobal, uLocal; uniform vec3 uSol, uSolC, uCieloC; uniform float uNoche, uNubes;
vec3 cieloEn(vec3 d){ float el=asin(clamp(d.y,-1.,1.))/1.5708; return texture2D(tCielo, vec2(atan(d.z,d.x)/6.2831853+.5, .5+.5*sign(el)*sqrt(abs(el)))).rgb; }
vec3 gris(vec3 c){ return mix(c,vec3(dot(c,vec3(.3,.55,.15)))*vec3(.97,1.,1.05)*1.15,smoothstep(.5,1.,uNubes)*.85); }
vec3 mapaG(vec2 p){ return texture2D(tGlobal2,(p-uGlobal.xy)*uGlobal.zw).rgb; } // agua, depósito, sombra
vec2 uvL(vec2 p){ return (p-uLocal.xy)*uLocal.zw; }
float enLocal(vec2 u){ vec2 a=abs(u-.5); return 1.-smoothstep(.42,.49,max(a.x,a.y)); }
vec4 mapaL(vec2 p){ vec2 u=uvL(p); vec4 l=texture2D(tLocal2,u)*vec4(64.,10.2,1.,1.)-vec4(0.,1.,0.,0.); return mix(vec4(64.,.3,0.,0.),l,enLocal(u)); } // distancia, hondonada, pendiente, agua
float altura(vec2 p){ vec2 u=uvL(p); float k=enLocal(u); return k>.99?texture2D(tLocal,u).r:mix(texture2D(tGlobal,(p-uGlobal.xy)*uGlobal.zw).r,texture2D(tLocal,u).r,k); }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
`;
const PROF = `uniform sampler2D tProf; uniform mat4 uProyInv, uCamM; uniform vec3 uCam; uniform vec2 uRes; uniform float uNear,uFar;
vec3 vistaEn(vec2 uv){ float z=texture2D(tProf,uv).r; vec4 p=uProyInv*vec4(vec3(uv,z)*2.-1.,1.); return p.xyz/p.w; }
float linZ(vec2 uv){ float z=texture2D(tProf,uv).r; return uNear*uFar/(uFar-z*(uFar-uNear)); }
`;

export function crearPost(ren, U, nivel) {
  const HF = THREE.HalfFloatType, esc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; esc.add(quad);
  const rt = (o = {}) => new THREE.WebGLRenderTarget(4, 4, Object.assign({ type: HF, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }, o));
  let base = null, muestras = -1;
  const ao = rt(), niebla = rt(), comp = rt(), luz = rt({ type: THREE.UnsignedByteType });
  const P = Object.assign(U, {
    tProf: { value: null }, tColor: { value: null }, tAO: { value: ao.texture }, tNiebla: { value: niebla.texture }, tComp: { value: comp.texture }, tLuz: { value: luz.texture },
    uProyInv: { value: new THREE.Matrix4() }, uCamM: { value: new THREE.Matrix4() }, uCam: { value: new THREE.Vector3() }, uRes: { value: new THREE.Vector2() }, uNear: { value: .5 }, uFar: { value: 4e4 },
    uVPant: { value: new THREE.Matrix4() }, uCicInv: { value: new THREE.Matrix4() }, uCicMov: { value: new THREE.Matrix4() }, uObt: { value: 0 }, uGiro: { value: 0 }, uEjes: { value: new THREE.Vector4(.335, .335, -.5, .5) }, uCicPos: { value: new THREE.Vector3() },
    tMedia: { value: null }, uMedia: { value: new THREE.Matrix4() }, uHayMedia: { value: 0 }, uExpo: { value: 1 }, uPaso: { value: 1 }, uAO: { value: 1 }, uHayNiebla: { value: 1 }, uBruma: { value: 1 }, uSombraRel: { value: 1 }, uSolK: { value: 1 },
  });
  const pase = (fs, defs) => new THREE.ShaderMaterial({ uniforms: P, vertexShader: VS, fragmentShader: "varying vec2 vUv;\n" + fs, depthTest: false, depthWrite: false, defines: defs || {} });

  const mAO = pase(PROF + COMUN + `
    void main(){ vec3 p=vistaEn(vUv); float d=-p.z; 
      #ifdef SOLO_PROF
      gl_FragColor=vec4(1.,d,0.,1.); return;
      #endif
      if(d>90.){ gl_FragColor=vec4(1.,d,0.,1.); return; }
      vec2 e=1./uRes; vec3 a=vistaEn(vUv+vec2(e.x,0.))-p,b=p-vistaEn(vUv-vec2(e.x,0.)),c=vistaEn(vUv+vec2(0.,e.y))-p,f=p-vistaEn(vUv-vec2(0.,e.y));
      vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b, abs(c.z)<abs(f.z)?c:f));
      float R=mix(.35,1.,smoothstep(4.,30.,d)), rp=R/d*.5*uProyInv[1][1]; rp=R/(d*uProyInv[1][1])*.5; float s=0., j=ign(gl_FragCoord.xy)*6.2831853;
      for(int i=0;i<8;i++){ float t=(float(i)+.5)/8., g=j+float(i)*2.399963; vec2 o=vec2(cos(g)*uRes.y/uRes.x,sin(g))*rp*sqrt(t);
        vec3 v=vistaEn(vUv+o)-p; float l=dot(v,v)+1e-5, il=inversesqrt(l); s+=max(0.,dot(n,v)*il-.12)*(1.-smoothstep(R*R*.4,R*R*2.,l)); }
      float r=clamp(1.-s/8.*2.6,0.,1.); gl_FragColor=vec4(mix(r,1.,smoothstep(55.,90.,d)),d,0.,1.); }`);

  // Niebla baja: rayos contra ruido 3D, seis pasos hacia el sol
  const mNiebla = pase(PROF + COMUN + `precision highp sampler3D; uniform sampler3D tRuido3; uniform float uT, uHayNiebla, uSolK;
    float forma(vec3 p, float alt, float hond, float nitido){ vec3 q=p*vec3(.045,.11,.045)+vec3(uT*.012,0.,uT*.007); float f=texture(tRuido3,q).r; f-=nitido>.5?(1.-texture(tRuido3,q*4.3+vec3(0.,uT*.02,0.)).g)*.32:.14;
      return (smoothstep(.16,.62,f+hond*.22)*exp(-max(alt,0.)/mix(.38,1.1,hond))+smoothstep(.56,.8,f)*smoothstep(4.6,1.5,alt)*.35)*(.25+1.1*hond)*smoothstep(-.6,.05,alt); }
    void main(){ vec3 v=vistaEn(vUv); vec3 w=(uCamM*vec4(v,1.)).xyz-uCam; float L=length(w), fin=min(L,150.); vec3 d=w/L;
      float mu=dot(d,uSol), hg=.0796*(1.-.45)/pow(1.45-2.*.67*mu,1.5)*4.+.35; vec3 col=vec3(0.); float T=1., ini=.6, j=ign(gl_FragCoord.xy);
      vec3 amb=mix(vec3(.55,.62,.72)*(uCieloC.g*3.),uCieloC*1.6,.5)*.42, sl=uSolC*uSolK*hg*.30;
      for(int i=0;i<PASOS;i++){ float a0=float(i)/float(PASOS), a1=float(i+1)/float(PASOS), t0=ini+(fin-ini)*a0*sqrt(a0), t1=ini+(fin-ini)*a1*sqrt(a1), t=mix(t0,t1,j);
        vec3 p=uCam+d*t; float suelo=altura(p.xz), alt=p.y-suelo; if(alt>5.||alt<-.6) continue;
        float hond=smoothstep(-.6,3.5,mapaL(p.xz).g), r=forma(p,alt,hond,1.)*uHayNiebla; if(r<.004) continue;
        float s=0.; for(int k=0;k<6;k++){ float e=.25+float(k)*.7; s+=forma(p+uSol*e,alt+uSol.y*e,hond,0.)*.7; }
        float luz=exp(-s*.55)+.25*exp(-s*.12); vec3 c=sl*luz+amb*(.55+.45*clamp(alt,0.,1.));
        float e=exp(-r*.085*(t1-t0)*smoothstep(0.,.9,(L-t)+.25)); col+=T*(1.-e)*c; T*=e; if(T<.05) break; }
      gl_FragColor=vec4(col,T); }`, { PASOS: nivel >= 3 ? 16 : 10 });
  mNiebla.glslVersion = null;

  const limpiar = (t) => pase(`uniform sampler2D tAO${t === "tAO" ? "" : ", " + t}; uniform vec2 uRes; void main(){ vec2 e=2./uRes; float z=texture2D(tAO,vUv).g,k=0.; vec4 s=vec4(0.);
      for(int y=-1;y<=2;y++)for(int x=-1;x<=2;x++){ vec2 q=vUv+(vec2(float(x),float(y))-.5)*e; vec4 a=texture2D(tAO,q); float g=1./(.03+abs(a.g-z)/max(.4,z*.06)); s+=${t === "tAO" ? "a" : "texture2D(" + t + ",q)"}*g; k+=g; } gl_FragColor=s/k; ${t === "tAO" ? "gl_FragColor.g=z;" : ""} }`);
  const ao2 = rt(), niebla2 = rt(), mLimAO = limpiar("tAO"), mLimNi = limpiar("tNiebla"); P.tAO2 = { value: ao2.texture }; P.tNiebla2 = { value: niebla2.texture };

  const mComp = pase(PROF + COMUN + `uniform sampler2D tColor,tAO2,tNiebla2; uniform highp sampler2D tMedia; uniform mat4 uMedia,uCicInv; uniform vec3 uCicPos; uniform float uHayMedia,uAO,uHayNiebla,uBruma,uSombraRel,uSolK;
    float media(vec3 p){ vec4 q=uMedia*vec4(p,1.); vec3 c=q.xyz*.5+.5; if(any(lessThan(c,vec3(.01)))||any(greaterThan(c,vec3(.99)))) return 1.; float s=0.,j=ign(gl_FragCoord.xy)*6.28;
      for(int i=0;i<8;i++){ float g=j+float(i)*2.4; s+=step(c.z-.0012,texture2D(tMedia,c.xy+vec2(cos(g),sin(g))*sqrt((float(i)+.5)/8.)*.0011).r); }
      vec2 a=abs(c.xy-.5); return mix(s/8.,1.,smoothstep(.42,.49,max(a.x,a.y))); }
    void main(){ vec3 c=texture2D(tColor,vUv).rgb; float z=texture2D(tProf,vUv).r; vec3 v=vistaEn(vUv), w=(uCamM*vec4(v,1.)).xyz, r=w-uCam; float L=length(r); vec3 d=r/L; float cic=0.;
      vec3 lo=(uCicInv*vec4(w,1.)).xyz; if(z<1.&&abs(lo.x)<.42&&lo.y>.012&&lo.y<1.95&&abs(lo.z)<1.02) cic=1.;
      vec2 e=2./uRes; float zc=-v.z; vec2 mz=vec2(0.); vec4 ni=vec4(0.);
      { vec2 b=(floor(vUv/e-.5)+.5)*e; for(int i=0;i<4;i++){ vec2 q=b+vec2(float(i&1),float(i>>1))*e, f=1.-abs(vUv-q)/e; vec2 a=texture2D(tAO2,q).rg; float g=(f.x*f.y+.02)/(.02+abs(a.g-zc)/max(.4,zc*.06)); mz+=vec2(a.r,1.)*g; ni+=texture2D(tNiebla2,q)*g; } ni/=mz.g; }
      if(z<1.){ float lum=dot(c,vec3(.2126,.7152,.0722)); vec3 azul=vec3(.62,.74,1.);
        #ifdef CON_AO
        float s=mz.r/mz.g; float o=mix(1.,s,uAO); c*=mix(vec3(o),vec3(1.),smoothstep(.25,1.1,lum)*.55)*mix(azul,vec3(1.),smoothstep(0.,.7,o)*.6+.4);
        #endif
        // sombras medianas (árboles, postes) y grandes (relieve): apagan el sol, queda la luz azul del cielo
        float so=1.; if(uHayMedia>.5){ float k2=smoothstep(43.,52.,distance(w,uCicPos)); if(k2>0.) so=mix(1.,media(w+uSol*.35),k2); }
        so=min(so,mix(1.,mapaG(w.xz).b,uSombraRel));
        c*=mix(vec3(1.),mix(vec3(.30,.36,.47),vec3(1.),so),.25+.75*uSolK);
        // aire: contraste que se pierde con la distancia, más arriba el aire es más limpio
        float lim=exp(-max(0.,w.y-uCam.y)/900.), dd=L*uBruma*mix(.55,1.,lim), t=exp(-pow(dd/1150.,1.35)); vec3 h=normalize(vec3(d.x,max(d.y,.0)+.035,d.z));
        vec3 ex=pow(vec3(t),vec3(.86,1.,1.22)); c=c*ex+gris(cieloEn(h))*mix(vec3(.92),vec3(.018,.024,.045),uNoche)*(1.-ex); }
      else { vec3 a=vec3(0.); float n=0.,otro=0.; for(int i=0;i<8;i++){ vec2 q=vUv+vec2(cos(float(i)*.7854),sin(float(i)*.7854))*1.6/uRes; if(texture2D(tProf,q).r>=1.){ a+=texture2D(tColor,q).rgb; n++; } else otro++; } if(otro>0.&&n>0.) c=max(c,a/n); } // contorno de las crestas limpio
      if(uHayNiebla>.01) c=c*ni.a+ni.rgb;
      gl_FragColor=vec4(min(c,vec3(60.)),cic); }`, { CON_AO: 1 });

  // Desenfoque por píxel + color final en un solo paso
  const mLuz = pase(PROF + COMUN + `uniform sampler2D tComp; uniform mat4 uVPant,uCicInv,uCicMov; uniform float uObt,uGiro,uExpo,uPaso; uniform vec4 uEjes;
    vec3 cine(vec3 x){ x*=.62; return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
    void main(){ vec4 b=texture2D(tComp,vUv); vec3 c=b.rgb;
      #ifdef CON_MOV
      if(uPaso>.5&&uObt>0.){ vec3 v=vistaEn(vUv); vec4 w=uCamM*vec4(v,1.), a=w;
        if(b.a>.5){ vec3 l=(uCicInv*w).xyz; for(int i=0;i<2;i++){ vec2 q=vec2(l.y-uEjes.x,l.z-(i==0?uEjes.z:uEjes.w)); if(length(q)<uEjes.x*1.03&&abs(l.x)<.045){ float cc=cos(-uGiro),ss=sin(-uGiro); vec2 r=vec2(q.x*cc-q.y*ss,q.x*ss+q.y*cc)-q; a.xyz+=transpose(mat3(uCicInv))*vec3(0.,r.x,r.y); } } a=uCicMov*a; }
        vec4 p=uVPant*a; vec2 vel=(vUv-(p.xy/p.w*.5+.5))*uObt; float m=length(vel); if(m>.028) vel*=.028/m;
        if(p.w>0.&&m*uRes.y>.7){ float j=ign(gl_FragCoord.xy)-.5,k=1.; for(int i=0;i<7;i++){ float t=(float(i)+j-3.)/6.; vec2 q=clamp(vUv+vel*t,vec2(.001),vec2(.999)); vec4 s=texture2D(tComp,q); float g=1.-abs(s.a-b.a); c+=min(s.rgb,vec3(8.))*g; k+=g; } c/=k; } }
      #endif
      c*=uExpo; vec3 o=cine(c);
      if(uPaso>.5){ float l=dot(o,vec3(.2126,.7152,.0722)); o=mix(vec3(l),o,.85); o+=vec3(-.006,.0,.012)*(1.-smoothstep(0.,.35,l))+vec3(.012,.004,-.012)*smoothstep(.5,1.,l); }
      o=clamp(o,0.,1.); o=mix(o*12.92,1.055*pow(max(o,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,o)); gl_FragColor=vec4(o,dot(o,vec3(.299,.587,.114))); }`, { CON_MOV: 1 });

  const mFin = pase(COMUN + `uniform sampler2D tLuz; uniform vec2 uRes; uniform float uPaso,uT;
    void main(){ vec2 e=1./uRes; vec4 m=texture2D(tLuz,vUv); vec3 c=m.rgb;
      float nw=texture2D(tLuz,vUv+vec2(-1.,1.)*e).a,ne=texture2D(tLuz,vUv+vec2(1.,1.)*e).a,sw=texture2D(tLuz,vUv+vec2(-1.,-1.)*e).a,se=texture2D(tLuz,vUv+vec2(1.,-1.)*e).a;
      float mi=min(m.a,min(min(nw,ne),min(sw,se))),ma=max(m.a,max(max(nw,ne),max(sw,se)));
      if(ma-mi>max(.03,ma*.1)){ vec2 d=vec2(-((nw+ne)-(sw+se)),((nw+sw)-(ne+se))); d.y=-d.y; d=vec2(-((nw+ne)-(sw+se)),(nw+sw)-(ne+se)); float r=max((nw+ne+sw+se)*.03125,.0078); d=clamp(d/(min(abs(d.x),abs(d.y))+r),-8.,8.)*e;
        vec3 a=.5*(texture2D(tLuz,vUv-d*.1667).rgb+texture2D(tLuz,vUv+d*.1667).rgb), b=a*.5+.25*(texture2D(tLuz,vUv-d*.5).rgb+texture2D(tLuz,vUv+d*.5).rgb); float l=dot(b,vec3(.299,.587,.114)); c=(l<mi||l>ma)?a:b; }
      if(uPaso>.5){ vec2 q=vUv-.5; c*=1.-dot(q,q)*.16; float g=fract(sin(dot(gl_FragCoord.xy+fract(uT)*91.7,vec2(12.9898,78.233)))*43758.5453)-.5; c+=g*.014*(1.-dot(c,vec3(.33))*.5); }
      c+=(ign(gl_FragCoord.xy)-.5)/255.; gl_FragColor=vec4(c,1.); }`);

  let W = 0, H = 0;
  function medir(w, h, ms) {
    if (w === W && h === H && ms === muestras) return; W = w; H = h;
    if (base) { base.depthTexture.dispose(); base.dispose(); }
    const prof = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); prof.minFilter = prof.magFilter = THREE.NearestFilter;
    base = new THREE.WebGLRenderTarget(w, h, { type: HF, samples: ms, depthTexture: prof, depthBuffer: true, stencilBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); muestras = ms;
    for (const q of [ao, ao2, niebla, niebla2]) q.setSize(w >> 1, h >> 1); comp.setSize(w, h); luz.setSize(w, h); P.uRes.value.set(w, h);
  }
  const correr = (m, d) => { quad.material = m; ren.setRenderTarget(d); ren.render(esc, cam); };
  return {
    medir, get base() { return base; },
    pasar(q) {
      P.tColor.value = base.texture; P.tProf.value = base.depthTexture;
      const conAO = q.ao, conMov = q.mov;
      if (!!mComp.defines.CON_AO !== conAO) { if (conAO) mComp.defines.CON_AO = 1; else delete mComp.defines.CON_AO; mComp.needsUpdate = true; }
      if (!!mLuz.defines.CON_MOV !== conMov) { if (conMov) mLuz.defines.CON_MOV = 1; else delete mLuz.defines.CON_MOV; mLuz.needsUpdate = true; }
      if (mNiebla.defines.PASOS !== q.pasos) { mNiebla.defines.PASOS = q.pasos; mNiebla.needsUpdate = true; }
      const v = P.uHayNiebla.value; if (!q.niebla) P.uHayNiebla.value = 0;
      if (!!mAO.defines.SOLO_PROF === conAO) { if (conAO) delete mAO.defines.SOLO_PROF; else mAO.defines.SOLO_PROF = 1; mAO.needsUpdate = true; }
      correr(mAO, ao); if (P.uHayNiebla.value > .01) { correr(mNiebla, niebla); correr(mLimNi, niebla2); } correr(mLimAO, ao2);
      correr(mComp, comp); correr(mLuz, luz); correr(mFin, null); P.uHayNiebla.value = v;
    },
  };
}
