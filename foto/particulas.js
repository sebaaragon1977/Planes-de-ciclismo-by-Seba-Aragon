/* Modo foto (PC) — partículas: la CPU solo "suelta" cada una; la trayectoria, el rebote, la luz y el apagado
   se calculan en la GPU. Tipos: 0 polvo · 1 agua · 2 piedrita · 3 sudor · 4 vaho · 5 hoja. */
import * as THREE from "three";
import { COMUN } from "./post.js";
export function crearParticulas(U, R) {
  const N = 1400, g = new THREE.InstancedBufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  const A = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4), B = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); for (let i = 0; i < N; i++) A.array[4 * i + 3] = -1e4; A.setUsage(THREE.DynamicDrawUsage); B.setUsage(THREE.DynamicDrawUsage); g.setAttribute("aA", A); g.setAttribute("aB", B); g.instanceCount = N; U.uVien2 = { value: new THREE.Vector2(.6, .3) };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: 2,
    vertexShader: `attribute vec4 aA,aB; uniform float uT; uniform vec2 uVien2; varying vec2 vP; varying float vK,vV,vAl,vR;` + COMUN + `
      void main(){ float t=uT-aA.w, k=floor(aB.w), r=fract(aB.w)/.9; vK=k; vP=position.xy; vR=r; float vida=k<.5?1.9+r:k<1.5?.55:k<2.5?1.3:k<3.5?.7:k<4.5?1.4:3.2; vV=t/vida; if(t<0.||vV>1.){ gl_Position=vec4(2.,2.,2.,1.); return; }
        float gr=(k<.5||k>3.5&&k<4.5)?-.10:k>4.5?.9:9.8, ar=k<.5?2.6:k<2.5&&k>1.5?.25:k>4.5?1.3:k>3.5?2.2:.9; vec3 p=aA.xyz+aB.xyz*(1.-exp(-ar*t))/ar; p.y-=.5*gr*t*t; float roz=k<.5||k>3.5?1.:.15; p.xz+=uVien2*t*roz*(1.-exp(-t*2.));
        float piso=mapaL(p.xz).r+.28; if(k>1.5&&k<2.5){ float y0=p.y-piso; p.y=piso+abs(y0)*(y0<0.?.32:1.); if(vV>.7) p.y=min(p.y,piso+.02);} else if(k>4.5) p+=vec3(sin(t*5.+r*20.)*.25,max(0.,sin(t*3.+r*9.))*.12,cos(t*4.+r*11.)*.25);
        float s=k<.5?.10+t*(.42+.3*r):k<1.5?.012+.05*t:k<2.5?.008+.012*r:k<3.5?.007:k<4.5?.05+t*.28:.035+.02*r; vAl=smoothstep(piso-.35,piso+.15+s*.5,p.y);
        vec4 v=viewMatrix*vec4(p,1.); vec2 q=position.xy; if(k>4.5){ float a=t*6.+r*30.; q=mat2(cos(a),-sin(a),sin(a),cos(a))*q*vec2(1.,.45*abs(sin(t*7.+r*8.))+.08); } if(k>.5&&k<1.5) q.y*=2.2; v.xy+=q*s; gl_Position=projectionMatrix*v; }`,
    fragmentShader: `varying vec2 vP; varying float vK,vV,vAl,vR; uniform float uT;` + COMUN + `
      void main(){ float r=length(vP), a=0.; vec3 c; if(r>1.) discard; vec3 n=normalize(vec3(vP,sqrt(1.-r*r)+.2)); vec3 sv=normalize((viewMatrix*vec4(uSol,0.)).xyz); float l=clamp(dot(n,sv)*.5+.5,0.,1.);
        if(vK<.5){ float f=texture2D(tRuido,vP*.11+vR*7.+vV*.06).g; a=smoothstep(1.,.15,r+(f-.5)*.9)*(1.-vV)*smoothstep(0.,.08,vV)*.17*vAl; c=vec3(.46,.37,.27)*(uCieloC*.85+uSolC*l*1.25); }
        else if(vK<1.5){ a=smoothstep(1.,.3,r)*(1.-vV)*.38; c=uCieloC*.9+uSolC*(.25+.6*pow(l,6.)); }
        else if(vK<2.5){ a=1.; c=vec3(.26,.24,.21)*(uCieloC*.7+uSolC*l*1.4); }
        else if(vK<3.5){ a=.65; c=uCieloC*.7+uSolC*pow(l,4.); }
        else if(vK<4.5){ a=smoothstep(1.,.1,r)*(1.-vV)*smoothstep(0.,.15,vV)*.13; c=uCieloC*.8+uSolC*.5*l; }
        else { a=smoothstep(1.,.85,r); c=mix(vec3(.30,.19,.07),vec3(.20,.22,.07),vR)*(uCieloC*.7+uSolC*(.4+.8*l)); }
        gl_FragColor=vec4(c,a); }` })); m.frustumCulled = false; m.renderOrder = 6; m.name = "rv-foto-particulas"; R.scene.add(m);
  let k = 0, sucio = false; const ac = [0, 0, 0, 0, 0, 0];
  const soltar = (T, tipo, x, y, z, vx, vy, vz) => { const i = 4 * k; A.array.set([x, y, z, T], i); B.array.set([vx, vy, vz, tipo + Math.random() * .9], i); k = (k + 1) % N; sucio = true; };
  const rueda = new THREE.Vector3(), cara = new THREE.Vector3(), f = new THREE.Vector3(), Rn = (a) => (Math.random() - .5) * 2 * a;
  return { malla: m, paso(T, dt, s, o) { // o: {ripio, mojado, frio, viento}
    const v = s.v || 0, r = R.rider; if (dt > .2) return; f.set(0, 0, 1).applyQuaternion(r.quaternion); rueda.copy(r.position).addScaledVector(f, -.5); cara.copy(r.position).addScaledVector(f, .62); cara.y += 1.46;
    const tirar = (i, n, fn) => { ac[i] += n * dt; while (ac[i] >= 1) { ac[i]--; fn(); } };
    const sx = f.z, sz = -f.x;
    tirar(0, v > 1.5 ? (o.ripio ? 26 : 1.2) * Math.min(1, v / 8) * (1 - o.mojado) : 0, () => soltar(T, 0, rueda.x + Rn(.06), rueda.y + .05, rueda.z + Rn(.06), f.x * v * .35 + Rn(.5), .35 + Math.random() * .7, f.z * v * .35 + Rn(.5)));
    tirar(1, o.mojado > .15 && v > 2 ? 150 * o.mojado * Math.min(1, v / 9) : 0, () => { const u = Math.random(), a = .5 + u * .9, w = v * (.35 + .35 * Math.random()), l = Rn(.35 + .5 * u); soltar(T, 1, rueda.x - f.x * .25, rueda.y + .12 + u * .3, rueda.z - f.z * .25, f.x * v * .55 - f.x * w * Math.cos(a) * .6 + sx * l, w * Math.sin(a) * .75, f.z * v * .55 - f.z * w * Math.cos(a) * .6 + sz * l); });
    tirar(2, v > 3 ? (o.ripio ? 7 : .25) : 0, () => soltar(T, 2, rueda.x, rueda.y + .04, rueda.z, f.x * v * .3 + Rn(1.1), .8 + Math.random() * 1.5, f.z * v * .3 + Rn(1.1)));
    tirar(3, (s.pow3 || 0) > 240 && s.riding ? 2 : 0, () => soltar(T, 3, cara.x, cara.y - .1, cara.z, f.x * v * .8 + Rn(.2), -.2, f.z * v * .8 + Rn(.2)));
    const asp = o.frio && s.riding && Math.sin(T * 2.6) > .45; tirar(4, asp ? 24 : 0, () => soltar(T, 4, cara.x, cara.y - .06, cara.z, f.x * (v * .75 + 1) + Rn(.12), .08, f.z * (v * .75 + 1) + Rn(.12)));
    tirar(5, .5 + (v > 4 ? 1.4 : 0) * o.viento, () => { const l = (Math.random() < .5 ? -1 : 1) * (R.roadWidth / 2 - .4 + Math.random() * 3), a = 4 + Math.random() * 22, x = r.position.x + f.x * a + sx * l, z = r.position.z + f.z * a + sz * l; soltar(T, 5, x, r.position.y + .1 + Math.random() * .5, z, Rn(1.2), .7 + Math.random() * 1.1, Rn(1.2)); });
    if (sucio) { A.needsUpdate = B.needsUpdate = true; sucio = false; } } };
}
