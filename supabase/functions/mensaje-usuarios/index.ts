// RutaViva — manda un mail puntual a los usuarios (por ejemplo, una consulta a los que todavía no pedalearon).
// Solo responde con la clave x-cron-key guardada en privado.config (se dispara desde el SQL editor, nunca desde la app).
// Body JSON: { asunto, html, segmento: "todos" | "sin_salidas", prueba?: "mail" }
//   sin_salidas = confirmados que entraron a la app y no tienen ninguna salida de 3 km o más (sin contar a Seba).
import { createClient } from "npm:@supabase/supabase-js@2";
import nodemailer from "npm:nodemailer@6.9.16";

const CONTACT = "sebaaragon1977@gmail.com";
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    let key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    if (!key) { try { key = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}").default ?? ""; } catch { /* */ } }
    const admin = createClient(url, key, { auth: { persistSession: false } });
    const { data: cronKey } = await admin.rpc("rv_config_get", { p_k: "cron_key" });
    if (!cronKey || req.headers.get("x-cron-key") !== cronKey) return json({ error: "no autorizado" }, 401);
    const { asunto, html, segmento = "sin_salidas", prueba } = await req.json();
    if (!asunto || !html) return json({ error: "falta asunto o html" }, 400);

    const { data: list } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
    let users = (list?.users || []).filter((u) => u.email && u.email_confirmed_at && !/aragon/i.test(u.email!));
    if (segmento === "sin_salidas") {
      const { data: ing } = await admin.from("ingresos").select("user_id");
      const { data: sal } = await admin.from("salidas").select("user_id,km").gte("km", 3);
      const entraron = new Set((ing || []).map((r) => r.user_id)), pedalearon = new Set((sal || []).map((r) => r.user_id));
      users = users.filter((u) => entraron.has(u.id) && !pedalearon.has(u.id));
    }
    let dest = users.map((u) => u.email!);
    if (prueba) dest = [prueba];

    const pass = Deno.env.get("SMTP_PASS"); if (!pass) return json({ error: "mail no configurado" }, 503);
    const from = Deno.env.get("SMTP_USER") ?? "aragonapps1@gmail.com";
    const tr = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user: from, pass } });
    let ok = 0, fail = 0;
    for (const to of dest) {
      try { await tr.sendMail({ from: `Seba de RutaViva <${from}>`, to, replyTo: CONTACT, subject: asunto, html }); ok++; } catch { fail++; }
    }
    return json({ ok: true, segmento, enviados: ok, fallidos: fail, prueba: !!prueba });
  } catch (err) { return json({ error: String((err as Error)?.message ?? err) }, 500); }
});
