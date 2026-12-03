-- Restore test: every id counter (sequence) of the site's tables must be at or above the highest
-- id already in its table, otherwise new rows after a restore would clash with existing ones.
-- Run against the temporary restore database only. Read-only. Prints one line per sequence that
-- is behind (no numbers or data); the workflow fails if anything is printed.
\set ON_ERROR_STOP on
begin transaction read only;
select format(
  'select %L where (select coalesce(max(%I), 0) from %I.%I) > coalesce((select last_value from %I.%I where is_called), 0)',
  sn.nspname || '.' || s.relname || ' is behind ' || tn.nspname || '.' || t.relname,
  a.attname, tn.nspname, t.relname, sn.nspname, s.relname)
from pg_class s
join pg_namespace sn on sn.oid = s.relnamespace
join pg_depend d on d.objid = s.oid and d.classid = 'pg_class'::regclass and d.deptype in ('a', 'i')
join pg_class t on t.oid = d.refobjid
join pg_namespace tn on tn.oid = t.relnamespace
join pg_attribute a on a.attrelid = t.oid and a.attnum = d.refobjsubid
where s.relkind = 'S' and tn.nspname in ('public', 'private')
order by 1
\gexec
commit;
