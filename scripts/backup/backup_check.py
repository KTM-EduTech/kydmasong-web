#!/usr/bin/env python3
"""Checks used by the weekly backup job (.github/workflows/backup.yml). Standard library only.

  copy-counts DATA_SQL              Rows per table in a `supabase db dump --data-only --use-copy` file.
  filter DATA_SQL SCHEMAS > OUT     Keep only the data of the given schemas (comma-separated), for the
                                    restore test into an empty database.
  completeness BEFORE AFTER DUMP    Every table counted in the live database must be in the dump with the
                                    same number of rows (as counted just before or just after the dump).
  restored DUMP RESTORED SCHEMAS    Every table of the given schemas ("*" = all) must have the same number
                                    of rows in the restored database as in the dump.
  hashes BEFORE AFTER RESTORED      Every restored content hash (hash_rows.sql: one per site table, one
                                    per column of the account tables) must equal the live one just
                                    before or just after the dump. Keys only the restore has are ignored.
  fingerprint SOURCE RESTORED       Structure (fingerprint.sql) must match: RLS, columns, constraints,
                                    indexes, functions, triggers, policies, grants, sequences, migration
                                    history; extensions of the source must all be installed.
  explain-constraints SOURCE RESTORED
                                    Print both definitions of every constraint whose definition differs
                                    (constraint_defs.sql). Schema text only, never data. Always exit 0.

Count files are "schema.table<TAB>rows" lines. The repository is public and so are workflow logs, so
these checks print table names and OK/MISMATCH only, never row counts or data. Exit code 1 = check failed.
"""
import re
import sys

COPY_RE = re.compile(r'^COPY\s+"?([^"\s.]+)"?\."?([^"\s(]+)"?\s.*FROM\s+stdin;\s*$')
SCHEMA_REF_RE = re.compile(r'"?([A-Za-z_][A-Za-z0-9_]*)"?\."?[A-Za-z_]')


def read_counts(path):
    counts = {}
    with open(path, encoding="utf-8") as f:
        for line in f:
            line = line.rstrip("\n")
            if not line:
                continue
            name, _, n = line.partition("\t")
            if not n.isdigit():
                raise SystemExit(f"Malformed count line in {path}")
            counts[name] = int(n)
    return counts


def copy_blocks(path):
    """Yield ('copy', table, header, rows) for COPY blocks and ('line', None, line, None) otherwise."""
    with open(path, encoding="utf-8") as f:
        lines = iter(f)
        for line in lines:
            m = COPY_RE.match(line.rstrip("\n"))
            if not m:
                yield "line", None, line, None
                continue
            table = f"{m.group(1)}.{m.group(2)}"
            rows = []
            for row in lines:
                if row.rstrip("\n") == "\\.":
                    break
                rows.append(row)
            else:
                raise SystemExit(f"Unterminated COPY block for {table}")
            yield "copy", table, line, rows


def copy_counts(path):
    counts = {}
    for kind, table, _, rows in copy_blocks(path):
        if kind == "copy":
            counts[table] = counts.get(table, 0) + len(rows)
    return counts


def cmd_copy_counts(path):
    for table, n in sorted(copy_counts(path).items()):
        print(f"{table}\t{n}")


def cmd_filter(path, schemas):
    keep = set(schemas.split(","))
    out = sys.stdout
    for kind, table, text, rows in copy_blocks(path):
        if kind == "copy":
            if table.split(".", 1)[0] in keep:
                out.write(text)
                out.writelines(rows)
                out.write("\\.\n")
            continue
        stripped = text.strip()
        # Schemas the statement refers to, ignoring Postgres's own pg_catalog functions; for
        # `SELECT pg_catalog.setval('"public"."activity_log_id_seq"', ...)` this gives {"public"}.
        refs = {s for s in SCHEMA_REF_RE.findall(stripped) if s != "pg_catalog"}
        # Settings and comments are always kept; any other statement only if it names a kept schema
        # (for example setval() for a sequence in public, so new rows do not reuse existing ids).
        if (not stripped or stripped.startswith("--") or re.match(r"(?i)^(SET|RESET)\b", stripped)
                or "set_config(" in stripped or (refs and refs <= keep)):
            out.write(text)


def report(title, problems, checked, noun="tables"):
    if problems:
        print(f"{title}: FAILED")
        for p in problems:
            print(f"  MISMATCH {p}")
        return 1
    print(f"{title}: OK ({checked} {noun})")
    return 0


def cmd_completeness(before_path, after_path, dump_path):
    before, after, dump = read_counts(before_path), read_counts(after_path), read_counts(dump_path)
    problems = []
    for table in sorted(set(before) | set(after)):
        b, a = before.get(table), after.get(table)
        d = dump.get(table)
        if d is None:
            if b or a:
                problems.append(f"{table}: missing from the dump")
        elif d not in (b, a):
            problems.append(f"{table}: row count in the dump differs from the database")
    return report("Completeness (dump vs live database)", problems, len(set(before) | set(after)))


def read_pairs(path):
    """'key<TAB>value' lines (hash files)."""
    pairs = {}
    with open(path, encoding="utf-8") as f:
        for line in f:
            line = line.rstrip("\n")
            if line:
                k, _, v = line.partition("\t")
                pairs[k] = v
    return pairs


def cmd_hashes(before_path, after_path, restored_path):
    """Every restored hash must equal the live one just before or just after the dump."""
    before, after, restored = read_pairs(before_path), read_pairs(after_path), read_pairs(restored_path)
    problems = []
    for table in sorted(set(before) | set(after)):
        r = restored.get(table)
        if r is None:
            problems.append(f"{table}: missing after restore")
        elif r not in (before.get(table), after.get(table)):
            problems.append(f"{table}: restored content differs from the live database")
    keys = set(before) | set(after)
    columns = sum(1 for k in keys if k.count(".") == 2)
    return report("Content check (restored data vs live database)", problems, len(keys),
                  f"items: {len(keys) - columns} tables, {columns} account columns")


def read_fingerprint(path):
    fp = {}
    with open(path, encoding="utf-8") as f:
        for line in f:
            line = line.rstrip("\n")
            if line:
                kind, key, value = (line.split("\t") + ["", ""])[:3]
                fp[(kind, key)] = value
    return fp


def cmd_fingerprint(source_path, restored_path):
    """Structure must match exactly; extensions: the restore must have at least the source's."""
    src, dst = read_fingerprint(source_path), read_fingerprint(restored_path)
    problems = []
    for key in sorted(set(src) | set(dst)):
        kind, name = key
        if kind == "extension":
            if key in src and key not in dst:
                problems.append(f"extension {name}: not installed after restore")
            continue
        if key not in dst:
            problems.append(f"{kind} {name}: missing after restore")
        elif key not in src:
            problems.append(f"{kind} {name}: present after restore but not in the source")
        elif src[key] != dst[key]:
            problems.append(f"{kind} {name}: differs after restore")
    kinds = sorted({k for k, _ in src})
    return report(f"Structure check ({', '.join(kinds)})", problems, len(src), "items")


def cmd_explain_constraints(source_path, restored_path):
    """Diagnostics only: show how each differing constraint reads on each side."""
    src, dst = read_pairs(source_path), read_pairs(restored_path)
    for name in sorted(set(src) | set(dst)):
        a, b = src.get(name), dst.get(name)
        if a == b:
            continue
        print(f"  constraint {name}")
        print(f"    source:   {a if a is not None else '(missing)'}")
        print(f"    restored: {b if b is not None else '(missing)'}")
    return 0


def cmd_restored(dump_path, restored_path, schemas):
    keep = set(schemas.split(","))
    match = (lambda t: True) if schemas == "*" else (lambda t: t.split(".", 1)[0] in keep)
    dump = {t: n for t, n in read_counts(dump_path).items() if match(t)}
    restored = {t: n for t, n in read_counts(restored_path).items() if match(t)}
    problems = []
    for table in sorted(set(dump) | set(restored)):
        if table not in restored:
            problems.append(f"{table}: missing after restore")
        elif table not in dump:
            if restored[table]:
                problems.append(f"{table}: has rows after restore but none in the dump")
        elif dump[table] != restored[table]:
            problems.append(f"{table}: row count after restore differs from the dump")
    return report("Restore test (restored database vs dump)", problems, len(set(dump) | set(restored)))


def main(argv):
    if len(argv) < 2:
        raise SystemExit(__doc__)
    cmd, args = argv[1], argv[2:]
    if cmd == "copy-counts" and len(args) == 1:
        cmd_copy_counts(*args)
        return 0
    if cmd == "filter" and len(args) == 2:
        cmd_filter(*args)
        return 0
    if cmd == "completeness" and len(args) == 3:
        return cmd_completeness(*args)
    if cmd == "restored" and len(args) == 3:
        return cmd_restored(*args)
    if cmd == "hashes" and len(args) == 3:
        return cmd_hashes(*args)
    if cmd == "fingerprint" and len(args) == 2:
        return cmd_fingerprint(*args)
    if cmd == "explain-constraints" and len(args) == 2:
        return cmd_explain_constraints(*args)
    raise SystemExit(__doc__)


if __name__ == "__main__":
    sys.exit(main(sys.argv))
