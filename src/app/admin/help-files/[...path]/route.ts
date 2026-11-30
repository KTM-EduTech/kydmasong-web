import fs from "node:fs/promises";
import path from "node:path";
import { getAdmin } from "@/lib/auth";

/**
 * Serves the user guide's screenshots and downloads (PDF, EPUB) to signed-in administrators only.
 * Files come from docs/user-guide/dist (included in the server bundle via next.config.ts).
 */
const DIST = path.join(process.cwd(), "docs/user-guide/dist");
const TYPES: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".pdf": "application/pdf",
  ".epub": "application/epub+zip",
};
// Only plain file names under dist/ or dist/images/: no traversal, no hidden files.
const ALLOWED = /^(images\/)?[a-z0-9][a-z0-9-]*\.(jpg|png|svg|pdf|epub)$/;

export async function GET(request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  if (!(await getAdmin())) return new Response("Not found", { status: 404 });
  const rel = (await params).path.join("/");
  if (!ALLOWED.test(rel)) return new Response("Not found", { status: 404 });
  let body: Buffer;
  try {
    body = await fs.readFile(path.join(DIST, rel));
  } catch {
    return new Response("Not found", { status: 404 });
  }
  const ext = path.extname(rel);
  const headers: Record<string, string> = {
    "Content-Type": TYPES[ext],
    "Cache-Control": "private, max-age=3600",
    "X-Content-Type-Options": "nosniff",
  };
  if (ext === ".svg") headers["Content-Security-Policy"] = "default-src 'none'; style-src 'unsafe-inline'";
  if (new URL(request.url).searchParams.has("download") || ext === ".epub") {
    headers["Content-Disposition"] = `attachment; filename="${path.basename(rel)}"`;
  }
  return new Response(new Uint8Array(body), { headers });
}
