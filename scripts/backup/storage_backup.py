#!/usr/bin/env python3
"""Backup and restore of Supabase Storage files (the uploaded files themselves, not just their
database records). Standard library only.

  download OBJECTS_TSV BUCKETS_TSV OUT_DIR
      OBJECTS_TSV: bucket<TAB>name<TAB>size<TAB>mimetype<TAB>etag, from storage_list.sql (read-only)
      BUCKETS_TSV: id<TAB>public<TAB>file_size_limit<TAB>allowed_mime_types(JSON), from storage_list.sql
      Downloads every object into OUT_DIR/objects/<bucket>/<name> and writes OUT_DIR/manifest.json.
      Public buckets are read through their public URL; private buckets need SUPABASE_SERVICE_KEY.
      Fails unless every object downloads, its size matches the database record and, where Storage
      recorded a plain MD5 ETag, the MD5 matches too.
  verify DIR            Re-check every file in DIR against DIR/manifest.json (SHA-256 and size).
  restore DIR           Create missing buckets with the same settings; then check that EVERY bucket
                        (existing or created) has the backed-up public/private status, file-size
                        limit and allowed file types, and stop before uploading if any differs.
                        Upload every object (upsert), download each one again and compare its
                        SHA-256 with the manifest.
                        Needs SUPABASE_URL and SUPABASE_SERVICE_KEY of the TARGET project.
  check-public DIR      Anonymous download of every object in public buckets; SHA-256 must match.

Environment: SUPABASE_URL (https://<ref>.supabase.co or the local API URL), SUPABASE_SERVICE_KEY
(only where stated). Keys are sent in headers only and never printed. Output names files by count
only, never by content.
"""
import hashlib
import json
import os
import posixpath
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

TIMEOUT = 60


def env(name, required=True):
    v = os.environ.get(name, "")
    if required and not v:
        raise SystemExit(f"storage_backup: {name} is not set")
    return v.rstrip("/") if name == "SUPABASE_URL" else v


def safe_name(name):
    """Object names come from the database; refuse anything that could escape the backup folder."""
    parts = name.split("/")
    if not name or name.startswith("/") or any(p in ("", ".", "..") for p in parts) or "\\" in name or "\x00" in name:
        raise SystemExit("storage_backup: refusing an unsafe object name")
    return posixpath.join(*parts)


def obj_url(base, bucket, name, public):
    path = urllib.parse.quote(f"{bucket}/{name}", safe="/")
    return f"{base}/storage/v1/object/{'public/' if public else ''}{path}"


def request(url, method="GET", data=None, headers=None, retries=3):
    for attempt in range(retries):
        req = urllib.request.Request(url, data=data, method=method, headers=headers or {})
        try:
            with urllib.request.urlopen(req, timeout=TIMEOUT) as r:
                return r.status, r.read()
        except urllib.error.HTTPError as e:
            if e.code < 500 or attempt == retries - 1:
                return e.code, e.read()
        except (urllib.error.URLError, TimeoutError):
            if attempt == retries - 1:
                raise
        time.sleep(2 * (attempt + 1))


def auth_headers(key):
    return {"apikey": key, "Authorization": f"Bearer {key}"}


def read_tsv(path, cols):
    rows = []
    with open(path, encoding="utf-8") as f:
        for line in f:
            line = line.rstrip("\n")
            if line:
                parts = line.split("\t")
                if len(parts) != cols:
                    raise SystemExit(f"storage_backup: malformed line in {os.path.basename(path)}")
                rows.append(parts)
    return rows


def digest(data):
    return hashlib.sha256(data).hexdigest(), hashlib.md5(data).hexdigest()


def cmd_download(objects_tsv, buckets_tsv, out_dir):
    base = env("SUPABASE_URL")
    service = env("SUPABASE_SERVICE_KEY", required=False)
    buckets = {}
    for bid, public, limit, mimes in read_tsv(buckets_tsv, 4):
        buckets[bid] = {"id": bid, "public": public == "t", "file_size_limit": int(limit) if limit else None,
                        "allowed_mime_types": json.loads(mimes) if mimes else None}
    objects, problems = [], []
    for bucket, name, size, mimetype, etag in read_tsv(objects_tsv, 5):
        rel = safe_name(name)
        if bucket not in buckets:
            problems.append("object in an unknown bucket")
            continue
        public = buckets[bucket]["public"]
        if not public and not service:
            raise SystemExit("storage_backup: a private bucket needs SUPABASE_SERVICE_KEY")
        status, body = request(obj_url(base, bucket, name, public), headers={} if public else auth_headers(service))
        if status != 200:
            problems.append(f"download failed (HTTP {status})")
            continue
        sha, md5 = digest(body)
        if size and int(size) != len(body):
            problems.append("size differs from the database record")
        clean_etag = etag.strip('"')
        if len(clean_etag) == 32 and all(c in "0123456789abcdef" for c in clean_etag.lower()) and clean_etag.lower() != md5:
            problems.append("MD5 differs from the ETag recorded by Storage")
        path = os.path.join(out_dir, "objects", bucket, rel)
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "wb") as f:
            f.write(body)
        objects.append({"bucket": bucket, "name": name, "size": len(body), "mimetype": mimetype or None,
                        "etag": clean_etag or None, "sha256": sha})
    manifest = {"buckets": sorted(buckets.values(), key=lambda b: b["id"]),
                "objects": sorted(objects, key=lambda o: (o["bucket"], o["name"]))}
    with open(os.path.join(out_dir, "manifest.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=1, sort_keys=True)
    expected = len(read_tsv(objects_tsv, 5))
    if problems or len(objects) != expected:
        print(f"Storage download: FAILED ({len(objects)} of {expected} files)")
        for p in sorted(set(problems)):
            print(f"  {p}")
        return 1
    print(f"Storage download: OK ({len(objects)} files in {len(buckets)} buckets; sizes and checksums verified)")
    return 0


def load_manifest(d):
    with open(os.path.join(d, "manifest.json"), encoding="utf-8") as f:
        return json.load(f)


def cmd_verify(d):
    m = load_manifest(d)
    bad = 0
    for o in m["objects"]:
        path = os.path.join(d, "objects", o["bucket"], safe_name(o["name"]))
        try:
            with open(path, "rb") as f:
                data = f.read()
        except OSError:
            bad += 1
            continue
        if len(data) != o["size"] or digest(data)[0] != o["sha256"]:
            bad += 1
    print(f"Storage files vs manifest: {'OK' if not bad else 'FAILED'} ({len(m['objects']) - bad} of {len(m['objects'])} match)")
    return 1 if bad else 0


def bucket_settings(b):
    """The settings that decide who can read a bucket and what it accepts, in a comparable form.
    No limit is stored as NULL or 0 (file size) and NULL or [] (file types); Storage treats both alike."""
    mimes = b.get("allowed_mime_types") or None
    return {"public": bool(b.get("public")),
            "file_size_limit": int(b["file_size_limit"]) if b.get("file_size_limit") else None,
            "allowed_mime_types": sorted(mimes) if mimes else None}


def bucket_differences(expected, actual):
    """Names of the settings that differ (never their values)."""
    e, a = bucket_settings(expected), bucket_settings(actual)
    return [k for k in ("public", "file_size_limit", "allowed_mime_types") if e[k] != a[k]]


def list_buckets(base, h):
    status, body = request(f"{base}/storage/v1/bucket", headers=h)
    if status != 200:
        raise SystemExit(f"storage_backup: cannot list buckets on the target (HTTP {status})")
    return {b["id"]: b for b in json.loads(body)}


def cmd_restore(d):
    base, service = env("SUPABASE_URL"), env("SUPABASE_SERVICE_KEY")
    m = load_manifest(d)
    h = auth_headers(service)
    existing = list_buckets(base, h)
    created = 0
    for b in m["buckets"]:
        if b["id"] in existing:
            continue
        payload = {"id": b["id"], "name": b["id"], "public": b["public"]}
        if b["file_size_limit"]:
            payload["file_size_limit"] = b["file_size_limit"]
        if b["allowed_mime_types"]:
            payload["allowed_mime_types"] = b["allowed_mime_types"]
        status, _ = request(f"{base}/storage/v1/bucket", "POST", json.dumps(payload).encode(),
                            {**h, "Content-Type": "application/json"})
        if status not in (200, 201):
            raise SystemExit(f"storage_backup: cannot create a bucket on the target (HTTP {status})")
        created += 1
    # Every bucket, existing or just created, must now have exactly the backed-up settings. A bucket
    # that already existed with other settings (for example public instead of private) is NOT
    # changed silently: the restore stops before uploading anything, and the difference is reported.
    target = list_buckets(base, h)
    problems = []
    for b in m["buckets"]:
        if b["id"] not in target:
            problems.append(f"bucket {b['id']}: missing on the target")
        else:
            problems += [f"bucket {b['id']}: {k} differs from the backup" for k in bucket_differences(b, target[b["id"]])]
    if problems:
        print("Storage bucket settings: FAILED (target differs from the backup; no files uploaded)")
        for p in problems:
            print(f"  MISMATCH {p}")
        print("  Fix the bucket settings on the target (or restore into an empty project) and run the restore again.")
        return 1
    print(f"Storage bucket settings: OK ({len(m['buckets'])} buckets: public/private, file-size limit and "
          f"allowed file types match the backup; {created} created)")
    bad = 0
    for o in m["objects"]:
        with open(os.path.join(d, "objects", o["bucket"], safe_name(o["name"])), "rb") as f:
            data = f.read()
        status, _ = request(obj_url(base, o["bucket"], o["name"], False), "POST", data,
                            {**h, "Content-Type": o["mimetype"] or "application/octet-stream", "x-upsert": "true"})
        if status not in (200, 201):
            bad += 1
            continue
        status, back = request(obj_url(base, o["bucket"], o["name"], False), headers=h)
        if status != 200 or digest(back)[0] != o["sha256"]:
            bad += 1
    print(f"Storage restore: {'OK' if not bad else 'FAILED'} ({len(m['objects']) - bad} of {len(m['objects'])} files uploaded and read back identical)")
    return 1 if bad else 0


def cmd_check_public(d):
    base = env("SUPABASE_URL")
    m = load_manifest(d)
    public = {b["id"] for b in m["buckets"] if b["public"]}
    checked = bad = 0
    for o in m["objects"]:
        if o["bucket"] not in public:
            continue
        checked += 1
        status, body = request(obj_url(base, o["bucket"], o["name"], True))
        if status != 200 or digest(body)[0] != o["sha256"]:
            bad += 1
    print(f"Public media served after restore: {'OK' if not bad else 'FAILED'} ({checked - bad} of {checked} files identical)")
    return 1 if bad else 0


def main(argv):
    if len(argv) < 2:
        raise SystemExit(__doc__)
    cmd, args = argv[1], argv[2:]
    if cmd == "download" and len(args) == 3:
        return cmd_download(*args)
    if cmd == "verify" and len(args) == 1:
        return cmd_verify(*args)
    if cmd == "restore" and len(args) == 1:
        return cmd_restore(*args)
    if cmd == "check-public" and len(args) == 1:
        return cmd_check_public(*args)
    raise SystemExit(__doc__)


if __name__ == "__main__":
    sys.exit(main(sys.argv))
