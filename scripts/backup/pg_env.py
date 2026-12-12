#!/usr/bin/env python3
"""Run a command with the libpq environment (PGHOST, PGPORT, PGUSER, PGPASSWORD, PGDATABASE,
PGSSLMODE) taken from a Postgres URL held in an environment variable.

    python3 pg_env.py DB_URL psql -X -f query.sql

The URL, and the password in it, is never put on a command line, so it does not appear in the
process list or in error messages that echo the command. Standard library only.
"""
import os
import sys
from urllib.parse import parse_qs, unquote, urlsplit


def libpq_env(url):
    u = urlsplit(url)
    if u.scheme not in ("postgres", "postgresql") or not u.hostname:
        raise SystemExit("pg_env: the variable does not hold a postgres:// URL")
    env = {
        "PGHOST": u.hostname,
        "PGPORT": str(u.port or 5432),
        "PGUSER": unquote(u.username or "postgres"),
        "PGDATABASE": unquote(u.path.lstrip("/") or "postgres"),
    }
    if u.password is not None:
        env["PGPASSWORD"] = unquote(u.password)
    q = parse_qs(u.query)
    if "sslmode" in q:
        env["PGSSLMODE"] = q["sslmode"][0]
    elif u.hostname not in ("localhost", "127.0.0.1", "::1"):
        env["PGSSLMODE"] = "require"
    return env


def main(argv):
    if len(argv) < 3:
        raise SystemExit(__doc__)
    var, cmd = argv[1], argv[2:]
    url = os.environ.get(var)
    if not url:
        raise SystemExit(f"pg_env: environment variable {var} is empty")
    env = dict(os.environ)
    for k in ("PGSERVICE", "PGSERVICEFILE", "PGPASSFILE"):
        env.pop(k, None)
    env.update(libpq_env(url))
    os.execvpe(cmd[0], cmd, env)


if __name__ == "__main__":
    main(sys.argv)
