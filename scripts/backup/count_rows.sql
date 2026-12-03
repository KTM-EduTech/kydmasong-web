-- Counts the rows of every table the backup must contain. Used by .github/workflows/backup.yml
-- against the live database (before and after the dump) and against the temporary restore database.
--
-- Read-only: everything runs inside a READ ONLY transaction, so Postgres rejects any write.
-- Output: one line per table, "schema.table<TAB>rows", sorted. Nothing else is printed.
--
-- Usage: psql "$URL" -X -q -At -F $'\t' -v ON_ERROR_STOP=1 -v scope=full    -f count_rows.sql
--        (scope=full: public, private, auth.users, storage.buckets, storage.objects
--         scope=app:  public and private only, for the restore check)
\set ON_ERROR_STOP on
begin transaction read only;
select format('select %L, count(*) from %I.%I', n.nspname || '.' || c.relname, n.nspname, c.relname)
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where c.relkind = 'r'
  and (
    n.nspname in ('public', 'private')
    or (:'scope' = 'full' and (n.nspname, c.relname) in (('auth', 'users'), ('storage', 'buckets'), ('storage', 'objects')))
  )
order by 1
\gexec
commit;
