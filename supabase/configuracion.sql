-- =====================================================================
-- Latitud Music Group · Base de datos de pautas (Supabase)
-- Pega TODO este archivo en Supabase > SQL Editor > New query > Run.
-- Se puede ejecutar más de una vez sin romper nada.
-- =====================================================================

-- 1) Equipo: solo los correos de esta tabla pueden entrar al panel privado.
create table if not exists public.equipo (
  email text primary key check (email = lower(email))
);
alter table public.equipo enable row level security;
-- Nadie puede leer ni cambiar esta tabla desde la web; se edita solo en Supabase.
revoke all on public.equipo from anon, authenticated;

create or replace function public.es_equipo()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.equipo where email = lower(coalesce(auth.jwt() ->> 'email', '')));
$$;
revoke all on function public.es_equipo() from public;
grant execute on function public.es_equipo() to authenticated;

-- 2) Solicitudes de pauta
create table if not exists public.solicitudes (
  id          uuid primary key default gen_random_uuid(),
  creado      timestamptz not null default now(),
  nombre      text not null check (char_length(nombre) between 2 and 80),
  artista     text check (char_length(artista) <= 80),
  telefono    text not null check (telefono ~ '^[0-9 +()-]{7,25}$'),
  servicio    text not null check (servicio in ('Producción completa por Lakrozo','Promo Emergente','Servicio adicional','Otro / quiero asesoría','Asesoría / Otros','Promo Emergente por Alezio','Servicio adicional por Alezio','Promo Emergente por Chris Bratt')),
  ciudad      text check (char_length(ciudad) <= 80),
  mensaje     text check (char_length(mensaje) <= 1000),
  fecha       date not null,
  hora        text not null check (hora in ('10:00','12:00','14:00','16:00','18:00','20:00')),
  estado      text not null default 'pendiente' check (estado in ('pendiente','aprobada','rechazada')),
  nota        text check (char_length(nota) <= 500),
  actualizado timestamptz
);

-- Lista de servicios permitidos (se actualiza aunque la tabla ya exista)
alter table public.solicitudes drop constraint if exists solicitudes_servicio_check;
alter table public.solicitudes add constraint solicitudes_servicio_check
  check (servicio in ('Producción completa por Lakrozo','Promo Emergente','Servicio adicional','Otro / quiero asesoría','Asesoría / Otros','Promo Emergente por Alezio','Servicio adicional por Alezio','Promo Emergente por Chris Bratt'));

alter table public.solicitudes enable row level security;

-- Nunca dos pautas aprobadas en el mismo día y hora
create unique index if not exists solicitudes_un_aprobado
  on public.solicitudes (fecha, hora) where estado = 'aprobada';

-- Permisos: el público solo puede INSERTAR estas columnas (no leer, no cambiar)
revoke all on public.solicitudes from anon, authenticated;
grant insert (nombre, artista, telefono, servicio, ciudad, mensaje, fecha, hora) on public.solicitudes to anon, authenticated;
grant select, update (estado, nota, actualizado, fecha, hora), delete on public.solicitudes to authenticated;
grant insert on public.solicitudes to authenticated;

drop policy if exists "publico_envia" on public.solicitudes;
create policy "publico_envia" on public.solicitudes for insert to anon, authenticated
  with check (estado = 'pendiente' and nota is null and fecha >= current_date and fecha <= current_date + 365);

drop policy if exists "equipo_inserta" on public.solicitudes;
create policy "equipo_inserta" on public.solicitudes for insert to authenticated with check (public.es_equipo());

drop policy if exists "equipo_lee" on public.solicitudes;
create policy "equipo_lee" on public.solicitudes for select to authenticated using (public.es_equipo());

drop policy if exists "equipo_cambia" on public.solicitudes;
create policy "equipo_cambia" on public.solicitudes for update to authenticated
  using (public.es_equipo()) with check (public.es_equipo());

drop policy if exists "equipo_borra" on public.solicitudes;
create policy "equipo_borra" on public.solicitudes for delete to authenticated using (public.es_equipo());

-- Anti-spam: máximo 3 solicitudes por teléfono cada 24 h y 30 en total por hora
create or replace function public.limitar_solicitudes()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.es_equipo() then return new; end if;
  if (select count(*) from public.solicitudes
      where telefono = new.telefono and creado > now() - interval '24 hours') >= 3 then
    raise exception 'Demasiadas solicitudes desde este número. Escríbenos por WhatsApp.';
  end if;
  if (select count(*) from public.solicitudes where creado > now() - interval '1 hour') >= 30 then
    raise exception 'Muchas solicitudes en este momento. Intenta más tarde.';
  end if;
  new.estado := 'pendiente'; new.nota := null; new.actualizado := null;
  return new;
end $$;
drop trigger if exists limitar_solicitudes on public.solicitudes;
create trigger limitar_solicitudes before insert on public.solicitudes
  for each row execute function public.limitar_solicitudes();

-- 3) Bloqueos: días u horas que el equipo cierra (hora vacía = día completo)
create table if not exists public.bloqueos (
  id     uuid primary key default gen_random_uuid(),
  fecha  date not null,
  hora   text check (hora in ('10:00','12:00','14:00','16:00','18:00','20:00')),
  motivo text check (char_length(motivo) <= 120)
);
alter table public.bloqueos enable row level security;
revoke all on public.bloqueos from anon, authenticated;
grant select, insert, delete on public.bloqueos to authenticated;
drop policy if exists "equipo_bloqueos" on public.bloqueos;
create policy "equipo_bloqueos" on public.bloqueos for all to authenticated
  using (public.es_equipo()) with check (public.es_equipo());

-- Un solo estudio para todos los productores: no se puede pedir ni aprobar un horario
-- que ya esté ocupado por otra pauta o bloqueado por el equipo.
create or replace function public.cuidar_estudio()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' then
    if new.estado <> 'aprobada' or (old.estado = 'aprobada' and old.fecha = new.fecha and old.hora = new.hora) then
      return new;
    end if;
  end if;
  if exists (select 1 from public.bloqueos b where b.fecha = new.fecha and (b.hora is null or b.hora = new.hora)) then
    raise exception 'Ese horario está bloqueado en el estudio.';
  end if;
  if exists (select 1 from public.solicitudes s where s.fecha = new.fecha and s.hora = new.hora and s.estado = 'aprobada' and s.id <> new.id) then
    raise exception 'Ese horario ya está ocupado en el estudio.';
  end if;
  return new;
end $$;
revoke all on function public.cuidar_estudio() from public;
drop trigger if exists cuidar_estudio on public.solicitudes;
create trigger cuidar_estudio before insert or update on public.solicitudes
  for each row execute function public.cuidar_estudio();

-- 4) Lo único que la web pública puede leer: qué horarios están ocupados.
--    No devuelve nombres, teléfonos ni mensajes.
create or replace function public.horarios_ocupados(desde date, hasta date)
returns table (fecha date, hora text)
language sql stable security definer set search_path = public as $$
  select s.fecha, s.hora from public.solicitudes s
   where s.estado = 'aprobada' and s.fecha between desde and least(hasta, desde + 120)
  union
  select b.fecha, coalesce(b.hora, '*') from public.bloqueos b
   where b.fecha between desde and least(hasta, desde + 120);
$$;
revoke all on function public.horarios_ocupados(date, date) from public;
grant execute on function public.horarios_ocupados(date, date) to anon, authenticated;

-- 5) AGREGA AQUÍ LOS CORREOS DEL EQUIPO (en minúsculas) y vuelve a ejecutar:
-- insert into public.equipo (email) values ('latitudmg@gmail.com') on conflict do nothing;
