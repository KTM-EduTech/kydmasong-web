-- Generates privileges.sql: the exact privileges of anon, authenticated, service_role and PUBLIC on
-- the site's tables, views, sequences and functions (schemas public and private). Read-only.
--
-- Why: a new Supabase project has DEFAULT PRIVILEGES that grant access on every object created in
-- public. Restoring schema.sql creates the objects anew, so those defaults are applied again, and
-- pg_dump does not revoke them (it assumes plain Postgres defaults). Without this file a restore would,
-- for example, let visitors execute functions whose EXECUTE right the migrations revoked. Applied last.
--
-- Usage: psql -X -q -At -v ON_ERROR_STOP=1 -f privileges.sql > privileges_out.sql
\set ON_ERROR_STOP on
begin transaction read only;
set local search_path = ''; -- fully schema-qualified names
select '-- Exact privileges for anon, authenticated, service_role and PUBLIC, captured from the live database.';

with objects as (
  select case c.relkind when 'S' then 'SEQUENCE' else 'TABLE' end as kind, c.oid::regclass::text as name,
         coalesce(c.relacl, acldefault((case when c.relkind = 'S' then 's' else 'r' end)::"char", c.relowner)) as acl
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname in ('public', 'private') and c.relkind in ('r', 'p', 'v', 'm', 'S')
  union all
  select 'FUNCTION', p.oid::regprocedure::text, coalesce(p.proacl, acldefault('f'::"char", p.proowner))
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname in ('public', 'private')
    and not exists (select 1 from pg_depend d where d.classid = 'pg_proc'::regclass and d.objid = p.oid and d.deptype = 'e')
),
grants as (
  select o.kind, o.name, coalesce(quote_ident(r.rolname), 'PUBLIC') as grantee,
         string_agg(distinct a.privilege_type, ', ' order by a.privilege_type) as privs
  from objects o
  cross join lateral aclexplode(o.acl) a
  left join pg_roles r on r.oid = a.grantee
  where a.grantee = 0 or r.rolname in ('anon', 'authenticated', 'service_role')
  group by 1, 2, 3
)
select line from (
  select o.kind, o.name, 0 as ord,
         format('REVOKE ALL ON %s %s FROM PUBLIC, anon, authenticated, service_role;', o.kind, o.name) as line
  from objects o
  union all
  select g.kind, g.name, 1, format('GRANT %s ON %s %s TO %s;', g.privs, g.kind, g.name, g.grantee)
  from grants g
) x
order by kind, name, ord, line;
commit;
