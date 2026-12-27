/* Modo foto (PC) — cielo con dispersión, disco del sol y nubes que reciben la luz desde el costado correcto. */
import * as THREE from "three";
import { COMUN } from "./post.js";

export function crearCielo(U) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(20000, 48, 32), new THREE.ShaderMaterial({
    uniforms: Object.assign(U, { uNubes: { value: .3 } }), side: THREE.BackSide, depthTest: true, depthWrite: false,
    vertexShader: `varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position.z=gl_Position.w*.9999999; }`,
    fragmentShader: `varying vec3 vD; uniform float uT;` + COMUN + `
      float nube(vec2 p){ float a=texture2D(tRuido,p*.035).g*.62+texture2D(tRuido,p*.13+vec2(.3,.1)).g*.26+texture2D(tRuido,p*.47).a*.12; return a; }
      void main(){ vec3 d=normalize(vD); vec3 c=cieloEn(vec3(d.x,max(d.y,.0005),d.z)); float mu=dot(d,uSol);
        c=gris(c); c+=uSolC*(smoothstep(.99985,.99995,mu)*26.+pow(max(mu,0.),900.)*1.1)*step(-.01,d.y)*(1.-uNubes*.8);
        if(d.y>.015){ vec2 p=d.xz/(d.y+.09)*2.2+uT*vec2(.0016,.0009); float um=mix(.70,.30,uNubes), n=nube(p), k=smoothstep(um,um+.2,n);
          float den=nube(p+normalize(uSol.xz+1e-4)*.35), som=smoothstep(um-.05,um+.34,den);
          float gris=smoothstep(.55,1.,uNubes); vec3 l=mix(uSolC*1.05+uCieloC*.5,uCieloC*.95+.10,som*.75)+uSolC*pow(max(mu,0.),10.)*(1.-k)*.8;
          l=mix(l,vec3(.52,.55,.60)*(.62+.55*nube(p*1.7+4.)),gris*.85); float ci=smoothstep(.5,.95,texture2D(tRuido,p*vec2(.018,.06)+.4).g)*.22; c=mix(c,uSolC*.7+uCieloC*.6,ci*smoothstep(.05,.3,d.y));
          c=mix(c,l,k*.88*smoothstep(.015,.16,d.y)); }
        c=mix(c,c*vec3(.018,.024,.045)+vec3(.002,.004,.010),uNoche); gl_FragColor=vec4(c,1.); }`,
  }));
  m.renderOrder = 1000; m.frustumCulled = false; m.name = "rv-foto-cielo"; return m;
}
// Mapa de entorno (reflejos y luz de sombra) a partir del mismo cielo
export function entorno(datos, W, H, noche, nub = 0) { const gr = Math.max(0, Math.min(1, (nub - .5) / .5)) * .85;
  const w = 128, h = 64, o = new Uint16Array(w * h * 4), k = noche ? .03 : 1;
  for (let j = 0; j < h; j++) { const el = ((j + .5) / h - .5) * Math.PI; // fila 0 = abajo
    for (let i = 0; i < w; i++) { const s = Math.min(H - 1, Math.max(0, ((.5 + .5 * Math.sign(el) * Math.sqrt(Math.abs(el) / 1.5708)) * H) | 0)), q = 4 * (s * W + i), p = 4 * (j * w + i), b = el < 0 ? .16 * Math.max(.35, 1 + el) : 1, t = el < 0 ? [1.05, 1, .72] : [1, 1, 1];
      const lu = (datos[q] * .3 + datos[q + 1] * .55 + datos[q + 2] * .15) * 1.15;
      for (let c = 0; c < 3; c++) o[p + c] = THREE.DataUtils.toHalfFloat(Math.min(6, datos[q + c] + (lu - datos[q + c]) * gr) * b * t[c] * k); o[p + 3] = THREE.DataUtils.toHalfFloat(1); } }
  const t = new THREE.DataTexture(o, w, h, THREE.RGBAFormat, THREE.HalfFloatType); t.mapping = THREE.EquirectangularReflectionMapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; t.needsUpdate = true; return t;
}
