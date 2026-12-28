/* RutaViva — guía para conectar el rodillo.
   · Botón "Cómo conectar el rodillo" en Sensores: pasos según Bluetooth o pendrive ANT+, y diagnóstico en vivo.
   · Quien no tiene un pendrive ANT+ autorizado y toca "Conectar rodillo" elige primero cómo conectarse, en vez de caer
     en la lista de dispositivos USB. Con pendrive ya autorizado todo sigue igual: ANT+ directo.
   · Si el rodillo queda en "solo potencia" (no puede simular la pendiente), la guía se abre sola y explica qué hacer.
   No cambia la conexión ni el control del rodillo: solo lee su estado y usa los botones que ya existen. */
(() => {
  "use strict";
  const $ = (id) => document.getElementById(id), LS = "rv_conexion";
  const leer = () => { try { return localStorage.getItem(LS); } catch { return null; } }, guardar = (v) => { try { localStorage.setItem(LS, v); } catch {} };
  const TX = {
    es: {
      btn: "❓ Cómo conectar el rodillo", t: "Conectar el rodillo", sub: "Para sentir la pendiente, el rodillo tiene que dejar que RutaViva le cambie la resistencia.",
      antes: "Antes de empezar", prep: ["Usá <b>Google Chrome</b> o <b>Edge</b> en la compu (Mac o Windows).", "Enchufá el rodillo y prendé el Bluetooth de la compu.", "Cerrá Zwift, Bkool, Garmin y la app de la marca, también en el celular: el rodillo suele aceptar <b>una sola conexión</b>.", "Pedaleá unos segundos para despertarlo."],
      como: "¿Cómo te conectás?", ble: "Bluetooth", bleS: "Simula la pendiente si tu rodillo tiene FTMS: la mayoría de los Wahoo, Tacx, Elite y otros modernos.", ant: "Pendrive ANT+", antS: "Hace falta el USB enchufado. Es la opción para rodillos que por Bluetooth solo mandan potencia, como el Bkool Smart Pro 2.",
      noVincular: "No lo vincules desde la configuración de la compu: elegilo en la ventanita que abre el navegador y tocá <b>Vincular</b>.",
      est: "Estado", no: "Sin conectar", noS: "Elegí una opción de arriba.", con: "Conectando…", conS: "Elegí tu rodillo en la ventanita y pedaleá un poco.",
      ok: "Listo: el rodillo simula la pendiente", okS: "Elegí una ruta y largá: en las subidas se endurece solo.",
      pot: "Conectado, pero solo lee la potencia", potS: "Así ves los vatios, pero <b>la resistencia no cambia con la pendiente</b>. Probá esto, en orden:",
      potL: ["Si en la lista aparecía tu rodillo más de una vez, o también un medidor de potencia, reconectá y elegí el otro.", "Actualizá el rodillo desde la app de la marca: algunos suman el control por Bluetooth (FTMS) con una actualización.", "Algunos modelos, como el Bkool Smart Pro 2, por Bluetooth solo mandan potencia. Para la pendiente necesitan un <b>pendrive USB ANT+</b>."],
      rech: "Conectado, pero no cede el control", rechS: "Seguramente lo está usando otra app o tu reloj. Cerralos, desenchufá el rodillo 10 segundos y volvé a conectar.",
      erg: "Tenés un entrenamiento cargado: el rodillo sigue los vatios del entrenamiento y no la pendiente. Quitalo para rodar con la pendiente.", dif: "La «Dificultad de pendiente» está al {n} %: vas a sentir las subidas más suaves. Subila al 100 % para la pendiente real.",
      sin: "Este navegador no puede conectar rodillos", sinS: "Abrí RutaViva en una compu con Google Chrome o Edge.", falla: "Sigue sin andar: avisar a RutaViva", cerrar: "Cerrar", listo: "A pedalear" },
    en: {
      btn: "❓ How to connect your trainer", t: "Connect your trainer", sub: "To feel the gradient, your trainer has to let RutaViva change its resistance.",
      antes: "Before you start", prep: ["Use <b>Google Chrome</b> or <b>Edge</b> on a computer (Mac or Windows).", "Plug the trainer in and turn on the computer's Bluetooth.", "Close Zwift, Bkool, Garmin and the brand's app, on your phone too: most trainers accept <b>only one connection</b>.", "Pedal for a few seconds to wake it up."],
      como: "How will you connect?", ble: "Bluetooth", bleS: "Simulates the gradient if your trainer has FTMS: most Wahoo, Tacx, Elite and other modern ones.", ant: "ANT+ USB stick", antS: "Needs the USB stick plugged in. Use it for trainers that only send power over Bluetooth, such as the Bkool Smart Pro 2.",
      noVincular: "Don't pair it in your computer's settings: pick it in the browser pop-up and click <b>Pair</b>.",
      est: "Status", no: "Not connected", noS: "Choose an option above.", con: "Connecting…", conS: "Pick your trainer in the pop-up and pedal a little.",
      ok: "Ready: your trainer simulates the gradient", okS: "Pick a route and go: it gets harder on the climbs.",
      pot: "Connected, but reading power only", potS: "You'll see your watts, but <b>resistance won't follow the gradient</b>. Try this, in order:",
      potL: ["If your trainer was listed more than once, or a power meter was listed too, reconnect and pick the other one.", "Update the trainer in the brand's app: some models gain Bluetooth control (FTMS) with an update.", "Some models, such as the Bkool Smart Pro 2, only send power over Bluetooth. For gradient they need an <b>ANT+ USB stick</b>."],
      rech: "Connected, but it won't hand over control", rechS: "Another app or your watch is probably using it. Close them, unplug the trainer for 10 seconds and connect again.",
      erg: "You have a workout loaded: the trainer follows the workout's watts, not the gradient. Remove it to ride with the gradient.", dif: "Gradient difficulty is set to {n}%, so climbs feel easier. Raise it to 100% for the real gradient.",
      sin: "This browser can't connect trainers", sinS: "Open RutaViva on a computer with Google Chrome or Edge.", falla: "Still not working: tell RutaViva", cerrar: "Close", listo: "Let's ride" },
    pt: {
      btn: "❓ Como conectar o rolo", t: "Conectar o rolo", sub: "Para sentir a inclinação, o rolo precisa deixar o RutaViva mudar a resistência.",
      antes: "Antes de começar", prep: ["Use <b>Google Chrome</b> ou <b>Edge</b> no computador (Mac ou Windows).", "Ligue o rolo na tomada e ative o Bluetooth do computador.", "Feche Zwift, Bkool, Garmin e o app da marca, também no celular: o rolo costuma aceitar <b>uma só conexão</b>.", "Pedale alguns segundos para acordá-lo."],
      como: "Como você vai conectar?", ble: "Bluetooth", bleS: "Simula a inclinação se o rolo tiver FTMS: a maioria dos Wahoo, Tacx, Elite e outros modernos.", ant: "Pendrive ANT+", antS: "Precisa do USB conectado. É a opção para rolos que por Bluetooth só enviam potência, como o Bkool Smart Pro 2.",
      noVincular: "Não pareie nas configurações do computador: escolha o rolo na janelinha do navegador e clique em <b>Parear</b>.",
      est: "Estado", no: "Desconectado", noS: "Escolha uma opção acima.", con: "Conectando…", conS: "Escolha seu rolo na janelinha e pedale um pouco.",
      ok: "Pronto: o rolo simula a inclinação", okS: "Escolha uma rota e comece: nas subidas ele fica mais pesado.",
      pot: "Conectado, mas só lê a potência", potS: "Você vê os watts, mas <b>a resistência não muda com a inclinação</b>. Tente isto, em ordem:",
      potL: ["Se o rolo aparecia mais de uma vez na lista, ou havia também um medidor de potência, reconecte e escolha o outro.", "Atualize o rolo no app da marca: alguns ganham controle por Bluetooth (FTMS) com uma atualização.", "Alguns modelos, como o Bkool Smart Pro 2, só enviam potência por Bluetooth. Para a inclinação precisam de um <b>pendrive USB ANT+</b>."],
      rech: "Conectado, mas não cede o controle", rechS: "Provavelmente outro app ou seu relógio está usando o rolo. Feche-os, tire o rolo da tomada por 10 segundos e conecte de novo.",
      erg: "Há um treino carregado: o rolo segue os watts do treino, não a inclinação. Remova-o para pedalar com a inclinação.", dif: "A dificuldade de inclinação está em {n}%: as subidas ficam mais leves. Coloque 100% para a inclinação real.",
      sin: "Este navegador não conecta rolos", sinS: "Abra o RutaViva num computador com Google Chrome ou Edge.", falla: "Ainda não funciona: avisar o RutaViva", cerrar: "Fechar", listo: "Vamos pedalar" } };
  const tx = () => TX[document.documentElement.lang] || TX.es;

  // ───────── estado del rodillo (solo lectura) ─────────
  let desde = 0, ultimo = null, espera = 0;
  function estado() {
    if (!navigator.bluetooth && (!navigator.usb || /iPhone|iPad|iPod/i.test(navigator.userAgent))) return "sin";
    const t = window.__S && window.__S.trainer; if (t !== ultimo) { ultimo = t; desde = Date.now(); }
    if (!t) return Date.now() < espera ? "con" : "no";
    if (t.kind === "ant") return t.gotData ? "ok" : "con";
    if (!t.mode) return "con";
    if (t.mode === "ftms") return t.simFailed ? "pot" : t.controlOk ? "ok" : Date.now() - desde > 11000 ? "rech" : "con";
    return Date.now() - desde > 8000 ? "pot" : "con"; // le da tiempo a probar el control alternativo (FE-C por Bluetooth)
  }

  const css = document.createElement("style");
  css.textContent = `#rv-conexion h3{font-size:14px;margin:18px 0 8px}#rv-conexion ol,#rv-conexion ul{margin:0;padding-left:20px;font-size:14px;line-height:1.5}#rv-conexion li{margin:0 0 5px}
#rv-conexion .cx-op{display:flex;gap:9px}#rv-conexion .cx-op button{flex:1;display:flex;flex-direction:column;align-items:flex-start;gap:3px;text-align:left;padding:12px 13px;border-radius:11px;border:1px solid #33415a;background:#1a2230;color:inherit;font:inherit;cursor:pointer}#rv-conexion .cx-op button.pr{background:var(--acc,#ff6a2b);border-color:transparent;color:#fff}
#rv-conexion .cx-op b{font-size:15px}#rv-conexion .cx-op span{font-size:12.5px;line-height:1.35;opacity:.92}#rv-conexion .cx-op button:disabled{opacity:.45;cursor:default}#rv-conexion button:focus-visible{outline:2px solid #fff;outline-offset:2px}
#rv-conexion .cx-n{font-size:13px;line-height:1.45;color:var(--mut,#9fb0c3);margin:9px 0 0}#rv-conexion .cx-e{border-radius:11px;padding:12px 14px;background:#1a2230;font-size:14px;line-height:1.5}#rv-conexion .cx-e>.cx-t{display:block;font-size:15px}#rv-conexion{z-index:10000!important}
#rv-conexion .cx-e.ok{background:#12382a}#rv-conexion .cx-e.pot,#rv-conexion .cx-e.rech,#rv-conexion .cx-e.sin{background:#43300f}#rv-conexion .cx-e ol{margin-top:7px}#rv-conexion .cx-av{margin-top:9px;font-size:13px}
#rv-conexion .cx-pie{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:18px}#rv-conexion .cx-pie .cx-x{padding:10px 18px;border-radius:9px;border:0;background:#2a3547;color:#fff;font:inherit;font-weight:600;cursor:pointer}#rv-conexion .cx-f{background:none;border:0;padding:6px 0;color:var(--mut,#9fb0c3);font:inherit;font-size:13px;text-decoration:underline;cursor:pointer;text-align:left}
@media(max-width:480px){#rv-conexion .cx-op{flex-direction:column}}`;
  document.head.append(css);

  let modal = null, foco = null, pintado = "";
  function pintar() {
    if (!modal) return; const e = estado(), w = tx(), S = window.__S || {}, avisos = [];
    if (e === "ok") { if (S.workout) avisos.push(w.erg); else if (S.difficulty < .95) avisos.push(w.dif.replace("{n}", Math.round(S.difficulty * 100))); }
    const firma = [e, document.documentElement.lang, avisos.join()].join("|"); if (firma === pintado) return; pintado = firma;
    const c = modal.querySelector(".cx-e"), icono = { ok: "✅ ", pot: "⚠️ ", rech: "⚠️ ", sin: "⚠️ " }[e] || ""; c.className = "cx-e " + e;
    c.innerHTML = `<b class="cx-t">${icono}${w[e]}</b>${w[e + "S"]}${e === "pot" ? `<ol>${w.potL.map((x) => `<li>${x}</li>`).join("")}</ol>` : ""}${avisos.map((a) => `<div class="cx-av">⚠️ ${a}</div>`).join("")}`;
    modal.querySelector(".cx-x").textContent = e === "ok" ? w.listo : w.cerrar;
  }
  function cerrar() { if (!modal) return; modal.remove(); modal = null; pintado = ""; if (foco && foco.isConnected) foco.focus(); }
  function abrir() {
    if (modal) return; const w = tx(); foco = document.activeElement;
    modal = document.createElement("div"); modal.id = "rv-conexion"; modal.className = "rv-modal rv-own"; modal.setAttribute("role", "dialog"); modal.setAttribute("aria-modal", "true"); modal.setAttribute("aria-label", w.t);
    modal.innerHTML = `<div class="rv-card wide"><h2>${w.t}</h2><div class="sub">${w.sub}</div><h3>${w.antes}</h3><ul>${w.prep.map((x) => `<li>${x}</li>`).join("")}</ul>
      <h3>${w.como}</h3><div class="cx-op"><button type="button" class="pr" data-c="ble"><b>${w.ble}</b><span>${w.bleS}</span></button><button type="button" data-c="ant"><b>${w.ant}</b><span>${w.antS}</span></button></div><p class="cx-n">${w.noVincular}</p>
      <h3>${w.est}</h3><div class="cx-e" aria-live="polite"></div><div class="cx-pie"><button type="button" class="cx-f">${w.falla}</button><button type="button" class="cx-x"></button></div></div>`;
    const [b, a] = modal.querySelectorAll("[data-c]"), cel = /iPhone|iPad|iPod/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1); b.disabled = !navigator.bluetooth; a.disabled = !navigator.usb || cel;
    b.onclick = () => { guardar("ble"); espera = Date.now() + 25000; $("btnBle").click(); pintar(); };
    a.onclick = () => { guardar("ant"); espera = Date.now() + 25000; $("btnAnt").click(); pintar(); };
    modal.querySelector(".cx-x").onclick = cerrar; modal.addEventListener("click", (e) => { if (e.target === modal) cerrar(); });
    modal.querySelector(".cx-f").onclick = () => { cerrar(); if (window.rvAyudaFalla) window.rvAyudaFalla(); };
    document.body.append(modal); pintar(); (b.disabled ? modal.querySelector(".cx-x") : b).focus();
  }
  addEventListener("keydown", (e) => { if (modal && e.key === "Escape") { e.stopPropagation(); cerrar(); } }, true);

  // ───────── botón en Sensores y primer toque de "Conectar rodillo" ─────────
  const bt = $("btnTrainer"); if (!bt) return;
  const fila = document.createElement("div"); fila.className = "row rv-own"; const guia = document.createElement("button"); guia.type = "button"; guia.id = "btnGuiaRodillo"; guia.onclick = abrir; fila.append(guia); bt.closest(".row").before(fila);
  const rotular = () => { guia.textContent = tx().btn; if (modal) { cerrar(); abrir(); } }; rotular(); new MutationObserver(rotular).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  let pendrive = false; const mirar = () => navigator.usb && navigator.usb.getDevices().then((d) => { pendrive = d.length > 0; }, () => {}); mirar(); if (navigator.usb) navigator.usb.addEventListener("connect", mirar);
  bt.addEventListener("click", (e) => {
    const S = window.__S || {}; if (!e.isTrusted || pendrive || S.trainer || S.antFailed) return; // con pendrive autorizado: como siempre, ANT+ primero
    e.stopImmediatePropagation(); e.preventDefault(); if (leer() === "ble" && navigator.bluetooth) $("btnBle").click(); else abrir();
  }, true);

  // ───────── aviso solo cuando queda sin control ─────────
  let avisado = null;
  setInterval(() => { const e = estado(), t = window.__S && window.__S.trainer; if ((e === "pot" || e === "rech") && t && t !== avisado) { avisado = t; if (!window.__S.riding) abrir(); } pintar(); }, 900);
  window.rvConexion = { abrir, cerrar, estado };
})();
