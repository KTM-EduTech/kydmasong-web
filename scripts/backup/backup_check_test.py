"""Tests for backup_check.py. Run: python3 scripts/backup/backup_check_test.py"""
import contextlib
import io
import os
import subprocess
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(__file__))
import backup_check as bc  # noqa: E402

DATA_SQL = '''-- dump header
SET statement_timeout = 0;
SELECT pg_catalog.set_config('search_path', '', false);
SET session_replication_role = replica;

COPY "auth"."users" ("id", "email") FROM stdin;
1\ta@example.test
2\tb@example.test
\\.

COPY "public"."pages" ("id", "title") FROM stdin;
1\tHome
2\tA "quoted" \\\\ title with \\\\. and a fake line:\\nCOPY "public"."x" FROM stdin;
\\.

COPY "public"."tags" ("id") FROM stdin;
\\.

COPY "private"."notes" ("id") FROM stdin;
1
\\.

SELECT pg_catalog.setval('"auth"."refresh_tokens_id_seq"', 5, true);
SELECT pg_catalog.setval('"public"."activity_log_id_seq"', 97, true);
RESET ALL;
'''


def write(text):
    f = tempfile.NamedTemporaryFile("w", delete=False, suffix=".tsv", encoding="utf-8")
    f.write(text)
    f.close()
    return f.name


def quiet(fn, *args):
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        code = fn(*args)
    return code, buf.getvalue()


class CopyParsing(unittest.TestCase):
    def setUp(self):
        self.data = write(DATA_SQL)

    def test_counts_rows_per_table_including_empty_tables(self):
        self.assertEqual(bc.copy_counts(self.data),
                         {"auth.users": 2, "public.pages": 2, "public.tags": 0, "private.notes": 1})

    def test_filter_keeps_only_chosen_schemas_and_their_sequences(self):
        _, out = quiet(bc.cmd_filter, self.data, "public,private")
        self.assertNotIn('"auth"."users"', out)
        self.assertNotIn("refresh_tokens_id_seq", out)
        self.assertIn("activity_log_id_seq", out)            # the bug fixed on 4 Dec
        self.assertIn("SET session_replication_role = replica;", out)
        self.assertIn('COPY "public"."pages"', out)
        self.assertIn('COPY "private"."notes"', out)
        filtered = write(out)
        self.assertEqual(bc.copy_counts(filtered), {"public.pages": 2, "public.tags": 0, "private.notes": 1})

    def test_unterminated_copy_block_is_an_error(self):
        broken = write('COPY "public"."pages" ("id") FROM stdin;\n1\n')
        with self.assertRaises(SystemExit):
            bc.copy_counts(broken)


class Completeness(unittest.TestCase):
    def run_check(self, before, after, dump):
        return quiet(bc.cmd_completeness, write(before), write(after), write(dump))

    def test_identical_counts_pass(self):
        code, out = self.run_check("public.pages\t2\n", "public.pages\t2\n", "public.pages\t2\n")
        self.assertEqual(code, 0)
        self.assertNotIn("\t2", out)                          # no row counts in the (public) log

    def test_row_added_during_dump_passes(self):
        code, _ = self.run_check("public.log\t5\n", "public.log\t6\n", "public.log\t6\n")
        self.assertEqual(code, 0)

    def test_dump_matching_neither_count_fails(self):
        code, out = self.run_check("public.log\t5\n", "public.log\t6\n", "public.log\t4\n")
        self.assertEqual(code, 1)
        self.assertIn("MISMATCH public.log", out)

    def test_missing_table_with_rows_fails(self):
        code, out = self.run_check("auth.users\t2\n", "auth.users\t2\n", "")
        self.assertEqual(code, 1)
        self.assertIn("auth.users: missing", out)

    def test_missing_empty_table_passes(self):
        code, _ = self.run_check("public.tags\t0\n", "public.tags\t0\n", "")
        self.assertEqual(code, 0)


class Restored(unittest.TestCase):
    def run_check(self, dump, restored):
        return quiet(bc.cmd_restored, write(dump), write(restored), "public,private")

    def test_equal_counts_pass_and_other_schemas_are_ignored(self):
        code, _ = self.run_check("public.pages\t2\nauth.users\t9\n", "public.pages\t2\n")
        self.assertEqual(code, 0)

    def test_fewer_rows_after_restore_fails(self):
        code, out = self.run_check("public.pages\t2\n", "public.pages\t1\n")
        self.assertEqual(code, 1)
        self.assertIn("MISMATCH public.pages", out)

    def test_table_missing_after_restore_fails(self):
        code, _ = self.run_check("public.pages\t2\nprivate.notes\t1\n", "public.pages\t2\n")
        self.assertEqual(code, 1)

    def test_unexpected_rows_after_restore_fail(self):
        code, _ = self.run_check("public.pages\t2\n", "public.pages\t2\npublic.extra\t3\n")
        self.assertEqual(code, 1)


class CommandLine(unittest.TestCase):
    def test_exit_code_is_1_on_failure(self):
        script = os.path.join(os.path.dirname(__file__), "backup_check.py")
        r = subprocess.run([sys.executable, script, "completeness", write("t.a\t1\n"), write("t.a\t1\n"), write("t.a\t0\n")],
                           capture_output=True, text=True)
        self.assertEqual(r.returncode, 1)


if __name__ == "__main__":
    unittest.main()
