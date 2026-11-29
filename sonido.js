/* RutaViva — sonido ambiente y de rodadura (todo sintetizado con Web Audio, sin archivos).
   - Campo: viento suave que sube con el viento del clima, pájaros que cantan de a ratos a uno y otro lado.
   - Rodadura según el piso: en asfalto un siseo liso de la cubierta; en tierra el crujido del ripio y las piedritas
     (más grave y "granulado"); con cubiertas de taco (Gravel / MTB) se suma el zumbido de los tacos en el asfalto.
   - Aire que pasa por los oídos según la velocidad, y el "tic-tic" de la rueda libre cuando dejás de pedalear.
   - Arroyos: se oyen correr cuando te acercás a un vado, y salpican al cruzarlo.
   Arranca con el primer toque o tecla (los navegadores lo exigen). Interruptor "🔊 Sonido ambiente" en el panel. */
(() => {
  "use strict";
  const LS = "rv_sonido";
  const ls = { get: (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
  let enabled = ls.get(LS, "1") !== "0";
  const LBL = { es: "🔊 Sonido ambiente y de rodadura", en: "🔊 Ambient & rolling sound", pt: "🔊 Som ambiente e de rodagem" };
  const lang = () => (["es", "en", "pt"].includes(document.documentElement.lang) ? document.documentElement.lang : "es");
  const S = () => window.__S;

  let ctx = null, N = null;
  function noise(sec, kind) {
    const len = Math.floor(ctx.sampleRate * sec), b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (kind === "brown") { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w;
    }
    return b;
  }
  // ripio: impulsos cortos al azar (piedritas) con decaimiento; se reproduce en loop y la velocidad cambia el ritmo
  function gravelBuf() {
    const sec = 2.5, len = Math.floor(ctx.sampleRate * sec), b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0);
    for (let k = 0; k < 260; k++) {
      const at = Math.floor(Math.random() * (len - 2000)), amp = Math.pow(Math.random(), 2.2) * (Math.random() < 0.08 ? 1 : 0.45), dec = 0.0015 + Math.random() * 0.006;
      for (let i = 0; i < ctx.sampleRate * dec * 5; i++) d[at + i] += (Math.random() * 2 - 1) * amp * Math.exp(-i / (ctx.sampleRate * dec));
    }
    for (let i = 0; i < len; i++) d[i] += (Math.random() * 2 - 1) * 0.05;
    return b;
  }
  // rueda libre: clics regulares
  function clickBuf() {
    const sec = 1, len = ctx.sampleRate * sec, b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0), n = 24;
    for (let k = 0; k < n; k++) { const at = Math.floor((k / n) * len); for (let i = 0; i < 260; i++) d[at + i] = Math.sin(i * 0.9) * Math.exp(-i / 40) * 0.8; }
    return b;
  }
  function loop(buf, ...chain) {
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    let node = src; for (const c of chain) { node.connect(c); node = c; }
    src.start(); return src;
  }
  const filt = (type, f, q = 0.7) => { const x = ctx.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; return x; };
  const gain = (v = 0) => { const g = ctx.createGain(); g.gain.value = v; return g; };

  function init() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC();
    const white = noise(3, "white"), brown = noise(4, "brown");
    const master = gain(enabled ? 0.7 : 0); master.connect(ctx.destination);
    N = { master };
    // viento de ambiente
    N.windG = gain(0.05); loop(brown, filt("lowpass", 420), N.windG, master);
    // aire por velocidad
    N.airG = gain(0); N.airF = filt("bandpass", 700, 0.5); loop(white, N.airF, N.airG, master);
    // asfalto: siseo liso + rumor grave
    N.asphG = gain(0); loop(white, filt("highpass", 1600), filt("lowpass", 6500), N.asphG, master);
    N.rumbleG = gain(0); loop(brown, filt("lowpass", 160), N.rumbleG, master);
    // tierra: crujido del ripio + rumor más fuerte
    N.dirtSrc = loop(gravelBuf(), filt("bandpass", 2200, 0.6), (N.dirtG = gain(0)), master);
    N.dirtLowG = gain(0); loop(brown, filt("lowpass", 260), N.dirtLowG, master);
    // zumbido de los tacos (gravel / MTB) en asfalto
    N.knob = ctx.createOscillator(); N.knob.type = "sawtooth"; N.knob.frequency.value = 80;
    N.knobG = gain(0); N.knob.connect(filt("lowpass", 700)).connect(N.knobG).connect(master); N.knob.start();
    // rueda libre
    N.freeSrc = loop(clickBuf(), filt("highpass", 2500), (N.freeG = gain(0)), master);
    // arroyo cercano y salpicadura
    N.streamG = gain(0); loop(white, filt("bandpass", 900, 1.2), filt("peaking", 2400, 2), N.streamG, master);
    N.splashG = gain(0); loop(white, filt("bandpass", 1500, 0.4), N.splashG, master);
    N.white = white;
    birds();
  }

  // pájaros: frases de 2 a 6 notas con barrido de frecuencia, a izquierda o derecha, cada tanto
  function chirp(t0, f0, f1, dur, pan, vol) {
    const o = ctx.createOscillator(), g = ctx.createGain(), p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    o.type = "sine"; o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + dur * 0.15); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); if (p) { p.pan.value = pan; g.connect(p).connect(N.master); } else g.connect(N.master);
    o.start(t0); o.stop(t0 + dur + 0.05);
  }
  function birds() {
    const s = S(), night = (() => { const h = new Date().getHours(); return h < 6 || h > 20; })();
    if (ctx && enabled && !night && ctx.state === "running") {
      const t = ctx.currentTime + 0.05, type = Math.random(), pan = Math.random() * 1.6 - 0.8, vol = 0.012 + Math.random() * 0.02;
      if (type < 0.45) { const n = 2 + Math.floor(Math.random() * 5), base = 2600 + Math.random() * 1800; for (let i = 0; i < n; i++) chirp(t + i * 0.13, base, base * (1.2 + Math.random() * 0.4), 0.09, pan, vol); }
      else if (type < 0.75) { chirp(t, 3800, 2400, 0.25, pan, vol); chirp(t + 0.32, 3600, 2200, 0.28, pan, vol * 0.9); }
      else { for (let i = 0; i < 8; i++) chirp(t + i * 0.06, 5200 + Math.random() * 600, 5800, 0.04, pan, vol * 0.6); }
    }
    setTimeout(birds, 1200 + Math.random() * 4500);
  }

  const set = (p, v, tc = 0.15) => p.setTargetAtTime(v, ctx.currentTime, tc);
  function update() {
    if (!ctx || !N) return;
    const s = S(); if (!s) return;
    set(N.master.gain, enabled ? 0.7 : 0, 0.3);
    const v = s.riding || s.v > 0.2 ? Math.max(0, s.v || 0) : 0; // m/s
    const kmh = v * 3.6, tierra = !!(window.__TIERRA && window.__TIERRA.on), tipo = s.bikeType || "ruta";
    // viento: base + viento del clima
    const wind = Math.min(1, Math.abs(s.windHead || 0) / 10);
    set(N.windG.gain, 0.03 + wind * 0.08, 1.5);
    set(N.airG.gain, Math.min(0.12, (kmh / 45) ** 2 * 0.12)); set(N.airF.frequency, 500 + kmh * 18);
    const roll = Math.min(1, kmh / 35);
    // asfalto
    set(N.asphG.gain, tierra ? 0 : roll * (tipo === "ruta" ? 0.05 : 0.07));
    set(N.rumbleG.gain, tierra ? 0 : roll * 0.06);
    set(N.knobG.gain, !tierra && tipo !== "ruta" ? roll * (tipo === "mtb" ? 0.022 : 0.012) : 0);
    // frecuencia de los tacos: vueltas de rueda × tacos
    set(N.knob.frequency, Math.max(30, (v / 2.2) * (tipo === "mtb" ? 42 : 60)), 0.1);
    // tierra
    set(N.dirtG.gain, tierra ? roll * 0.55 : 0); set(N.dirtLowG.gain, tierra ? roll * 0.12 : 0);
    N.dirtSrc.playbackRate.setTargetAtTime(0.5 + roll * 1.3, ctx.currentTime, 0.2);
    // rueda libre: andando sin pedalear
    const cad = s.tCad || (s.trainer ? 0 : (s.simPower > 0 ? 85 : 0));
    const coast = v > 1.2 && cad < 10;
    set(N.freeG.gain, coast ? 0.05 : 0, 0.08); N.freeSrc.playbackRate.setTargetAtTime(Math.max(0.3, v / 6), ctx.currentTime, 0.1);
    // arroyos
    let near = Infinity, inF = false;
    const vados = (window.__TIERRA && window.__TIERRA.vados) || [];
    for (const f of vados) { const dd = Math.abs((s.d || 0) - f.d); if (dd < near) near = dd; if (dd < 5) inF = true; }
    set(N.streamG.gain, near < 90 ? 0.09 * (1 - near / 90) ** 1.5 : 0, 0.4);
    set(N.splashG.gain, inF && v > 0.4 ? Math.min(0.25, 0.06 + v * 0.025) : 0, 0.06);
  }
  setInterval(() => { try { update(); } catch (e) { console.warn("[sonido]", e); } }, 100);

  const unlock = () => { if (!enabled) return; init(); if (ctx && ctx.state !== "running") ctx.resume(); };
  ["pointerdown", "keydown", "touchstart"].forEach((ev) => addEventListener(ev, unlock, { passive: true }));

  function addToggle() {
    if (document.getElementById("chkSonido")) return;
    const anchor = document.getElementById("chkClima") || document.getElementById("chkBiciPro") || document.querySelector("#panel input[type=checkbox]");
    const host = anchor ? anchor.closest("label") || anchor.parentElement : null; if (!host) return;
    const lab = document.createElement("label"); lab.className = "rv-own"; lab.style.display = "block";
    lab.innerHTML = `<input type="checkbox" id="chkSonido"${enabled ? " checked" : ""}> <span id="lblSonido"></span>`;
    host.parentElement.insertBefore(lab, host.nextSibling);
    const upd = () => { const l = document.getElementById("lblSonido"); if (l) l.textContent = LBL[lang()]; };
    upd(); new MutationObserver(upd).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
    document.getElementById("chkSonido").onchange = (e) => { enabled = e.target.checked; ls.set(LS, enabled ? "1" : "0"); if (enabled) unlock(); };
  }
  setInterval(() => { try { addToggle(); } catch {} }, 1000);
  window.__SONIDO = { get ctx() { return ctx; }, get on() { return enabled; } };
})();
