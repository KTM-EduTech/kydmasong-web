-- Generates platform_objects.sql: the site's own objects that live on Supabase-managed tables and
-- that `supabase db dump` therefore leaves out (its schema dump excludes the auth and storage schemas):
--   * RLS policies on storage.* and auth.* tables (for example the media bucket upload rules)
--   * triggers on auth.* and storage.* tables that call the site's functions
--     (for example on_auth_user_created, which creates a profile for every new user)
-- Read-only. The output is idempotent SQL to run after schema.sql during a restore.
--
-- Usage: psql -X -q -At -v ON_ERROR_STOP=1 -f platform_objects.sql > platform_objects_out.sql
\set ON_ERROR_STOP on
begin transaction read only;
set local search_path = ''; -- fully schema-qualified names in the generated SQL
select '-- Objects on Supabase-managed tables, captured from the live database catalog.';
select '-- Run after schema.sql (they need the site''s functions). Idempotent.';

select format(E'DROP POLICY IF EXISTS %I ON %I.%I;\nCREATE POLICY %I ON %I.%I AS %s FOR %s TO %s%s%s;',
              policyname, schemaname, tablename,
              policyname, schemaname, tablename, permissive, cmd,
              (select string_agg(case when r = 'public' then 'public' else quote_ident(r) end, ', ' order by r)
                 from unnest(roles) r),
              case when qual is not null then format(' USING (%s)', qual) else '' end,
              case when with_check is not null then format(' WITH CHECK (%s)', with_check) else '' end)
from pg_policies
where schemaname in ('storage', 'auth')
order by schemaname, tablename, policyname;

select regexp_replace(pg_get_triggerdef(t.oid), '^CREATE (CONSTRAINT )?TRIGGER ', 'CREATE OR REPLACE \1TRIGGER ') || ';'
from pg_trigger t
join pg_class c on c.oid = t.tgrelid join pg_namespace tn on tn.oid = c.relnamespace
join pg_proc p on p.oid = t.tgfoid join pg_namespace pn on pn.oid = p.pronamespace
where not t.tgisinternal and tn.nspname in ('auth', 'storage') and pn.nspname in ('public', 'private')
order by tn.nspname, c.relname, t.tgname;
commit;
