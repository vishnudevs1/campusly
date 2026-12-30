import { NextResponse } from "next/server";
import { klipyEnabled, searchKlipy, type KlipyKind } from "@/lib/klipy";
import { getSessionUser } from "@/lib/session";

export async function GET(request: Request) {
  const user = await getSessionUser();
  const url = new URL(request.url);
  const kind = (url.searchParams.get("kind") ?? "gifs") as KlipyKind;
  const q = url.searchParams.get("q") ?? "";
  if (!klipyEnabled()) {
    return NextResponse.json({ enabled: false, items: [] });
  }
  const items = await searchKlipy(kind, q, user?.id ?? "anon");
  return NextResponse.json({ enabled: true, items });
}
