-- RutaViva — cuenta de Strava de cada usuario, para subir la rodada a su cuenta.
-- La tabla la escribe SOLO la edge function "strava" (service role). Los tokens no se
-- exponen nunca al navegador: se revocan los permisos y se habilitan sólo las columnas
-- inocuas, así un select de access_token desde el cliente da error de permisos.
create table if not exists public.strava_cuentas (
  user_id uuid primary key references auth.users(id) on delete cascade,
  atleta_id bigint,
  atleta_nombre text,
  access_token text not null,
  refresh_token text not null,
  expira timestamptz not null,                      -- cuándo vence el access_token
  creado timestamptz not null default now(),
  actualizado timestamptz not null default now()
);
alter table public.strava_cuentas enable row level security;
drop policy if exists "ver mi cuenta de strava" on public.strava_cuentas;
create policy "ver mi cuenta de strava" on public.strava_cuentas for select using (auth.uid() = user_id);
revoke all on public.strava_cuentas from anon, authenticated;
grant select (user_id, atleta_id, atleta_nombre, expira, creado) on public.strava_cuentas to authenticated;

-- Ata el "state" que vuelve de Strava al usuario que arrancó el enlace. Lo usa sólo la
-- function; el navegador no lo lee ni lo escribe. Se borra al usarlo.
create table if not exists public.strava_estados (
  estado text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  creado timestamptz not null default now()
);
alter table public.strava_estados enable row level security;
revoke all on public.strava_estados from anon, authenticated;

-- Limpieza de los state que quedaron sin usar (si hay pg_cron, se puede agendar).
create or replace function public.rv_strava_limpiar() returns void
language sql security definer set search_path = public as $$
  delete from public.strava_estados where creado < now() - interval '1 hour';
$$;
