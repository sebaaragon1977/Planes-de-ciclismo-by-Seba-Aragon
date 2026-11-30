// RutaViva Premium — muro de pago con Lemon Squeezy (Merchant of Record: cobra, factura y paga el IVA).
// APAGADO hasta tener la cuenta de Lemon: con on:false todo sigue gratis y no se ve nada.
// Para probar el muro sin cobrar: abrir la app con ?premium=preview (queda en localStorage; ?premium=off lo saca).
// Para encender: completar las dos URL de checkout (Lemon → Products → Share → link de cada variante) y poner on:true.
(() => {
  const CONFIG = {
    on: false,
    monthlyUrl: "", // ej. https://rutaviva.lemonsqueezy.com/buy/xxxxxxxx-....
    yearlyUrl: "",
    monthly: "US$ 3,99",
    yearly: "US$ 29",
    trialDays: 7,
  };
  const FEATURES = ["plan", "bici"]; // plan de entrenamiento · elegir bici gravel / MTB

  const qs = new URLSearchParams(location.search).get("premium");
  try { if (qs === "preview") localStorage.setItem("rv_premium_preview", "1"); if (qs === "off") localStorage.removeItem("rv_premium_preview"); } catch {}
  const preview = (() => { try { return localStorage.getItem("rv_premium_preview") === "1"; } catch { return false; } })();
  const active = CONFIG.on || preview;

  const lang = () => { const l = (document.documentElement.lang || "es").slice(0, 2); return ["es", "en", "pt"].includes(l) ? l : "es"; };
  const TX = {
    es: { title: "⭐ RutaViva Premium", sub: "Seguí rodando gratis. Premium suma:", f1: "📅 Plan de entrenamiento personalizado con calendario", f2: "🚵 Bici gravel y MTB con su peso y rodadura reales", f3: "🗺️ Todo lo nuevo que vayamos sumando", trial: "{n} días gratis · cancelás cuando quieras", m: "Mensual · {p}", y: "Anual · {p} (2 meses gratis)", have: "Ya pagué, actualizar", login: "Iniciá sesión para suscribirte", soon: "Muy pronto disponible", ok: "¡Listo! Ya sos Premium 🎉", manage: "Gestionar suscripción", you: "⭐ Sos Premium", needs: "Esta función es Premium" },
    en: { title: "⭐ RutaViva Premium", sub: "Keep riding for free. Premium adds:", f1: "📅 Personal training plan with calendar", f2: "🚵 Gravel and MTB bikes with real weight and rolling resistance", f3: "🗺️ Everything new we keep adding", trial: "{n}-day free trial · cancel anytime", m: "Monthly · {p}", y: "Yearly · {p} (2 months free)", have: "I've paid, refresh", login: "Log in to subscribe", soon: "Coming very soon", ok: "Done! You're Premium 🎉", manage: "Manage subscription", you: "⭐ You're Premium", needs: "This is a Premium feature" },
    pt: { title: "⭐ RutaViva Premium", sub: "Continue pedalando grátis. O Premium soma:", f1: "📅 Plano de treino personalizado com calendário", f2: "🚵 Bike gravel e MTB com peso e rolagem reais", f3: "🗺️ Tudo de novo que formos adicionando", trial: "{n} dias grátis · cancele quando quiser", m: "Mensal · {p}", y: "Anual · {p} (2 meses grátis)", have: "Já paguei, atualizar", login: "Entre para assinar", soon: "Disponível muito em breve", ok: "Pronto! Você é Premium 🎉", manage: "Gerenciar assinatura", you: "⭐ Você é Premium", needs: "Este recurso é Premium" },
  };
  const t = (k, v = {}) => (TX[lang()][k] || TX.es[k]).replace(/\{(\w+)\}/g, (_, x) => v[x] ?? "");
  const toast = (m) => { try { window.__R && window.__R.toast ? window.__R.toast(m) : console.log(m); } catch {} };

  let premium = false, sub = null, checked = false;
  async function refresh() {
    const rv = window.__RV, sb = rv && rv.sb, user = rv && rv.user;
    if (!sb || !user) { premium = false; sub = null; return false; }
    try {
      const [{ data: es }, { data: s }] = await Promise.all([
        sb.rpc("rv_es_premium"),
        sb.from("suscripciones").select("estado,plan,portal_url,renueva,termina").eq("user_id", user.id).maybeSingle(),
      ]);
      premium = !!es; sub = s || null; checked = true;
    } catch (e) { console.warn("[premium]", e); }
    paintPanel();
    return premium;
  }

  // ───── checkout ─────
  let lemonLoaded = null;
  function loadLemon() {
    if (lemonLoaded) return lemonLoaded;
    lemonLoaded = new Promise((res) => {
      const s = document.createElement("script"); s.src = "https://app.lemonsqueezy.com/js/lemon.js"; s.defer = true;
      s.onload = () => {
        try {
          window.createLemonSqueezy && window.createLemonSqueezy();
          window.LemonSqueezy && window.LemonSqueezy.Setup({ eventHandler: (e) => { if (e && e.event === "Checkout.Success") setTimeout(async () => { if (await refresh()) { close(); toast(t("ok")); } }, 2500); } });
        } catch (e) { console.warn("[premium] lemon", e); }
        res();
      };
      s.onerror = () => res();
      document.head.appendChild(s);
    });
    return lemonLoaded;
  }
  async function checkout(kind) {
    const rv = window.__RV, user = rv && rv.user;
    if (!user) { toast(t("login")); return; }
    const base = kind === "y" ? CONFIG.yearlyUrl : CONFIG.monthlyUrl;
    if (!base) { toast(t("soon")); return; }
    const u = new URL(base);
    u.searchParams.set("embed", "1");
    u.searchParams.set("checkout[email]", user.email || "");
    u.searchParams.set("checkout[custom][user_id]", user.id);
    const ap = rv.profile && rv.profile.apodo; if (ap) u.searchParams.set("checkout[name]", ap);
    await loadLemon();
    if (window.LemonSqueezy && window.LemonSqueezy.Url) window.LemonSqueezy.Url.Open(u.toString());
    else window.open(u.toString(), "_blank", "noopener");
  }

  // ───── muro de pago ─────
  const css = document.createElement("style");
  css.textContent = `.rv-pw{position:fixed;inset:0;z-index:99990;background:rgba(5,10,20,.72);display:flex;align-items:center;justify-content:center;padding:16px;font-family:inherit}
  .rv-pw .bx{background:#0f1726;color:#eef3fb;border:1px solid rgba(255,255,255,.12);border-radius:16px;max-width:420px;width:100%;padding:20px 20px 16px;box-shadow:0 20px 60px rgba(0,0,0,.5)}
  .rv-pw h2{margin:0 0 4px;font-size:21px}.rv-pw .nd{color:#ffb35c;font-size:13px;margin:0 0 8px}.rv-pw p{margin:6px 0;color:#c9d4e6}.rv-pw ul{margin:8px 0 12px;padding-left:2px;list-style:none}.rv-pw li{margin:6px 0}
  .rv-pw button{width:100%;padding:11px;border-radius:11px;border:0;font:inherit;font-weight:700;cursor:pointer;margin-top:8px}
  .rv-pw .m{background:#ff6a2b;color:#fff}.rv-pw .y{background:#1f8f5a;color:#fff}.rv-pw .g{background:transparent;color:#9fb3cf;border:1px solid rgba(255,255,255,.15);font-weight:500}
  .rv-pw .tr{font-size:12.5px;color:#9fb3cf;text-align:center;margin-top:8px}.rv-pw .x{float:right;width:auto;margin:0;padding:2px 8px;background:transparent;color:#9fb3cf}`;
  document.head.appendChild(css);
  function close() { document.querySelectorAll(".rv-pw").forEach((n) => n.remove()); }
  function paywall(feature) {
    close();
    const d = document.createElement("div"); d.className = "rv-pw";
    d.innerHTML = `<div class="bx"><button class="x" data-x>✕</button><h2>${t("title")}</h2>${feature ? `<div class="nd">${t("needs")}</div>` : ""}
      <p>${t("sub")}</p><ul><li>${t("f1")}</li><li>${t("f2")}</li><li>${t("f3")}</li></ul>
      <button class="y" data-k="y">${t("y", { p: CONFIG.yearly })}</button><button class="m" data-k="m">${t("m", { p: CONFIG.monthly })}</button>
      <div class="tr">${t("trial", { n: CONFIG.trialDays })}</div><button class="g" data-r>${t("have")}</button></div>`;
    d.addEventListener("click", (e) => { if (e.target === d || e.target.closest("[data-x]")) close(); });
    d.querySelectorAll("[data-k]").forEach((b) => (b.onclick = () => checkout(b.dataset.k)));
    d.querySelector("[data-r]").onclick = async () => { if (await refresh()) { close(); toast(t("ok")); } };
    document.body.appendChild(d);
    loadLemon();
  }

  // allow("plan") → true si puede usarla; si no, muestra el muro y devuelve false.
  function allow(feature) {
    if (!active || !FEATURES.includes(feature) || premium) return true;
    paywall(feature);
    if (!checked) refresh().then((ok) => ok && close());
    return false;
  }

  // ───── estado en el panel ─────
  function paintPanel() {
    if (!active) return;
    const panel = document.getElementById("panel"); if (!panel) return;
    let row = document.getElementById("rvPremRow");
    if (!row) {
      row = document.createElement("div"); row.id = "rvPremRow"; row.className = "row rv-own";
      const anchor = document.getElementById("btnPlan"); const host = anchor ? anchor.closest(".row") : null;
      if (host && host.parentElement) host.parentElement.insertBefore(row, host); else panel.prepend(row);
    }
    row.innerHTML = premium
      ? `<div style="display:flex;gap:8px;align-items:center;width:100%"><b style="flex:1">${t("you")}</b>${sub && sub.portal_url ? `<a href="${sub.portal_url}" target="_blank" rel="noopener" style="font-size:13px">${t("manage")}</a>` : ""}</div>`
      : `<button type="button" style="width:100%;background:#2a2140;color:#ffd27a;border:1px solid #6b4fb3;border-radius:9px;padding:8px;font:inherit;font-weight:700;cursor:pointer">${t("title")}</button>`;
    const b = row.querySelector("button"); if (b) b.onclick = () => paywall(null);
  }

  window.__PREMIUM = { get on() { return active; }, get isPremium() { return premium; }, allow, open: () => paywall(null), refresh, CONFIG };
  if (!active) return;
  // Esperar a que haya sesión y revisar cada tanto (y al volver a la pestaña después de pagar).
  const tick = setInterval(() => { if (window.__RV && window.__RV.user) { clearInterval(tick); refresh(); } else paintPanel(); }, 1500);
  addEventListener("focus", () => { if (window.__RV && window.__RV.user) refresh(); });
  setInterval(paintPanel, 3000);
})();
