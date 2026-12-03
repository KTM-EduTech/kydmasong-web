-- Lists Storage buckets and objects for storage_backup.py. Read-only.
-- Usage: psql -X -q -At -F $'\t' -v ON_ERROR_STOP=1 -v list=objects|buckets -f storage_list.sql
\set ON_ERROR_STOP on
begin transaction read only;
select case :'list'
  when 'objects' then 'select bucket_id, name, coalesce(metadata->>''size'', ''''), coalesce(metadata->>''mimetype'', ''''), coalesce(metadata->>''eTag'', '''') from storage.objects order by bucket_id, name'
  else 'select id, public, coalesce(file_size_limit::text, ''''), coalesce(to_json(allowed_mime_types)::text, '''') from storage.buckets order by id'
end
\gexec
commit;
