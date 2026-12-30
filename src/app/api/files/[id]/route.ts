import { canViewNote, noteForUpload, verifyFileSig } from "@/lib/audience";
import { sqlAs } from "@/lib/db";
import { parseByteRange } from "@/lib/range";
import { getSessionUser } from "@/lib/session";
import { getLocalObject } from "@/lib/storage";

async function authorize(request: Request, id: string) {
  const lost = await sqlAs<{ author_id: string; photo_id: string | null; photo_original_id: string | null }>(
    { id: "system", role: "admin" },
    "select author_id, photo_id, photo_original_id from lost_found_items where photo_id = $1 or photo_original_id = $1",
    [id],
  );
  if (lost[0]) {
    const user = await getSessionUser();
    if (!user) return { ok: false as const, status: 403 };
    if (lost[0].photo_original_id === id && user.id !== lost[0].author_id && user.role !== "admin") {
      return { ok: false as const, status: 403 };
    }
    return { ok: true as const };
  }
  const note = await noteForUpload(id);
  if (!note) return { ok: true as const };
  const user = await getSessionUser();
  const url = new URL(request.url);
  const exp = Number(url.searchParams.get("exp") || 0);
  const uid = url.searchParams.get("uid") || "";
  const sig = url.searchParams.get("sig") || "";
  if (note.visibility === "everyone" && !note.deleted_at && !note.hidden) {
    return { ok: true as const };
  }
  if (!(await canViewNote(user, note))) return { ok: false as const, status: 403 };
  if (!user || uid !== user.id || !(await verifyFileSig(id, uid, exp, sig))) {
    return { ok: false as const, status: 403 };
  }
  return { ok: true as const };
}

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const allowed = await authorize(request, id);
  if (!allowed.ok) return new Response(allowed.status === 403 ? "Forbidden" : "Not found", { status: allowed.status });
  const url = new URL(request.url);
  const rows = await sqlAs<{ mime: string; bytes: Buffer | Uint8Array | null; storage_key: string | null; file_name: string }>(
    { id: "system", role: "admin" },
    "select mime, bytes, storage_key, file_name from uploads where id = $1 and deleted_at is null",
    [id],
  );
  const file = rows[0];
  if (!file) return new Response("Not found", { status: 404 });
  let bytes = file.bytes ? (Buffer.isBuffer(file.bytes) ? file.bytes : Buffer.from(file.bytes)) : null;
  if (!bytes && file.storage_key) bytes = await getLocalObject(file.storage_key);
  if (!bytes) return new Response("Not found", { status: 404 });

  if (url.searchParams.get("variant") === "lite" && file.mime === "application/pdf") {
    return new Response(null, { status: 302, headers: { location: `/api/media/${id}?w=480&fmt=webp` } });
  }

  const range = parseByteRange(request.headers.get("range"), bytes.length);
  const headers = new Headers({
    "content-type": file.mime,
    "accept-ranges": "bytes",
    "cache-control": "private, max-age=60",
    "content-disposition": `inline; filename="${file.file_name.replace(/"/g, "")}"`,
  });
  if (!range) {
    headers.set("content-length", String(bytes.length));
    return new Response(new Uint8Array(bytes), { status: 200, headers });
  }
  const slice = bytes.subarray(range.start, range.end + 1);
  headers.set("content-length", String(slice.length));
  headers.set("content-range", `bytes ${range.start}-${range.end}/${bytes.length}`);
  return new Response(new Uint8Array(slice), { status: 206, headers });
}

export async function HEAD(request: Request, context: { params: Promise<{ id: string }> }) {
  const res = await GET(request, context);
  return new Response(null, { status: res.status, headers: res.headers });
}
