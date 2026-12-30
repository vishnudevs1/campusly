import { canViewNote, noteForUpload } from "@/lib/audience";
import { sqlAs } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { getLocalObject } from "@/lib/storage";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const note = await noteForUpload(id);
  if (note && !(await canViewNote(await getSessionUser(), note))) {
    return new Response("Forbidden", { status: 403 });
  }
  const url = new URL(request.url);
  const width = Math.min(1280, Math.max(64, Number(url.searchParams.get("w") || 960)));
  const fmt = url.searchParams.get("fmt") === "avif" ? "avif" : "webp";
  const rows = await sqlAs<{ mime: string; bytes: Buffer | Uint8Array | null; storage_key: string | null }>(
    { id: "system", role: "admin" },
    "select mime, bytes, storage_key from uploads where id = $1",
    [id],
  );
  const file = rows[0];
  if (!file) return new Response("Not found", { status: 404 });
  let bytes = file.bytes ? (Buffer.isBuffer(file.bytes) ? file.bytes : Buffer.from(file.bytes)) : null;
  if (!bytes && file.storage_key) bytes = await getLocalObject(file.storage_key);
  if (!bytes) return new Response("Not found", { status: 404 });
  if (!file.mime.startsWith("image/") || file.mime === "image/gif") {
    return new Response(new Uint8Array(bytes), {
      headers: {
        "content-type": file.mime,
        "cache-control": "public, max-age=86400, stale-while-revalidate=604800",
      },
    });
  }
  const sharp = (await import("sharp")).default;
  const out = await sharp(bytes).rotate().resize({ width, withoutEnlargement: true }).toFormat(fmt).toBuffer();
  return new Response(new Uint8Array(out), {
    headers: {
      "content-type": `image/${fmt}`,
      "cache-control": "public, max-age=86400, stale-while-revalidate=604800",
    },
  });
}
