/* Modo foto (PC) — materiales del suelo, la ruta y el agua. Se suman a los materiales que ya tiene la app
   (se encadenan con su onBeforeCompile), así que al apagar el modo todo vuelve a verse como antes. */
import { COMUN } from "./post.js";

const RUIDO3 = `
  vec4 tri(vec3 p, vec3 b, float s){ return texture2D(tRuido,p.zy/s)*b.x+texture2D(tRuido,p.xz/s)*b.y+texture2D(tRuido,p.xy/s)*b.z; }
  vec3 relieve(vec3 nv, vec3 pv, float h, float k){ vec3 sx=dFdx(pv), sy=dFdy(pv), r1=cross(sy,nv), r2=cross(nv,sx); float d=dot(sx,r1); vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2); return normalize(max(abs(d),1e-6)*nv-k*g); }`;

export function encadenar(mat, clave, fn) {
  const f0 = mat.onBeforeCompile, k0 = mat.customProgramCacheKey, prop = Object.prototype.hasOwnProperty.call(mat, "customProgramCacheKey");
  const base = prop ? k0.call(mat) : String(f0);
  const f = function (s, r) { f0.call(mat, s, r); fn(s); }; f.rvFoto = clave;
  mat.onBeforeCompile = f; mat.customProgramCacheKey = () => base + clave; mat.needsUpdate = true;
}
const mundo = (s) => { s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vFw;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvFw=(modelMatrix*vec4(transformed,1.)).xyz;"); };

export function crearSuelo(U) {
  const poner = (s) => { for (const k of ["tCielo", "tGlobal", "tLocal", "tGlobal2", "tLocal2", "tRuido", "uGlobal", "uLocal", "uSol", "uSolC", "uCieloC", "uFoto", "uMojado", "uMedia2", "uT", "uNoche", "uNubes", "uTierra"]) if (U[k]) s.uniforms[k] = U[k]; };
  const cab = "#include <common>\nvarying vec3 vFw; uniform float uFoto,uMojado,uMedia2,uT,uTierra;\n" + COMUN + RUIDO3 + "\nfloat fH=0., fR=0., fK=0.;";

  function terreno(mat, satelital) {
    encadenar(mat, satelital ? "|foto-t-sat4" : "|foto-t4", (s) => { poner(s); mundo(s);
      // la nieve de la app usa manchas cuadradas de 7 m: con el mismo límite, borde natural
      s.fragmentShader = s.fragmentShader.replace(/float rvNoise = [^;]+;/, "float rvNoise = uFoto>.5 ? texture2D(tRuido,vRvWp.xz/61.).g*.65+texture2D(tRuido,vRvWp.xz/7.).a*.35 : fract(sin(dot(floor(vRvWp.xz / 7.0), vec2(12.9898, 78.233))) * 43758.5453);");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", cab)
        .replace("#include <map_fragment>", `
        #ifdef USE_MAP
          vec4 fBase=texture2D(map,vMapUv);
        #else
          vec4 fBase=vec4(1.);
        #endif
        #include <map_fragment>
        if(uFoto>.5){ vec3 P=vFw, N=normalize(cross(dFdx(P),dFdy(P))); if(N.y<0.) N=-N; float D=length(vViewPosition);
          vec3 b=pow(abs(N),vec3(4.)); b/=b.x+b.y+b.z; vec4 a=tri(P,b,3.), c=tri(P+17.,b,40.), e=tri(P+91.,b,400.); vec3 gg=mapaG(P.xz); vec4 g=vec4(0.,gg.r,gg.g,0.), l=mapaL(P.xz);
          float cerca=1.-smoothstep(25.,170.,D), pend=1.-N.y, orilla=l.r-uMedia2;
          // color de base: apagado, como en una foto
          vec3 sat=diffuse*fBase.rgb; float L=dot(sat,vec3(.2126,.7152,.0722));
          ${satelital ? "sat=mix(vec3(L),sat,.92); sat=mix(sat,sat*vec3(1.02,1.0,.93),.6)*1.02;" : "sat=mix(vec3(L),sat,.35)*vec3(1.16,1.0,.62);"}
          vec3 pasto=mix(vec3(.082,.098,.034),vec3(.215,.195,.088),smoothstep(.3,.75,c.g*.6+e.g*.5-.05))*(.62+.75*a.r);
          vec3 tierra=mix(vec3(.17,.125,.082),vec3(.30,.24,.17),a.g)*(.75+.5*a.r), roca=mix(vec3(.17,.16,.15),vec3(.40,.38,.345),a.a*.6+c.a*.4)*(.7+.5*a.r), ripio=mix(vec3(.20,.18,.155),vec3(.46,.43,.385),a.b)*(.75+.45*a.r);
          vec3 mt=pasto; float kt=smoothstep(.5,.72,c.a*.5+c.g*.35+.12*e.a-g.b*.12+pend*.8); mt=mix(mt,tierra,kt*.75);
          mt=mix(mt,ripio,smoothstep(.45,.95,g.b)*smoothstep(.06,.22,pend)*.7); float kr=smoothstep(.20,.42,pend+(c.a-.5)*.22+(1.-g.b)*.03); mt=mix(mt,roca,kr);
          float Lm=dot(mt,vec3(.2126,.7152,.0722));
          ${satelital ? "vec3 fino=mix(mt*clamp(L/max(Lm,.02),.55,1.9),mt,.25); vec3 col=mix(sat*(.80+.42*a.r*cerca+.20*c.g*(1.-cerca)+.1*(1.-cerca)),fino,cerca*.72);" : "vec3 col=mix(mt*(.75+.5*c.g),mt,cerca); col=mix(col,sat,.18);"}
          col*=.80+.42*e.g; col*=1.-.30*smoothstep(.45,.95,g.g)*(1.-kr*.5); // canales por donde pasó el agua
          // banquina: ripio y tierra arrastrados hasta que el pasto gana
          float bq=(1.-smoothstep(.25,1.5+c.g*1.5+a.g*.5,orilla)); vec3 bt=mix(tierra,ripio,smoothstep(.35,.6,a.b+.25*c.b+.15)); bt=mix(bt,tierra*1.25,uTierra*.8); col=mix(col,bt,bq*.92);
          float moj=max(uMojado,l.a>.02?.8:0.); col*=1.-.42*moj;
          diffuseColor.rgb=col; fK=cerca; fH=(a.r*.012+a.b*.028*max(bq,g.b*.5)+a.a*.10*kr+a.g*.03)*cerca; fR=mix(.97,.55,moj); }`)
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nif(uFoto>.5) roughnessFactor=fR;")
        .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nif(uFoto>.5&&fK>.01) normal=relieve(normal,-vViewPosition,fH,1.);"); });
  }

  function ruta(mat) {
    encadenar(mat, "|foto-r4", (s) => { poner(s); mundo(s);
      s.fragmentShader = s.fragmentShader.replace("#include <common>", cab).replace("#include <map_fragment>", `#include <map_fragment>
        if(uFoto>.5){ vec2 q=vFw.xz; vec4 a=texture2D(tRuido,q/2.3), c=texture2D(tRuido,q/31.), e=texture2D(tRuido,q/290.); vec3 col=diffuseColor.rgb; float L=dot(col,vec3(.2126,.7152,.0722)), D=length(vViewPosition); float u=fract(vMapUv.x), bd=min(u,1.-u)*uMedia2*2.;
          float cer=1.-smoothstep(20.,90.,D); fK=cer;
          if(uTierra>.5){ col=mix(vec3(L),col,.62)*vec3(.96,1.,1.04)*(.85+.5*c.g)*(.85+.35*e.g); col=mix(col,mix(vec3(.23,.185,.135),vec3(.38,.33,.265),a.b)*(.7+.5*a.r),.38); fH=(a.b*.010+a.r*.006)*cer; fR=.96; } else {
          float pint=smoothstep(.27,.42,L); vec3 asf=mix(vec3(L),col,.35)*vec3(1.0,1.,.985)*1.40+.016; asf*=.70+.38*c.g+.26*e.g;
          float par=smoothstep(.735,.75,texture2D(tRuido,q/57.+.37).g); asf=mix(asf,vec3(.052,.052,.054)*(.7+.6*a.r),par*.75);            // parches
          float gr=smoothstep(.86,.97,texture2D(tRuido,q/19.+.11).a)*(.4+.6*smoothstep(.45,.7,c.g)); asf*=1.-.55*gr*cer;                   // grietas
          float poz=smoothstep(.72,.95,texture2D(tRuido,q/61.+.71).b)*smoothstep(.66,.8,c.g)*.8; asf=mix(asf,vec3(.10,.088,.07)*(.6+.8*a.b),poz*.6);
          float hu=exp(-pow((abs(u-.5)-.17)/.055,2.)); asf*=1.-.16*hu; float ac=exp(-pow((abs(u-.5)-.0)/.10,2.))*smoothstep(.55,.85,texture2D(tRuido,vec2(q.x+q.y,q.x-q.y)/9.).g); asf*=1.-.22*ac; // huella y aceite
          col=mix(asf,vec3(.50,.49,.455)*mix(vec3(1.),col/max(L,.05),.55)*(.72+.4*a.r),pint*(1.-.55*smoothstep(.5,.75,a.g*.5+c.a*.5)));
          float pol=(1.-smoothstep(.0,.55+c.g*.8,bd)); col=mix(col,mix(vec3(.24,.195,.14),vec3(.40,.36,.30),a.b)*(.7+.5*a.r),pol*.72);                 // polvo y ripio en el borde
          fH=(a.r*.0022+a.b*.0022-gr*.006-poz*.016+pol*a.b*.007)*cer; fR=mix(.93,.70,hu*.6+ac*.4)+.05*pol; fR=mix(fR,.55,par*.3); }
          float ch=smoothstep(.50,.66,c.g*.55+e.g*.2+texture2D(tRuido,q/7.).g*.35+.12*exp(-pow((abs(u-.5)-.17)/.07,2.)))*uMojado; // película de agua en la huella
          col*=1.-.48*uMojado; fR=mix(mix(fR,.38,uMojado),.045,ch); fH*=1.-ch*.95; diffuseColor.rgb=col; }`)
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nif(uFoto>.5) roughnessFactor=fR;")
        .replace("#include <normal_fragment_maps>", "vec3 fN=normal;\n#include <normal_fragment_maps>\nif(uFoto>.5) normal=relieve(normalize(mix(fN,normal,uTierra*.22)),-vViewPosition,fH,1.);"); });
  }

  function agua(mat) { mat.userData.rvAguaFoto = true;
    encadenar(mat, "|foto-a4", (s) => { poner(s); mundo(s);
      s.fragmentShader = s.fragmentShader.replace("#include <common>", cab).replace("#include <map_fragment>", `#include <map_fragment>
        if(uFoto>.5){ if(vFw.y>cameraPosition.y||vFw.y-altura(vFw.xz)>4.) discard; float hon=0.; vec2 q=vFw.xz; float ori=0.;
          for(int i=0;i<4;i++){ vec2 o=i==0?vec2(1.,0.):i==1?vec2(-1.,0.):i==2?vec2(0.,1.):vec2(0.,-1.); ori+=mapaL(q+o*3.).a*.6+mapaL(q+o*7.).a*.4; } ori=mix(1.,ori/4.,enLocal(uvL(q)));
          float n=texture2D(tRuido,q/11.).g; hon=smoothstep(.45,1.,ori+(n-.5)*.35); vec3 fondo=mix(vec3(.17,.14,.09),vec3(.30,.26,.19),texture2D(tRuido,q/2.).b);
          diffuseColor.rgb=mix(fondo*.55,vec3(.010,.034,.030),hon); float esp=smoothstep(.62,.8,texture2D(tRuido,q/3.1+uT*.01).a)*(1.-smoothstep(.35,.7,hon)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.65,.64),esp*.55); fR=mix(.045,.6,esp); }`)
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nif(uFoto>.5) roughnessFactor=fR;")
        .replace("#include <normal_fragment_maps>", `vec3 fN=normal;
        #include <normal_fragment_maps>
        if(uFoto>.5){ vec2 q=vFw.xz; float h=texture2D(tRuido,q/9.+uT*vec2(.021,.013)).g*.10+texture2D(tRuido,q/3.7-uT*vec2(.017,.031)).g*.045+texture2D(tRuido,q/47.+uT*.004).g*.12; normal=relieve(fN,-vViewPosition,h,1.-smoothstep(60.,500.,length(vViewPosition))*.85); }`); });
  }
  // Árboles lejanos (los livianos de la app): silueta rota por el follaje en vez de cono liso
  function follaje(mat) { encadenar(mat, "|foto-f1", (s) => { poner(s);
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vFw,vFl;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvFl=position;\n#ifdef USE_INSTANCING\nvFw=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;\n#else\nvFw=(modelMatrix*vec4(transformed,1.)).xyz;\n#endif");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vFw,vFl; uniform float uFoto; uniform sampler2D tRuido;").replace("#include <map_fragment>", `#include <map_fragment>
        if(uFoto>.5){ float an=atan(vFl.z,vFl.x); float n=texture2D(tRuido,vec2(an*.42,vFw.y*.13)+vFw.xz*.004).b*.55+texture2D(tRuido,vec2(an*.9,vFw.y*.31)).g*.6; vec3 V=normalize(cameraPosition-vFw), G=normalize(cross(dFdx(vFw),dFdy(vFw))); float ca=abs(dot(V,G)); if(n<.62-.42*ca) discard; diffuseColor.rgb*=vec3(.62,.60,.46)*(.45+.95*n); }`); }); }
  return { terreno, ruta, agua, follaje };
}
