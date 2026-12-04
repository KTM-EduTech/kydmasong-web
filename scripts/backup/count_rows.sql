-- Row counts for the backup checks. Read-only: runs inside a READ ONLY transaction.
--
-- Usage: psql -X -q -At -F $'\t' -v ON_ERROR_STOP=1 -v mode=<mode> -f count_rows.sql
--   mode=dump      every table the Supabase CLI 3.5.0 data dump contains   -> "schema.table<TAB>rows"
--   mode=app       the site's own tables (public, private)                  -> "schema.table<TAB>rows"
--   mode=excluded  tables NOT in the data dump that hold data, with reason  -> "schema.table<TAB>reason"
--
-- Scope of `supabase db dump --data-only` in CLI 3.5.0 (read from the CLI's own dump script):
--   * all schemas except: information_schema, pg_*, graphql, graphql_public, pgsodium,
--     pgsodium_masks, pgtle, repack, tiger, tiger_data, timescaledb_*, _timescaledb_*, topology,
--     vault, etl, extensions, pgbouncer, realtime, supabase_migrations, _analytics, _realtime, _supavisor
--   * minus the tables auth.schema_migrations, storage.migrations, supabase_functions.migrations
--   * minus the tables this project excludes with -x (Supabase's guide): storage.buckets_vectors,
--     storage.vector_indexes
--   * minus sign-in sessions and single-use tokens, which this project deliberately does not back up
--     (same list as SESSION_TABLES in backup.sh; see invalidate_sessions.sql): auth.sessions,
--     auth.refresh_tokens, auth.mfa_amr_claims, auth.mfa_challenges, auth.one_time_tokens,
--     auth.flow_state, auth.saml_relay_states, auth.oauth_authorizations, auth.oauth_client_states
--   * minus tables that belong to an extension (pg_dump never dumps their data unless the
--     extension marks them as configuration tables)
-- If the CLI version changes, re-check its script and update this list (docs/DISASTER-RECOVERY.md).
\set ON_ERROR_STOP on
begin transaction read only;
with tables as (
  select n.nspname as sch, c.relname as tab, c.oid,
    case
      when n.nspname in ('information_schema', 'graphql', 'graphql_public', 'pgsodium', 'pgsodium_masks',
                         'pgtle', 'repack', 'tiger', 'tiger_data', 'topology', 'vault', 'etl', 'extensions',
                         'pgbouncer', 'realtime', 'supabase_migrations', '_analytics', '_realtime', '_supavisor')
        or n.nspname like 'pg\_%' or n.nspname like 'timescaledb\_%' or n.nspname like '\_timescaledb\_%'
        then 'schema excluded by the Supabase CLI'
      when (n.nspname, c.relname) in (('auth', 'schema_migrations'), ('storage', 'migrations'),
                                      ('supabase_functions', 'migrations'))
        then 'migration table excluded by the Supabase CLI'
      when (n.nspname, c.relname) in (('storage', 'buckets_vectors'), ('storage', 'vector_indexes'))
        then 'excluded by this backup (-x, as in Supabase''s guide)'
      when n.nspname = 'auth' and c.relname in ('sessions', 'refresh_tokens', 'mfa_amr_claims', 'mfa_challenges',
                                                'one_time_tokens', 'flow_state', 'saml_relay_states',
                                                'oauth_authorizations', 'oauth_client_states')
        then 'sign-in session or single-use token: not backed up by design'
      when exists (select 1 from pg_depend d
                   where d.classid = 'pg_class'::regclass and d.objid = c.oid and d.deptype = 'e')
       and not exists (select 1 from pg_extension e where c.oid = any (e.extconfig))
        then 'owned by an extension (pg_dump never dumps it)'
    end as excluded_reason
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where c.relkind in ('r', 'p')
    and n.nspname <> 'pg_toast'
)
select case :'mode'
  when 'excluded' then format('select %L, %L where exists (select 1 from %I.%I limit 1)',
                              sch || '.' || tab, excluded_reason, sch, tab)
  else format('select %L, count(*) from %I.%I', sch || '.' || tab, sch, tab)
  end
from tables
where case :'mode'
  when 'dump' then excluded_reason is null
  when 'app' then sch in ('public', 'private')
  when 'excluded' then excluded_reason is not null and sch not in ('information_schema', 'pg_catalog')
  end
order by sch, tab
\gexec
commit;
