/* RutaViva · modo foto (PC) — cálculos pesados en un hilo aparte, para que la rodada nunca se trabe:
   ruido 2D/3D, erosión por gotas sobre el relieve real, sombra del relieve y tabla de colores del cielo. */
"use strict";
const rng = (s) => () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
const cl = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);

// ───────── ruido que empalma ─────────
function perlin2(P, seed) { // período P
  const r = rng(seed), g = new Float32Array(P * P * 2);
  for (let i = 0; i < P * P; i++) { const a = r() * 6.2831853; g[2 * i] = Math.cos(a); g[2 * i + 1] = Math.sin(a); }
  const f = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), u = x - xi, v = y - yi;
    const d = (i, j) => { const k = 2 * ((((yi + j) % P) + P) % P * P + (((xi + i) % P) + P) % P); return g[k] * (u - i) + g[k + 1] * (v - j); };
    const a = d(0, 0), b = d(1, 0), c = d(0, 1), e = d(1, 1), fu = f(u);
    return a + (b - a) * fu + ((c + (e - c) * fu) - (a + (b - a) * fu)) * f(v);
  };
}
function worley2(P, seed) {
  const r = rng(seed), p = new Float32Array(P * P * 2); for (let i = 0; i < p.length; i++) p[i] = r();
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y); let d1 = 9, d2 = 9;
    for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
      const k = 2 * ((((yi + j) % P) + P) % P * P + (((xi + i) % P) + P) % P), dx = xi + i + p[k] - x, dy = yi + j + p[k + 1] - y, d = dx * dx + dy * dy;
      if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
    }
    return [Math.sqrt(d1), Math.sqrt(d2)];
  };
}
// R: hebras/grano · G: manchas (6 octavas) · B: piedras · A: crestas y grietas (8 octavas deformadas)
function noise2() {
  const N = 512, out = new Uint8Array(N * N * 4), oct = [];
  for (let o = 0; o < 8; o++) oct.push(perlin2(4 << o, 11 + o * 7));
  const w1 = worley2(28, 5), w2 = worley2(64, 9), r = rng(3), A = new Float32Array(N * N * 4);
  for (let y = 0, k = 0; y < N; y++) for (let x = 0; x < N; x++, k += 4) {
    const u = x / N, v = y / N; let f = 0, a = 0.5, rg = 0, ra = 0.5, prev = 1;
    const wx = oct[1](u * 8, v * 8) * 0.06, wy = oct[1](u * 8 + 3.7, v * 8 + 1.3) * 0.06;
    for (let o = 0; o < 8; o++) {
      const P = 4 << o; if (o < 6) f += oct[o](u * P, v * P) * a;
      let q = 1 - Math.abs(oct[o]((u + wx) * P, (v + wy) * P)) * 2; q *= q; rg += q * ra * prev; prev = cl(q); a *= 0.55; ra *= 0.5;
    }
    const [d1] = w1(u * 28, v * 28), [e1] = w2(u * 64, v * 64);
    A[k] = oct[6](u * 256, v * 256) * 0.7 + oct[5](u * 128, v * 128) * 0.5 + (r() - 0.5) * 0.35;
    A[k + 1] = f; A[k + 2] = Math.max(cl(1 - d1 * 2.3), cl(0.85 - e1 * 2.2)); A[k + 3] = rg;
  }
  for (let c = 0; c < 4; c++) { // estirar cada canal entre sus percentiles
    const s = []; for (let i = c; i < A.length; i += 4 * 37) s.push(A[i]); s.sort((a, b) => a - b);
    const lo = c === 2 ? 0 : s[(s.length * 0.01) | 0], hi = s[(s.length * 0.99) | 0];
    for (let i = c; i < A.length; i += 4) out[i] = cl((A[i] - lo) / (hi - lo)) * 255;
  }
  return out;
}
// Niebla: Perlin-Worley (R) y detalle fino para comer los bordes (G)
function noise3() {
  const N = 48, out = new Uint8Array(N * N * N * 2);
  const W = (P, seed) => { const r = rng(seed), p = new Float32Array(P * P * P * 3); for (let i = 0; i < p.length; i++) p[i] = r();
    return (x, y, z) => { const a = Math.floor(x), b = Math.floor(y), c = Math.floor(z); let m = 9;
      for (let k = -1; k < 2; k++) for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const q = 3 * (((c + k + P) % P * P + (b + j + P) % P) * P + (a + i + P) % P), dx = a + i + p[q] - x, dy = b + j + p[q + 1] - y, dz = c + k + p[q + 2] - z; m = Math.min(m, dx * dx + dy * dy + dz * dz); }
      return 1 - cl(Math.sqrt(m)); }; };
  const V = (P, seed) => { const r = rng(seed), p = new Float32Array(P * P * P); for (let i = 0; i < p.length; i++) p[i] = r(); const s = (t) => t * t * (3 - 2 * t);
    return (x, y, z) => { const a = Math.floor(x), b = Math.floor(y), c = Math.floor(z), u = s(x - a), v = s(y - b), w = s(z - c), g = (i, j, k) => p[((c + k) % P * P + (b + j) % P) * P + (a + i) % P], l = (m, n, t) => m + (n - m) * t;
      return l(l(l(g(0, 0, 0), g(1, 0, 0), u), l(g(0, 1, 0), g(1, 1, 0), u), v), l(l(g(0, 0, 1), g(1, 0, 1), u), l(g(0, 1, 1), g(1, 1, 1), u), v), w); }; };
  const p1 = V(4, 1), p2 = V(8, 2), p3 = V(16, 3), w1 = W(4, 4), w2 = W(8, 5), w3 = W(12, 6);
  for (let z = 0, k = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const a = x / N, b = y / N, c = z / N, p = p1(a * 4, b * 4, c * 4) * 0.55 + p2(a * 8, b * 8, c * 8) * 0.3 + p3(a * 16, b * 16, c * 16) * 0.15;
    const w = w1(a * 4, b * 4, c * 4) * 0.65 + w2(a * 8, b * 8, c * 8) * 0.35;
    out[k++] = cl((p * 0.55 + w * 0.6 - 0.25) * 1.5) * 255; out[k++] = cl(w2(a * 8, b * 8, c * 8) * 0.4 + w3(a * 12, b * 12, c * 12) * 0.6) * 255;
  }
  return out;
}

// ───────── erosión: 300.000 gotas sobre una COPIA del relieve real (la altura que se pedalea no cambia) ─────────
function erode(h0, N, cell, drops) {
  const h = Float32Array.from(h0), flow = new Float32Array(N * N), dep = new Float32Array(N * N), r = rng(77), S = cell;
  for (let n = 0; n < drops; n++) {
    let x = 1 + r() * (N - 3), y = 1 + r() * (N - 3), dx = 0, dy = 0, v = 1, w = 1, sed = 0;
    for (let t = 0; t < 48; t++) {
      const i = x | 0, j = y | 0, u = x - i, q = y - j, k = j * N + i, a = h[k], b = h[k + 1], c = h[k + N], d = h[k + N + 1];
      const gx = ((b - a) * (1 - q) + (d - c) * q) / S, gy = ((c - a) * (1 - u) + (d - b) * u) / S, H = a * (1 - u) * (1 - q) + b * u * (1 - q) + c * (1 - u) * q + d * u * q;
      dx = dx * 0.15 - gx * 0.85; dy = dy * 0.15 - gy * 0.85; const L = Math.hypot(dx, dy); if (L < 1e-5) break; dx /= L; dy /= L;
      x += dx; y += dy; flow[k] += w;
      if (x < 1 || y < 1 || x >= N - 2 || y >= N - 2) break;
      const i2 = x | 0, j2 = y | 0, u2 = x - i2, q2 = y - j2, k2 = j2 * N + i2;
      const H2 = h[k2] * (1 - u2) * (1 - q2) + h[k2 + 1] * u2 * (1 - q2) + h[k2 + N] * (1 - u2) * q2 + h[k2 + N + 1] * u2 * q2, dH = H2 - H;
      const cap = Math.max(-dH / S, 0.01) * v * w * 4;
      if (sed > cap || dH > 0) { const m = dH > 0 ? Math.min(dH, sed) : (sed - cap) * 0.3; sed -= m; h[k] += m * (1 - u) * (1 - q); h[k + 1] += m * u * (1 - q); h[k + N] += m * (1 - u) * q; h[k + N + 1] += m * u * q; dep[k] += m; }
      else { const m = Math.min((cap - sed) * 0.3, -dH * 0.5); sed += m; h[k] -= m * (1 - u) * (1 - q); h[k + 1] -= m * u * (1 - q); h[k + N] -= m * (1 - u) * q; h[k + N + 1] -= m * u * q; dep[k] -= m * 0.35; }
      v = Math.sqrt(Math.max(0.01, v * v - dH / S)); w *= 0.975;
    }
  }
  // derrumbe: lo que pasa de 40° se suelta y se junta al pie
  const T = Math.tan(40 * Math.PI / 180) * S;
  for (let it = 0; it < 6; it++) for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
    const k = y * N + x; let b = k, m = 0; for (const o of [1, -1, N, -N]) { const d = h[k] - h[k + o]; if (d > m) { m = d; b = k + o; } }
    if (m > T) { const e = (m - T) * 0.4; h[k] -= e; h[b] += e; dep[b] += e; }
  }
  const norm = (a, lo, f) => { const s = []; for (let i = 0; i < a.length; i += 31) { const v = f(a[i]); if (v > 0) s.push(v); } s.sort((p, q) => p - q); const hi = s[(s.length * 0.985) | 0] || 1, o = new Float32Array(a.length); for (let i = 0; i < a.length; i++) o[i] = cl((f(a[i]) - lo) / hi); return o; };
  return { flow: norm(flow, 0, (v) => Math.log1p(v)), dep: norm(dep, 0, (v) => Math.max(0, v)) };
}
// sombra del relieve: para cada celda, cuánto asoma el sol por encima de las crestas (borde suave)
function horizon(h, N, cx, cz, sun) {
  const out = new Float32Array(N * N), L = Math.hypot(sun[0], sun[2]) || 1e-4, tan = sun[1] / L, st = Math.min(cx, cz), ux = sun[0] / L * st / cx, uz = sun[2] / L * st / cz;
  let mx = -1e9; for (const v of h) if (v > mx) mx = v;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const h0 = h[y * N + x] + 1.5; let s = 1, a = x, b = y;
    for (let t = 1, d = st; ; t++) {
      const g = t < 40 ? 1 : 2; a += ux * g; b += uz * g; if (g === 2) d += st; if (a < 0 || b < 0 || a >= N - 1 || b >= N - 1) break;
      const ray = h0 + tan * d; if (ray > mx) break;
      const i = a | 0, j = b | 0, u = a - i, q = b - j, k = j * N + i, H = (h[k] * (1 - u) + h[k + 1] * u) * (1 - q) + (h[k + N] * (1 - u) + h[k + N + 1] * u) * q;
      s = Math.min(s, 0.5 + (ray - H) / d * 22); if (s <= 0) { s = 0; break; } d += st;
    }
    out[y * N + x] = cl(s);
  }
  return out;
}

// ───────── cielo: dispersión simple de Rayleigh + Mie ─────────
const RE = 6371e3, RA = 6431e3, BR = [5.8e-6, 13.5e-6, 33.1e-6], BO = [0.65e-6, 1.9e-6, 0.085e-6];
function hit(py, dy, R) { const b = py * dy, c = py * py - R * R, d = b * b - c; return d < 0 ? -1 : -b + Math.sqrt(d); }
function sky(sun, haze) {
  const W = 128, H = 96, out = new Float32Array(W * H * 4), BM = 9e-6 * haze, py = RE + 300, g = 0.78;
  const tr = (x, y, z, n) => { // profundidad óptica hacia el sol
    const R = Math.hypot(x, y, z), mu = (x * sun[0] + y * sun[1] + z * sun[2]) / R; const L = hit(R, mu, RA), ds = L / n; let a = 0, b = 0, o = 0;
    for (let i = 0; i < n; i++) { const t = (i + 0.5) * ds, h = Math.sqrt(R * R + t * t + 2 * R * mu * t) - RE; if (h < -8000) return null; a += Math.exp(-h / 8000) * ds; b += Math.exp(-h / 1200) * ds; o += Math.max(0, 1 - Math.abs(h - 25000) / 15000) * ds; }
    return [a, b, o]; };
  const ray = (dx, dy, dz) => {
    const L = Math.min(hit(py, dy, RA), 600e3), n = 20, mu = dx * sun[0] + dy * sun[1] + dz * sun[2], pr = 0.0597 * (1 + mu * mu), pm = 0.1194 * ((1 - g * g) * (1 + mu * mu)) / ((2 + g * g) * Math.pow(1 + g * g - 2 * g * mu, 1.5));
    let or = 0, om = 0, oo = 0, prev = 0; const c = [0, 0, 0], am = [0, 0, 0];
    for (let i = 0; i < n; i++) { const e = Math.pow((i + 1) / n, 2) * L, ds = e - prev, t = prev + ds / 2; prev = e;
      const x = dx * t, y = py + dy * t, z = dz * t, h = Math.max(0, Math.hypot(x, y, z) - RE), hr = Math.exp(-h / 8000) * ds, hm = Math.exp(-h / 1200) * ds; or += hr; om += hm; oo += Math.max(0, 1 - Math.abs(h - 25000) / 15000) * ds;
      const s = tr(x, y, z, 7);
      for (let k = 0; k < 3; k++) { const v = Math.exp(-(BR[k] * or + BM * 1.1 * om + BO[k] * oo)); am[k] += v * (BR[k] * hr + BM * hm);
        if (s) { const T = Math.exp(-(BR[k] * (or + s[0]) + BM * 1.1 * (om + s[1]) + BO[k] * (oo + s[2]))); c[k] += T * (BR[k] * hr * pr + BM * hm * pm); } } }
    for (let k = 0; k < 3; k++) c[k] += am[k] * [0.010, 0.014, 0.020][k] * cl(sun[1] * 3 + 0.3); // luz rebotada varias veces
    return c; };
  let avg = 0, cnt = 0; const irr = [0, 0, 0]; let wi = 0;
  for (let j = 0; j < H; j++) { const s = (j + 0.5) / H * 2 - 1, el = Math.max(0.004, s * Math.abs(s) * 1.5708), ce = Math.cos(el), se = Math.sin(el);
    for (let i = 0; i < W; i++) { const k = 4 * (j * W + i); if (s < 0) continue; const a = (i + 0.5) / W * 6.2831853 - Math.PI, c = ray(Math.cos(a) * ce, se, Math.sin(a) * ce); out[k] = c[0]; out[k + 1] = c[1]; out[k + 2] = c[2]; out[k + 3] = 1;
      const l = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2], w = ce * se * s; if (el > 0.1 && el < 0.9) { avg += l; cnt++; } for (let q = 0; q < 3; q++) irr[q] += c[q] * w; wi += w; } }
  for (let j = 0; j < H / 2; j++) for (let i = 0; i < W; i++) for (let q = 0; q < 4; q++) out[4 * (j * W + i) + q] = out[4 * ((H / 2) * W + i) + q]; // bajo el horizonte: mismo color, sin línea dura
  const K = 0.5 / (avg / cnt); for (let i = 0; i < out.length; i++) if (i % 4 < 3) out[i] *= K;
  const s = tr(0, py, 0, 24) || [1e7, 1e7, 1e5], sc = BR.map((b, k) => Math.exp(-(b * s[0] + BM * 1.1 * s[1] + BO[k] * s[2]))), m = Math.max(...sc) || 1;
  return { W, H, data: out, sun: sc.map((v) => v / m), irr: irr.map((v) => v / wi * K) };
}

onmessage = ({ data: m }) => {
  let r = null;
  if (m.op === "ruido") r = { n2: noise2(), n3: noise3() };
  else if (m.op === "erosion") r = erode(m.h, m.N, m.cell, m.drops);
  else if (m.op === "horizonte") r = { s: horizon(m.h, m.N, m.cx, m.cz, m.sun) };
  else if (m.op === "cielo") r = sky(m.sun, m.haze);
  postMessage({ id: m.id, r });
};
