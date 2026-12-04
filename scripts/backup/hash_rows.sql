-- Content fingerprints, to prove a restore reproduced the data itself, not just the number of rows.
-- Read-only. Output: "key<TAB>hash". Never prints data.
--
--   * public, private (the site's own tables): one hash per table over every row, as JSON, sorted.
--     Source and restore have identical table definitions (both come from schema.sql).
--   * auth.users, auth.identities, auth.mfa_factors (accounts, sign-in identities, two-factor):
--     one hash PER COLUMN ("auth.users.encrypted_password"), over that column's value in every row,
--     ordered by primary key. So every password hash, account attribute, identity and two-factor
--     secret is compared, and a difference names the column without showing any value. A column that
--     only the restore target has (a newer Supabase Auth) is ignored; a source column that is missing
--     or different after the restore fails the check.
--     Not compared: the single-use token columns of auth.users, which the restore deliberately clears
--     (invalidate_sessions.sql); smoke_test.py checks they are empty instead.
--   * storage.buckets, storage.objects: hash of the sorted primary keys. Bucket settings are compared
--     by storage_backup.py, file contents by SHA-256.
--
-- Hashes are keyed: SHA-256 of a random per-run key (environment variable HASH_KEY, kept in the
-- private working folder and never printed) followed by the data. Without the key a hash cannot be
-- used to guess a value, even for a column with a single short value such as one email address.
--
-- Usage: HASH_KEY=... psql -X -q -At -F $'\t' -v ON_ERROR_STOP=1 -f hash_rows.sql
\set ON_ERROR_STOP on
\getenv hash_key HASH_KEY
\if :{?hash_key}
\else
  \set hash_key ''
\endif
select length(:'hash_key') < 32 as hash_key_missing \gset
\if :hash_key_missing
  do $$ begin raise exception 'hash_rows.sql: HASH_KEY is not set (at least 32 characters)'; end $$;
\endif
begin transaction read only;
set local timezone = 'UTC';
set local extra_float_digits = 3;
-- The key goes into a transaction-local setting, so it never appears in a query text or an error.
select set_config('backup.hash_key', :'hash_key', true) as hash_key_set \gset
with t as (
  select c.oid, n.nspname as sch, c.relname as tab,
         (select string_agg(format('%I', a.attname), ', ' order by a.attnum)
            from pg_index i join pg_attribute a on a.attrelid = i.indrelid and a.attnum = any (i.indkey)
           where i.indrelid = c.oid and i.indisprimary) as pk
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where c.relkind in ('r', 'p')
    and (n.nspname in ('public', 'private')
         or (n.nspname, c.relname) in (('auth', 'users'), ('auth', 'identities'), ('auth', 'mfa_factors'),
                                       ('storage', 'buckets'), ('storage', 'objects')))
)
-- the site's own tables: whole rows
select format('select %L, encode(sha256(convert_to(current_setting(''backup.hash_key'') || coalesce(string_agg(t, E''\n'' order by t), ''''), ''UTF8'')), ''hex'') from (select row_to_json(x)::text as t from %I.%I x) s',
              sch || '.' || tab, sch, tab)
from t where sch in ('public', 'private')
union all
-- accounts, identities, two-factor factors: every column, ordered by primary key
select format('select %L, encode(sha256(convert_to(current_setting(''backup.hash_key'') || coalesce(string_agg(row(%I)::text, E''\n'' order by %s), ''''), ''UTF8'')), ''hex'') from %I.%I',
              sch || '.' || tab || '.' || a.attname, a.attname, t.pk, sch, tab)
from t
join pg_attribute a on a.attrelid = t.oid and a.attnum > 0 and not a.attisdropped
where sch = 'auth' and t.pk is not null
  and not (tab = 'users' and a.attname in ('confirmation_token', 'recovery_token', 'email_change_token_new',
                                           'email_change_token_current', 'reauthentication_token', 'phone_change_token'))
union all
-- Storage records: primary keys
select format('select %L, encode(sha256(convert_to(current_setting(''backup.hash_key'') || coalesce(string_agg(row(%s)::text, E''\n'' order by %s), ''''), ''UTF8'')), ''hex'') from %I.%I',
              sch || '.' || tab, t.pk, t.pk, sch, tab)
from t where sch = 'storage' and t.pk is not null
order by 1
\gexec
commit;
