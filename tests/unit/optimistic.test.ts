import { describe, expect, it } from "vitest";
import { ListMemory, OptimisticAction, ToastBus } from "@/lib/optimistic";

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

describe("list memory", () => {
  it("builds a stable session key", () => {
    expect(ListMemory.key("/notes")).toBe("campusly-list:/notes");
  });
});
