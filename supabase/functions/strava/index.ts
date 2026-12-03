// RutaViva — enlace con Strava: cada usuario conecta su cuenta y sube la rodada del rodillo.
// El client_secret vive sólo acá (secreto de Supabase), nunca en la página.
// Acciones por POST con el JWT del usuario: conectar | estado | desconectar | subir | subida
// El GET es el callback de Strava (llega sin JWT, se identifica por el "state"),
// así que esta function se despliega con --no-verify-jwt.
import { createClient } from "npm:@supabase/supabase-js@2";

const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, GET, OPTIONS" };
const APP_URL = "https://sebaaragon1977.github.io/Planes-de-ciclismo-by-Seba-Aragon/";
const SCOPE = "activity:write,activity:read";
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const vuelta = (h: string) => new Response(null, { status: 302, headers: { ...CORS, Location: APP_URL + "#" + h } });

function admin() {
  const url = Deno.env.get("SUPABASE_URL")!;
  let key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!key) { try { key = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}").default ?? ""; } catch { /* */ } }
  return createClient(url, key, { auth: { persistSession: false } });
}
const ID = () => Deno.env.get("STRAVA_CLIENT_ID") ?? "";
const SECRET = () => Deno.env.get("STRAVA_CLIENT_SECRET") ?? "";

// Devuelve un access_token vigente, renovándolo si está por vencer.
async function token(db: ReturnType<typeof admin>, uid: string) {
  const { data: c } = await db.from("strava_cuentas").select("*").eq("user_id", uid).maybeSingle();
  if (!c) return null;
  if (new Date(c.expira).getTime() - Date.now() > 120000) return c;
  const r = await fetch("https://www.strava.com/oauth/token", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ client_id: ID(), client_secret: SECRET(), grant_type: "refresh_token", refresh_token: c.refresh_token }),
  });
  const t = await r.json();
  if (!r.ok || !t.access_token) { console.warn("refresh", t); return null; }
  const fila = { access_token: t.access_token, refresh_token: t.refresh_token ?? c.refresh_token,
    expira: new Date(t.expires_at * 1000).toISOString(), actualizado: new Date().toISOString() };
  await db.from("strava_cuentas").update(fila).eq("user_id", uid);
  return { ...c, ...fila };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (!ID() || !SECRET()) return json({ error: "Strava no configurado: faltan STRAVA_CLIENT_ID y STRAVA_CLIENT_SECRET" }, 503);
  const db = admin();

  try {
    // ───── callback de Strava ─────
    if (req.method === "GET") {
      const u = new URL(req.url);
      const code = u.searchParams.get("code"), estado = u.searchParams.get("state");
      if (u.searchParams.get("error")) return vuelta("strava=cancelado");
      if (!code || !estado) return vuelta("strava=error");
      const { data: e } = await db.from("strava_estados").select("user_id").eq("estado", estado).maybeSingle();
      await db.from("strava_estados").delete().eq("estado", estado);
      if (!e) return vuelta("strava=expirado");
      const r = await fetch("https://www.strava.com/oauth/token", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ client_id: ID(), client_secret: SECRET(), grant_type: "authorization_code", code }),
      });
      const t = await r.json();
      if (!r.ok || !t.access_token) { console.warn("canje", t); return vuelta("strava=error"); }
      const a = t.athlete ?? {};
      await db.from("strava_cuentas").upsert({
        user_id: e.user_id, atleta_id: a.id ?? null,
        atleta_nombre: [a.firstname, a.lastname].filter(Boolean).join(" ") || a.username || null,
        access_token: t.access_token, refresh_token: t.refresh_token,
        expira: new Date(t.expires_at * 1000).toISOString(), actualizado: new Date().toISOString(),
      });
      return vuelta("strava=ok");
    }

    if (req.method !== "POST") return json({ error: "método no permitido" }, 405);

    const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    const { data: ud } = await db.auth.getUser(jwt);
    const me = ud?.user; if (!me) return json({ error: "no autorizado" }, 401);
    const cuerpo = await req.json().catch(() => ({}));
    const accion = cuerpo.accion;

    // ───── arrancar el enlace ─────
    if (accion === "conectar") {
      const estado = crypto.randomUUID() + "." + crypto.randomUUID();
      await db.from("strava_estados").insert({ estado, user_id: me.id });
      const redirect = new URL(req.url); redirect.search = "";
      const url = "https://www.strava.com/oauth/authorize?" + new URLSearchParams({
        client_id: ID(), response_type: "code", redirect_uri: redirect.toString(),
        approval_prompt: "auto", scope: SCOPE, state: estado,
      }).toString();
      return json({ url });
    }

    if (accion === "estado") {
      const { data: c } = await db.from("strava_cuentas").select("atleta_id, atleta_nombre, creado").eq("user_id", me.id).maybeSingle();
      return json({ conectado: !!c, atleta: c?.atleta_nombre ?? null, atleta_id: c?.atleta_id ?? null });
    }

    if (accion === "desconectar") {
      const c = await token(db, me.id);
      if (c) await fetch("https://www.strava.com/oauth/deauthorize", {
        method: "POST", headers: { Authorization: "Bearer " + c.access_token },
      }).catch(() => {});
      await db.from("strava_cuentas").delete().eq("user_id", me.id);
      return json({ ok: true });
    }

    // ───── subir la rodada ─────
    if (accion === "subir") {
      const c = await token(db, me.id);
      if (!c) return json({ error: "no hay cuenta de Strava conectada" }, 409);
      const tcx = String(cuerpo.tcx ?? "");
      if (tcx.length < 200) return json({ error: "el TCX vino vacío" }, 400);
      const fd = new FormData();
      fd.append("file", new Blob([tcx], { type: "application/xml" }), "rutaviva.tcx");
      fd.append("data_type", "tcx");
      fd.append("trainer", "1");
      if (cuerpo.nombre) fd.append("name", String(cuerpo.nombre).slice(0, 120));
      fd.append("description", String(cuerpo.descripcion ?? "Hecho en RutaViva · " + APP_URL).slice(0, 400));
      const r = await fetch("https://www.strava.com/api/v3/uploads", {
        method: "POST", headers: { Authorization: "Bearer " + c.access_token }, body: fd,
      });
      const t = await r.json().catch(() => ({}));
      if (!r.ok) return json({ error: t.message ?? "Strava rechazó la subida", detalle: t.errors ?? null }, r.status);
      return json({ id: t.id, estado: t.status ?? null });
    }

    // ───── seguimiento: Strava procesa en unos segundos ─────
    if (accion === "subida") {
      const c = await token(db, me.id);
      if (!c) return json({ error: "no hay cuenta de Strava conectada" }, 409);
      const r = await fetch("https://www.strava.com/api/v3/uploads/" + encodeURIComponent(String(cuerpo.id ?? "")), {
        headers: { Authorization: "Bearer " + c.access_token },
      });
      const t = await r.json().catch(() => ({}));
      if (t.error) return json({ listo: true, error: t.error });
      if (!t.activity_id) return json({ listo: false, estado: t.status ?? null });
      // El TCX entra como salida común: la pasamos a rodada virtual y le ponemos la descripción.
      await fetch("https://www.strava.com/api/v3/activities/" + t.activity_id, {
        method: "PUT", headers: { Authorization: "Bearer " + c.access_token, "Content-Type": "application/json" },
        body: JSON.stringify({ sport_type: "VirtualRide", trainer: true,
          description: String(cuerpo.descripcion ?? "Hecho en RutaViva · " + APP_URL).slice(0, 400) }),
      }).catch(() => {});
      return json({ listo: true, activity_id: t.activity_id, url: "https://www.strava.com/activities/" + t.activity_id });
    }

    return json({ error: "acción desconocida" }, 400);
  } catch (e) {
    console.error(e);
    return json({ error: String((e as Error)?.message ?? e) }, 500);
  }
});
