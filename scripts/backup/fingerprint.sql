-- Structure fingerprint: everything a restore must reproduce besides the data. Read-only.
-- Output lines "kind<TAB>key<TAB>value", sorted. Values are md5 digests or short flags, never data.
-- Compared between the live database and the restored copy by backup_check.py fingerprint.
--
--   table       RLS enabled/forced on the site's tables
--   column      column type, nullability and default
--   constraint  primary keys, foreign keys, checks, unique constraints
--   index       index definitions
--   function    the site's functions (body, language, security definer, settings)
--   trigger     triggers that call the site's functions, including those on Supabase-managed
--               tables (auth.users, storage.objects), which the CLI schema dump leaves out
--   policy      RLS policies on the site's tables and on storage/auth tables
--   grant       table, sequence and function privileges for anon, authenticated, service_role,
--               postgres and PUBLIC on the site's objects
--   sequence    id counters (existence; their values are checked by check_sequences.sql)
--   extension   installed extensions (the restore must have at least these)
--   migration   migration history (supabase_migrations.schema_migrations)
--
-- Usage: psql -X -q -At -F $'\t' -v ON_ERROR_STOP=1 -f fingerprint.sql
\set ON_ERROR_STOP on
begin transaction read only;
set local timezone = 'UTC';

select * from (
  select 'table' as kind, n.nspname || '.' || c.relname as key,
         'rls=' || c.relrowsecurity || ',force=' || c.relforcerowsecurity as value
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where c.relkind in ('r', 'p') and n.nspname in ('public', 'private')

  union all
  select 'column', n.nspname || '.' || c.relname || '.' || a.attname,
         md5(format_type(a.atttypid, a.atttypmod) || '|' || a.attnotnull || '|' ||
             coalesce(pg_get_expr(d.adbin, d.adrelid), '') || '|' || a.attidentity::text || a.attgenerated::text)
  from pg_attribute a
  join pg_class c on c.oid = a.attrelid join pg_namespace n on n.oid = c.relnamespace
  left join pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
  where c.relkind in ('r', 'p') and n.nspname in ('public', 'private') and a.attnum > 0 and not a.attisdropped

  union all
  select 'constraint', n.nspname || '.' || c.relname || '.' || k.conname, md5(pg_get_constraintdef(k.oid))
  from pg_constraint k join pg_class c on c.oid = k.conrelid join pg_namespace n on n.oid = c.relnamespace
  where n.nspname in ('public', 'private')

  union all
  select 'index', n.nspname || '.' || i.relname, md5(pg_get_indexdef(i.oid))
  from pg_index x join pg_class i on i.oid = x.indexrelid join pg_namespace n on n.oid = i.relnamespace
  where n.nspname in ('public', 'private')

  union all
  select 'function', n.nspname || '.' || p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')',
         md5(p.prosrc || '|' || l.lanname || '|' || p.prosecdef || '|' || coalesce(array_to_string(p.proconfig, ','), '')
             || '|' || pg_get_function_result(p.oid))
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace join pg_language l on l.oid = p.prolang
  where n.nspname in ('public', 'private')
    and not exists (select 1 from pg_depend d where d.classid = 'pg_proc'::regclass and d.objid = p.oid and d.deptype = 'e')

  union all
  select 'trigger', tn.nspname || '.' || c.relname || '.' || t.tgname,
         md5(regexp_replace(pg_get_triggerdef(t.oid), '^CREATE (OR REPLACE )?(CONSTRAINT )?TRIGGER ', ''))
  from pg_trigger t
  join pg_class c on c.oid = t.tgrelid join pg_namespace tn on tn.oid = c.relnamespace
  join pg_proc p on p.oid = t.tgfoid join pg_namespace pn on pn.oid = p.pronamespace
  where not t.tgisinternal and pn.nspname in ('public', 'private')

  union all
  select 'policy', schemaname || '.' || tablename || '.' || policyname,
         md5(permissive || '|' || cmd || '|' || array_to_string(array(select unnest(roles) order by 1), ',') || '|' ||
             coalesce(qual, '') || '|' || coalesce(with_check, ''))
  from pg_policies
  where schemaname in ('public', 'private', 'storage', 'auth')

  union all
  select 'grant', n.nspname || '.' || c.relname || '>' || coalesce(r.rolname, 'PUBLIC'),
         array_to_string(array_agg(distinct a.privilege_type order by a.privilege_type), ',')
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  cross join lateral aclexplode(coalesce(c.relacl, acldefault((case when c.relkind = 'S' then 's' else 'r' end)::"char", c.relowner))) a
  left join pg_roles r on r.oid = a.grantee
  where n.nspname in ('public', 'private') and c.relkind in ('r', 'p', 'v', 'm', 'S')
    and (a.grantee = 0 or r.rolname in ('anon', 'authenticated', 'service_role', 'postgres'))
  group by 1, 2

  union all
  select 'grant', n.nspname || '.' || p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')>' || coalesce(r.rolname, 'PUBLIC'),
         array_to_string(array_agg(distinct a.privilege_type order by a.privilege_type), ',')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  cross join lateral aclexplode(coalesce(p.proacl, acldefault('f'::"char", p.proowner))) a
  left join pg_roles r on r.oid = a.grantee
  where n.nspname in ('public', 'private')
    and (a.grantee = 0 or r.rolname in ('anon', 'authenticated', 'service_role', 'postgres'))
    and not exists (select 1 from pg_depend d where d.classid = 'pg_proc'::regclass and d.objid = p.oid and d.deptype = 'e')
  group by 1, 2

  union all
  select 'sequence', n.nspname || '.' || c.relname, 'present'
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where c.relkind = 'S' and n.nspname in ('public', 'private')

  union all
  select 'extension', extname, 'installed' from pg_extension
) f
order by 1, 2;

-- Migration history lives in a table that may not exist (for example in a fresh database).
select format('select %L, version, coalesce(name, %L) from supabase_migrations.schema_migrations order by version', 'migration', '')
where to_regclass('supabase_migrations.schema_migrations') is not null
\gexec
commit;
