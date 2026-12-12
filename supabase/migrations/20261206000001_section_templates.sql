-- Stage 3: reusable section and page templates.
--
-- A template is a SNAPSHOT: saving copies a section (or every section of a page) into this table, and
-- using it copies them back into a page. Nothing is linked afterwards, so editing or deleting a template
-- never changes pages that were built from it. Page templates copy sections only (no title, address or
-- SEO fields). Only administrators can see or change templates; visitors never can.

create table public.section_templates (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('section', 'page')),
  name text not null check (length(btrim(name)) between 1 and 80),
  description text not null default '' check (length(description) <= 300),
  -- [{ "type": "...", "label": "..." | null, "data": { ... }, "visible": true }, ...]
  sections jsonb not null,
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- CASE keeps jsonb_array_length away from non-arrays (Postgres does not promise left-to-right AND).
  constraint section_templates_sections_shape check (
    case when jsonb_typeof(sections) = 'array' then
      jsonb_array_length(sections) between 1 and 40
      and octet_length(sections::text) <= 2000000
      and not jsonb_path_exists(sections, '$[*] ? (@.type() != "object" || !exists(@.type) || !exists(@.data))')
      and not jsonb_path_exists(sections, '$[*] ? (@.type.type() != "string" || @.data.type() != "object")')
    else false end
  ),
  constraint section_templates_one_section check (
    kind = 'page' or (case when jsonb_typeof(sections) = 'array' then jsonb_array_length(sections) = 1 else false end)
  )
);

comment on table public.section_templates is
  'Reusable section and page templates (snapshots). Admin only. See docs/user-guide/content/templates.md.';

create unique index section_templates_kind_name_key on public.section_templates (kind, lower(btrim(name)));

create trigger section_templates_updated_at
  before update on public.section_templates
  for each row execute function public.set_updated_at();

alter table public.section_templates enable row level security;

-- Visitors have no access at all; administrators (private.is_admin(), which also requires a two-factor
-- session for enrolled admins) can read and write.
revoke all on table public.section_templates from anon;
-- Signed-in users keep only what the app uses. TRUNCATE ignores row-level security, so it is not granted.
revoke truncate, references, trigger on table public.section_templates from authenticated;
create policy section_templates_admin_read on public.section_templates
  for select to authenticated using ((select private.is_admin()));
create policy section_templates_admin_insert on public.section_templates
  for insert to authenticated with check ((select private.is_admin()));
create policy section_templates_admin_update on public.section_templates
  for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy section_templates_admin_delete on public.section_templates
  for delete to authenticated using ((select private.is_admin()));
