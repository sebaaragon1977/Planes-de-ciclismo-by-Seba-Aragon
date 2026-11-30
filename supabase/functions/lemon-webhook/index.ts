// RutaViva — webhook de Lemon Squeezy: activa / renueva / cancela el Premium de cada usuario.
// Configurar en Lemon Squeezy → Settings → Webhooks:
//   URL: https://aaabcjynoimkhrisyyhd.supabase.co/functions/v1/lemon-webhook
//   Eventos: subscription_created, subscription_updated, subscription_cancelled, subscription_resumed,
//            subscription_expired, subscription_paused, subscription_unpaused, subscription_payment_success
// Secretos de la función: LEMON_WEBHOOK_SECRET (el "signing secret" del webhook).
// Opcional: LEMON_VARIANT_ANUAL (id de la variante anual, para etiquetar el plan).
// Desplegar con verify_jwt = false (Lemon no manda JWT de Supabase; la seguridad es la firma HMAC).
import { createClient } from "npm:@supabase/supabase-js@2";

const enc = new TextEncoder();
async function hmacHex(secret: string, body: string) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(body));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function sameHex(a: string, b: string) {
  if (!a || a.length !== b.length) return false;
  let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
const txt = (s: string, status = 200) => new Response(s, { status });

Deno.serve(async (req) => {
  if (req.method !== "POST") return txt("método no permitido", 405);
  const secret = Deno.env.get("LEMON_WEBHOOK_SECRET");
  if (!secret) return txt("webhook no configurado", 503);
  const raw = await req.text();
  if (!sameHex(req.headers.get("X-Signature") ?? "", await hmacHex(secret, raw))) return txt("firma inválida", 401);

  let ev: any; try { ev = JSON.parse(raw); } catch { return txt("json inválido", 400); }
  const name: string = ev?.meta?.event_name ?? "";
  if (!name.startsWith("subscription_")) return txt("ignorado");

  const d = ev?.data ?? {}, a = d.attributes ?? {};
  // user_id viaja desde la app en checkout[custom][user_id]
  const uid: string | undefined = ev?.meta?.custom_data?.user_id;
  const subId = name === "subscription_payment_success" ? String(a.subscription_id ?? "") : String(d.id ?? "");

  const url = Deno.env.get("SUPABASE_URL")!;
  let key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!key) { try { key = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}").default ?? ""; } catch { /* sin clave */ } }
  const admin = createClient(url, key, { auth: { persistSession: false } });

  // El pago exitoso solo trae la factura: alcanza con marcar la fila como activa.
  if (name === "subscription_payment_success") {
    if (subId) await admin.from("suscripciones").update({ estado: "active", actualizado: new Date().toISOString() }).eq("ls_subscription_id", subId);
    return txt("ok");
  }

  let userId = uid;
  if (!userId && subId) {
    const { data } = await admin.from("suscripciones").select("user_id").eq("ls_subscription_id", subId).maybeSingle();
    userId = data?.user_id;
  }
  if (!userId && a.user_email) {
    const { data } = await admin.from("perfiles").select("id").ilike("email", a.user_email).maybeSingle();
    userId = data?.id;
  }
  if (!userId) return txt("usuario no encontrado", 200); // 200 para que Lemon no reintente sin fin

  const anual = Deno.env.get("LEMON_VARIANT_ANUAL");
  const row = {
    user_id: userId,
    estado: String(a.status ?? "inactiva"),
    plan: anual && String(a.variant_id) === anual ? "anual" : (/(year|anual|annual)/i.test(String(a.variant_name ?? "")) ? "anual" : "mensual"),
    ls_subscription_id: subId || null,
    ls_customer_id: a.customer_id != null ? String(a.customer_id) : null,
    portal_url: a.urls?.customer_portal ?? null,
    renueva: a.renews_at ?? null,
    termina: a.ends_at ?? a.trial_ends_at ?? null,
    actualizado: new Date().toISOString(),
  };
  const { error } = await admin.from("suscripciones").upsert(row, { onConflict: "user_id" });
  if (error) { console.error("[lemon-webhook]", error); return txt("error al guardar", 500); }
  return txt("ok");
});
