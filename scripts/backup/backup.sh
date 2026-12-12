#!/usr/bin/env bash
# KTM EduTech CMS backup and recovery pipeline. Used by BOTH workflows, so the recovery test on pull
# requests runs exactly the code the weekly production backup runs:
#   .github/workflows/backup.yml                  live database -> encrypted artifact (manual/weekly)
#   .github/workflows/backup-recovery-test.yml    synthetic data in a disposable local Supabase
#
# Usage: scripts/backup/backup.sh <step>
#   capture before|after  read-only row counts, content hashes (and, before, structure + coverage)
#   dump                  roles, schema, data, migration history, objects on managed tables, Storage files
#   check-dump            completeness of the dump against the live counts
#   encrypt               encrypt everything into $OUT_FILE (needs BACKUP_PASSPHRASE)
#   verify-encrypted      check the file is encrypted and decrypts into an identical copy ($WORK/check)
#   init-local DIR        create a local Supabase project configured like the live one (TOTP on)
#   start-target          start a disposable local Supabase (Docker) as the restore target
#   restore               restore the decrypted copy into the target database (one transaction);
#                         signs everyone out and voids single-use tokens (invalidate_sessions.sql)
#   verify-restore        counts, content, structure, id counters; then restore and check the Storage
#                         files; then the application smoke test
#   stop-target           stop and delete the disposable target
#   cleanup               delete every unencrypted file
#
# Environment:
#   WORK                  private working folder (outside the repository checkout)
#   SOURCE_DB_URL         Postgres URL of the database to back up (a secret in production)
#   SOURCE_API_URL        its API URL; derived from SOURCE_DB_URL for hosted projects when empty
#   SOURCE_SERVICE_KEY    optional; only needed for private Storage buckets
#   BACKUP_PASSPHRASE     encryption passphrase (encrypt / verify-encrypted)
#   OUT_FILE              encrypted output file
#   SMOKE_KNOWN_ACCOUNTS  optional, synthetic test data only (see smoke_test.py)
# Secrets are passed in environment variables only; psql gets them through pg_env.py, never argv.
# Logs show table names, file counts and OK/MISMATCH, never row counts, data or keys.
set -euo pipefail
umask 077

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
: "${WORK:?WORK is not set}"
PLAIN="$WORK/plain"; CHECK="$WORK/check"; SRC="$WORK/source"; RES="$WORK/restored"; TARGET_DIR="$WORK/target"
mkdir -p "$PLAIN" "$SRC" "$RES"
CHECKPY=(python3 "$HERE/backup_check.py")
# Sign-in sessions and single-use tokens: deliberately NOT backed up (same list in count_rows.sql).
# A restored site starts with everyone signed out; see invalidate_sessions.sql.
SESSION_TABLES=(auth.sessions auth.refresh_tokens auth.mfa_amr_claims auth.mfa_challenges auth.one_time_tokens
                auth.flow_state auth.saml_relay_states auth.oauth_authorizations auth.oauth_client_states)

psql_src() { python3 "$HERE/pg_env.py" SOURCE_DB_URL psql -X -q -At -v ON_ERROR_STOP=1 "$@"; }
psql_dst() { python3 "$HERE/pg_env.py" RESTORE_URL psql -X -q -At -v ON_ERROR_STOP=1 "$@"; }

source_api_url() {
  if [ -n "${SOURCE_API_URL:-}" ]; then echo "${SOURCE_API_URL%/}"; return; fi
  # Hosted projects: the pooler user is "postgres.<project-ref>".
  python3 - <<'PY'
import os, re
from urllib.parse import urlsplit, unquote
user = unquote(urlsplit(os.environ["SOURCE_DB_URL"]).username or "")
m = re.fullmatch(r"postgres\.([a-z0-9]{20})", user)
if not m:
    raise SystemExit("backup.sh: set SOURCE_API_URL (cannot derive it from the database URL)")
print(f"https://{m.group(1)}.supabase.co")
PY
}

target_env() { # local keys of the disposable target (not secrets: fixed local development values)
  [ -f "$TARGET_DIR/target.env" ] || { echo "target is not started" >&2; exit 1; }
  set -a; . "$TARGET_DIR/target.env"; set +a
  export RESTORE_URL="$DB_URL"
}

hash_key() { # random per-run key for the content hashes (hash_rows.sql); never printed
  if [ "${1:-}" = new ]; then python3 -c 'import secrets; print(secrets.token_hex(32))' > "$SRC/hash_key"; fi
  [ -s "$SRC/hash_key" ] || { echo "::error::No hash key: run 'capture before' first."; exit 1; }
  HASH_KEY="$(cat "$SRC/hash_key")"; export HASH_KEY
}

step_capture() {
  local when="$1"
  if [ "$when" = before ]; then hash_key new; else hash_key; fi
  psql_src -F $'\t' -v mode=dump -f "$HERE/count_rows.sql" > "$SRC/counts_$when.tsv"
  psql_src -F $'\t' -f "$HERE/hash_rows.sql" > "$SRC/hashes_$when.tsv"
  if [ "$when" = before ]; then
    psql_src -F $'\t' -f "$HERE/fingerprint.sql" > "$SRC/fingerprint.tsv"
    psql_src -F $'\t' -f "$HERE/constraint_defs.sql" > "$SRC/constraint_defs.tsv"
    echo "Source Postgres: $(psql_src -c 'show server_version')"
    psql_src -F $'\t' -v mode=excluded -f "$HERE/count_rows.sql" > "$SRC/excluded.tsv"
    echo "Tables in the backup: $(wc -l < "$SRC/counts_before.tsv")"
    echo "Structure items recorded: $(wc -l < "$SRC/fingerprint.tsv")"
    if [ -s "$SRC/excluded.tsv" ]; then
      echo "Tables holding data that are not in the backup, and why (see docs/DISASTER-RECOVERY.md):"
      sed 's/^/  /' "$SRC/excluded.tsv"
    else
      echo "No excluded table holds data."
    fi
  fi
}

step_dump() {
  local url="$SOURCE_DB_URL"
  mkdir -p "$PLAIN"
  supabase db dump --remote="$url" --role-only -f "$PLAIN/roles.sql"
  supabase db dump --remote="$url" -f "$PLAIN/schema.sql"
  local t excl=()
  for t in "${SESSION_TABLES[@]}"; do excl+=(-x "$t"); done
  supabase db dump --remote="$url" --data-only --use-copy \
    -x storage.buckets_vectors -x storage.vector_indexes "${excl[@]}" -f "$PLAIN/data.sql"
  # Migration history: excluded from both dumps above by the CLI, so dumped on its own.
  if [ "$(psql_src -c "select to_regclass('supabase_migrations.schema_migrations') is not null")" = t ]; then
    supabase db dump --remote="$url" -s supabase_migrations -f "$PLAIN/migrations_schema.sql"
    supabase db dump --remote="$url" --data-only --use-copy -s supabase_migrations -f "$PLAIN/migrations_data.sql"
  else
    echo "-- no migration history table in the source" > "$PLAIN/migrations_schema.sql"
    echo "-- no migration history table in the source" > "$PLAIN/migrations_data.sql"
  fi
  # Extensions: the CLI schema dump leaves out the "extensions" schema, so record what to enable first.
  psql_src -c "select format('CREATE SCHEMA IF NOT EXISTS %I; CREATE EXTENSION IF NOT EXISTS %I WITH SCHEMA %I CASCADE;', n.nspname, e.extname, n.nspname) from pg_extension e join pg_namespace n on n.oid = e.extnamespace where e.extname <> 'plpgsql' order by e.extname" > "$PLAIN/extensions.sql"
  # Policies and triggers on Supabase-managed tables (not in the schema dump).
  psql_src -f "$HERE/platform_objects.sql" > "$PLAIN/platform_objects.sql"
  # Exact privileges (a new project's default privileges would otherwise widen them on restore).
  psql_src -f "$HERE/privileges.sql" > "$PLAIN/privileges.sql"
  cp "$SRC/excluded.tsv" "$PLAIN/excluded_tables.tsv"
  # The sign-out step of the restore travels with the backup, so the archive restores on its own.
  cp "$HERE/invalidate_sessions.sql" "$PLAIN/invalidate_sessions.sql"
  # Storage: the files themselves, with a manifest of sizes and checksums.
  mkdir -p "$PLAIN/storage"
  psql_src -F $'\t' -v list=objects -f "$HERE/storage_list.sql" > "$SRC/storage_objects.tsv"
  psql_src -F $'\t' -v list=buckets -f "$HERE/storage_list.sql" > "$SRC/storage_buckets.tsv"
  SUPABASE_URL="$(source_api_url)" SUPABASE_SERVICE_KEY="${SOURCE_SERVICE_KEY:-}" \
    python3 "$HERE/storage_backup.py" download "$SRC/storage_objects.tsv" "$SRC/storage_buckets.tsv" "$PLAIN/storage"
  # roles.sql may legitimately be empty (no custom roles); the schema and data dumps may not.
  test -f "$PLAIN/roles.sql"; test -s "$PLAIN/schema.sql"; test -s "$PLAIN/data.sql"
}

step_check_dump() {
  "${CHECKPY[@]}" copy-counts "$PLAIN/data.sql" > "$SRC/counts_dump.tsv"
  "${CHECKPY[@]}" completeness "$SRC/counts_before.tsv" "$SRC/counts_after.tsv" "$SRC/counts_dump.tsv"
  python3 "$HERE/storage_backup.py" verify "$PLAIN/storage"
}

step_encrypt() {
  : "${BACKUP_PASSPHRASE:?}"; : "${OUT_FILE:?}"
  mkdir -p "$(dirname "$OUT_FILE")"
  export GNUPGHOME="$WORK/gnupg"; mkdir -p "$GNUPGHOME"
  tar czf - -C "$PLAIN" . |
    gpg --batch --yes --pinentry-mode loopback --passphrase-fd 3 \
        --symmetric --cipher-algo AES256 --s2k-mode 3 --s2k-digest-algo SHA512 --s2k-count 65011712 \
        -o "$OUT_FILE" 3< <(printf '%s\n' "$BACKUP_PASSPHRASE")
}

step_verify_encrypted() {
  : "${BACKUP_PASSPHRASE:?}"; : "${OUT_FILE:?}"
  export GNUPGHOME="$WORK/gnupg"
  [ "$(find "$(dirname "$OUT_FILE")" -type f | wc -l)" = 1 ] || { echo "::error::Unexpected files next to the backup."; exit 1; }
  gpg --batch --list-packets --pinentry-mode loopback --passphrase-fd 3 "$OUT_FILE" \
      3< <(printf '%s\n' "$BACKUP_PASSPHRASE") 2>/dev/null | grep -q '^:symkey enc packet' \
    || { echo "::error::Output is not passphrase-encrypted."; exit 1; }
  if grep -aq -e 'CREATE TABLE' -e 'COPY ' -e 'INSERT INTO' -e 'manifest' "$OUT_FILE"; then
    echo "::error::Readable content found in the output file."; exit 1
  fi
  rm -rf "$CHECK"; mkdir -p "$CHECK"
  gpg --batch --quiet --pinentry-mode loopback --passphrase-fd 3 --decrypt "$OUT_FILE" \
      3< <(printf '%s\n' "$BACKUP_PASSPHRASE") | tar xzf - -C "$CHECK"
  diff -r "$PLAIN" "$CHECK" > /dev/null || { echo "::error::Decrypted copy differs from the dump."; exit 1; }
  echo "Encrypted file: OK (passphrase-encrypted, no readable content, decrypts to an identical copy of $(find "$CHECK" -type f | wc -l) files)"
  sha256sum "$OUT_FILE" | cut -d' ' -f1 | sed 's/^/SHA-256 of the encrypted file: /'
}

step_init_local() { # a local Supabase project configured like the live one (TOTP two-factor on)
  local dir="$1"
  mkdir -p "$dir"
  supabase init --workdir "$dir" > /dev/null
  python3 - "$dir/supabase/config.jsonc" <<'PY'
import re, sys
p = sys.argv[1]; s = open(p, encoding="utf-8").read()
new, n = re.subn(r'("totp"\s*:\s*\{\s*"enroll_enabled"\s*:\s*)false(\s*,\s*"verify_enabled"\s*:\s*)false', r'\1true\2true', s)
if n != 1:
    raise SystemExit("backup.sh: could not enable TOTP two-factor in the local config")
open(p, "w", encoding="utf-8").write(new)
PY
}

step_start_target() {
  rm -rf "$TARGET_DIR"
  step_init_local "$TARGET_DIR"
  # Only what the site needs: Postgres, Auth, REST, Storage and the API gateway.
  supabase start --workdir "$TARGET_DIR" \
    -x studio,imgproxy,mailpit,edge-runtime,logflare,vector,realtime,postgres-meta,supavisor > /dev/null
  supabase status --workdir "$TARGET_DIR" -o env 2>/dev/null \
    | grep -E '^(API_URL|ANON_KEY|SERVICE_ROLE_KEY|DB_URL)=' > "$TARGET_DIR/target.env"
  [ "$(wc -l < "$TARGET_DIR/target.env")" = 4 ] || { echo "::error::Could not read the target's local settings."; exit 1; }
  echo "Disposable target started (local Supabase stack, CLI $(supabase --version))."
}

step_restore() {
  target_env
  # Supabase's documented order, plus the pieces its dumps leave out (extensions, migration history,
  # objects on managed tables), sign-out of every session and token (invalidate_sessions.sql), and
  # the exact privileges, applied last. One transaction: any error leaves the target unchanged and fails the run.
  psql_dst --single-transaction \
    -f "$CHECK/roles.sql" \
    -f "$CHECK/extensions.sql" \
    -f "$CHECK/schema.sql" \
    -f "$CHECK/migrations_schema.sql" \
    -c 'SET session_replication_role = replica' \
    -f "$CHECK/data.sql" \
    -f "$CHECK/migrations_data.sql" \
    -f "$CHECK/invalidate_sessions.sql" \
    -c 'SET session_replication_role = origin' \
    -f "$CHECK/platform_objects.sql" \
    -f "$CHECK/privileges.sql" > /dev/null
  echo "Database restore: OK"
}

step_verify_restore() {
  target_env
  hash_key
  psql_dst -F $'\t' -v mode=dump -f "$HERE/count_rows.sql" > "$RES/counts.tsv"
  psql_dst -F $'\t' -f "$HERE/hash_rows.sql" > "$RES/hashes.tsv"
  psql_dst -F $'\t' -f "$HERE/fingerprint.sql" > "$RES/fingerprint.tsv"
  local fail=0
  "${CHECKPY[@]}" restored "$SRC/counts_dump.tsv" "$RES/counts.tsv" '*' || fail=1
  "${CHECKPY[@]}" hashes "$SRC/hashes_before.tsv" "$SRC/hashes_after.tsv" "$RES/hashes.tsv" || fail=1
  echo "Restore target Postgres: $(psql_dst -c 'show server_version')"
  if ! "${CHECKPY[@]}" fingerprint "$SRC/fingerprint.tsv" "$RES/fingerprint.tsv"; then
    fail=1
    # Explain constraint mismatches: both definitions (schema text only, public in the migrations).
    psql_dst -F $'\t' -f "$HERE/constraint_defs.sql" > "$RES/constraint_defs.tsv"
    "${CHECKPY[@]}" explain-constraints "$SRC/constraint_defs.tsv" "$RES/constraint_defs.tsv"
  fi
  local behind; behind="$(psql_dst -f "$HERE/check_sequences.sql")"
  if [ -n "$behind" ]; then echo "Id counters: FAILED"; echo "$behind" | sed 's/^/  /'; fail=1; else echo "Id counters: OK"; fi
  # Files are restored only after the database checks, so uploading cannot affect what was compared.
  python3 "$HERE/storage_backup.py" verify "$CHECK/storage" || fail=1
  SUPABASE_URL="$API_URL" SUPABASE_SERVICE_KEY="$SERVICE_ROLE_KEY" python3 "$HERE/storage_backup.py" restore "$CHECK/storage" || fail=1
  SUPABASE_URL="$API_URL" python3 "$HERE/storage_backup.py" check-public "$CHECK/storage" || fail=1
  python3 "$HERE/smoke_test.py" || fail=1
  return "$fail"
}

step_stop_target() {
  [ -d "$TARGET_DIR/supabase" ] && supabase stop --no-backup --workdir "$TARGET_DIR" > /dev/null 2>&1 || true
}

step_cleanup() {
  rm -rf "$PLAIN" "$CHECK" "$SRC" "$RES" "$WORK/gnupg" "$TARGET_DIR"
}

case "${1:-}" in
  capture) step_capture "${2:?before or after}" ;;
  dump) step_dump ;;
  check-dump) step_check_dump ;;
  encrypt) step_encrypt ;;
  verify-encrypted) step_verify_encrypted ;;
  init-local) step_init_local "${2:?folder}" ;;
  start-target) step_start_target ;;
  restore) step_restore ;;
  verify-restore) step_verify_restore ;;
  stop-target) step_stop_target ;;
  cleanup) step_cleanup ;;
  *) sed -n '2,30p' "$0"; exit 2 ;;
esac
