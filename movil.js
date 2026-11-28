/* RutaViva — aviso para quien entra desde el celular:
   la app está pensada para compu (PC/Mac) o tablet con el rodillo smart por Bluetooth.
   Se muestra una vez por día; se puede cerrar o mandarse el link para abrirlo en la compu. */
(() => {
  const ua = navigator.userAgent || "";
  const ipad = /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const phone = !ipad && (/Android.+Mobile|iPhone|iPod|Windows Phone|Mobile Safari/i.test(ua) || (navigator.maxTouchPoints > 0 && Math.min(screen.width, screen.height) < 600));
  if (!phone && !/[?&]avisoMovil=1/.test(location.search)) return;
  const KEY = "rv_aviso_movil", hoy = new Date().toISOString().slice(0, 10);
  try { if (localStorage.getItem(KEY) === hoy && !/[?&]avisoMovil=1/.test(location.search)) return; } catch {}
  const lang = () => (["es", "en", "pt"].includes(document.documentElement.lang) ? document.documentElement.lang : (navigator.language || "es").slice(0, 2));
  const TX = {
    es: { t: "Estás en el celular 📱", p: "RutaViva está pensada para pedalear desde la <b>compu (PC o Mac)</b> o una <b>tablet</b>, conectada a tu rodillo smart por Bluetooth y con la pantalla grande.", p2: "En el celu podés mirar rutas y la agenda, pero para entrenar entrá desde la compu con el mismo usuario.", ok: "Entendido", mail: "Mandarme el link", copy: "Copiar link", copied: "¡Link copiado!", sub: "RutaViva — abrir en la compu", body: "Abrí este link en la compu (Chrome o Edge) y entrá con tu usuario:" },
    en: { t: "You're on a phone 📱", p: "RutaViva is made for riding on a <b>computer (PC or Mac)</b> or a <b>tablet</b>, connected to your smart trainer via Bluetooth, on a big screen.", p2: "On your phone you can browse routes and the calendar, but to train, open it on your computer with the same account.", ok: "Got it", mail: "Email me the link", copy: "Copy link", copied: "Link copied!", sub: "RutaViva — open on your computer", body: "Open this link on your computer (Chrome or Edge) and sign in:" },
    pt: { t: "Você está no celular 📱", p: "O RutaViva foi feito para pedalar no <b>computador (PC ou Mac)</b> ou num <b>tablet</b>, conectado ao seu rolo smart por Bluetooth, com tela grande.", p2: "No celular você pode ver rotas e a agenda, mas para treinar abra no computador com a mesma conta.", ok: "Entendi", mail: "Enviar o link por e-mail", copy: "Copiar link", copied: "Link copiado!", sub: "RutaViva — abrir no computador", body: "Abra este link no computador (Chrome ou Edge) e entre com sua conta:" },
  };
  const show = () => {
    const x = TX[lang()] || TX.es, url = location.origin + location.pathname;
    const d = document.createElement("div");
    d.id = "rvAvisoMovil";
    d.style.cssText = "position:fixed;inset:0;z-index:99999;background:rgba(6,10,18,.82);display:flex;align-items:center;justify-content:center;padding:20px;font-family:system-ui,-apple-system,Segoe UI,sans-serif";
    d.innerHTML = `<div style="max-width:420px;width:100%;background:#141c2c;color:#fff;border-radius:18px;padding:24px 22px;box-shadow:0 10px 40px rgba(0,0,0,.5);border:1px solid #2a3550">
      <div style="font-size:44px;text-align:center;line-height:1">💻 🚴</div>
      <h3 style="margin:12px 0 8px;font-size:22px;text-align:center;color:#ff6a2b">${x.t}</h3>
      <p style="margin:0 0 10px;font-size:16px;line-height:1.45">${x.p}</p>
      <p style="margin:0 0 18px;font-size:14px;line-height:1.45;color:#b8c2d6">${x.p2}</p>
      <a id="rvAmMail" href="mailto:?subject=${encodeURIComponent(x.sub)}&body=${encodeURIComponent(x.body + "\n" + url)}" style="display:block;text-align:center;background:#ff6a2b;color:#fff;text-decoration:none;font-weight:700;padding:13px;border-radius:12px;margin-bottom:10px">✉️ ${x.mail}</a>
      <button id="rvAmCopy" style="width:100%;background:#24304a;color:#fff;border:0;font-weight:600;padding:12px;border-radius:12px;margin-bottom:10px;font-size:15px">🔗 ${x.copy}</button>
      <button id="rvAmOk" style="width:100%;background:transparent;color:#b8c2d6;border:1px solid #3a4766;padding:11px;border-radius:12px;font-size:15px">${x.ok}</button></div>`;
    document.body.appendChild(d);
    const close = () => { try { localStorage.setItem(KEY, hoy); } catch {} d.remove(); };
    d.querySelector("#rvAmOk").onclick = close;
    d.querySelector("#rvAmMail").addEventListener("click", () => setTimeout(close, 300));
    d.querySelector("#rvAmCopy").onclick = async (e) => {
      try { await navigator.clipboard.writeText(url); } catch { const i = document.createElement("input"); i.value = url; document.body.appendChild(i); i.select(); document.execCommand("copy"); i.remove(); }
      e.target.textContent = "✅ " + x.copied;
    };
  };
  // un poco después de cargar, para que el idioma ya esté puesto
  const go = () => setTimeout(show, 1500);
  if (document.readyState === "complete") go(); else addEventListener("load", go);
})();
