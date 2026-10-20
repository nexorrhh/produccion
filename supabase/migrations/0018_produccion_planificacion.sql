-- Panel de Producción — Módulo Planificación (capacidad y carga de horas)
-- Correr manualmente en el SQL Editor de Supabase, después de 0017.
--
-- Dos tablas de configuración nuevas, ambas editables desde el propio
-- módulo (CLAUDE.md §8: nada de negocio hardcodeado):
--   - produccion_feriados: días que no se trabajan (no existían en ningún
--     sistema — ni acá, ni en Tablero_RRHH, ni en cimomet-v2).
--   - produccion_operacion_puesto: qué puesto absorbe cada operación del
--     presupuesto de horas de cimomet-v2 (ej. SOLDADURA → Soldador), o si
--     es una operación externa que no consume capacidad propia.

create table if not exists produccion_feriados (
  fecha date primary key,
  descripcion text not null,
  -- 'nacional' (precargado por ley) o 'empresa' (puentes / días que la
  -- planta decide no trabajar).
  tipo text not null default 'nacional',
  creado_en timestamptz not null default now(),
  creado_por uuid references produccion_usuarios (id),
  modificado_en timestamptz,
  modificado_por uuid references produccion_usuarios (id)
);

create table if not exists produccion_operacion_puesto (
  operacion text primary key,
  -- desc_puesto tal cual figura en empleados; null si todavía no se
  -- definió o si es externa.
  puesto text,
  externo boolean not null default false,
  creado_en timestamptz not null default now(),
  creado_por uuid references produccion_usuarios (id),
  modificado_en timestamptz,
  modificado_por uuid references produccion_usuarios (id)
);

alter table produccion_feriados enable row level security;
alter table produccion_operacion_puesto enable row level security;

-- ── Feriados ────────────────────────────────────────────────────────────
create or replace function produccion_listar_feriados()
returns table (fecha date, descripcion text, tipo text)
language sql
security definer
set search_path = public
as $$
  select fecha, descripcion, tipo from produccion_feriados order by fecha;
$$;

grant execute on function produccion_listar_feriados() to anon;

create or replace function produccion_guardar_feriado(
  p_fecha date,
  p_descripcion text,
  p_tipo text,
  p_usuario_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_fecha is null then
    raise exception 'Falta la fecha';
  end if;
  if p_descripcion is null or btrim(p_descripcion) = '' then
    raise exception 'Falta la descripción';
  end if;

  insert into produccion_feriados as f (fecha, descripcion, tipo, creado_por)
  values (p_fecha, btrim(p_descripcion), coalesce(p_tipo, 'empresa'), p_usuario_id)
  on conflict (fecha) do update
    set descripcion = excluded.descripcion,
        tipo = excluded.tipo,
        modificado_por = p_usuario_id,
        modificado_en = now();
end;
$$;

grant execute on function produccion_guardar_feriado(date, text, text, uuid) to anon;

create or replace function produccion_borrar_feriado(p_fecha date)
returns void
language sql
security definer
set search_path = public
as $$
  delete from produccion_feriados where fecha = p_fecha;
$$;

grant execute on function produccion_borrar_feriado(date) to anon;

-- ── Equivalencias operación → puesto ────────────────────────────────────
create or replace function produccion_listar_equivalencias()
returns table (operacion text, puesto text, externo boolean)
language sql
security definer
set search_path = public
as $$
  select operacion, puesto, externo from produccion_operacion_puesto order by operacion;
$$;

grant execute on function produccion_listar_equivalencias() to anon;

create or replace function produccion_guardar_equivalencia(
  p_operacion text,
  p_puesto text,
  p_externo boolean,
  p_usuario_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_operacion is null or btrim(p_operacion) = '' then
    raise exception 'Falta la operación';
  end if;

  insert into produccion_operacion_puesto as e (operacion, puesto, externo, creado_por)
  values (upper(btrim(p_operacion)), nullif(btrim(coalesce(p_puesto, '')), ''), coalesce(p_externo, false), p_usuario_id)
  on conflict (operacion) do update
    set puesto = excluded.puesto,
        externo = excluded.externo,
        modificado_por = p_usuario_id,
        modificado_en = now();
end;
$$;

grant execute on function produccion_guardar_equivalencia(text, text, boolean, uuid) to anon;

-- ── Datos iniciales ─────────────────────────────────────────────────────
-- Feriados nacionales (Ley 27.399), con los trasladables ya movidos según
-- la regla de la ley (mar/mié → lunes anterior; jue/vie → lunes
-- siguiente). Los "días no laborables con fines turísticos" NO se cargan:
-- son optativos para el sector privado, la empresa decide si los trabaja
-- y los agrega desde el módulo como tipo 'empresa'.
insert into produccion_feriados (fecha, descripcion, tipo) values
  ('2026-01-01', 'Año Nuevo', 'nacional'),
  ('2026-02-16', 'Carnaval', 'nacional'),
  ('2026-02-17', 'Carnaval', 'nacional'),
  ('2026-03-24', 'Día Nacional de la Memoria por la Verdad y la Justicia', 'nacional'),
  ('2026-04-02', 'Día del Veterano y de los Caídos en Malvinas', 'nacional'),
  ('2026-04-03', 'Viernes Santo', 'nacional'),
  ('2026-05-01', 'Día del Trabajador', 'nacional'),
  ('2026-05-25', 'Día de la Revolución de Mayo', 'nacional'),
  ('2026-06-15', 'Paso a la Inmortalidad de Güemes (trasladado del 17/6)', 'nacional'),
  ('2026-06-20', 'Paso a la Inmortalidad de Belgrano', 'nacional'),
  ('2026-07-09', 'Día de la Independencia', 'nacional'),
  ('2026-08-17', 'Paso a la Inmortalidad de San Martín', 'nacional'),
  ('2026-10-12', 'Día del Respeto a la Diversidad Cultural', 'nacional'),
  ('2026-11-23', 'Día de la Soberanía Nacional (trasladado del 20/11)', 'nacional'),
  ('2026-12-08', 'Inmaculada Concepción de María', 'nacional'),
  ('2026-12-25', 'Navidad', 'nacional'),
  ('2027-01-01', 'Año Nuevo', 'nacional'),
  ('2027-02-08', 'Carnaval', 'nacional'),
  ('2027-02-09', 'Carnaval', 'nacional'),
  ('2027-03-24', 'Día Nacional de la Memoria por la Verdad y la Justicia', 'nacional'),
  ('2027-03-26', 'Viernes Santo', 'nacional'),
  ('2027-04-02', 'Día del Veterano y de los Caídos en Malvinas', 'nacional'),
  ('2027-05-01', 'Día del Trabajador', 'nacional'),
  ('2027-05-25', 'Día de la Revolución de Mayo', 'nacional'),
  ('2027-06-20', 'Paso a la Inmortalidad de Belgrano', 'nacional'),
  ('2027-06-21', 'Paso a la Inmortalidad de Güemes (trasladado del 17/6)', 'nacional'),
  ('2027-07-09', 'Día de la Independencia', 'nacional'),
  ('2027-08-16', 'Paso a la Inmortalidad de San Martín (trasladado del 17/8)', 'nacional'),
  ('2027-10-11', 'Día del Respeto a la Diversidad Cultural (trasladado del 12/10)', 'nacional'),
  ('2027-11-20', 'Día de la Soberanía Nacional', 'nacional'),
  ('2027-12-08', 'Inmaculada Concepción de María', 'nacional'),
  ('2027-12-25', 'Navidad', 'nacional')
on conflict (fecha) do nothing;

-- Equivalencias iniciales a partir de las operaciones que hoy existen en
-- horas_presupuestadas (cimomet-v2) y los puestos activos en empleados.
-- MECANIZADOS y ROLADO quedan sin asignar a propósito: no hay un puesto
-- obvio, se define desde la pantalla Equivalencias.
insert into produccion_operacion_puesto (operacion, puesto, externo) values
  ('APOYO Y ARMADO', 'Armador', false),
  ('SOLDADURA', 'Soldador', false),
  ('PINTURA', 'Pintura', false),
  ('MOVIMIENTOS', 'Movimientos', false),
  ('CORTE GENERAL', 'Corte', false),
  ('PANTOGRAFO', 'Corte', false),
  ('FICEP PLACAS', 'Corte', false),
  ('FICEP ANGULOS', 'Corte', false),
  ('FICEP PERFILES', 'Corte', false),
  ('CALIDAD', 'Calidad', false),
  ('INGENIERIA', 'Ingenieria', false),
  ('TALLERES EXTERNOS', null, true),
  ('TALLER EXTERNO', null, true),
  ('CORTE EXTERNOS', null, true)
on conflict (operacion) do nothing;

-- Acceso inicial: se suma Planificación a los perfiles de gestión (los que
-- ya ven Auditoría). Se puede sacar o dar a otros perfiles desde
-- Configuración → Perfiles.
insert into produccion_perfil_modulos (perfil_id, modulo_key)
select distinct perfil_id, 'planificacion'
from produccion_perfil_modulos
where modulo_key = 'auditoria'
on conflict do nothing;
