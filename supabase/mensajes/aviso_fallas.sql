-- RutaViva — aviso por mail de cada reporte de falla (botón "🐞 Reportar una falla" del chat de ayuda).
-- Cada fila nueva en feedback con app = 'rutaviva-falla' manda un mail a Seba (personal y hospital) usando la
-- edge function mensaje-usuarios (SMTP de la app). La clave cron se lee del servidor: nunca viaja al navegador.
create or replace function public.rv_aviso_falla() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_mail text; v_apodo text; v_html text;
begin
  if new.app is distinct from 'rutaviva-falla' then return new; end if;
  select email, apodo into v_mail, v_apodo from public.perfiles where id = new.user_id;
  v_html := '<div style="font-family:Arial,sans-serif;max-width:600px">'
    || '<h2 style="color:#ff6a2b">🐞 Reporte de falla · RutaViva</h2>'
    || '<p><b>Usuario:</b> ' || coalesce(v_apodo, '-') || ' · ' || coalesce(v_mail, '(sin mail)') || '</p>'
    || '<p><b>Fecha:</b> ' || to_char(new.creado at time zone 'America/Argentina/Buenos_Aires', 'DD/MM/YYYY HH24:MI') || '</p>'
    || '<p style="white-space:pre-wrap;background:#f4f6f9;padding:12px;border-radius:8px">'
    || replace(replace(coalesce(new.comentario, ''), '<', '&lt;'), '>', '&gt;') || '</p>'
    || '<p style="color:#667">Para responderle, escribile a ' || coalesce(v_mail, '-') || '. Se revisa en el chequeo semanal.</p></div>';
  begin
  perform net.http_post(
    url := 'https://aaabcjynoimkhrisyyhd.supabase.co/functions/v1/mensaje-usuarios',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-key', public.rv_config_get(p_k := 'cron_key')),
    body := jsonb_build_object(
      'asunto', '🐞 Reporte de falla RutaViva · ' || coalesce(v_mail, 'anónimo'),
      'html', v_html, 'segmento', 'todos',
      'prueba', 'sebaaragon1977@gmail.com,guillermo.aragon@hospitalitaliano.org.ar'));
  exception when others then null; -- el reporte se guarda igual aunque falle el mail
  end;
  return new;
end $$;

drop trigger if exists trg_rv_aviso_falla on public.feedback;
create trigger trg_rv_aviso_falla after insert on public.feedback
  for each row execute function public.rv_aviso_falla();
