/* RutaViva — Plan de entrenamiento personal + calendario.
   El ciclista carga objetivo, fecha, días y horas disponibles, peso, FTP y FC máx (las de "Pruebas y zonas" se
   completan solas) y la app arma un plan periodizado hasta la fecha del objetivo:
   - Base → Construcción → Específico → Descarga (taper), en bloques 3:1 (3 semanas de carga, 1 de recuperación).
   - Distribución de intensidad piramidal en la base y polarizada en las últimas 12 semanas: los ciclistas de élite
     entrenan sobre todo piramidal (Sperlich, Matzka y Holmberg 2023) y el polarizado mejora más el VO2pico en
     intervenciones de menos de 12 semanas (Oliveira, Boppre y Fonseca, Sports Med 2024).
   - Taper de 8–14 días bajando el volumen 41–60 % sin bajar intensidad ni frecuencia (Bosquet 2007; Wang 2023).
   - Sesiones clave: 30/15 de Rønnestad, 4×8' de Seiler, sweet spot y umbral (Allen y Coggan, 3.ª ed.; Friel, 5.ª ed.).
   Cada día del calendario se puede hacer en la pantalla de entrenamiento estructurado (ERG) o en cualquier ruta
   (ERG sobre la ruta: el rodillo pone la potencia del bloque y el paisaje es el de la ruta). Se marca hecho solo
   cuando el entrenamiento termina. El plan queda guardado en el dispositivo, por usuario. */
(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const S = () => window.__S, R = () => window.__R;
  const lang = () => (["es", "en", "pt"].includes(document.documentElement.lang) ? document.documentElement.lang : "es");
  const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
  const uid = () => (window.__RV && window.__RV.user && window.__RV.user.id) || "local";
  const KEY = () => "rv_plan_" + uid();
  const el = (h) => { const t = document.createElement("template"); t.innerHTML = h.trim(); return t.content.firstChild; };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

  const TX = {
    es: {
      btn: "🗓️ Plan de entrenamiento", title: "🗓️ Tu plan de entrenamiento", goal: "Objetivo", date: "Fecha del objetivo", days: "Días que podés entrenar",
      hours: "Horas por semana", longMax: "Salida más larga posible", weight: "Peso (kg)", ftp: "FTP (W)", fcmax: "FC máx (ppm)", lthr: "FC umbral (ppm)",
      level: "Experiencia", gen: "Armar mi plan", regen: "Rehacer el plan", fromTests: "FTP y FC tomadas de tus pruebas. Podés cambiarlas.",
      noFtp: "Si no hiciste el test de FTP, hacelo primero (Pruebas y zonas): todo el plan se calcula sobre tu FTP.",
      goals: { fondo: "Gran fondo / larga distancia", mtb: "Carrera MTB / gravel", subida: "Subidas / puertos", crono: "Contrarreloj / subir FTP", salud: "Salud y base aeróbica" },
      levels: { ini: "Empiezo", mid: "Intermedio", adv: "Avanzado" },
      dn: ["Lu", "Ma", "Mi", "Ju", "Vi", "Sá", "Do"], week: "Semana", phase: { base: "Base", build: "Construcción", spec: "Específico", taper: "Descarga", rec: "Recuperación" },
      doErg: "▶ Pantalla de entrenamiento", doRoute: "🗺️ Hacerlo en una ruta", done: "✓ Hecho", undo: "Desmarcar", rest: "Descanso", today: "Hoy",
      tss: "TSS", dur: "Duración", ifl: "IF", event: "🏁 ¡Día del objetivo!", pickRoute: "Elegí la ruta: el entrenamiento ya está cargado y el rodillo va a seguir la potencia de cada bloque.",
      summary: (w, h, n) => `${w} semanas · ${h} h por semana de promedio · ${n} sesiones`, sources: "Basado en", wkg: "W/kg", ftpTest: "Retest de FTP",
      tooSoon: "Faltan menos de 3 semanas: armé un bloque corto de puesta a punto.", why: "Por qué este plan",
      cad: "Cadencia", hrz: "Pulso", loaded: "Entrenamiento cargado: tocá Empezar.", none: "Todavía no armaste un plan.",
    },
    en: {
      btn: "🗓️ Training plan", title: "🗓️ Your training plan", goal: "Goal", date: "Goal date", days: "Days you can train",
      hours: "Hours per week", longMax: "Longest possible ride", weight: "Weight (kg)", ftp: "FTP (W)", fcmax: "Max HR (bpm)", lthr: "Threshold HR (bpm)",
      level: "Experience", gen: "Build my plan", regen: "Rebuild plan", fromTests: "FTP and HR taken from your tests. You can change them.",
      noFtp: "If you haven't done the FTP test, do it first (Tests & zones): the whole plan is based on your FTP.",
      goals: { fondo: "Gran fondo / long distance", mtb: "MTB / gravel race", subida: "Climbs", crono: "Time trial / raise FTP", salud: "Health & aerobic base" },
      levels: { ini: "Beginner", mid: "Intermediate", adv: "Advanced" },
      dn: ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"], week: "Week", phase: { base: "Base", build: "Build", spec: "Specific", taper: "Taper", rec: "Recovery" },
      doErg: "▶ Workout screen", doRoute: "🗺️ Ride it on a route", done: "✓ Done", undo: "Unmark", rest: "Rest", today: "Today",
      tss: "TSS", dur: "Duration", ifl: "IF", event: "🏁 Goal day!", pickRoute: "Pick the route: the workout is loaded and the trainer will hold each block's power.",
      summary: (w, h, n) => `${w} weeks · ${h} h/week average · ${n} sessions`, sources: "Based on", wkg: "W/kg", ftpTest: "FTP retest",
      tooSoon: "Less than 3 weeks left: here's a short sharpening block.", why: "Why this plan",
      cad: "Cadence", hrz: "HR", loaded: "Workout loaded: press Start.", none: "You haven't built a plan yet.",
    },
  };
  TX.pt = { ...TX.es, btn: "🗓️ Plano de treino", title: "🗓️ Seu plano de treino", gen: "Montar meu plano", doErg: "▶ Tela de treino", doRoute: "🗺️ Fazer numa rota", rest: "Descanso", today: "Hoje" };
  const t = (k) => (TX[lang()] || TX.es)[k] ?? TX.es[k];

  // ───────── biblioteca de sesiones (fracciones de FTP, duraciones en minutos) ─────────
  // Cada paso: [minutos, %FTP, etiqueta, cadencia]
  const W = (m, p, l, c) => ({ m, p, l, c });
  const warm = (m = 10) => [W(m * 0.6, 0.5, "Calentamiento", "85–95"), W(m * 0.4, 0.65, "Calentamiento", "90")];
  const cool = (m = 8) => [W(m, 0.45, "Vuelta a la calma", "85")];
  const reps = (n, on, rest) => { const o = []; for (let i = 0; i < n; i++) { o.push(...on.map((x) => ({ ...x, l: `${x.l} ${i + 1}/${n}` }))); if (i < n - 1 && rest) o.push(...rest); } return o; };
  const SES = {
    z2: (min) => ({ id: "z2", name: "Fondo aeróbico Z2", kind: "end", desc: "Ritmo conversable, cadencia suelta. Construye mitocondrias y quema de grasas (zona 2).", steps: [...warm(8), W(Math.max(15, min - 14), 0.68, "Z2 constante", "85–95"), ...cool(6)] }),
    long: (min) => ({ id: "long", name: "Fondo largo", kind: "end", desc: "La salida larga de la semana: Z2 con algún tramo en tempo. Practicá comer y tomar cada 20 minutos.", steps: [...warm(10), ...reps(Math.max(1, Math.floor((min - 20) / 45)), [W(35, 0.67, "Z2", "85–95"), W(10, 0.8, "Tempo", "80–90")], null), ...cool(10)].filter((s) => s.m > 0) }),
    rec: (min) => ({ id: "rec", name: "Recuperación activa", kind: "rec", desc: "Muy suave: soltar piernas. Si estás cansado, mejor descansar.", steps: [W(Math.max(25, min), 0.5, "Z1 suave", "90–100")] }),
    tempo: (min) => { const n = min >= 75 ? 3 : 2, d = min >= 75 ? 15 : 12; return { id: "tempo", name: `Tempo ${n}×${d}'`, kind: "tempo", desc: "Zona 3: ritmo firme y sostenible. Base de resistencia muscular.", steps: [...warm(), ...reps(n, [W(d, 0.82, "Tempo", "85–90")], [W(5, 0.55, "Recuperación", "90")]), ...cool()] }; },
    ss: (min) => { const n = min >= 80 ? 3 : 2, d = min >= 80 ? 15 : min >= 60 ? 15 : 12; return { id: "ss", name: `Sweet spot ${n}×${d}'`, kind: "thr", desc: "88–93 % del FTP: mucho estímulo de umbral con fatiga manejable (Allen y Coggan).", steps: [...warm(), ...reps(n, [W(d, 0.9, "Sweet spot", "85–95")], [W(5, 0.55, "Recuperación", "90")]), ...cool()] }; },
    thr: (min) => { const big = min >= 75; return { id: "thr", name: big ? "Umbral 2×20'" : "Umbral 3×10'", kind: "thr", desc: "Al FTP (95–100 %). Sube el umbral de lactato: lo que más se nota en un gran fondo o una crono.", steps: [...warm(12), ...(big ? reps(2, [W(20, 0.97, "Umbral", "90")], [W(8, 0.55, "Recuperación", "90")]) : reps(3, [W(10, 0.98, "Umbral", "90")], [W(5, 0.55, "Recuperación", "90")])), ...cool()] }; },
    vo2: (min) => min >= 70
      ? { id: "vo2", name: "VO2máx 4×8' (Seiler)", kind: "vo2", desc: "4×8 minutos al 105–108 % del FTP con 2' suaves: el formato que más subió el VO2máx en ciclistas entrenados (Seiler 2013).", steps: [...warm(15), ...reps(4, [W(8, 1.06, "VO2máx", "90–100")], [W(2, 0.5, "Recuperación", "90")]), ...cool(10)] }
      : { id: "vo2", name: "30/15 de Rønnestad", kind: "vo2", desc: "3 series de 13×(30\" fuerte / 15\" suave) con 3' entre series: más tiempo cerca del VO2máx que los intervalos largos (Rønnestad 2020).", steps: [...warm(12), ...reps(3, reps(13, [W(0.5, 1.2, "30\" fuerte", "100–110"), W(0.25, 0.5, "15\" suave", "90")], null), [W(3, 0.5, "Entre series", "90")]), ...cool(8)] },
    mtb: (min) => ({ id: "mtb", name: "Cambios de ritmo MTB", kind: "vo2", desc: "Arranques y repechos como en una carrera de MTB: 2 series de 6×(1' al 125 % / 1' suave) y sprints sentado.", steps: [...warm(12), ...reps(2, reps(6, [W(1, 1.25, "Repecho", "75–85"), W(1, 0.55, "Suave", "90")], null), [W(5, 0.55, "Entre series", "90")]), ...reps(4, [W(0.25, 1.6, "Sprint", "100+")], [W(1.75, 0.5, "Suave", "90")]), ...cool()].filter((s) => s.m > 0) }),
    climb: (min) => ({ id: "climb", name: "Fuerza en subida 5×6'", kind: "thr", desc: "Al 88–92 % del FTP con cadencia baja (60–70 rpm): fuerza específica para puertos. Si te molestan las rodillas, subí la cadencia.", steps: [...warm(), ...reps(5, [W(6, 0.9, "Subida, cadencia baja", "60–70")], [W(4, 0.55, "Recuperación", "90")]), ...cool()] }),
    open: () => ({ id: "open", name: "Activación previa", kind: "rec", desc: "El día antes del objetivo: corto y suave, con 3 arranques de 1' para despertar las piernas.", steps: [...warm(10), ...reps(3, [W(1, 1.1, "Activación", "95")], [W(3, 0.55, "Suave", "90")]), W(10, 0.6, "Z2 suave", "90")] }),
    ftp: () => ({ id: "ftp", name: "Retest de FTP", kind: "test", desc: "Hacelo con el botón Test de FTP de Pruebas y zonas: así el plan se recalcula con tu FTP nuevo.", steps: [...warm(15), W(5, 1.1, "Esfuerzo corto", "95"), W(10, 0.55, "Suave", "90"), W(20, 1.0, "Test 20' a tope", "90"), ...cool(10)] }),
  };
  const KCOL = { end: "#3d8bfd", tempo: "#3ccf7a", thr: "#ffd23d", vo2: "#ff3b3b", rec: "#7f8ea3", test: "#b44dff", event: "#ff7a1a" };
  const minsOf = (s) => s.steps.reduce((a, x) => a + x.m, 0);
  const tssOf = (s) => Math.round(s.steps.reduce((a, x) => a + (x.m / 60) * x.p * x.p * 100, 0));

  // ───────── generador ─────────
  function startOfWeek(d) { const x = new Date(d); x.setHours(0, 0, 0, 0); const k = (x.getDay() + 6) % 7; x.setDate(x.getDate() - k); return x; }
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

  function build(inp) {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const goal = new Date(inp.date + "T00:00:00");
    const w0 = startOfWeek(today), wG = startOfWeek(goal);
    let nW = Math.round((wG - w0) / (7 * 864e5)) + 1; nW = Math.max(1, Math.min(nW, 30));
    const lvl = { ini: 0.8, mid: 1, adv: 1.12 }[inp.level] || 1;
    // fases desde el final: taper (1–2 sem), específico, construcción, base; semanas de recuperación cada 4ª
    const phases = new Array(nW).fill("base");
    const taper = nW >= 8 ? 2 : nW >= 3 ? 1 : 0;
    for (let i = 0; i < taper; i++) phases[nW - 1 - i] = "taper";
    const rest = nW - taper, spec = Math.min(3, Math.round(rest * 0.2)), bld = Math.round(rest * 0.38);
    for (let i = 0; i < spec; i++) phases[nW - 1 - taper - i] = "spec";
    for (let i = 0; i < bld; i++) { const k = nW - 1 - taper - spec - i; if (k >= 0) phases[k] = "build"; }
    let run = 0; for (let i = 0; i < nW - taper; i++) { run++; if (run === 4) { phases[i] = phases[i] === "spec" ? "spec" : "rec"; run = 0; } }
    const days = inp.days.length ? inp.days : [1, 3, 5, 6];
    const weekend = days.filter((d) => d >= 5), longDay = weekend.length ? weekend[weekend.length - 1] : days[days.length - 1];
    const weeks = [];
    let nSes = 0, sumH = 0;
    for (let w = 0; w < nW; w++) {
      const ph = phases[w];
      const ramp = ph === "base" ? 0.82 + 0.06 * Math.min(3, w % 4) : ph === "build" ? 0.95 + 0.04 * (w % 4) : ph === "spec" ? 1 : ph === "rec" ? 0.62 : (w === nW - 1 ? 0.45 : 0.6);
      const hours = Math.max(2, inp.hours * ramp * lvl);
      const mins = hours * 60;
      const longMin = Math.min(inp.longMax, Math.max(60, mins * (days.length <= 3 ? 0.42 : 0.35)));
      // sesiones de calidad por semana según días y fase (polarizado al final, piramidal en la base)
      const nQ = ph === "rec" ? 1 : ph === "taper" ? 1 : days.length <= 3 ? 1 : days.length <= 5 ? 2 : 3;
      const qual = qualityFor(inp.goal, ph, nQ, w);
      const order = days.filter((d) => d !== longDay);
      const out = {};
      // la sesión larga
      out[longDay] = ph === "rec" ? SES.z2(Math.min(90, longMin * 0.7)) : ph === "taper" ? SES.z2(Math.min(75, longMin * 0.6)) : SES.long(longMin);
      // repartir calidad en días no consecutivos
      const left = mins - minsOf(out[longDay]);
      const per = Math.max(45, Math.min(120, left / Math.max(1, order.length)));
      const qDays = spread(order, qual.length);
      order.forEach((d) => {
        const qi = qDays.indexOf(d);
        if (qi >= 0) out[d] = pad(SES[qual[qi]](per), per);
        else out[d] = prevHard(out, d) ? SES.rec(Math.min(50, per * 0.7)) : SES.z2(per);
      });
      // retest de FTP cada 6 semanas (después de una semana de recuperación)
      if (w > 0 && w % 6 === 5 && ph !== "taper" && order.length) out[order[0]] = SES.ftp();
      const dayList = [];
      for (let d = 0; d < 7; d++) {
        const date = new Date(w0); date.setDate(date.getDate() + w * 7 + d);
        if (date < today) { dayList.push(null); continue; }
        if (iso(date) === inp.date) { dayList.push({ date: iso(date), ses: { id: "event", name: t("goals")[inp.goal] || "Objetivo", kind: "event", desc: t("event"), steps: [] } }); continue; }
        if (date > goal) { dayList.push(null); continue; }
        // día previo al objetivo: activación
        const diff = Math.round((goal - date) / 864e5);
        if (diff === 1) { dayList.push({ date: iso(date), ses: SES.open() }); nSes++; continue; }
        if (diff === 2 && days.includes(d)) { dayList.push(null); continue; }
        const s = out[d]; if (!s) { dayList.push(null); continue; }
        dayList.push({ date: iso(date), ses: s }); nSes++; sumH += minsOf(s) / 60;
      }
      weeks.push({ phase: ph, days: dayList, tss: dayList.reduce((a, x) => a + (x && x.ses.steps.length ? tssOf(x.ses) : 0), 0) });
    }
    return { v: 1, created: Date.now(), inp, weeks, nSes, avgH: Math.round((sumH / Math.max(1, nW)) * 10) / 10, done: {} };
  }
  // completar con Z2 (antes de la vuelta a la calma) hasta el tiempo disponible del día
  function pad(ses, per) {
    const extra = Math.round(per - minsOf(ses));
    if (extra < 12 || ses.kind === "rec" || ses.kind === "test") return ses;
    const st = ses.steps.slice(), k = st.length - 1;
    st.splice(k, 0, W(extra, 0.66, "Z2 extra", "85–95"));
    return { ...ses, steps: st, name: ses.name + " + Z2" };
  }
  function spread(days, n) { if (n <= 0 || !days.length) return []; if (n >= days.length) return days.slice(0, n); const step = days.length / n, out = []; for (let i = 0; i < n; i++) out.push(days[Math.min(days.length - 1, Math.round(i * step))]); return [...new Set(out)]; }
  function prevHard(out, d) { const p = out[(d + 6) % 7]; return p && ["thr", "vo2"].includes(p.kind); }
  function qualityFor(goal, ph, n, w) {
    const alt = w % 2;
    const lib = {
      fondo: { base: ["ss", "tempo", "z2"], build: ["thr", alt ? "vo2" : "ss", "tempo"], spec: ["thr", "vo2", "tempo"], rec: ["tempo"], taper: ["ss"] },
      mtb: { base: ["ss", "tempo", "z2"], build: ["vo2", "thr", "mtb"], spec: ["mtb", "vo2", "thr"], rec: ["tempo"], taper: ["mtb"] },
      subida: { base: ["climb", "tempo", "z2"], build: ["thr", "climb", "vo2"], spec: ["climb", "vo2", "thr"], rec: ["tempo"], taper: ["thr"] },
      crono: { base: ["ss", "tempo", "z2"], build: ["thr", "vo2", "ss"], spec: ["thr", "vo2", "ss"], rec: ["tempo"], taper: ["thr"] },
      salud: { base: ["tempo", "z2", "z2"], build: ["ss", "tempo", "z2"], spec: ["ss", alt ? "vo2" : "tempo", "z2"], rec: ["z2"], taper: ["tempo"] },
    }[goal] || {};
    return (lib[ph] || ["ss"]).slice(0, n);
  }

  // ───────── convertir a entrenamiento del motor y cargarlo ─────────
  function toWorkout(ses, ftp) {
    return { format: "rodillo3d-workout", name: "Plan · " + ses.name, steps: ses.steps.map((x) => ({ label: `${x.l} · ${Math.round(x.p * 100)}% · ${x.c} rpm`, kind: x.p >= 0.88 ? "interval" : x.l.startsWith("Calent") ? "warmup" : x.l.startsWith("Vuelta") ? "cooldown" : "recovery", dur: Math.round(x.m * 60), watts: Math.round(x.p * ftp) })) };
  }
  let pending = null; // { date } — se marca hecho cuando termina
  function load(day, onRoute) {
    const s = S(), r = R(); if (!s || !r || !r.loadWorkout) return;
    const w = toWorkout(day.ses, s.ftp || 200);
    r.loadWorkout(JSON.stringify(w), w.name);
    pending = { date: day.date, id: day.ses.id };
    closeModal();
    if (onRoute) {
      r.toast && r.toast("🗺️ " + t("pickRoute"));
      const lib = $("rvLibBtn") || [...document.querySelectorAll("button")].find((b) => /Rutas famosas|Famous routes|Rotas famosas/.test(b.textContent));
      lib && lib.click();
    } else r.toast && r.toast("✅ " + t("loaded"));
  }
  setInterval(() => {
    const s = S(); if (!pending || !s || !s.workout) return;
    if (s.workout.done && s.workout.name && s.workout.name.startsWith("Plan · ")) {
      const p = store.get(KEY(), null); if (p) { p.done[pending.date] = true; store.set(KEY(), p); }
      R() && R().toast && R().toast("🗓️ " + t("done") + " · " + pending.date); pending = null;
    }
  }, 2000);

  // ───────── UI ─────────
  const css = document.createElement("style");
  css.textContent = `
  #rvPlan .rv-card{max-width:980px;width:96vw;max-height:90vh;overflow:auto}
  .pl-form{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px 14px;margin:10px 0}
  .pl-form label{font-size:12px;color:var(--mut);display:flex;flex-direction:column;gap:4px}
  .pl-form input,.pl-form select{font:inherit;font-size:14px;padding:7px 9px;border-radius:9px;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.06);color:inherit}
  .pl-days{display:flex;gap:4px;flex-wrap:wrap}.pl-days button{min-width:38px;padding:6px 0;border-radius:8px;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.06);color:inherit;cursor:pointer;font:inherit;font-size:13px}
  .pl-days button.on{background:#22c55e;color:#06210f;font-weight:700;border-color:#22c55e}
  .pl-wk{display:grid;grid-template-columns:92px repeat(7,1fr);gap:4px;margin:4px 0;align-items:stretch}
  .pl-wh{font-size:11px;color:var(--mut);padding:6px 4px;line-height:1.3}.pl-wh b{color:inherit;font-size:12px}
  .pl-d{min-height:54px;border-radius:9px;background:rgba(255,255,255,.04);padding:5px 6px;font-size:11px;line-height:1.25;cursor:pointer;border:1px solid transparent;position:relative}
  .pl-d.today{border-color:#22c55e}.pl-d.off{cursor:default;opacity:.35}.pl-d .k{display:block;height:3px;border-radius:2px;margin-bottom:4px}
  .pl-d .m{color:var(--mut)}.pl-d.done::after{content:"✓";position:absolute;right:5px;top:3px;color:#22c55e;font-weight:800}
  .pl-hd{display:grid;grid-template-columns:92px repeat(7,1fr);gap:4px;font-size:11px;color:var(--mut);text-align:center;margin-top:10px}
  .pl-det{margin-top:12px;padding:12px;border-radius:12px;background:rgba(255,255,255,.05)}
  .pl-bars{display:flex;align-items:flex-end;gap:1px;height:70px;margin:8px 0}.pl-bars i{display:block;border-radius:2px 2px 0 0}
  .pl-src{font-size:11px;color:var(--mut);line-height:1.5;margin-top:10px}
  `;
  document.head.appendChild(css);
  function closeModal() { const m = $("rvPlan"); if (m) m.remove(); }
  function modal(html) {
    closeModal();
    const m = el(`<div class="rv-modal rv-own" id="rvPlan"><div class="rv-card wide">${html}</div></div>`);
    document.body.appendChild(m);
    m.addEventListener("keydown", (e) => e.stopPropagation()); m.addEventListener("keyup", (e) => e.stopPropagation());
    m.addEventListener("click", (e) => { if (e.target === m) closeModal(); });
    m.querySelectorAll("[data-x]").forEach((b) => (b.onclick = closeModal));
    return m;
  }
  function defaults() {
    const s = S() || {}, p = store.get(KEY(), null);
    const d = new Date(); d.setDate(d.getDate() + 84);
    return Object.assign({ goal: "fondo", date: iso(d), days: [1, 3, 5, 6], hours: 6, longMax: 180, weight: s.riderMass || 75, ftp: s.ftp || 200, fcmax: store.get("rv_fcmax", null) || "", lthr: s.lthr || "", level: "mid" }, p ? p.inp : {}, { ftp: s.ftp || (p && p.inp.ftp) || 200, fcmax: store.get("rv_fcmax", null) || (p && p.inp.fcmax) || "", lthr: s.lthr || (p && p.inp.lthr) || "" });
  }
  function form(inp) {
    const G = t("goals"), L = t("levels"), dn = t("dn");
    return `<div class="pl-form">
      <label>${t("goal")}<select id="plGoal">${Object.keys(G).map((k) => `<option value="${k}"${k === inp.goal ? " selected" : ""}>${G[k]}</option>`).join("")}</select></label>
      <label>${t("date")}<input type="date" id="plDate" value="${inp.date}" min="${iso(new Date())}"></label>
      <label>${t("level")}<select id="plLvl">${Object.keys(L).map((k) => `<option value="${k}"${k === inp.level ? " selected" : ""}>${L[k]}</option>`).join("")}</select></label>
      <label>${t("hours")}: <b id="plHv">${inp.hours}</b><input type="range" id="plHours" min="2" max="18" step="0.5" value="${inp.hours}"></label>
      <label>${t("longMax")}: <b id="plLv">${Math.round(inp.longMax / 6) / 10} h</b><input type="range" id="plLong" min="60" max="360" step="15" value="${inp.longMax}"></label>
      <label>${t("days")}<div class="pl-days">${dn.map((n, i) => `<button type="button" data-d="${i}" class="${inp.days.includes(i) ? "on" : ""}">${n}</button>`).join("")}</div></label>
      <label>${t("weight")}<input type="number" id="plKg" min="30" max="160" value="${inp.weight}"></label>
      <label>${t("ftp")}<input type="number" id="plFtp" min="50" max="600" value="${inp.ftp}"></label>
      <label>${t("fcmax")}<input type="number" id="plFc" min="100" max="230" value="${inp.fcmax}"></label>
    </div>
    <div class="pz-note">${t("fromTests")} ${inp.ftp && inp.weight ? `· ${(inp.ftp / inp.weight).toFixed(2)} ${t("wkg")}` : ""}<br>${t("noFtp")}</div>
    <button class="primary" id="plGen">${t("gen")}</button>`;
  }
  function readForm(m) {
    return {
      goal: m.querySelector("#plGoal").value, date: m.querySelector("#plDate").value, level: m.querySelector("#plLvl").value,
      hours: +m.querySelector("#plHours").value, longMax: +m.querySelector("#plLong").value,
      days: [...m.querySelectorAll(".pl-days button.on")].map((b) => +b.dataset.d),
      weight: +m.querySelector("#plKg").value || 75, ftp: +m.querySelector("#plFtp").value || 200, fcmax: +m.querySelector("#plFc").value || null,
    };
  }
  function bindForm(m) {
    m.querySelectorAll(".pl-days button").forEach((b) => (b.onclick = () => b.classList.toggle("on")));
    m.querySelector("#plHours").oninput = (e) => (m.querySelector("#plHv").textContent = e.target.value);
    m.querySelector("#plLong").oninput = (e) => (m.querySelector("#plLv").textContent = Math.round(e.target.value / 6) / 10 + " h");
    m.querySelector("#plGen").onclick = () => {
      const inp = readForm(m); if (!inp.date) return;
      const s = S(); if (s) { s.ftp = inp.ftp; s.riderMass = inp.weight; }
      if (inp.fcmax) store.set("rv_fcmax", inp.fcmax);
      const plan = build(inp); store.set(KEY(), plan); open();
    };
  }
  function hrText(p, inp) {
    if (!inp.fcmax) return "";
    // aproximación de zonas por % de FC máx (para quien no tiene potenciómetro)
    const z = p < 0.56 ? [0.5, 0.6] : p < 0.76 ? [0.6, 0.72] : p < 0.91 ? [0.72, 0.82] : p < 1.06 ? [0.82, 0.9] : [0.9, 0.97];
    return `${Math.round(z[0] * inp.fcmax)}–${Math.round(z[1] * inp.fcmax)} ppm`;
  }
  function open() {
    if (window.__PREMIUM && !window.__PREMIUM.allow("plan")) return;
    const plan = store.get(KEY(), null);
    const inp = defaults();
    if (!plan) { const m = modal(`<h2>${t("title")} <button class="ghost" data-x style="float:right">✕</button></h2>${form(inp)}`); bindForm(m); return; }
    const dn = t("dn"), ph = t("phase"), todayIso = iso(new Date());
    const weeksHtml = plan.weeks.map((wk, wi) => {
      if (wk.days.every((d) => !d)) return "";
      return `<div class="pl-wk"><div class="pl-wh"><b>${t("week")} ${wi + 1}</b><br>${ph[wk.phase]}<br>${wk.tss} TSS</div>${wk.days.map((d, di) => {
        if (!d) return `<div class="pl-d off"></div>`;
        const s = d.ses, mins = Math.round(minsOf(s));
        return `<div class="pl-d${d.date === todayIso ? " today" : ""}${plan.done[d.date] ? " done" : ""}" data-w="${wi}" data-i="${di}"><span class="k" style="background:${KCOL[s.kind] || "#888"}"></span><b>${esc(s.name)}</b><br><span class="m">${s.steps.length ? `${mins}' · ${tssOf(s)} TSS` : ""}</span></div>`;
      }).join("")}</div>`;
    }).join("");
    const m = modal(`<h2>${t("title")} <button class="ghost" data-x style="float:right">✕</button></h2>
      <div class="pz-note"><b>${esc(t("goals")[plan.inp.goal])}</b> · ${plan.inp.date} · ${t("summary")(plan.weeks.length, plan.avgH, plan.nSes)} · FTP ${plan.inp.ftp} W · ${(plan.inp.ftp / plan.inp.weight).toFixed(2)} ${t("wkg")}</div>
      ${plan.weeks.length < 3 ? `<div class="pz-warn">${t("tooSoon")}</div>` : ""}
      <div class="pl-hd"><div></div>${dn.map((n) => `<div>${n}</div>`).join("")}</div>
      ${weeksHtml}
      <div id="plDet"></div>
      <details style="margin-top:10px"><summary style="cursor:pointer">${t("regen")}</summary>${form(inp)}</details>
      <div class="pl-src"><b>${t("why")}:</b> base con distribución piramidal y últimas 12 semanas polarizadas (80 % suave / 20 % fuerte); bloques de 3 semanas de carga y 1 de recuperación; descarga final bajando 41–60 % el volumen sin bajar la intensidad. ${t("sources")}: Oliveira, Boppre y Fonseca, <i>Sports Med</i> 2024 (polarizado vs. otros modelos); Sperlich, Matzka y Holmberg, <i>Front Sports Act Living</i> 2023 (distribución en élite); Bosquet et al., <i>MSSE</i> 2007 y Wang et al., <i>PLoS One</i> 2023 (taper); Rønnestad et al. 2020 (30/15); Seiler et al. 2013 (4×8'); Allen y Coggan, <i>Training and Racing with a Power Meter</i>, 3.ª ed.; Friel, <i>The Cyclist's Training Bible</i>, 5.ª ed. Es una guía general: si tenés alguna condición médica, consultá a tu médico antes de entrenar fuerte.</div>`);
    bindForm(m);
    m.querySelectorAll(".pl-d[data-w]").forEach((c) => (c.onclick = () => detail(m, plan, plan.weeks[+c.dataset.w].days[+c.dataset.i])));
    const first = m.querySelector(".pl-d.today[data-w]") || m.querySelector(".pl-d[data-w]"); if (first) first.click();
  }
  function detail(m, plan, day) {
    const s = day.ses, box = m.querySelector("#plDet"), ftp = (S() && S().ftp) || plan.inp.ftp;
    if (!s.steps.length) { box.innerHTML = `<div class="pl-det"><h3 style="margin:0">${esc(s.name)} · ${day.date}</h3><p>${esc(s.desc)}</p></div>`; return; }
    const tot = minsOf(s), maxP = Math.max(...s.steps.map((x) => x.p), 1.2);
    const bars = s.steps.map((x) => `<i title="${esc(x.l)} · ${Math.round(x.p * ftp)} W" style="flex:${x.m};height:${Math.round((x.p / maxP) * 100)}%;background:${x.p >= 1.06 ? KCOL.vo2 : x.p >= 0.88 ? KCOL.thr : x.p >= 0.76 ? KCOL.tempo : x.p >= 0.56 ? KCOL.end : KCOL.rec}"></i>`).join("");
    const main = s.steps.filter((x) => x.p >= 0.76);
    const uniq = [...new Map(main.map((x) => [x.l.replace(/ \d+\/\d+$/, ""), x])).values()];
    box.innerHTML = `<div class="pl-det"><h3 style="margin:0 0 4px">${esc(s.name)} · ${day.date}</h3>
      <div class="pz-note">${t("dur")} ${Math.round(tot)}' · ${t("tss")} ${tssOf(s)} · ${t("ifl")} ${(Math.sqrt(tssOf(s) / (tot / 60) / 100) || 0).toFixed(2)}</div>
      <p style="margin:6px 0">${esc(s.desc)}</p>
      <div class="pl-bars">${bars}</div>
      ${uniq.map((x) => `<div class="pz-note">• <b>${esc(x.l.replace(/ \d+\/\d+$/, ""))}</b>: ${Math.round(x.p * ftp)} W (${Math.round(x.p * 100)} % FTP) · ${t("cad")} ${x.c} rpm${plan.inp.fcmax ? ` · ${t("hrz")} ${hrText(x.p, plan.inp)}` : ""}</div>`).join("")}
      <div class="row" style="margin-top:8px;gap:8px;display:flex;flex-wrap:wrap">
        <button class="primary" id="plErg">${t("doErg")}</button><button id="plRoute">${t("doRoute")}</button>
        <button class="ghost" id="plDone">${plan.done[day.date] ? t("undo") : t("done")}</button></div></div>`;
    box.querySelector("#plErg").onclick = () => load(day, false);
    box.querySelector("#plRoute").onclick = () => load(day, true);
    box.querySelector("#plDone").onclick = () => { const p = store.get(KEY(), plan); p.done[day.date] = !p.done[day.date]; store.set(KEY(), p); open(); };
  }

  function addPanel() {
    if ($("btnPlan")) return;
    const anchor = $("pzH2") || [...document.querySelectorAll("#panel h2")].find((h) => /ERG/.test(h.textContent));
    if (!anchor) return;
    const row = el(`<div class="row rv-own"><button id="btnPlan" class="primary" style="width:100%"></button></div>`);
    anchor.parentElement.insertBefore(row, anchor);
    $("btnPlan").onclick = open;
    label();
  }
  function label() { const b = $("btnPlan"); if (b) b.textContent = t("btn"); }
  function start() {
    setInterval(() => { try { addPanel(); } catch (e) { console.warn("[plan]", e); } }, 1000);
    new MutationObserver(label).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  }
  window.__PLAN = { open, build, toWorkout };
  if (window.__R) start(); else addEventListener("rodillo-listo", start, { once: true });
})();
