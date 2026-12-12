-- Rewrite section_templates_sections_shape without BETWEEN. The rule is unchanged.
--
-- Why: Postgres stores `x between 1 and 40` as its own bracketed group, ((x >= 1) AND (x <= 40)),
-- inside the surrounding AND. When a backup is restored, that text is read again and the brackets are
-- flattened, so the restored constraint reads differently from the live one even though it means the
-- same. The weekly backup's structure check compares constraint definitions exactly and failed on this.
-- Written as a plain chain of ANDs, the definition is already in the form a restore produces, so the
-- live database and every restored copy read the same (tested with pg_dump and restore on Postgres 16;
-- the live project is on 17).
--
-- Same rule as 20261206000001_section_templates.sql: an array of 1 to 40 items, at most 2,000,000 bytes,
-- each item an object with a string "type" and an object "data". Re-adding the constraint checks the
-- existing templates against that same rule; no data is changed.

alter table public.section_templates drop constraint section_templates_sections_shape;

alter table public.section_templates add constraint section_templates_sections_shape check (
  -- CASE keeps jsonb_array_length away from non-arrays (Postgres does not promise left-to-right AND).
  case when jsonb_typeof(sections) = 'array' then
    jsonb_array_length(sections) >= 1
    and jsonb_array_length(sections) <= 40
    and octet_length(sections::text) <= 2000000
    and not jsonb_path_exists(sections, '$[*] ? (@.type() != "object" || !exists(@.type) || !exists(@.data))')
    and not jsonb_path_exists(sections, '$[*] ? (@.type.type() != "string" || @.data.type() != "object")')
  else false end
);
