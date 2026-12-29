-- Módulo Inicio (novedades del panel): se habilita en todos los perfiles existentes.
-- Adentro, cada bloque se muestra según los otros módulos que tenga el perfil, así que darle
-- Inicio a todos no muestra nada que la persona no pudiera ver antes.
-- Correr manualmente en el SQL Editor de Supabase, después de 0019.

insert into produccion_perfil_modulos (perfil_id, modulo_key)
select id, 'inicio' from produccion_perfiles
on conflict do nothing;

select 'listo' as resultado;
