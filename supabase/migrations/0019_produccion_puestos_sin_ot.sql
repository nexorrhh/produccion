-- Puestos que por su tarea nunca cargan horas a una OT (Mantenimiento, Camión, Pañol…).
-- Sus horas sin OT son esperables: forman el "mínimo" de horas sin OT del mes, y lo que
-- se cargue sin OT en el resto de los puestos queda "a revisar".
-- Se edita desde Planificación → Horas sin OT del Panel, y la misma lista la lee
-- Tablero_RRHH (Horas y Presentismo → Horas por OT → Horas sin OT): una sola fuente para
-- que las dos pantallas muestren lo mismo. No se hardcodea (sección 8 de CLAUDE.md).
-- Sin borrado físico (se desactiva), para no perder el rastro de auditoría.
-- Correr manualmente en el SQL Editor de Supabase, después de 0018.

create table if not exists produccion_puestos_sin_ot (
  -- desc_puesto tal cual figura en empleados (las pantallas comparan sin importar
  -- mayúsculas ni tildes).
  puesto text primary key,
  activo boolean not null default true,
  creado_en timestamptz not null default now(),
  creado_por uuid references produccion_usuarios (id),
  modificado_en timestamptz,
  modificado_por uuid references produccion_usuarios (id)
);

alter table produccion_puestos_sin_ot enable row level security;

create or replace function produccion_listar_puestos_sin_ot()
returns table (puesto text, activo boolean)
language sql
security definer
set search_path = public
as $$
  select puesto, activo from produccion_puestos_sin_ot order by activo desc, puesto;
$$;

grant execute on function produccion_listar_puestos_sin_ot() to anon;

-- Alta, reactivación o desactivación de un puesto.
create or replace function produccion_guardar_puesto_sin_ot(
  p_puesto text,
  p_activo boolean,
  p_usuario_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_puesto is null or btrim(p_puesto) = '' then
    raise exception 'Falta el puesto';
  end if;

  insert into produccion_puestos_sin_ot as t (puesto, activo, creado_por)
  values (btrim(p_puesto), coalesce(p_activo, true), p_usuario_id)
  on conflict (puesto) do update
    set activo = excluded.activo,
        modificado_por = p_usuario_id,
        modificado_en = now();
end;
$$;

grant execute on function produccion_guardar_puesto_sin_ot(text, boolean, uuid) to anon;

insert into produccion_puestos_sin_ot (puesto) values
  ('Mantenimiento'),
  ('Camion'),
  ('Pañol')
on conflict (puesto) do nothing;

select 'listo' as resultado;
