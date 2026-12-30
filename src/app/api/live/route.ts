import { subscribe } from "@/lib/live";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const channel = new URL(request.url).searchParams.get("channel") ?? "";
  const stream = new ReadableStream({
    start(controller) {
      const encoder = new TextEncoder();
      controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: "hello" })}\n\n`));
      const unsubscribe = subscribe(channel, (payload) => {
        controller.enqueue(encoder.encode(payload));
      });
      const ping = setInterval(() => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: "ping" })}\n\n`));
      }, 15000);
      request.signal.addEventListener("abort", () => {
        clearInterval(ping);
        unsubscribe();
        controller.close();
      });
    },
  });
  return new Response(stream, {
    headers: {
      "content-type": "text/event-stream",
      "cache-control": "no-cache, no-transform",
      connection: "keep-alive",
    },
  });
}
