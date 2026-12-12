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


class Hashes(unittest.TestCase):
    def run_check(self, before, after, restored):
        return quiet(bc.cmd_hashes, write(before), write(after), write(restored))

    def test_matching_content_passes(self):
        self.assertEqual(self.run_check("public.pages\taaa\n", "public.pages\taaa\n", "public.pages\taaa\n")[0], 0)

    def test_content_written_during_dump_passes(self):
        self.assertEqual(self.run_check("public.log\taaa\n", "public.log\tbbb\n", "public.log\tbbb\n")[0], 0)

    def test_changed_content_fails_without_printing_hashes(self):
        code, out = self.run_check("public.pages\taaa\n", "public.pages\taaa\n", "public.pages\tccc\n")
        self.assertEqual(code, 1)
        self.assertIn("MISMATCH public.pages", out)
        self.assertNotIn("ccc", out)

    def test_missing_table_fails(self):
        self.assertEqual(self.run_check("auth.users\taaa\n", "auth.users\taaa\n", "")[0], 1)


class ExplainConstraints(unittest.TestCase):
    SRC = ("public.t.a_check\tCHECK ((x > 0))\n"
           "public.t.b_shape\tCHECK ( CASE WHEN (jsonb_typeof(s) = 'array'::text) THEN true ELSE false END)\n")

    def test_prints_only_differing_constraints_with_both_definitions(self):
        dst = self.SRC.replace("THEN true", "THEN (true)") + "public.t.c_new\tCHECK ((y < 1))\n"
        code, out = quiet(bc.cmd_explain_constraints, write(self.SRC), write(dst))
        self.assertEqual(code, 0)
        self.assertNotIn("a_check", out)
        self.assertIn("constraint public.t.b_shape", out)
        self.assertIn("source:   CHECK ( CASE WHEN", out)
        self.assertIn("restored: CHECK ( CASE WHEN (jsonb_typeof(s) = 'array'::text) THEN (true)", out)
        self.assertIn("constraint public.t.c_new", out)
        self.assertIn("source:   (missing)", out)

    def test_identical_definitions_print_nothing(self):
        code, out = quiet(bc.cmd_explain_constraints, write(self.SRC), write(self.SRC))
        self.assertEqual((code, out), (0, ""))


class Fingerprint(unittest.TestCase):
    SRC = ("policy\tstorage.objects.media_insert\tm1\ntrigger\tauth.users.on_auth_user_created\tt1\n"
           "extension\tpgcrypto\tinstalled\nmigration\t20261122132036\tschema\n")

    def run_check(self, src, dst):
        return quiet(bc.cmd_fingerprint, write(src), write(dst))

    def test_identical_structure_passes(self):
        self.assertEqual(self.run_check(self.SRC, self.SRC)[0], 0)

    def test_extra_extensions_in_restore_are_fine(self):
        self.assertEqual(self.run_check(self.SRC, self.SRC + "extension\tpg_graphql\tinstalled\n")[0], 0)

    def test_missing_extension_fails(self):
        dst = self.SRC.replace("extension\tpgcrypto\tinstalled\n", "")
        code, out = self.run_check(self.SRC, dst)
        self.assertEqual(code, 1)
        self.assertIn("extension pgcrypto", out)

    def test_missing_storage_policy_fails(self):
        code, out = self.run_check(self.SRC, self.SRC.replace("policy\tstorage.objects.media_insert\tm1\n", ""))
        self.assertEqual(code, 1)
        self.assertIn("policy storage.objects.media_insert: missing", out)

    def test_missing_trigger_on_managed_table_fails(self):
        self.assertEqual(self.run_check(self.SRC, self.SRC.replace("trigger\tauth.users.on_auth_user_created\tt1\n", ""))[0], 1)

    def test_changed_function_or_policy_fails(self):
        self.assertEqual(self.run_check(self.SRC, self.SRC.replace("\tm1\n", "\tm2\n"))[0], 1)

    def test_missing_migration_history_fails(self):
        self.assertEqual(self.run_check(self.SRC, self.SRC.replace("migration\t20261122132036\tschema\n", ""))[0], 1)

    def test_unexpected_extra_policy_fails(self):
        self.assertEqual(self.run_check(self.SRC, self.SRC + "policy\tpublic.pages.extra\tm9\n")[0], 1)


class AccountColumnHashes(unittest.TestCase):
    """hash_rows.sql emits one hash per column of the account tables ("auth.users.encrypted_password")."""
    SRC = "public.pages\th1\nauth.users.encrypted_password\tp1\nauth.mfa_factors.secret\ts1\n"

    def run_check(self, restored):
        return quiet(bc.cmd_hashes, write(self.SRC), write(self.SRC), write(restored))

    def test_identical_columns_pass_and_count_is_reported(self):
        code, out = self.run_check(self.SRC)
        self.assertEqual(code, 0)
        self.assertIn("1 tables, 2 account columns", out)

    def test_changed_password_hash_names_the_column_only(self):
        code, out = self.run_check(self.SRC.replace("p1", "p2"))
        self.assertEqual(code, 1)
        self.assertIn("MISMATCH auth.users.encrypted_password", out)
        self.assertNotIn("p1", out)
        self.assertNotIn("p2", out)

    def test_column_missing_after_restore_fails(self):
        code, out = self.run_check("public.pages\th1\nauth.users.encrypted_password\tp1\n")
        self.assertEqual(code, 1)
        self.assertIn("auth.mfa_factors.secret: missing after restore", out)

    def test_extra_column_of_a_newer_auth_version_is_ignored(self):
        code, _ = self.run_check(self.SRC + "auth.users.some_new_column\tx\n")
        self.assertEqual(code, 0)


class BucketSettings(unittest.TestCase):
    def setUp(self):
        import storage_backup
        self.sb = storage_backup
        self.backed_up = {"id": "media", "public": True, "file_size_limit": 5242880,
                          "allowed_mime_types": ["image/png", "image/jpeg"]}

    def test_same_settings_in_another_order_or_form_match(self):
        target = {"id": "media", "public": True, "file_size_limit": "5242880",
                  "allowed_mime_types": ["image/jpeg", "image/png"]}
        self.assertEqual(self.sb.bucket_differences(self.backed_up, target), [])

    def test_no_limit_written_either_way_matches(self):
        a = {"public": False, "file_size_limit": None, "allowed_mime_types": None}
        b = {"public": False, "file_size_limit": 0, "allowed_mime_types": []}
        self.assertEqual(self.sb.bucket_differences(a, b), [])

    def test_each_difference_is_named(self):
        target = {"id": "media", "public": False, "file_size_limit": 1, "allowed_mime_types": ["text/html"]}
        self.assertEqual(self.sb.bucket_differences(self.backed_up, target),
                         ["public", "file_size_limit", "allowed_mime_types"])

    def test_limit_removed_on_the_target_is_a_difference(self):
        target = dict(self.backed_up, file_size_limit=None, allowed_mime_types=None)
        self.assertEqual(self.sb.bucket_differences(self.backed_up, target), ["file_size_limit", "allowed_mime_types"])


class SessionTableLists(unittest.TestCase):
    """The tables that are not backed up (backup.sh), not counted (count_rows.sql), emptied on
    restore (invalidate_sessions.sql) and checked empty (smoke_test.py) must be the same list."""
    def test_lists_agree(self):
        import re
        here = os.path.dirname(os.path.abspath(__file__))
        read = lambda n: open(os.path.join(here, n), encoding="utf-8").read()
        sh = set(re.findall(r"auth\.(\w+)", re.search(r"SESSION_TABLES=\(([^)]*)\)", read("backup.sh")).group(1)))
        count = re.search(r"c\.relname in \(([^)]*)\)\s*then 'sign-in session", read("count_rows.sql")).group(1)
        inv = re.search(r"array\[([^\]]*)\]", read("invalidate_sessions.sql")).group(1)
        import smoke_test
        self.assertEqual(len(sh), 9)
        self.assertEqual(sh, set(re.findall(r"'(\w+)'", count)))
        self.assertEqual(sh, set(re.findall(r"'(\w+)'", inv)))
        self.assertEqual(sh, set(smoke_test.SESSION_TABLES))
        # the single-use token columns cleared on restore, left out of the hashes, and checked empty
        cols = set(smoke_test.TOKEN_COLUMNS)
        self.assertEqual(len(cols), 6)
        hashed = re.search(r"a\.attname in \(([^)]*)\)", read("hash_rows.sql")).group(1)
        self.assertEqual(cols, set(re.findall(r"'(\w+)'", hashed)))
        self.assertEqual(cols, set(re.findall(r"^    (\w+) = case", read("invalidate_sessions.sql"), re.M)))


class CommandLine(unittest.TestCase):
    def test_exit_code_is_1_on_failure(self):
        script = os.path.join(os.path.dirname(__file__), "backup_check.py")
        r = subprocess.run([sys.executable, script, "completeness", write("t.a\t1\n"), write("t.a\t1\n"), write("t.a\t0\n")],
                           capture_output=True, text=True)
        self.assertEqual(r.returncode, 1)


if __name__ == "__main__":
    unittest.main()
