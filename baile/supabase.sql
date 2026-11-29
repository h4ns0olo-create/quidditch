-- =====================================================================
--  LA LECHUCERÍA — base de datos (Supabase)
--  Cómo usarlo: en Supabase → SQL Editor → New query → pega TODO este
--  archivo → (solo la primera vez) cambia la clave de administración → Run.
--  Se puede volver a ejecutar sin perder datos: actualiza las funciones y
--  NO cambia la clave de administración que ya tengas.
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------- Borrón y cuenta nueva
-- Borra todo lo de la página anterior (tablas y funciones que empiezan por "baile").
do $$
declare r record;
begin
  for r in select tablename from pg_tables where schemaname = 'public' and tablename like 'baile\_%' loop
    execute format('drop table if exists public.%I cascade', r.tablename);
  end loop;
  for r in select p.oid::regprocedure as f from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname like 'baile%' loop
    execute format('drop function if exists %s cascade', r.f);
  end loop;
end $$;

-- ---------------------------------------------------------------- Ajustes
create table if not exists lech_config (clave text primary key, valor text not null);

-- 🔑 CLAVE DE ADMINISTRACIÓN (solo la primera vez): cambia CAMBIA-ESTA-CLAVE por la tuya antes de pulsar Run.
--    Si ya la pusiste antes, no hace falta tocar nada: esta línea no la cambia.
insert into lech_config (clave, valor)
values ('admin', extensions.crypt('CAMBIA-ESTA-CLAVE', extensions.gen_salt('bf')))
on conflict (clave) do nothing;
-- Para cambiarla más adelante, ejecuta solo esta línea con tu clave nueva:
-- update lech_config set valor = extensions.crypt('MI-CLAVE-NUEVA', extensions.gen_salt('bf')) where clave = 'admin';

-- ---------------------------------------------------------------- Tablas
create table if not exists lech_personas (
  id             bigint generated always as identity primary key,
  nombre         text not null,
  nombre_norm    text not null unique,
  pin_hash       text not null,
  casa           text not null,
  rolear         boolean not null,
  frase          text not null default '',
  estado         text not null default '',               -- estado de ánimo
  gustos         text[] not null default '{}',
  lechuza_nombre text not null default 'Lechu',
  lechuza_color  text not null default 'canela',
  buzon_publico  boolean not null default true,
  especial       bigint references lech_personas(id) on delete set null,   -- ⭐ persona especial
  mini           text,                                   -- foto de perfil pequeñita (ya recortada)
  fallos         int not null default 0,
  bloqueo        timestamptz,
  creado         timestamptz not null default now()
);
-- 🎂 cumpleaños (sin año), 🔴 sello propio ("diseño:color") y código del link para invitar
alter table lech_personas add column if not exists cumple_dia smallint, add column if not exists cumple_mes smallint,
  add column if not exists sello text not null default 'lechuza:rojo', add column if not exists codigo text;
alter table lech_personas alter column codigo set default substr(md5(random()::text || clock_timestamp()::text), 1, 10);
update lech_personas set codigo = substr(md5(random()::text || id::text || clock_timestamp()::text), 1, 10) where codigo is null;
create unique index if not exists lech_personas_codigo on lech_personas (codigo);

create table if not exists lech_fotos (                 -- orden 0 = foto de perfil; 1 y 2 = fotos extra
  persona_id bigint not null references lech_personas(id) on delete cascade,
  orden      int not null check (orden between 0 and 2),
  datos      text not null,
  recorte    jsonb not null default '{"z":1,"cx":0.5,"cy":0.5,"r":1}',
  texto      text not null default '',
  primary key (persona_id, orden)
);
create table if not exists lech_sesiones (
  token      text primary key,
  persona_id bigint not null references lech_personas(id) on delete cascade,
  creado     timestamptz not null default now()
);
create table if not exists lech_cartas (                -- 🦉 las lechuzas
  id      bigint generated always as identity primary key,
  de      bigint not null references lech_personas(id) on delete cascade,
  para    bigint not null references lech_personas(id) on delete cascade,
  papel   text not null default 'pergamino',
  nota    text not null,
  regalo  text,
  musica  text,
  anonimo boolean not null default false,
  abierta timestamptz,                                   -- cuándo la abrió (null = sigue sellada)
  creada  timestamptz not null default now()
);
-- 💬 la respuesta de quien recibió la carta (sale encima, como citar un tweet)
alter table lech_cartas add column if not exists respuesta text, add column if not exists respondida timestamptz;
-- 🎁 regalo propio: qué es y su foto (ya recortada)
alter table lech_cartas add column if not exists regalo_titulo text, add column if not exists regalo_foto text;
create index if not exists lech_cartas_para on lech_cartas (para);
create index if not exists lech_cartas_abierta on lech_cartas (abierta);
create table if not exists lech_reacciones (            -- ❤️ reacciones (se quedan para siempre)
  carta_id   bigint not null references lech_cartas(id) on delete cascade,
  persona_id bigint not null references lech_personas(id) on delete cascade,
  emoji      text not null,
  creada     timestamptz not null default now(),
  primary key (carta_id, persona_id)
);
create table if not exists lech_bloqueos (              -- 🚫 "quien" bloqueó a "bloqueado"
  quien     bigint not null references lech_personas(id) on delete cascade,
  bloqueado bigint not null references lech_personas(id) on delete cascade,
  creado    timestamptz not null default now(),
  primary key (quien, bloqueado)
);
create table if not exists lech_especiales (            -- ⭐ solicitudes de persona especial
  id      bigint generated always as identity primary key,
  de      bigint not null references lech_personas(id) on delete cascade,
  para    bigint not null references lech_personas(id) on delete cascade,
  nota    text not null default '',
  estado  text not null default 'pendiente',             -- pendiente | aceptada | rechazada | cancelada
  abierta timestamptz,
  visto   boolean not null default false,                -- quien la pidió ya vio la respuesta
  creada  timestamptz not null default now(),
  cerrada timestamptz
);
create table if not exists lech_finites (               -- 🪄 Finite Incantatem: dejar de ser persona especial
  id      bigint generated always as identity primary key,
  de      bigint not null references lech_personas(id) on delete cascade,
  para    bigint not null references lech_personas(id) on delete cascade,
  motivo  text not null default '',
  estado  text not null default 'pendiente',             -- pendiente | firmada | rechazada | cancelada
  abierta timestamptz,
  visto   boolean not null default false,                -- quien lo pidió ya vio la respuesta
  creada  timestamptz not null default now(),
  cerrada timestamptz
);

-- Nadie puede leer ni escribir las tablas directamente: todo pasa por la función lechuceria().
alter table lech_config     enable row level security;
alter table lech_personas   enable row level security;
alter table lech_fotos      enable row level security;
alter table lech_sesiones   enable row level security;
alter table lech_cartas     enable row level security;
alter table lech_reacciones enable row level security;
alter table lech_bloqueos   enable row level security;
alter table lech_especiales enable row level security;
alter table lech_finites    enable row level security;
revoke all on lech_config, lech_personas, lech_fotos, lech_sesiones, lech_cartas, lech_reacciones,
  lech_bloqueos, lech_especiales, lech_finites from anon, authenticated;

-- ---------------------------------------------------------------- Ayudantes
-- 🎁 Regalos permitidos (si quitas uno en regalos.js, quítalo también aquí)
create or replace function lech_regalos() returns text[]
language sql immutable as $$
  select array['ramo_rosas', 'ramo_tulipanes', 'ramo_margaritas', 'ramo_girasoles', 'ramo_lirios', 'rosa',
               'pastel', 'pastel_chocolate', 'tres_leches', 'pastel_fresas', 'pie_limon', 'rana', 'grajeas',
               'lechuza', 'gato', 'conejo', 'crup', 'micropuff', 'hipogrifo', 'fenix',
               'snitch', 'copo', 'amortentia', 'propio']
$$;

create or replace function lech_norm(t text) returns text
language sql immutable as $$
  select translate(lower(regexp_replace(trim(coalesce(t, '')), '\s+', ' ', 'g')), 'áéíóúüñàèìòùâêîôû', 'aeiouunaeiouaeiou')
$$;

-- "Hoy" siempre es el día de Argentina
create or replace function lech_hoy() returns date
language sql stable as $$ select (now() at time zone 'America/Argentina/Buenos_Aires')::date $$;

-- 🎵 Canción (opcional): solo enlaces de YouTube o Spotify ya convertidos por la página
create or replace function lech_musica(v text) returns text
language plpgsql immutable as $$
begin
  v := nullif(trim(coalesce(v, '')), '');
  if v is null then return null; end if;
  if v !~ '^(yt:[A-Za-z0-9_-]{11}(:[0-9]{1,5})?|sp:(track|album|playlist):[A-Za-z0-9]{22})$' then
    raise exception 'Ese enlace de canción no es válido: pega uno de YouTube o de Spotify';
  end if;
  return v;
end $$;

-- Recorte de una foto: zoom (z), centro (cx, cy) y forma de la foto (r = ancho / alto)
create or replace function lech_recorte(j jsonb) returns jsonb
language plpgsql immutable as $$
declare z numeric; cx numeric; cy numeric; r numeric;
begin
  begin
    z := coalesce((j->>'z')::numeric, 1); cx := coalesce((j->>'cx')::numeric, .5);
    cy := coalesce((j->>'cy')::numeric, .5); r := coalesce((j->>'r')::numeric, 1);
  exception when others then raise exception 'El recorte de la foto no es válido';
  end;
  return jsonb_build_object('z', round(least(greatest(z, 1), 6), 4), 'cx', round(least(greatest(cx, 0), 1), 4),
                            'cy', round(least(greatest(cy, 0), 1), 4), 'r', round(least(greatest(r, .1), 10), 4));
end $$;

create or replace function lech_foto_valida(v text, maximo int) returns boolean
language sql immutable as $$ select coalesce(v, '') ~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$' and length(v) <= maximo $$;

-- ¿"quien" bloqueó a "a"?
create or replace function lech_bloqueo(quien bigint, a bigint) returns boolean
language sql stable set search_path = public as $$
  select exists (select 1 from lech_bloqueos where lech_bloqueos.quien = $1 and bloqueado = $2)
$$;

-- 🎂 ¿Es una fecha válida? (sin año: el 29 de febrero vale)
create or replace function lech_cumple_valido(d int, m int) returns boolean
language plpgsql immutable as $$
begin
  if d is null and m is null then return true; end if;
  perform make_date(2000, m, d);
  return true;
exception when others then return false;
end $$;
-- 🎂 ¿Es hoy su cumpleaños? (hora Argentina)
create or replace function lech_cumple_hoy(d smallint, m smallint) returns boolean
language sql stable as $$ select d = extract(day from lech_hoy()) and m = extract(month from lech_hoy()) $$;
-- 🔴 Sellos que se pueden elegir
create or replace function lech_sello_valido(v text) returns boolean
language sql immutable as $$
  select coalesce(v, '') ~ '^(lechuza|corazon|estrella|luna|snitch|rayo|flor):(rojo|dorado|verde|azul|morado|negro)$'
$$;

-- Lo básico de una persona (para listas, cartas y avatares)
create or replace function lech_mini(pid bigint) returns jsonb
language sql stable set search_path = public as $$
  select jsonb_build_object('id', id, 'nombre', nombre, 'casa', casa, 'estado', estado, 'mini', mini,
    'cumple_hoy', lech_cumple_hoy(cumple_dia, cumple_mes))
  from lech_personas where id = pid
$$;

-- Resumen de reacciones de una carta: los emojis más usados, cuántas hay y la mía
create or replace function lech_reac(cid bigint, me bigint) returns jsonb
language sql stable set search_path = public as $$
  select jsonb_build_object(
    'top', coalesce((select jsonb_agg(emoji order by n desc, primera) from
                      (select emoji, count(*) n, min(creada) primera from lech_reacciones where carta_id = cid
                       group by emoji order by n desc, primera limit 3) t), '[]'),
    'n', (select count(*) from lech_reacciones where carta_id = cid),
    'mia', (select emoji from lech_reacciones where carta_id = cid and persona_id = me))
$$;

-- Una carta como la ve "me" (si es anónima, nunca dice quién la mandó, ni siquiera su lechuza)
create or replace function lech_carta(c lech_cartas, me bigint) returns jsonb
language sql stable set search_path = public as $$
  select jsonb_build_object('tipo', 'carta', 'id', c.id, 'papel', c.papel, 'anonimo', c.anonimo,
    'creada', c.creada, 'abierta', c.abierta,
    'de', case when c.anonimo then null else lech_mini(c.de) end,
    'sello', case when c.anonimo then null else (select sello from lech_personas where id = c.de) end,
    'lechuza', case when c.anonimo then null else (select jsonb_build_object('nombre', lechuza_nombre, 'color', lechuza_color)
                                                  from lech_personas where id = c.de) end,
    'nota', case when c.abierta is not null then c.nota end,
    'regalo', case when c.abierta is not null then c.regalo end,
    'regalo_titulo', case when c.abierta is not null then c.regalo_titulo end,
    'regalo_foto', case when c.abierta is not null then c.regalo_foto end,
    'musica', case when c.abierta is not null then c.musica end,
    'reac', case when c.abierta is not null then lech_reac(c.id, me) end,
    'respuesta', case when c.abierta is not null then c.respuesta end, 'respondida', c.respondida,
    'puedo_reaccionar', c.abierta is not null and not lech_bloqueo(c.para, me))
$$;

-- Todo lo que la página necesita saber de mí
create or replace function lech_estado(me bigint) returns jsonb
language sql stable set search_path = public as $$
  select jsonb_build_object(
    'yo', jsonb_build_object('id', p.id, 'nombre', p.nombre, 'casa', p.casa, 'rolear', p.rolear, 'frase', p.frase,
            'estado', p.estado, 'gustos', to_jsonb(p.gustos), 'mini', p.mini, 'buzon_publico', p.buzon_publico,
            'lechuza', jsonb_build_object('nombre', p.lechuza_nombre, 'color', p.lechuza_color),
            'especial', case when p.especial is not null then lech_mini(p.especial) end,
            'cumple_dia', p.cumple_dia, 'cumple_mes', p.cumple_mes, 'cumple_hoy', lech_cumple_hoy(p.cumple_dia, p.cumple_mes),
            'sello', p.sello, 'codigo', p.codigo),
    'sin_abrir', (select count(*) from lech_cartas where para = me and abierta is null)
               + (select count(*) from lech_especiales where para = me and estado = 'pendiente' and abierta is null)
               + (select count(*) from lech_finites where para = me and estado = 'pendiente' and abierta is null),
    -- el buzón: lechuzas + solicitudes de persona especial + Finite Incantatem que esperan respuesta
    'buzon', coalesce((select jsonb_agg(x order by (x->>'abierta') is not null, (x->>'creada')::timestamptz desc) from (
        select lech_carta(c, me) x from lech_cartas c where c.para = me
        union all
        select jsonb_build_object('tipo', 'especial', 'id', e.id, 'de', lech_mini(e.de), 'nota', case when e.abierta is not null then e.nota end,
                                  'creada', e.creada, 'abierta', e.abierta)
          from lech_especiales e where e.para = me and e.estado = 'pendiente'
        union all
        select jsonb_build_object('tipo', 'finite', 'id', f.id, 'de', lech_mini(f.de), 'motivo', case when f.abierta is not null then f.motivo end,
                                  'creada', f.creada, 'abierta', f.abierta)
          from lech_finites f where f.para = me and f.estado = 'pendiente') b), '[]'),
    -- lo que pedí yo y todavía no me contestaron
    'pedido_especial', (select jsonb_build_object('id', e.id, 'para', lech_mini(e.para)) from lech_especiales e
                         where e.de = me and e.estado = 'pendiente' limit 1),
    'pedido_finite', (select jsonb_build_object('id', f.id, 'para', lech_mini(f.para)) from lech_finites f
                       where f.de = me and f.estado = 'pendiente' limit 1),
    -- respuestas que todavía no vi
    'avisos', coalesce((select jsonb_agg(a order by (a->>'cuando')::timestamptz) from (
        select jsonb_build_object('tipo', 'especial_' || e.estado, 'id', e.id, 'otro', lech_mini(e.para), 'cuando', e.cerrada) a
          from lech_especiales e where e.de = me and not e.visto and e.estado in ('aceptada', 'rechazada')
        union all
        select jsonb_build_object('tipo', 'finite_' || f.estado, 'id', f.id, 'otro', lech_mini(f.para), 'cuando', f.cerrada)
          from lech_finites f where f.de = me and not f.visto and f.estado in ('firmada', 'rechazada')) v), '[]'),
    'bloqueados', coalesce((select jsonb_agg(lech_mini(b.bloqueado) order by b.creado) from lech_bloqueos b where b.quien = me), '[]'))
  from lech_personas p where p.id = me
$$;

-- El buzón de alguien como lo ve "me" (sin cartas sin abrir; si es privado, sin cartas)
create or replace function lech_buzon_de(pid bigint, me bigint) returns jsonb
language sql stable set search_path = public as $$
  select jsonb_build_object(
    'persona', jsonb_build_object('id', p.id, 'nombre', p.nombre, 'casa', p.casa, 'rolear', p.rolear, 'frase', p.frase,
               'estado', p.estado, 'gustos', to_jsonb(p.gustos), 'mini', p.mini,
               'lechuza', jsonb_build_object('nombre', p.lechuza_nombre, 'color', p.lechuza_color),
               'especial', case when p.especial is not null then lech_mini(p.especial) end,
               'cumple_dia', p.cumple_dia, 'cumple_mes', p.cumple_mes, 'cumple_hoy', lech_cumple_hoy(p.cumple_dia, p.cumple_mes)),
    'publico', p.buzon_publico,
    'me_bloqueo', lech_bloqueo(p.id, me),
    'lo_bloquee', lech_bloqueo(me, p.id),
    'cartas', case when p.buzon_publico then coalesce((select jsonb_agg(lech_carta(c, me) order by c.abierta desc)
                from lech_cartas c where c.para = p.id and c.abierta is not null), '[]') else '[]' end)
  from lech_personas p where p.id = pid
$$;

-- Deja a dos personas como persona especial la una de la otra
create or replace function lech_unir(x bigint, y bigint) returns void
language plpgsql set search_path = public as $$
begin
  update lech_personas set especial = case when id = x then y else x end where id in (x, y);
  update lech_especiales set estado = 'cancelada', cerrada = now(), visto = true
   where estado = 'pendiente' and (de in (x, y) or para in (x, y));
end $$;

-- ---------------------------------------------------------------- La función que usa la página
create or replace function lechuceria(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  accion text := p->>'accion';
  me bigint;
  yo lech_personas;
  otro bigint;
  tok text;
  v text;
  i int;
  fila jsonb;
  casas text[] := array['Gryffindor', 'Slytherin', 'Ravenclaw', 'Hufflepuff', 'Profesorado'];
  papeles text[] := array['pergamino', 'rosa', 'lavanda', 'menta', 'celeste'];
  colores text[] := array['nieve', 'canela', 'gris', 'noche', 'dorada', 'rosa'];
begin
  perform pg_advisory_xact_lock(424242);   -- una petición a la vez: así nadie queda con dos personas especiales

  -- ======== Sin cuenta
  if accion = 'registrar' then
    v := trim(regexp_replace(coalesce(p->>'nombre', ''), '\s+', ' ', 'g'));
    if length(v) < 2 or length(v) > 40 then raise exception 'Tu nombre debe tener entre 2 y 40 letras'; end if;
    if exists (select 1 from lech_personas where nombre_norm = lech_norm(v)) then
      raise exception 'Ya hay alguien con ese nombre. Si eres tú, entra con tu PIN.';
    end if;
    if coalesce(p->>'pin', '') !~ '^[0-9]{4}$' then raise exception 'El PIN son 4 números'; end if;
    if not (coalesce(p->>'casa', '') = any (casas)) then raise exception 'Elige tu casa'; end if;
    if jsonb_typeof(p->'rolear') is distinct from 'boolean' then raise exception 'Dinos si te gusta rolear'; end if;
    if jsonb_array_length(coalesce(p->'fotos', '[]')) = 0 or not lech_foto_valida(p->'fotos'->0->>'datos', 900000) then
      raise exception 'Sube tu foto de perfil';
    end if;
    if not lech_foto_valida(p->>'mini', 80000) then raise exception 'Sube tu foto de perfil'; end if;
    if not lech_cumple_valido(nullif(p->>'cumple_dia', '')::int, nullif(p->>'cumple_mes', '')::int)
       or ((nullif(p->>'cumple_dia', '') is null) <> (nullif(p->>'cumple_mes', '') is null)) then
      raise exception 'Esa fecha de cumpleaños no existe';
    end if;
    insert into lech_personas (nombre, nombre_norm, pin_hash, casa, rolear, frase, gustos, mini, cumple_dia, cumple_mes)
    values (v, lech_norm(v), extensions.crypt(p->>'pin', extensions.gen_salt('bf')), p->>'casa', (p->>'rolear')::boolean,
            left(trim(coalesce(p->>'frase', '')), 120),
            coalesce((select array_agg(distinct left(trim(x), 40)) from jsonb_array_elements_text(coalesce(p->'gustos', '[]')) x
                      where length(trim(x)) between 2 and 40), '{}'),
            p->>'mini', nullif(p->>'cumple_dia', '')::smallint, nullif(p->>'cumple_mes', '')::smallint)
    returning id into me;
    i := 0;
    for fila in select jsonb_array_elements(p->'fotos') loop
      exit when i > 2;
      if not lech_foto_valida(fila->>'datos', 900000) then raise exception 'Una de las fotos no es válida'; end if;
      insert into lech_fotos (persona_id, orden, datos, recorte, texto)
      values (me, i, fila->>'datos', lech_recorte(fila->'recorte'), left(trim(coalesce(fila->>'texto', '')), 30));
      i := i + 1;
    end loop;
    tok := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
    insert into lech_sesiones (token, persona_id) values (tok, me);
    return jsonb_build_object('token', tok, 'estado', lech_estado(me));
  end if;

  if accion = 'invitacion' then              -- 💌 quién te invita (con el código de su link)
    return (select jsonb_build_object('nombre', nombre, 'casa', casa, 'mini', mini) from lech_personas
             where codigo = nullif(p->>'codigo', ''));
  end if;

  if accion = 'entrar' then
    select * into yo from lech_personas where nombre_norm = lech_norm(p->>'nombre');
    if not found then raise exception 'No encontramos ese nombre. ¿Ya creaste tu perfil?'; end if;
    if yo.bloqueo is not null and yo.bloqueo > now() then
      raise exception 'Demasiados intentos. Espera unos minutos o pídele al admin que te cambie el PIN.';
    end if;
    if yo.pin_hash <> extensions.crypt(coalesce(p->>'pin', ''), yo.pin_hash) then
      -- (se devuelve el error en vez de lanzarlo para que el contador de fallos se guarde)
      update lech_personas set fallos = case when fallos + 1 >= 5 then 0 else fallos + 1 end,
             bloqueo = case when fallos + 1 >= 5 then now() + interval '15 minutes' else bloqueo end
       where id = yo.id;
      return jsonb_build_object('error', 'PIN incorrecto');
    end if;
    update lech_personas set fallos = 0, bloqueo = null where id = yo.id;
    tok := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
    insert into lech_sesiones (token, persona_id) values (tok, yo.id);
    return jsonb_build_object('token', tok, 'estado', lech_estado(yo.id));
  end if;

  -- ======== Administración (con clave)
  if accion like 'admin_%' then
    if (select valor from lech_config where clave = 'admin') <> extensions.crypt(coalesce(p->>'clave', ''), (select valor from lech_config where clave = 'admin')) then
      perform pg_sleep(1);
      raise exception 'Clave de administración incorrecta';
    end if;
    if accion = 'admin_pin' then
      if coalesce(p->>'pin', '') !~ '^[0-9]{4}$' then raise exception 'El PIN son 4 números'; end if;
      update lech_personas set pin_hash = extensions.crypt(p->>'pin', extensions.gen_salt('bf')), fallos = 0, bloqueo = null
       where id = (p->>'persona')::bigint;
      delete from lech_sesiones where persona_id = (p->>'persona')::bigint;
    elsif accion = 'admin_borrar' then
      delete from lech_personas where id = (p->>'persona')::bigint;
    elsif accion = 'admin_anuncio' then      -- 📣 poner (o quitar, con texto vacío) el anuncio del castillo
      if nullif(trim(coalesce(p->>'texto', '')), '') is null then
        delete from lech_config where clave = 'anuncio';
      else
        insert into lech_config (clave, valor)
        values ('anuncio', jsonb_build_object('titulo', left(trim(coalesce(p->>'titulo', '')), 60), 'texto', left(trim(p->>'texto'), 600), 'creado', now())::text)
        on conflict (clave) do update set valor = excluded.valor;
      end if;
    elsif accion <> 'admin_panel' then
      raise exception 'Acción desconocida';
    end if;
    return jsonb_build_object(
      'personas', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'nombre', x.nombre, 'casa', x.casa, 'creado', x.creado,
          'mini', x.mini, 'especial', (select nombre from lech_personas where id = x.especial),
          'recibidas', (select count(*) from lech_cartas where para = x.id),
          'mandadas', (select count(*) from lech_cartas where de = x.id)) order by x.nombre) from lech_personas x), '[]'),
      'cartas', (select count(*) from lech_cartas),
      'hoy', (select count(*) from lech_cartas where (creada at time zone 'America/Argentina/Buenos_Aires')::date = lech_hoy()),
      'anuncio', (select valor::jsonb from lech_config where clave = 'anuncio'));
  end if;

  -- ======== Con cuenta: a partir de aquí hace falta el token
  select persona_id into me from lech_sesiones where token = p->>'token';
  if me is null then return jsonb_build_object('error', 'sesion'); end if;
  select * into yo from lech_personas where id = me;

  if accion = 'estado' then
    return lech_estado(me);

  elsif accion = 'salir' then
    delete from lech_sesiones where token = p->>'token';
    return jsonb_build_object('ok', true);

  elsif accion = 'personas' then              -- 🦉 Enviar: todo el castillo menos yo
    return coalesce((select jsonb_agg(lech_mini(x.id) || jsonb_build_object('me_bloqueo', lech_bloqueo(x.id, me)) order by x.nombre_norm)
                     from lech_personas x where x.id <> me), '[]');

  elsif accion = 'fotos' then                 -- fotos completas de alguien (para las polaroids)
    return coalesce((select jsonb_agg(jsonb_build_object('orden', orden, 'datos', datos, 'recorte', recorte, 'texto', texto) order by orden)
                     from lech_fotos where persona_id = (p->>'persona')::bigint), '[]');

  elsif accion = 'buzon_de' then              -- el buzón de alguien (o el mío, como lo ven los demás)
    otro := (p->>'persona')::bigint;
    if not exists (select 1 from lech_personas where id = otro) then raise exception 'Esa persona ya no está en La Lechucería'; end if;
    return lech_buzon_de(otro, me);

  elsif accion = 'correo' then                -- 📜 Correo del día: lo abierto o respondido hoy (hora Argentina), de buzones públicos (y siempre el mío)
    return coalesce((select jsonb_agg(lech_carta(c, me) || jsonb_build_object('para', lech_mini(c.para)) order by greatest(c.abierta, coalesce(c.respondida, c.abierta)) desc)
                     from lech_cartas c join lech_personas d on d.id = c.para
                     where (d.buzon_publico or c.para = me) and c.abierta is not null
                       and ((c.abierta at time zone 'America/Argentina/Buenos_Aires')::date = lech_hoy()
                            or (c.respondida at time zone 'America/Argentina/Buenos_Aires')::date = lech_hoy())), '[]');

  elsif accion = 'anuncio' then               -- 📣 el anuncio del castillo (o null si no hay)
    return (select valor::jsonb from lech_config where clave = 'anuncio');

  elsif accion = 'cumples' then               -- 🎂 quién cumple años hoy (hora Argentina), menos yo
    return coalesce((select jsonb_agg(lech_mini(x.id) || jsonb_build_object('me_bloqueo', lech_bloqueo(x.id, me)) order by x.nombre_norm)
                     from lech_personas x where x.id <> me and lech_cumple_hoy(x.cumple_dia, x.cumple_mes)), '[]');

  elsif accion = 'reacciones' then            -- quién reaccionó a una carta y con qué
    return coalesce((select jsonb_agg(lech_mini(r.persona_id) || jsonb_build_object('emoji', r.emoji) order by r.creada)
                     from lech_reacciones r where r.carta_id = (p->>'carta')::bigint), '[]');
  end if;

  -- (lo que sigue cambia algo y devuelve mi estado actualizado)
  if accion = 'abrir' then                    -- abrir un sobre
    if p->>'tipo' = 'carta' then
      update lech_cartas set abierta = now() where id = (p->>'id')::bigint and para = me and abierta is null;
    elsif p->>'tipo' = 'especial' then
      update lech_especiales set abierta = now() where id = (p->>'id')::bigint and para = me and abierta is null;
    elsif p->>'tipo' = 'finite' then
      update lech_finites set abierta = now() where id = (p->>'id')::bigint and para = me and abierta is null;
    end if;

  elsif accion = 'perfil' then                -- ✏️ Editar perfil
    if not (coalesce(p->>'casa', '') = any (casas)) then raise exception 'Elige tu casa'; end if;
    if jsonb_typeof(p->'rolear') is distinct from 'boolean' then raise exception 'Dinos si te gusta rolear'; end if;
    if not lech_cumple_valido(nullif(p->>'cumple_dia', '')::int, nullif(p->>'cumple_mes', '')::int)
       or ((nullif(p->>'cumple_dia', '') is null) <> (nullif(p->>'cumple_mes', '') is null)) then
      raise exception 'Esa fecha de cumpleaños no existe';
    end if;
    update lech_personas set casa = p->>'casa', rolear = (p->>'rolear')::boolean,
           cumple_dia = nullif(p->>'cumple_dia', '')::smallint, cumple_mes = nullif(p->>'cumple_mes', '')::smallint,
           frase = left(trim(coalesce(p->>'frase', '')), 120), estado = left(trim(coalesce(p->>'estado', '')), 30),
           gustos = coalesce((select array_agg(distinct left(trim(x), 40)) from jsonb_array_elements_text(coalesce(p->'gustos', '[]')) x
                              where length(trim(x)) between 2 and 40), '{}')
     where id = me;

  elsif accion = 'foto' then                  -- subir o reajustar una foto (0 = perfil)
    i := (p->>'orden')::int;
    if i is null or i not between 0 and 2 then raise exception 'Foto no válida'; end if;
    if nullif(p->>'datos', '') is not null then
      if not lech_foto_valida(p->>'datos', 900000) then raise exception 'Esa foto no es válida'; end if;
      insert into lech_fotos (persona_id, orden, datos, recorte, texto)
      values (me, i, p->>'datos', lech_recorte(p->'recorte'), left(trim(coalesce(p->>'texto', '')), 30))
      on conflict (persona_id, orden) do update set datos = excluded.datos, recorte = excluded.recorte, texto = excluded.texto;
    else
      update lech_fotos set recorte = lech_recorte(p->'recorte'), texto = left(trim(coalesce(p->>'texto', '')), 30)
       where persona_id = me and orden = i;
      if not found then raise exception 'Primero sube la foto'; end if;
    end if;
    if i = 0 then
      if not lech_foto_valida(p->>'mini', 80000) then raise exception 'Esa foto no es válida'; end if;
      update lech_personas set mini = p->>'mini' where id = me;
    end if;

  elsif accion = 'foto_quitar' then           -- quitar una foto extra (la de perfil no se puede quitar)
    if (p->>'orden')::int not in (1, 2) then raise exception 'La foto de perfil no se puede quitar, solo cambiar'; end if;
    delete from lech_fotos where persona_id = me and orden = (p->>'orden')::int;
    if (p->>'orden')::int = 1 then update lech_fotos set orden = 1 where persona_id = me and orden = 2; end if;

  elsif accion = 'sello' then                 -- 🔴 tu sello
    if not lech_sello_valido(p->>'sello') then raise exception 'Elige tu sello'; end if;
    update lech_personas set sello = p->>'sello' where id = me;

  elsif accion = 'lechuza' then               -- 🦉 tu lechuza: nombre y color
    v := trim(regexp_replace(coalesce(p->>'nombre', ''), '\s+', ' ', 'g'));
    if length(v) < 2 or length(v) > 16 then raise exception 'El nombre de tu lechuza debe tener entre 2 y 16 letras'; end if;
    if not (coalesce(p->>'color', '') = any (colores)) then raise exception 'Elige el color de tu lechuza'; end if;
    update lech_personas set lechuza_nombre = v, lechuza_color = p->>'color' where id = me;

  elsif accion = 'buzon_publico' then
    update lech_personas set buzon_publico = coalesce((p->>'valor')::boolean, true) where id = me;

  elsif accion = 'cambiar_pin' then
    if yo.pin_hash <> extensions.crypt(coalesce(p->>'actual', ''), yo.pin_hash) then raise exception 'Tu PIN actual no es ese'; end if;
    if coalesce(p->>'nuevo', '') !~ '^[0-9]{4}$' then raise exception 'El PIN nuevo son 4 números'; end if;
    update lech_personas set pin_hash = extensions.crypt(p->>'nuevo', extensions.gen_salt('bf')) where id = me;

  elsif accion = 'enviar' then                -- 🦉 mandar una lechuza
    otro := nullif(p->>'para', '')::bigint;
    if otro is null or otro = me or not exists (select 1 from lech_personas where id = otro) then raise exception 'Elige a quién le escribes'; end if;
    if lech_bloqueo(otro, me) then raise exception 'Esta lechuza no puede llegar a esa persona'; end if;
    if length(trim(coalesce(p->>'nota', ''))) < 1 then raise exception 'Escribe tu carta'; end if;
    if not (coalesce(p->>'papel', '') = any (papeles)) then raise exception 'Elige el papel de la carta'; end if;
    if nullif(p->>'regalo', '') is not null and not (p->>'regalo' = any (lech_regalos())) then raise exception 'Ese regalo no existe'; end if;
    if p->>'regalo' = 'propio' then
      if length(trim(coalesce(p->>'regalo_titulo', ''))) < 2 then raise exception 'Escribe qué es tu regalo'; end if;
      if not lech_foto_valida(p->>'regalo_foto', 300000) then raise exception 'Sube la foto de tu regalo'; end if;
    end if;
    if (select count(*) from lech_cartas where de = me and creada > now() - interval '1 day') >= 20 then
      raise exception 'Tu lechuza está agotada: ya mandaste 20 cartas hoy 🦉 Mañana puedes mandar más.';
    end if;
    insert into lech_cartas (de, para, papel, nota, regalo, musica, anonimo, regalo_titulo, regalo_foto)
    values (me, otro, p->>'papel', left(trim(p->>'nota'), 600), nullif(p->>'regalo', ''), lech_musica(p->>'musica'),
            coalesce((p->>'anonimo')::boolean, false),
            case when p->>'regalo' = 'propio' then left(trim(p->>'regalo_titulo'), 40) end,
            case when p->>'regalo' = 'propio' then p->>'regalo_foto' end);

  elsif accion = 'responder' then             -- 💬 responder una carta que recibí (texto vacío = quitar la respuesta)
    v := nullif(left(trim(coalesce(p->>'texto', '')), 200), '');
    update lech_cartas set respuesta = v, respondida = case when v is null then null else now() end
     where id = (p->>'carta')::bigint and para = me and abierta is not null;
    if not found then raise exception 'Solo puedes responder las cartas que recibiste'; end if;

  elsif accion = 'reaccionar' then            -- ❤️ reaccionar (o quitar la reacción con emoji vacío)
    select c.para into otro from lech_cartas c join lech_personas d on d.id = c.para
     where c.id = (p->>'carta')::bigint and c.abierta is not null and (d.buzon_publico or c.para = me);
    if otro is null then raise exception 'No se puede reaccionar a esa carta'; end if;
    if lech_bloqueo(otro, me) then raise exception 'No se puede reaccionar a esa carta'; end if;
    if nullif(p->>'emoji', '') is null then
      delete from lech_reacciones where carta_id = (p->>'carta')::bigint and persona_id = me;
    else
      -- cualquier emoji (uno solo): nada de letras, números ni espacios
      if char_length(p->>'emoji') > 12 or p->>'emoji' ~ '[[:alnum:][:space:]<>&"''`\\]' then raise exception 'Elige un emoji'; end if;
      insert into lech_reacciones (carta_id, persona_id, emoji) values ((p->>'carta')::bigint, me, p->>'emoji')
      on conflict (carta_id, persona_id) do update set emoji = excluded.emoji, creada = now();
    end if;

  elsif accion = 'bloquear' then              -- 🚫 ya no puede mandarme lechuzas ni reaccionar a mis cartas (sí ver mi buzón)
    otro := (p->>'persona')::bigint;
    if otro = me or not exists (select 1 from lech_personas where id = otro) then raise exception 'Elige a otra persona'; end if;
    insert into lech_bloqueos (quien, bloqueado) values (me, otro) on conflict do nothing;
    delete from lech_reacciones r using lech_cartas c where r.carta_id = c.id and c.para = me and r.persona_id = otro;
    update lech_especiales set estado = 'cancelada', cerrada = now(), visto = true
     where estado = 'pendiente' and de = otro and para = me;

  elsif accion = 'desbloquear' then
    delete from lech_bloqueos where quien = me and bloqueado = (p->>'persona')::bigint;

  elsif accion = 'especial_pedir' then        -- ⭐ pedirle a alguien que sea mi persona especial
    otro := (p->>'para')::bigint;
    if otro is null or otro = me or not exists (select 1 from lech_personas where id = otro) then raise exception 'Elige a otra persona'; end if;
    if yo.especial is not null then raise exception 'Ya tienes persona especial ⭐'; end if;
    if (select especial from lech_personas where id = otro) is not null then raise exception 'Esa persona ya tiene persona especial ⭐'; end if;
    if lech_bloqueo(otro, me) then raise exception 'No se puede mandar esta solicitud'; end if;
    if exists (select 1 from lech_especiales where de = me and estado = 'pendiente') then
      raise exception 'Ya tienes una solicitud esperando respuesta. Cancélala en Ajustes si quieres pedírselo a otra persona.';
    end if;
    if exists (select 1 from lech_especiales where de = otro and para = me and estado = 'pendiente') then
      raise exception 'Esa persona ya te lo pidió a ti ⭐ Abre su carta dorada en tu buzón.';
    end if;
    insert into lech_especiales (de, para, nota) values (me, otro, left(trim(coalesce(p->>'nota', '')), 300));

  elsif accion = 'especial_cancelar' then
    update lech_especiales set estado = 'cancelada', cerrada = now(), visto = true where de = me and estado = 'pendiente';

  elsif accion = 'especial_responder' then
    select de into otro from lech_especiales where id = (p->>'id')::bigint and para = me and estado = 'pendiente';
    if otro is null then raise exception 'Esta solicitud ya no está disponible'; end if;
    if coalesce((p->>'acepta')::boolean, false) then
      if yo.especial is not null or (select especial from lech_personas where id = otro) is not null then
        update lech_especiales set estado = 'cancelada', cerrada = now(), visto = true where id = (p->>'id')::bigint;
        raise exception 'Esta solicitud ya no está disponible';
      end if;
      update lech_especiales set estado = 'aceptada', cerrada = now() where id = (p->>'id')::bigint;
      perform lech_unir(me, otro);
    else
      update lech_especiales set estado = 'rechazada', cerrada = now() where id = (p->>'id')::bigint;
    end if;

  elsif accion = 'finite_pedir' then          -- 🪄 Finite Incantatem: firmo yo y le llega a la otra persona
    if yo.especial is null then raise exception 'No tienes persona especial'; end if;
    if exists (select 1 from lech_finites where estado = 'pendiente' and (de in (me, yo.especial) and para in (me, yo.especial))) then
      raise exception 'Ya hay un Finite Incantatem esperando firma';
    end if;
    insert into lech_finites (de, para, motivo) values (me, yo.especial, left(trim(coalesce(p->>'motivo', '')), 300));

  elsif accion = 'finite_cancelar' then
    update lech_finites set estado = 'cancelada', cerrada = now(), visto = true where de = me and estado = 'pendiente';

  elsif accion = 'finite_responder' then
    select de into otro from lech_finites where id = (p->>'id')::bigint and para = me and estado = 'pendiente';
    if otro is null then raise exception 'Este Finite Incantatem ya no está disponible'; end if;
    if coalesce((p->>'firma')::boolean, false) then
      update lech_finites set estado = 'firmada', cerrada = now() where id = (p->>'id')::bigint;
      update lech_personas set especial = null where id in (me, otro) and especial in (me, otro);
    else
      update lech_finites set estado = 'rechazada', cerrada = now() where id = (p->>'id')::bigint;
    end if;

  elsif accion = 'visto' then                 -- ya vi la respuesta a lo que pedí
    if p->>'tipo' like 'especial%' then
      update lech_especiales set visto = true where id = (p->>'id')::bigint and de = me;
    elsif p->>'tipo' like 'finite%' then
      update lech_finites set visto = true where id = (p->>'id')::bigint and de = me;
    end if;

  else
    raise exception 'Acción desconocida';
  end if;

  return lech_estado(me);
end $$;

-- Solo la función lechuceria() se puede llamar desde la página.
revoke execute on function lech_regalos(), lech_norm(text), lech_hoy(), lech_musica(text), lech_recorte(jsonb),
  lech_foto_valida(text, int), lech_bloqueo(bigint, bigint), lech_mini(bigint), lech_reac(bigint, bigint),
  lech_carta(lech_cartas, bigint), lech_estado(bigint), lech_buzon_de(bigint, bigint), lech_unir(bigint, bigint),
  lech_cumple_valido(int, int), lech_cumple_hoy(smallint, smallint), lech_sello_valido(text)
  from public, anon, authenticated;
revoke execute on function lechuceria(jsonb) from public;
grant execute on function lechuceria(jsonb) to anon, authenticated;
