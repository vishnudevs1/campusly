import { sql } from "./db";
import { escapeXml } from "./pdf";

export async function renderNotePreview(title: string, body: string): Promise<Buffer> {
  const sharp = (await import("sharp")).default;
  const lines = body
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 8);
  const text = [title, ...lines]
    .map(
      (line, index) =>
        `<text x="36" y="${64 + index * 28}" font-size="${index === 0 ? 22 : 16}" font-family="sans-serif" fill="#1c1917">${escapeXml(line.slice(0, 64))}</text>`,
    )
    .join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="960"><rect width="720" height="960" fill="#fffaf3"/><rect x="20" y="20" width="680" height="920" rx="18" fill="#ffffff" stroke="#e7e0d6"/>${text}</svg>`;
  return sharp(Buffer.from(svg)).webp({ quality: 62 }).toBuffer();
}

export async function storePreview(ownerId: string, title: string, body: string, collegeId: string): Promise<string> {
  const id = crypto.randomUUID();
  const bytes = await renderNotePreview(title, body);
  await sql(
    `insert into uploads (id, owner_id, mime, file_name, bytes, size, kind, college_id, status)
     values ($1,$2,'image/webp',$3,$4,$5,'preview',$6,'ready')`,
    [id, ownerId, `${title.slice(0, 40)}.webp`, bytes, bytes.length, collegeId],
  );
  return id;
}
