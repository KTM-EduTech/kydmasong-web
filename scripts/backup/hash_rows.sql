-- Content fingerprints per table, to prove a restore reproduced the data itself, not just the
-- number of rows. Read-only. Output: "schema.table<TAB>md5". Never prints data.
--
--   * public, private (the site's own tables): md5 of every row, as JSON, sorted.
--     Source and restore have identical table definitions (both come from schema.sql).
--   * auth and storage tables in the dump (managed by Supabase): md5 of the sorted primary keys only,
--     because their column sets can differ between Supabase versions while the rows are the same.
--
-- Usage: psql -X -q -At -F $'\t' -v ON_ERROR_STOP=1 -f hash_rows.sql
\set ON_ERROR_STOP on
begin transaction read only;
set local timezone = 'UTC';
set local extra_float_digits = 3;
select case
  when n.nspname in ('public', 'private') then
    format('select %L, md5(coalesce(string_agg(t, E''\n'' order by t), '''')) from (select row_to_json(x)::text as t from %I.%I x) s',
           n.nspname || '.' || c.relname, n.nspname, c.relname)
  else
    format('select %L, md5(coalesce(string_agg(k, E''\n'' order by k), '''')) from (select row(%s)::text as k from %I.%I) s',
           n.nspname || '.' || c.relname,
           (select string_agg(format('%I', a.attname), ', ' order by a.attnum)
              from pg_index i join pg_attribute a on a.attrelid = i.indrelid and a.attnum = any (i.indkey)
             where i.indrelid = c.oid and i.indisprimary),
           n.nspname, c.relname)
  end
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where c.relkind in ('r', 'p')
  and (n.nspname in ('public', 'private')
       or (n.nspname, c.relname) in (('auth', 'users'), ('auth', 'identities'), ('auth', 'mfa_factors'),
                                     ('storage', 'buckets'), ('storage', 'objects')))
  and (n.nspname in ('public', 'private')
       or exists (select 1 from pg_index i where i.indrelid = c.oid and i.indisprimary))
order by n.nspname, c.relname
\gexec
commit;
