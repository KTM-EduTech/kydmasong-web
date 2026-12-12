-- Constraint definitions (public and private schemas), one per line: "schema.table.constraint<TAB>definition".
-- Used only to explain a "constraint ... differs after restore" mismatch from the structure check.
-- These are schema definitions (already public in supabase/migrations), never data.
select n.nspname || '.' || c.relname || '.' || k.conname,
       regexp_replace(pg_get_constraintdef(k.oid), '\s+', ' ', 'g')
from pg_constraint k
join pg_class c on c.oid = k.conrelid
join pg_namespace n on n.oid = c.relnamespace
where n.nspname in ('public', 'private')
order by 1;
