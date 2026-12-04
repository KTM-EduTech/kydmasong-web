#!/usr/bin/env python3
"""Application-level smoke test of a RESTORED, DISPOSABLE Supabase environment. Standard library only.

Never point this at the live project: it creates and deletes a temporary admin account, pages,
an enquiry and a file. It refuses any URL that is not on localhost unless SMOKE_ALLOW_REMOTE=1.

Environment:
  API_URL, ANON_KEY, SERVICE_ROLE_KEY   of the disposable restored environment
  RESTORE_URL                           Postgres URL of the same environment (via pg_env.py)
  SMOKE_KNOWN_ACCOUNTS                  optional path of the JSON file ci_seed.py writes (synthetic test
                                        data only): accounts that existed BEFORE the backup, and tokens
                                        that worked before it. Proves password hashes, account states
                                        and two-factor factors survived the restore, and that sessions,
                                        refresh tokens and password-reset links did NOT
  SMOKE_REQUIRE_ADMIN_HASH=1            fail unless at least one restored admin has a password hash

Checks (each prints PASS/FAIL; nothing prints data or keys):
  everyone signed out and single-use tokens void after the restore (run FIRST, before this test
  signs anyone in), public reads, RLS denials, sign-up trigger, admin sign-in with password and TOTP two-factor,
  two-factor enforcement (aal1 refused once a factor is verified), admin writes with aal2,
  updated_at trigger, id counter, contact form insert, Storage upload rules and public media.
"""
import base64
import hashlib
import hmac
import json
import os
import secrets
import struct
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
API = os.environ.get("API_URL", "").rstrip("/")
ANON = os.environ.get("ANON_KEY", "")
SERVICE = os.environ.get("SERVICE_ROLE_KEY", "")
RESULTS = []


def check(name, ok):
    RESULTS.append((name, bool(ok)))
    print(f"{'PASS' if ok else 'FAIL'}  {name}")
    return bool(ok)


def call(method, path, key, token=None, body=None, headers=None, raw=None):
    h = {"apikey": key, "Authorization": f"Bearer {token or key}"}
    if body is not None:
        h["Content-Type"] = "application/json"
        raw = json.dumps(body).encode()
    h.update(headers or {})
    req = urllib.request.Request(API + path, data=raw, method=method, headers=h)
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            data = r.read()
            return r.status, (json.loads(data) if data and r.headers.get_content_type() == "application/json" else data)
    except urllib.error.HTTPError as e:
        data = e.read()
        try:
            return e.code, json.loads(data)
        except ValueError:
            return e.code, data


def sql(query, what="query"):
    """Run SQL on the restored database as the superuser (setup and checks only)."""
    out = subprocess.run([sys.executable, os.path.join(HERE, "pg_env.py"), "RESTORE_URL",
                          "psql", "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-c", query],
                         capture_output=True, text=True)
    if out.returncode:
        raise SystemExit(f"smoke_test: database step failed ({what})")
    return out.stdout.strip()


def totp(secret_b32, at=None):
    key = base64.b32decode(secret_b32.upper() + "=" * (-len(secret_b32) % 8))
    counter = int((at or time.time()) // 30)
    mac = hmac.new(key, struct.pack(">Q", counter), hashlib.sha1).digest()
    o = mac[-1] & 0x0F
    return f"{(struct.unpack('>I', mac[o:o + 4])[0] & 0x7FFFFFFF) % 1000000:06d}"


def jwt_claim(token, claim):
    payload = token.split(".")[1]
    return json.loads(base64.urlsafe_b64decode(payload + "=" * (-len(payload) % 4))).get(claim)


def sign_in_full(email, password):
    """The whole session (access and refresh token), or None."""
    status, body = call("POST", "/auth/v1/token?grant_type=password", ANON, body={"email": email, "password": password})
    return body if status == 200 and isinstance(body, dict) and body.get("access_token") else None


def sign_in(email, password):
    session = sign_in_full(email, password)
    return session["access_token"] if session else None


def mfa_verify_full(token, factor_id, secret):
    status, ch = call("POST", f"/auth/v1/factors/{factor_id}/challenge", ANON, token, body={})
    if status != 200:
        return None
    for attempt in range(2):  # retry once across a 30-second boundary
        status, body = call("POST", f"/auth/v1/factors/{factor_id}/verify", ANON, token,
                            body={"challenge_id": ch["id"], "code": totp(secret)})
        if status == 200 and isinstance(body, dict):
            return body
        time.sleep(2)
        status, ch = call("POST", f"/auth/v1/factors/{factor_id}/challenge", ANON, token, body={})
    return None


def mfa_verify(token, factor_id, secret):
    session = mfa_verify_full(token, factor_id, secret)
    return session.get("access_token") if session else None


def reason(body):
    """Supabase Auth's error code (for example "session_not_found"), never data."""
    return body.get("error_code") or body.get("code") or body.get("error") or "?" if isinstance(body, dict) else "?"


SESSION_TABLES = ("sessions", "refresh_tokens", "mfa_amr_claims", "mfa_challenges", "one_time_tokens",
                  "flow_state", "saml_relay_states", "oauth_authorizations", "oauth_client_states")
TOKEN_COLUMNS = ("confirmation_token", "recovery_token", "email_change_token_new", "email_change_token_current",
                 "reauthentication_token", "phone_change_token")


def check_signed_out(known):
    """After a restore nobody is signed in and no link or code issued before it works. Runs first."""
    present = [t for t in SESSION_TABLES if sql(f"select to_regclass('auth.{t}') is not null") == "t"]
    leftover = [t for t in present if sql(f"select exists (select 1 from auth.{t})") == "t"]
    check(f"no sessions, refresh tokens or single-use tokens after the restore ({len(present)} tables checked)", not leftover)
    tokens = sql("select count(*) from auth.users where " + " or ".join(f"coalesce({c}, '') <> ''" for c in TOKEN_COLUMNS))
    check("no pending confirmation, password-reset or email-change token on any account", tokens == "0")
    old = (known or {}).get("old_tokens")
    if not old:
        return
    s, body = call("POST", "/auth/v1/token?grant_type=refresh_token", ANON, body={"refresh_token": old["refresh_token"]})
    check(f"pre-backup refresh token refused (HTTP {s}, {reason(body)})", 400 <= s < 500)
    s, body = call("GET", "/auth/v1/user", ANON, old["access_token"])
    check(f"pre-backup access token refused by Auth (HTTP {s}, {reason(body)})", 400 <= s < 500)
    s, body = call("POST", "/auth/v1/verify", ANON, body={"type": "recovery", "token_hash": old["recovery_token_hash"]})
    check(f"pre-backup password-reset link refused (HTTP {s}, {reason(body)})", 400 <= s < 500)
    # Not a pass/fail check: the database API only checks an access token's signature and expiry, not
    # whether its session still exists. Recorded so the documented behaviour is measured, not assumed.
    s, _ = call("GET", "/rest/v1/site_settings?select=id", ANON, old["access_token"])
    print(f"INFO  pre-backup access token at the database API: HTTP {s} "
          f"({'accepted until it expires: same signing key' if s == 200 else 'refused'})")


def main():
    if not (API and ANON and SERVICE and os.environ.get("RESTORE_URL")):
        raise SystemExit(__doc__)
    host = urllib.parse.urlsplit(API).hostname
    if host not in ("127.0.0.1", "localhost") and os.environ.get("SMOKE_ALLOW_REMOTE") != "1":
        raise SystemExit("smoke_test: refusing a non-local environment (this test writes data)")
    known = None
    if os.environ.get("SMOKE_KNOWN_ACCOUNTS"):
        with open(os.environ["SMOKE_KNOWN_ACCOUNTS"], encoding="utf-8") as f:
            known = json.load(f)

    # 0. Everyone signed out (before this test signs anybody in)
    check_signed_out(known)

    # 1. Public site reads (anonymous visitor)
    published = int(sql("select count(*) from public.pages where status = 'published'"))
    drafts = int(sql("select count(*) from public.pages where status = 'draft'"))
    s, rows = call("GET", "/rest/v1/pages?select=id&status=eq.published", ANON)
    check("visitor can read every published page", s == 200 and len(rows) == published)
    s, rows = call("GET", "/rest/v1/pages?select=id&status=eq.draft", ANON)
    check(f"visitor cannot read draft pages{'' if drafts else ' (no drafts in backup)'}", s == 200 and rows == [])
    s, _ = call("GET", "/rest/v1/site_settings?select=id", ANON)
    check("visitor can read site settings", s == 200)
    s, _ = call("POST", "/rest/v1/pages", ANON, body={"title": "smoke", "slug": "smoke-anon"})
    check("visitor cannot create pages (RLS)", s in (401, 403))
    s, rows = call("GET", "/rest/v1/contact_submissions?select=id", ANON)
    check("visitor cannot read enquiries (RLS)", s in (200, 401, 403) and not rows)

    # 2. Restored admin accounts
    admins = int(sql("select count(*) from public.profiles p join auth.users u on u.id = p.id "
                     "where p.role = 'admin' and u.encrypted_password like '$2%'"))
    if os.environ.get("SMOKE_REQUIRE_ADMIN_HASH") == "1":
        check("restored admin account(s) with a password hash", admins >= 1)
    for a in (known or {}).get("accounts", []):
        label = f"pre-backup {a.get('role', 'user')}" + (" (banned)" if a.get("banned") else "") + \
                (" (unverified two-factor)" if a.get("unverified_factor") else "")
        if a.get("banned"):
            s, body = call("POST", "/auth/v1/token?grant_type=password", ANON, body={"email": a["email"], "password": a["password"]})
            check(f"{label}: still banned, sign-in refused (HTTP {s}, {reason(body)})", 400 <= s < 500)
            continue
        tok = sign_in(a["email"], a["password"])
        check(f"{label} signs in with the ORIGINAL password", tok)
        if a.get("unverified_factor"):
            n = sql(f"select count(*) from auth.mfa_factors f join auth.users u on u.id = f.user_id "
                    f"where u.email = '{a['email']}' and f.status = 'unverified'")
            check(f"{label}: unverified factor restored as unverified; signs in without two-factor",
                  n == "1" and tok and jwt_claim(tok, "aal") == "aal1")
        if a.get("totp_secret"):
            factor = sql(f"select f.id from auth.mfa_factors f join auth.users u on u.id = f.user_id "
                         f"where u.email = '{a['email']}' and f.status = 'verified' limit 1") if tok else ""
            check(f"{label}: two-factor factor was restored", factor)
            aal2 = mfa_verify(tok, factor, a["totp_secret"]) if factor else None
            check(f"{label} passes two-factor with the ORIGINAL authenticator secret", aal2 and jwt_claim(aal2, "aal") == "aal2")
            if a.get("role") == "admin":
                s, _ = call("POST", "/rest/v1/redirects", ANON, aal2, body={"source": "/smoke-known", "destination": "/"},
                            headers={"Prefer": "return=minimal"})
                check(f"{label} can edit content after the restore", s == 201)

    # 3. New temporary admin: sign-up trigger, two-factor enrolment and enforcement, writes
    email, password = f"smoke-{secrets.token_hex(4)}@example.test", secrets.token_urlsafe(24)
    s, user = call("POST", "/auth/v1/admin/users", SERVICE, body={"email": email, "password": password, "email_confirm": True})
    if not check("temporary admin account created", s in (200, 201) and isinstance(user, dict) and user.get("id")):
        return finish()
    uid = user["id"]
    try:
        check("sign-up trigger created a profile (on_auth_user_created restored)",
              sql(f"select count(*) from public.profiles where id = '{uid}'") == "1")
        sql(f"update public.profiles set role = 'admin' where id = '{uid}'")
        aal1 = sign_in(email, password)
        check("admin signs in with a password", aal1 and jwt_claim(aal1, "aal") == "aal1")
        s, _ = call("POST", "/rest/v1/redirects", ANON, aal1, body={"source": "/smoke-aal1", "destination": "/"},
                    headers={"Prefer": "return=minimal"})
        check("admin without two-factor can edit (as designed)", s == 201)
        s, f = call("POST", "/auth/v1/factors", ANON, aal1, body={"factor_type": "totp", "friendly_name": "smoke"})
        enrolled = s == 200 and isinstance(f, dict) and f.get("totp")
        aal2 = mfa_verify(aal1, f["id"], f["totp"]["secret"]) if enrolled else None
        check("two-factor enrolment and verification (TOTP)", aal2 and jwt_claim(aal2, "aal") == "aal2")
        s, _ = call("POST", "/rest/v1/redirects", ANON, aal1, body={"source": "/smoke-aal1-after", "destination": "/"},
                    headers={"Prefer": "return=minimal"})
        check("two-factor enforced: aal1 session refused once a factor is verified", s in (401, 403))

        s, page = call("POST", "/rest/v1/pages", ANON, aal2, body={"title": "Smoke page", "slug": f"smoke-{secrets.token_hex(3)}"},
                       headers={"Prefer": "return=representation"})
        ok = s == 201 and isinstance(page, list) and page
        check("admin (aal2) creates a page", ok)
        if ok:
            pid, before = page[0]["id"], page[0]["updated_at"]
            time.sleep(1.1)
            s, upd = call("PATCH", f"/rest/v1/pages?id=eq.{pid}", ANON, aal2, body={"title": "Smoke page 2"},
                          headers={"Prefer": "return=representation"})
            check("admin edits a page; updated_at trigger fires", s == 200 and upd and upd[0]["updated_at"] != before)
            s, _ = call("DELETE", f"/rest/v1/pages?id=eq.{pid}", ANON, aal2)
            check("admin deletes a page", s in (200, 204))
        s, _ = call("POST", "/rest/v1/activity_log", ANON, aal2,
                    body={"actor_id": uid, "action": "smoke", "entity": "test"}, headers={"Prefer": "return=minimal"})
        check("activity log insert (id counter continues after restored rows)", s == 201)

        s, _ = call("POST", "/rest/v1/contact_submissions", ANON,
                    body={"full_name": "Smoke Test", "email": email, "enquiry_type": "Other",
                          "message": "Restore smoke test message.", "consent": True}, headers={"Prefer": "return=minimal"})
        check("contact form insert works for visitors", s == 201)

        # 4. Media (Storage) rules. A real PNG, a type the media bucket accepts, so that a refusal can
        # only come from the upload policy, not from the bucket's file-type limit.
        png = base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==")
        path = f"/storage/v1/object/media/smoke/{secrets.token_hex(4)}.png"
        s, _ = call("POST", path, ANON, raw=png, headers={"Content-Type": "image/png"})
        check("visitor cannot upload media (storage policy restored)", s >= 400)
        s, _ = call("POST", path, ANON, aal2, raw=png, headers={"Content-Type": "image/png"})
        check("admin (aal2) can upload media (storage policy restored)", s in (200, 201))
        s, body = call("GET", path.replace("/object/media/", "/object/public/media/"), ANON)
        check("uploaded media is publicly readable", s == 200 and body == png)
        s, deleted = call("DELETE", "/storage/v1/object/media", ANON, aal2, body={"prefixes": [path.split("/media/", 1)[1]]})
        check("admin can delete media", s == 200 and isinstance(deleted, list) and len(deleted) == 1)
    finally:
        call("DELETE", f"/auth/v1/admin/users/{uid}", SERVICE)
        sql("delete from public.redirects where source like '/smoke-%'")
    return finish()


def finish():
    failed = [n for n, ok in RESULTS if not ok]
    print(f"Smoke test: {'OK' if not failed else 'FAILED'} ({len(RESULTS) - len(failed)} of {len(RESULTS)} checks passed)")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
