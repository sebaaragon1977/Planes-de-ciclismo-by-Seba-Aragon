-- RutaViva Premium — suscripciones de Lemon Squeezy (3,99 USD/mes o 29 USD/año).
-- La tabla la escribe SOLO la edge function lemon-webhook (service role). Cada usuario puede leer la suya.
create table if not exists public.suscripciones (
  user_id uuid primary key references auth.users(id) on delete cascade,
  estado text not null default 'inactiva',          -- on_trial | active | past_due | paused | cancelled | expired | unpaid
  plan text,                                        -- mensual | anual
  ls_subscription_id text unique,
  ls_customer_id text,
  portal_url text,                                  -- portal de Lemon Squeezy para cambiar tarjeta o cancelar
  renueva timestamptz,
  termina timestamptz,                              -- si canceló: hasta cuándo sigue siendo Premium
  actualizado timestamptz not null default now()
);
alter table public.suscripciones enable row level security;
drop policy if exists "ver mi suscripcion" on public.suscripciones;
create policy "ver mi suscripcion" on public.suscripciones for select using (auth.uid() = user_id);

-- ¿Es Premium? Activa, en prueba, en mora (gracia de Lemon) o cancelada con días pagos todavía vigentes.
create or replace function public.rv_es_premium(p_uid uuid default auth.uid()) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.suscripciones s
    where s.user_id = p_uid
      and (s.estado in ('active', 'on_trial', 'past_due')
           or (s.estado = 'cancelled' and coalesce(s.termina, now()) > now()))
  );
$$;
grant execute on function public.rv_es_premium(uuid) to authenticated;
