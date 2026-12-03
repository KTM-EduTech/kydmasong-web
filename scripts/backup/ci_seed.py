#!/usr/bin/env python3
"""Fill a DISPOSABLE local Supabase with SYNTHETIC data for the backup recovery test
(.github/workflows/backup-recovery-test.yml). Never run against a real project: refuses non-local URLs.

Creates, through the real Supabase APIs where the app uses them:
  * an admin account with a password AND a verified TOTP two-factor factor, plus a second user
  * site content with awkward values (quotes, backslashes, tabs, newlines, emoji, a line that
    looks like the end of a COPY block, long text), an enquiry, activity log rows
  * three uploaded files in the media bucket (binary, a name with spaces and brackets, a nested path)
Writes "email<TAB>password<TAB>totp_secret" of the synthetic admin to the file given as argument,
so the restored copy can prove the original password and two-factor still work.

Environment: SOURCE_API_URL, SOURCE_ANON_KEY, SOURCE_SERVICE_KEY, SOURCE_DB_URL (local values).
"""
import os
import secrets
import subprocess
import sys
import urllib.parse

HERE = os.path.dirname(os.path.abspath(__file__))
os.environ["API_URL"] = os.environ.get("SOURCE_API_URL", "")
os.environ["ANON_KEY"] = os.environ.get("SOURCE_ANON_KEY", "")
os.environ["SERVICE_ROLE_KEY"] = os.environ.get("SOURCE_SERVICE_KEY", "")
sys.path.insert(0, HERE)
import smoke_test as st  # noqa: E402  (shares the HTTP, TOTP and sign-in helpers)

SEED_SQL = r"""
insert into public.site_settings (id, data) values (1, jsonb_build_object(
  'site_name', 'Test "Site" \ backslash', 'note', E'line1\nline2\ttab', 'emoji', '🎓✨', 'enquiry_types', jsonb_build_array('Other')))
  on conflict (id) do update set data = excluded.data;
insert into public.pages (id, title, slug, status, published_at) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'Home', 'home', 'published', now()),
  ('aaaaaaaa-0000-4000-8000-000000000002', E'It''s a \\ "quoted" page', 'legal/terms', 'published', now()),
  ('aaaaaaaa-0000-4000-8000-000000000003', 'Draft page', 'draft-page', 'draft', null);
insert into public.page_sections (page_id, type, data, position)
  select 'aaaaaaaa-0000-4000-8000-000000000001', 'rich_text',
         jsonb_build_object('body', repeat(E'Paragraph with\nnewline, tab\t and \\. dot-backslash\n', 40)), g
  from generate_series(1, 25) g;
insert into public.page_sections (page_id, type, data, position) values
  ('aaaaaaaa-0000-4000-8000-000000000002', 'rich_text', jsonb_build_object('body', E'\\.\nCOPY "public"."fake" FROM stdin;'), 99);
insert into public.media_folders (name) values ('Synthetic folder');
insert into public.redirects (source, destination) values ('/old-path', '/new-path');
insert into public.nav_items (menu, label, page_id, position) values ('header', 'Home', 'aaaaaaaa-0000-4000-8000-000000000001', 0);
insert into public.contact_submissions (full_name, email, enquiry_type, message, consent)
  values ('Synthetic Person', 'person@example.test', 'Other', E'Hello,\nthis is synthetic test data.', true);
"""


def psql(query):
    r = subprocess.run([sys.executable, os.path.join(HERE, "pg_env.py"), "SOURCE_DB_URL",
                        "psql", "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-c", query], capture_output=True, text=True)
    if r.returncode:
        sys.stderr.write(r.stderr)
        raise SystemExit("ci_seed: SQL failed")
    return r.stdout.strip()


def main(out_path):
    for u in (os.environ["API_URL"], os.environ.get("SOURCE_DB_URL", "")):
        if urllib.parse.urlsplit(u).hostname not in ("127.0.0.1", "localhost"):
            raise SystemExit("ci_seed: refusing a non-local environment (synthetic data only)")
    psql(SEED_SQL)

    email, password = "synthetic-admin@example.test", secrets.token_urlsafe(18)
    s, user = st.call("POST", "/auth/v1/admin/users", st.SERVICE, body={"email": email, "password": password, "email_confirm": True})
    assert s in (200, 201), f"create admin failed: HTTP {s}"
    uid = user["id"]
    psql(f"update public.profiles set role = 'admin' where id = '{uid}'")
    s, _ = st.call("POST", "/auth/v1/admin/users", st.SERVICE,
                   body={"email": "synthetic-editor@example.test", "password": secrets.token_urlsafe(18), "email_confirm": True})
    assert s in (200, 201), f"create second user failed: HTTP {s}"

    aal1 = st.sign_in(email, password)
    assert aal1, "admin sign-in failed"
    s, f = st.call("POST", "/auth/v1/factors", st.ANON, aal1, body={"factor_type": "totp", "friendly_name": "synthetic"})
    assert s == 200, f"enrol failed: HTTP {s}"
    secret = f["totp"]["secret"]
    aal2 = st.mfa_verify(aal1, f["id"], secret)
    assert aal2 and st.jwt_claim(aal2, "aal") == "aal2", "two-factor verification failed"

    files = {"uploads/synthetic-a.png": bytes(range(256)) * 40,
             "uploads/sub dir/file (with) spaces.jpg": secrets.token_bytes(5000),
             "uploads/2026-12/nested/notes.pdf": b"%PDF-1.4\n" + secrets.token_bytes(1200)}
    types = {".png": "image/png", ".jpg": "image/jpeg", ".pdf": "application/pdf"}
    for name, data in files.items():
        path = "/storage/v1/object/media/" + urllib.parse.quote(name)
        s, _ = st.call("POST", path, st.ANON, aal2, raw=data, headers={"Content-Type": types[os.path.splitext(name)[1]]})
        assert s in (200, 201), f"upload failed: HTTP {s}"
        psql("insert into public.media (storage_path, file_name, mime_type, size_bytes, alt) values "
             f"('{name}', '{os.path.basename(name)}', '{types[os.path.splitext(name)[1]]}', {len(data)}, 'synthetic')")
    s, _ = st.call("POST", "/rest/v1/activity_log", st.ANON, aal2, body={"actor_id": uid, "action": "seeded", "entity": "test"},
                   headers={"Prefer": "return=minimal"})
    assert s == 201, f"activity log insert failed: HTTP {s}"

    with open(out_path, "w", encoding="utf-8") as fh:
        fh.write(f"{email}\t{password}\t{secret}")
    print(f"Synthetic data seeded: 2 users (admin with verified two-factor), {len(files)} files, content and an enquiry.")


if __name__ == "__main__":
    main(sys.argv[1])
