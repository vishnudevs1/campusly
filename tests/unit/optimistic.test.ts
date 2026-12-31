import { describe, expect, it } from "vitest";
import { ChatSendRecovery, ListMemory, OptimisticAction, ToastBus } from "@/lib/optimistic";

describe("optimistic actions", () => {
  it("rolls back and toasts when the request fails", async () => {
    let value = 0;
    const seen: string[] = [];
    const stop = ToastBus.subscribe((message) => seen.push(message));
    const result = await OptimisticAction.run({
      apply: () => {
        value = 1;
      },
      rollback: () => {
        value = 0;
      },
      request: async () => new Response("nope", { status: 500 }),
      failMessage: "Could not save this note. Try again.",
    });
    stop();
    expect(result.ok).toBe(false);
    expect(value).toBe(0);
    expect(seen).toEqual(["Could not save this note. Try again."]);
  });

  it("keeps the optimistic value when the request succeeds", async () => {
    let value = 0;
    const result = await OptimisticAction.run({
      apply: () => {
        value = 1;
      },
      rollback: () => {
        value = 0;
      },
      request: async () => new Response("{}", { status: 200 }),
      failMessage: "unused",
    });
    expect(result.ok).toBe(true);
    expect(value).toBe(1);
  });
});

describe("chat send recovery", () => {
  it("restores a failed composer send when the box is still empty", () => {
    expect(
      ChatSendRecovery.afterFailure({
        composer: "",
        previousBody: "hello",
        clearedComposer: true,
        textSend: true,
      }),
    ).toEqual({ composer: "hello", keepFailedBubble: false });
  });

  it("keeps a failed message retryable when a newer draft is in the composer", () => {
    expect(
      ChatSendRecovery.afterFailure({
        composer: "next draft",
        previousBody: "hello",
        clearedComposer: true,
        textSend: true,
      }),
    ).toEqual({ composer: "next draft", keepFailedBubble: true });
  });

  it("restores a typed draft and keeps a failed sticker retryable", () => {
    expect(
      ChatSendRecovery.afterFailure({
        composer: "",
        previousBody: "hey",
        clearedComposer: true,
        textSend: false,
      }),
    ).toEqual({ composer: "hey", keepFailedBubble: true });
  });
});

describe("list memory", () => {
  it("builds a stable session key", () => {
    expect(ListMemory.key("/notes")).toBe("campusly-list:/notes");
  });
});
