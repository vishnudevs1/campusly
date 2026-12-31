import { describe, expect, it } from "vitest";
import { MessageReceipt } from "@/lib/message-receipt";

describe("message receipt transitions", () => {
  it("moves sending to delivered, then read, and never walks backwards", () => {
    expect(MessageReceipt.advance("sending", "sent")).toBe("sent");
    expect(MessageReceipt.advance("sent", "delivered")).toBe("delivered");
    expect(MessageReceipt.advance("delivered", "read")).toBe("read");
    expect(MessageReceipt.advance("read", "delivered")).toBe("read");
  });

  it("marks a failed send and allows retry from failed", () => {
    expect(MessageReceipt.advance("sending", "failed")).toBe("failed");
    expect(MessageReceipt.advance("failed", "sending")).toBe("sending");
    expect(MessageReceipt.advance("read", "failed")).toBe("read");
  });

  it("derives delivered vs read from the other member last_read_at", () => {
    expect(
      MessageReceipt.fromServer({
        persisted: true,
        readAt: "2026-12-31T08:00:00.000Z",
        createdAt: "2026-12-31T08:01:00.000Z",
      }),
    ).toBe("delivered");
    expect(
      MessageReceipt.fromServer({
        persisted: true,
        readAt: "2026-12-31T08:02:00.000Z",
        createdAt: "2026-12-31T08:01:00.000Z",
      }),
    ).toBe("read");
  });
});
