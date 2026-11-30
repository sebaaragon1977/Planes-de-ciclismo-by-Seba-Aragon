/* RutaViva — tipo de bici: Ruta (7 kg), Gravel (9 kg) o MTB (10,5 kg).
   Cambia el peso, la resistencia a la rodadura de las cubiertas y la postura (aerodinámica):
   - Simulación sin rodillo: entra directo en la física (peso, Crr, CdA).
   - Rodillo FTMS (Bluetooth): el rodillo no sabe cuánto pesa la bici, así que la pendiente que se le manda se
     multiplica por (ciclista + bici) / (ciclista + 7 kg) y se le suma la diferencia de rodadura como pendiente extra.
   - Rodillo ANT+ FE-C: se le reenvía el peso de la bici en la configuración de usuario.
   En las rutas de tierra (ej. Río Pinto) la rodadura es mayor, y si estabas con la de ruta pasa sola a Gravel.
   Visual: cubiertas más anchas y con taco para Gravel y MTB. */
(() => {
  "use strict";
  const LS = "rv_bici_tipo";
  const TYPES = {
    ruta:   { kg: 7,   crr: 0.0040, crrTierra: 0.0100, cda: 0.32, tube: 0.034, es: "Ruta",   en: "Road",   pt: "Estrada" },
    gravel: { kg: 9,   crr: 0.0055, crrTierra: 0.0080, cda: 0.34, tube: 0.046, es: "Gravel", en: "Gravel", pt: "Gravel" },
    mtb:    { kg: 10.5, crr: 0.0070, crrTierra: 0.0085, cda: 0.38, tube: 0.058, es: "MTB",    en: "MTB",    pt: "MTB" },
  };
  const REF_KG = 7, BASE_CRR = 0.004;
  const TXT = {
    es: { t: "Tipo de bici", auto: "Ruta de tierra: pasé a Gravel (podés elegir MTB)", set: (n, kg) => `Bici: ${n} · ${kg} kg` },
    en: { t: "Bike type", auto: "Dirt route: switched to Gravel (you can pick MTB)", set: (n, kg) => `Bike: ${n} · ${kg} kg` },
    pt: { t: "Tipo de bike", auto: "Rota de terra: mudei para Gravel (pode escolher MTB)", set: (n, kg) => `Bike: ${n} · ${kg} kg` },
  };
  const lang = () => (["es", "en", "pt"].includes(document.documentElement.lang) ? document.documentElement.lang : "es");
  const ls = { get: (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
  let tipo = TYPES[ls.get(LS, "ruta")] ? ls.get(LS, "ruta") : "ruta";
  let autoFrom = null; // tipo elegido antes de que una ruta de tierra lo pasara a gravel

  const S = () => window.__S, R = () => window.__R;
  const tierra = () => !!(window.__TIERRA && window.__TIERRA.on);

  function apply(silent) {
    const s = S(); if (!s) return;
    const t = TYPES[tipo];
    s.bikeMass = t.kg; s.cda = t.cda; s.crr = tierra() ? t.crrTierra : t.crr;
    s.massK = (s.riderMass + t.kg) / (s.riderMass + REF_KG);
    s.crrAdd = Math.round((s.crr - BASE_CRR) * 1e4) / 1e4;
    s.bikeType = tipo;
    const nb = document.getElementById("numBike"); if (nb) nb.value = t.kg;
    try { const o = JSON.parse(localStorage.getItem("rodillo3d") || "{}"); o.bikeMass = t.kg; localStorage.setItem("rodillo3d", JSON.stringify(o)); } catch {}
    if (s.trainer && s.trainer.kind === "ant") s.trainer.gotData = false; // reenvía la config de usuario con el peso nuevo
    s.sentGrade = null; // que mande la pendiente corregida ya
    paint();
    if (!silent && R() && R().toast) R().toast(TXT[lang()].set(t[lang()], String(t.kg).replace(".", lang() === "en" ? "." : ",")));
  }
  function choose(k, silent) { if (!silent && k !== "ruta" && window.__PREMIUM && !window.__PREMIUM.allow("bici")) return; tipo = k; autoFrom = null; ls.set(LS, k); apply(silent); }

  // ───── botón en el panel ─────
  function paint() {
    document.querySelectorAll(".rv-bt-b").forEach((b) => {
      const on = b.dataset.k === tipo;
      b.style.background = on ? "#22c55e" : "rgba(255,255,255,.08)"; b.style.color = on ? "#06210f" : "inherit"; b.style.fontWeight = on ? "700" : "500";
    });
    const l = document.getElementById("rvBtLbl"); if (l) l.textContent = TXT[lang()].t;
    document.querySelectorAll(".rv-bt-b").forEach((b) => { const t = TYPES[b.dataset.k]; b.textContent = `${t[lang()]} · ${String(t.kg).replace(".", lang() === "en" ? "." : ",")} kg`; });
    const chip = document.getElementById("rvBtChip"); if (chip) chip.textContent = "🚲 " + TYPES[tipo][lang()];
  }
  function addUI() {
    if (document.getElementById("rvBiciTipo")) return;
    const nb = document.getElementById("numBike"); if (!nb) return;
    const row = nb.closest(".row") || nb.parentElement;
    const box = document.createElement("div"); box.id = "rvBiciTipo"; box.style.cssText = "margin:8px 0 4px";
    box.innerHTML = `<label>🚲 <b id="rvBtLbl"></b></label><div style="display:flex;gap:6px;margin-top:4px;flex-wrap:wrap">${Object.keys(TYPES).map((k) => `<button type="button" class="rv-bt-b" data-k="${k}" style="flex:1;min-width:84px;padding:7px 6px;border-radius:9px;border:1px solid rgba(255,255,255,.18);cursor:pointer;font:inherit;font-size:13px"></button>`).join("")}</div>`;
    row.parentElement.insertBefore(box, row);
    box.querySelectorAll(".rv-bt-b").forEach((b) => (b.onclick = () => choose(b.dataset.k)));
    // si alguien escribe a mano el peso, se respeta (sin cambiar de tipo)
    nb.addEventListener("change", () => { const s = S(); if (s) s.massK = (s.riderMass + s.bikeMass) / (s.riderMass + REF_KG); });
    const nr = document.getElementById("numRider"); if (nr) nr.addEventListener("change", () => setTimeout(() => apply(true), 0));
    // chip rápido en pantalla: toca para cambiar
    const chip = document.createElement("button"); chip.id = "rvBtChip"; chip.type = "button"; chip.title = "Tipo de bici";
    chip.style.cssText = "position:fixed;left:316px;top:58px;z-index:30;padding:6px 11px;border-radius:999px;border:1px solid rgba(255,255,255,.25);background:rgba(15,23,42,.72);color:#fff;font:600 13px system-ui;cursor:pointer;backdrop-filter:blur(6px)";
    chip.onclick = () => { const ks = Object.keys(TYPES); choose(ks[(ks.indexOf(tipo) + 1) % ks.length]); };
    document.body.appendChild(chip);
    new MutationObserver(paint).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
    paint();
  }

  // ───── cubiertas: más anchas y con taco ─────
  let knobTex = null;
  function knobs() {
    if (knobTex) return knobTex;
    const c = document.createElement("canvas"); c.width = 256; c.height = 32; const g = c.getContext("2d");
    g.fillStyle = "#1b1b1b"; g.fillRect(0, 0, 256, 32);
    for (let i = 0; i < 64; i++) { g.fillStyle = i % 2 ? "#0c0c0c" : "#2c2c2c"; g.fillRect(i * 4, (i % 2) * 6 + 6, 3, 14); }
    knobTex = new (R().T.CanvasTexture)(c); knobTex.wrapS = knobTex.wrapT = 1000; return knobTex;
  }
  function tires() {
    const r = R(); if (!r || !r.rider) return;
    const want = TYPES[tipo].tube;
    const scene = r.scene || r.rider.parent;
    const roots = []; (scene || r.rider).traverse((o) => { if (o.userData && o.userData.bike && o.userData.wheels) roots.push(o); });
    if (!roots.length) roots.push(r.rider);
    roots.forEach((root) => root.traverse((o) => {
      if (!o.isMesh || !o.geometry || o.geometry.type !== "TorusGeometry") return;
      const p = o.geometry.parameters;
      if (!o.userData.rvTire) { if (Math.abs(p.tube - 0.034) > 0.004) return; o.userData.rvTire = { r: p.radius + p.tube, mat: o.material }; }
      if (Math.abs(o.geometry.parameters.tube - want) < 1e-4) return;
      const T = r.T, outer = o.userData.rvTire.r;
      o.geometry.dispose(); o.geometry = new T.TorusGeometry(outer - want, want, 10, 72);
      if (tipo === "ruta") o.material = o.userData.rvTire.mat;
      else { if (!o.userData.rvKnob) { o.userData.rvKnob = o.userData.rvTire.mat.clone(); o.userData.rvKnob.map = knobs(); o.userData.rvKnob.color && o.userData.rvKnob.color.set(0xffffff); } o.material = o.userData.rvKnob; }
    }));
  }

  let lastTierra = null;
  function tick() {
    try {
      addUI();
      const s = S(); if (!s) return;
      const tr = tierra();
      if (tr !== lastTierra) {
        lastTierra = tr;
        if (tr && tipo === "ruta") { autoFrom = "ruta"; tipo = "gravel"; apply(true); if (R() && R().toast) R().toast("🚵 " + TXT[lang()].auto); }
        else if (!tr && autoFrom) { tipo = autoFrom; autoFrom = null; apply(true); }
        else apply(true);
      }
      if (s.bikeType !== tipo) apply(true);
      tires();
    } catch (e) { console.warn("[bicitipo]", e); }
  }
  window.__BICI = { get tipo() { return tipo; }, set: (k) => TYPES[k] && choose(k), TYPES };
  function start() { apply(true); setInterval(tick, 800); }
  if (window.__R) start(); else addEventListener("rodillo-listo", start, { once: true });
})();
