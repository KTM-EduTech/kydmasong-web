#!/usr/bin/env python3
"""Fill a DISPOSABLE local Supabase with SYNTHETIC data for the backup recovery test
(.github/workflows/backup-recovery-test.yml). Never run against a real project: refuses non-local URLs.

Creates, through the real Supabase APIs where the app uses them:
  * four accounts with different attributes: an admin with a password AND a verified TOTP two-factor
    factor; an editor with metadata; a user with an UNVERIFIED two-factor factor; a banned user
  * live sign-in sessions and an unused password-reset link, each first proven to work on the source
    (controls), so the restore can prove they no longer work afterwards
  * site content with awkward values (quotes, backslashes, tabs, newlines, emoji, a line that
    looks like the end of a COPY block, long text), an enquiry, activity log rows
  * three uploaded files in the media bucket (binary, a name with spaces and brackets, a nested path)
Writes the synthetic accounts, their passwords and TOTP secret, and the pre-backup tokens as JSON to
the file given as argument (read by smoke_test.py through SMOKE_KNOWN_ACCOUNTS).

Environment: SOURCE_API_URL, SOURCE_ANON_KEY, SOURCE_SERVICE_KEY, SOURCE_DB_URL (local values).
"""
import json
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

    def create(email, **extra):
        password = secrets.token_urlsafe(18)
        s, user = st.call("POST", "/auth/v1/admin/users", st.SERVICE,
                          body={"email": email, "password": password, "email_confirm": True, **extra})
        assert s in (200, 201), f"create user failed: HTTP {s}"
        return user["id"], password

    email, (uid, password) = "synthetic-admin@example.test", create("synthetic-admin@example.test")
    psql(f"update public.profiles set role = 'admin' where id = '{uid}'")
    editor = "synthetic-editor@example.test"
    _, editor_pw = create(editor, user_metadata={"display_name": "Synthetic Editor 🎓", "note": 'quote " and \\ backslash'},
                          app_metadata={"team": "synthetic"})
    pending = "synthetic-pending-2fa@example.test"
    _, pending_pw = create(pending)
    banned = "synthetic-banned@example.test"
    _, banned_pw = create(banned, ban_duration="876000h")

    full = st.sign_in_full(email, password)
    aal1 = full and full["access_token"]
    assert aal1, "admin sign-in failed"
    s, f = st.call("POST", "/auth/v1/factors", st.ANON, aal1, body={"factor_type": "totp", "friendly_name": "synthetic"})
    assert s == 200, f"enrol failed: HTTP {s}"
    secret = f["totp"]["secret"]
    admin_session = st.mfa_verify_full(aal1, f["id"], secret)
    aal2 = admin_session and admin_session["access_token"]
    assert aal2 and st.jwt_claim(aal2, "aal") == "aal2", "two-factor verification failed"

    p_tok = st.sign_in(pending, pending_pw)
    s, _ = st.call("POST", "/auth/v1/factors", st.ANON, p_tok, body={"factor_type": "totp", "friendly_name": "never verified"})
    assert s == 200, f"unverified factor enrolment failed: HTTP {s}"
    assert st.sign_in(banned, banned_pw) is None, "control failed: a banned user could sign in"

    # Controls on the SOURCE: a refresh token and an access token that demonstrably work right now,
    # and a password-reset link of the same kind as one that demonstrably works.
    e_session = st.sign_in_full(editor, editor_pw)
    s, refreshed = st.call("POST", "/auth/v1/token?grant_type=refresh_token", st.ANON,
                           body={"refresh_token": e_session["refresh_token"]})
    assert s == 200 and refreshed.get("refresh_token"), "control failed: refresh token did not work on the source"
    s, _ = st.call("GET", "/auth/v1/user", st.ANON, admin_session["access_token"])
    assert s == 200, "control failed: access token did not work on the source"
    s, link_a = st.call("POST", "/auth/v1/admin/generate_link", st.SERVICE, body={"type": "recovery", "email": pending})
    assert s == 200 and link_a.get("hashed_token"), f"control failed: no recovery link (HTTP {s})"
    s, _ = st.call("POST", "/auth/v1/verify", st.ANON, body={"type": "recovery", "token_hash": link_a["hashed_token"]})
    assert s == 200, f"control failed: a fresh recovery link did not work on the source (HTTP {s})"
    s, link_b = st.call("POST", "/auth/v1/admin/generate_link", st.SERVICE, body={"type": "recovery", "email": editor})
    assert s == 200 and link_b.get("hashed_token"), f"control failed: no second recovery link (HTTP {s})"
    unused_recovery = link_b["hashed_token"]  # never used: must be void after the restore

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

    known = {
        "accounts": [
            {"email": email, "password": password, "totp_secret": secret, "role": "admin"},
            {"email": editor, "password": editor_pw},
            {"email": pending, "password": pending_pw, "unverified_factor": True},
            {"email": banned, "password": banned_pw, "banned": True},
        ],
        "old_tokens": {"refresh_token": refreshed["refresh_token"], "access_token": admin_session["access_token"],
                       "recovery_token_hash": unused_recovery},
    }
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(known, fh)
    print(f"Synthetic data seeded: 4 users (admin with verified two-factor, editor, unverified two-factor, banned), "
          f"live sessions and an unused password-reset link (controls passed), {len(files)} files, content and an enquiry.")


if __name__ == "__main__":
    main(sys.argv[1])
