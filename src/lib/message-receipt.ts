export type ReceiptState = "sending" | "sent" | "delivered" | "read" | "failed";

export class MessageReceipt {
  static readonly ORDER: ReceiptState[] = ["sending", "sent", "delivered", "read"];

  static fromServer(input: { persisted: boolean; readAt: string | null; createdAt: string }): ReceiptState {
    if (!input.persisted) return "sending";
    if (input.readAt && new Date(input.readAt).getTime() >= new Date(input.createdAt).getTime()) return "read";
    return "delivered";
  }

  static advance(current: ReceiptState, next: ReceiptState): ReceiptState {
    if (current === "failed" && next === "sending") return "sending";
    if (next === "failed") return current === "read" ? current : "failed";
    const from = MessageReceipt.ORDER.indexOf(current);
    const to = MessageReceipt.ORDER.indexOf(next);
    if (from === -1 || to === -1) return current;
    return to >= from ? next : current;
  }

  static ticks(state: ReceiptState): string {
    if (state === "failed") return "!";
    if (state === "sending" || state === "sent") return "✓";
    if (state === "delivered") return "✓✓";
    return "✓✓";
  }

  static label(state: ReceiptState): string {
    if (state === "sending") return "In flight";
    if (state === "sent") return "Sent";
    if (state === "delivered") return "Delivered";
    if (state === "read") return "Read";
    return "Failed · tap to retry";
  }
}
