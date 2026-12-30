import { afterEach, describe, expect, it, vi } from "vitest";
import { eventMatchesChip } from "@/lib/event-filter";
import { lostFoundSamplesVisible } from "@/lib/lost-found-seed";
import { sqlAs } from "@/lib/db";
import { savePushSubscription, sendPushToUser, setPushSender } from "@/lib/push";
import { uploadSigningFallbackAllowed, uploadSigningReady } from "@/lib/signing-key";

const original = {
  NODE_ENV: process.env.NODE_ENV,
  APP_STAGE: process.env.APP_STAGE,
  UPLOAD_SIGNING_KEY: process.env.UPLOAD_SIGNING_KEY,
};

afterEach(() => {
  vi.unstubAllEnvs();
  if (original.APP_STAGE === undefined) delete process.env.APP_STAGE;
  else process.env.APP_STAGE = original.APP_STAGE;
  if (original.UPLOAD_SIGNING_KEY === undefined) delete process.env.UPLOAD_SIGNING_KEY;
  else process.env.UPLOAD_SIGNING_KEY = original.UPLOAD_SIGNING_KEY;
  setPushSender(null);
});

describe("event chips", () => {
  it("filters by category and unofficial flag", () => {
    expect(eventMatchesChip({ category: "Hackathons", official: true }, "Hackathons")).toBe(true);
    expect(eventMatchesChip({ category: "Campus", official: true }, "Hackathons")).toBe(false);
    expect(eventMatchesChip({ category: "Cultural", official: true }, "Cultural")).toBe(true);
    expect(eventMatchesChip({ category: "Tech", official: false }, "Unofficial")).toBe(true);
    expect(eventMatchesChip({ category: "Campus", official: true }, "All VGU")).toBe(true);
  });
});

describe("lost and found samples", () => {
  it("hides samples only at launch", () => {
    expect(lostFoundSamplesVisible("pilot")).toBe(true);
    expect(lostFoundSamplesVisible("preview")).toBe(true);
    expect(lostFoundSamplesVisible("launch")).toBe(false);
  });
});

describe("upload signing readiness", () => {
  it("allows a DB fallback in preview and requires the env key in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    process.env.APP_STAGE = "preview";
    delete process.env.UPLOAD_SIGNING_KEY;
    expect(uploadSigningFallbackAllowed()).toBe(true);
    expect(uploadSigningReady()).toBe(true);

    process.env.APP_STAGE = "pilot";
    expect(uploadSigningFallbackAllowed()).toBe(false);
    expect(uploadSigningReady()).toBe(false);

    process.env.UPLOAD_SIGNING_KEY = "present";
    expect(uploadSigningReady()).toBe(true);
  });
});

describe("web push delivery", () => {
  it("sends through the mocked push service and falls back when nobody is subscribed", async () => {
    const delivered: string[] = [];
    setPushSender(async (subscription, payload) => {
      delivered.push(`${subscription.endpoint}:${payload.title}`);
    });
    await sqlAs({ id: "system", role: "admin" }, "delete from push_subscriptions where user_id = $1", ["u-vishnu"]);
    const empty = await sendPushToUser("u-vishnu", {
      title: "Campusly reminder",
      body: "Library book",
      href: "/planner",
      reminderId: "rem-test",
    });
    expect(empty).toEqual({ sent: 0, fallback: true });

    await savePushSubscription("u-vishnu", {
      endpoint: "https://push.example/sub-1",
      p256dh: "p256",
      auth: "auth",
    });
    const sent = await sendPushToUser("u-vishnu", {
      title: "Campusly reminder",
      body: "Library book",
      href: "/planner",
      reminderId: "rem-test",
    });
    expect(sent.sent).toBe(1);
    expect(sent.fallback).toBe(false);
    expect(delivered).toEqual(["https://push.example/sub-1:Campusly reminder"]);
  });

  it("drops gone subscriptions and keeps the in-app fallback", async () => {
    setPushSender(async () => {
      const error = new Error("gone") as Error & { statusCode: number };
      error.statusCode = 410;
      throw error;
    });
    await savePushSubscription("u-riya", {
      endpoint: "https://push.example/gone",
      p256dh: "p256",
      auth: "auth",
    });
    const result = await sendPushToUser("u-riya", {
      title: "Campusly reminder",
      body: "Form due",
      href: "/planner",
    });
    expect(result).toEqual({ sent: 0, fallback: true });
    const left = await sqlAs<{ endpoint: string }>(
      { id: "system", role: "admin" },
      "select endpoint from push_subscriptions where endpoint = $1",
      ["https://push.example/gone"],
    );
    expect(left).toHaveLength(0);
  });
});
