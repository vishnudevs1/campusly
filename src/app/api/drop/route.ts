import { NextResponse } from "next/server";
import { isUser, requireApiUser } from "@/lib/api";
import { buildDropPreview, confirmDrop, DropError, type DropSubmission } from "@/lib/drop";
import { clientIp, rateLimit, tooMany } from "@/lib/rate-limit";

function errorResponse(error: unknown) {
  if (error instanceof DropError) {
    return NextResponse.json({ error: error.message, duplicate: error.duplicate }, { status: error.status });
  }
  throw error;
}

export async function POST(request: Request) {
  const user = await requireApiUser();
  if (!isUser(user)) return user;
  if (!(await rateLimit(`drop:${user.id}`, 60, 60))) return tooMany();
  if (!(await rateLimit(`drop-ip:${clientIp(request)}`, 120, 60))) return tooMany();

  const contentType = request.headers.get("content-type") || "";
  try {
    if (contentType.includes("multipart/form-data")) {
      const form = await request.formData();
      const submission: DropSubmission = {
        text: String(form.get("text") ?? ""),
        url: String(form.get("url") ?? ""),
      };
      const file = form.get("file");
      if (file instanceof File && file.size > 0) {
        submission.file = {
          name: file.name,
          mime: file.type || "application/octet-stream",
          bytes: Buffer.from(await file.arrayBuffer()),
        };
      }
      const preview = await buildDropPreview(user, submission);
      return NextResponse.json(preview);
    }

    const body = (await request.json()) as {
      action?: string;
      text?: string;
      url?: string;
      destination?: string;
      title?: string;
      sourceUrl?: string;
      fields?: Record<string, unknown>;
      force?: boolean;
    };

    if (body.action === "confirm") {
      const result = await confirmDrop(user, {
        destination: body.destination,
        title: body.title,
        sourceUrl: body.sourceUrl,
        text: body.text,
        fields: body.fields,
        force: body.force,
      });
      return NextResponse.json(result);
    }

    const preview = await buildDropPreview(user, { text: body.text ?? "", url: body.url ?? "" });
    return NextResponse.json(preview);
  } catch (error) {
    return errorResponse(error);
  }
}
