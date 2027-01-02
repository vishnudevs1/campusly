import { describe, expect, it } from "vitest";
import { api, signIn } from "./helpers";

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

describe("api endpoints", () => {
  it("rejects writes when signed out", async () => {
    const res = await api("/api/notes", { method: "POST", body: new FormData() });
    expect(res.status).toBe(401);
  });

  it("creates a note, snippet, and event with attached snippets", async () => {
    const cookie = await signIn();
    const noteForm = new FormData();
    noteForm.set("title", "API note");
    noteForm.set("body", "hello");
    noteForm.set("kind", "note");
    noteForm.set("unit", "Unit 1");
    noteForm.set("attachedSnippetId", "snip-knapsack");
    const note = await api("/api/notes", { method: "POST", body: noteForm }, cookie);
    expect(note.status).toBe(200);
    const noteBody = (await note.json()) as { id: string };
    expect(noteBody.id).toMatch(/^note-/);
    const notePage = await api(`/notes/${noteBody.id}`, {}, cookie);
    expect(await notePage.text()).toContain("ATTACHED SNIPPET");

    const snippet = await api(
      "/api/snippets",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ title: "API snippet", language: "Python", code: "print(1)", linkedNoteId: noteBody.id }),
      },
      cookie,
    );
    expect(snippet.status).toBe(200);
    const snippetBody = (await snippet.json()) as { id: string };

    const event = await api(
      "/api/events",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          title: "API event",
          startsAt: "2027-02-01T10:00:00+05:30",
          place: "VGU",
          attachedSnippetId: "snip-x402",
        }),
      },
      cookie,
    );
    expect(event.status).toBe(200);
    const eventBody = (await event.json()) as { id: string };
    const eventPage = await api(`/events/${eventBody.id}`, {}, cookie);
    expect(await eventPage.text()).toContain("ATTACHED STARTER SNIPPET");
    const listed = await api("/api/events");
    const listedBody = (await listed.json()) as { items: Array<{ id: string; official: boolean }> };
    expect(listedBody.items.find((item) => item.id === eventBody.id)?.official).toBe(false);
    expect(snippetBody.id).toMatch(/^snip-/);
  });

  it("seeds the real VGU events, source links, and registration deadlines", async () => {
    const cookie = await signIn();
    const feed = await api("/api/events/feed?limit=20");
    const body = (await feed.json()) as { items: Array<{ id: string; title: string }> };
    const ids = body.items.map((item) => item.id);
    expect(ids).toEqual(expect.arrayContaining(["evt-convocation", "evt-unifest", "evt-codered-hack", "evt-codered-design"]));
    expect(ids).not.toContain("evt-metamask");
    const fest = await api("/events/evt-unifest", {}, cookie);
    const html = await fest.text();
    expect(html).toContain("UNIFEST-2026-27-Brochure.pdf");
    expect(html).toContain("Day-by-day schedule");
    expect(html).toContain("Cultural Procession");
    expect(html).toContain("Registration Desk");
    expect(html).toContain("Photo wall");
    const publicFest = await api("/e/evt-unifest");
    expect(publicFest.status).toBe(200);
    expect(publicFest.headers.get("cache-control") || "").toContain("public");
    expect(publicFest.headers.get("cache-control") || "").toContain("s-maxage");
    const publicHtml = await publicFest.text();
    expect(publicHtml).toContain("Day-by-day schedule");
    expect(publicHtml).toContain("og:title");
    expect(publicHtml).not.toContain("Event thread");
    const deadlines = await api("/api/deadlines");
    const deadlineBody = (await deadlines.json()) as { items: Array<{ title: string }> };
    expect(deadlineBody.items.some((item) => item.title.includes("Hackathon registration"))).toBe(true);
    expect(deadlineBody.items.some((item) => item.title.includes("Design-a-thon"))).toBe(true);
  });

  it("lists events and news and paginates their feeds", async () => {
    const events = await api("/api/events?limit=1");
    expect(events.status).toBe(200);
    const eventList = (await events.json()) as { items: Array<{ id: string }>; next: string | null };
    expect(eventList.items).toHaveLength(1);
    expect(eventList.next).toBeTruthy();
    const nextEvents = await api(`/api/events?limit=1&cursor=${encodeURIComponent(eventList.next!)}`);
    const eventListNext = (await nextEvents.json()) as { items: Array<{ id: string }> };
    expect(eventListNext.items[0]?.id).not.toBe(eventList.items[0]?.id);
    const news = await api("/api/news?limit=1");
    expect(news.status).toBe(200);
    const newsList = (await news.json()) as { items: Array<{ id: string }>; next: string | null };
    expect(newsList.items).toHaveLength(1);
    expect(newsList.next).toBeTruthy();
    const nextNews = await api(`/api/news?limit=1&cursor=${encodeURIComponent(newsList.next!)}`);
    const newsListNext = (await nextNews.json()) as { items: Array<{ id: string }> };
    expect(newsListNext.items[0]?.id).not.toBe(newsList.items[0]?.id);
    const eventFeed = await api("/api/events/feed?limit=1");
    const eventPage = (await eventFeed.json()) as { items: unknown[]; next: string | null };
    expect(eventPage.items).toHaveLength(1);
    expect(eventPage.next).toBeTruthy();
    const newsFeed = await api("/api/news/feed?limit=1");
    const newsPage = (await newsFeed.json()) as { items: unknown[]; next: string | null };
    expect(newsPage.items).toHaveLength(1);
    expect(newsPage.next).toBeTruthy();
  });

  it("rsvps and serves an ics file", async () => {
    const cookie = await signIn();
    const before = await api("/api/events");
    const listed = (await before.json()) as { items: Array<{ id: string; going: number }> };
    const start = listed.items.find((item) => item.id === "evt-convocation")?.going ?? 0;
    const rsvp = await api(
      "/api/events",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "rsvp", eventId: "evt-convocation", status: "going" }),
      },
      cookie,
    );
    expect(rsvp.status).toBe(200);
    const after = await api("/api/events");
    const again = (await after.json()) as { items: Array<{ id: string; going: number }> };
    expect(again.items.find((item) => item.id === "evt-convocation")?.going).toBeGreaterThanOrEqual(start);
    const repeat = await api(
      "/api/events",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "rsvp", eventId: "evt-convocation", status: "going" }),
      },
      cookie,
    );
    expect(repeat.status).toBe(200);
    const final = await api("/api/events");
    const done = (await final.json()) as { items: Array<{ id: string; going: number }> };
    expect(done.items.find((item) => item.id === "evt-convocation")?.going).toBe(
      again.items.find((item) => item.id === "evt-convocation")?.going,
    );
    const ics = await api("/api/events/evt-unifest/ics");
    expect(ics.status).toBe(200);
    expect(await ics.text()).toContain("BEGIN:VCALENDAR");
  });

  it("paginates the feed with a cursor and keeps counters stable on repeat likes", async () => {
    const cookie = await signIn();
    const first = await api("/api/feed?limit=1");
    const page = (await first.json()) as { items: Array<{ id: string; likes: number }>; next: string | null };
    expect(page.items).toHaveLength(1);
    expect(page.next).toBeTruthy();
    const second = await api(`/api/feed?limit=1&cursor=${encodeURIComponent(page.next!)}`);
    const next = (await second.json()) as { items: Array<{ id: string }> };
    expect(next.items[0]?.id).not.toBe(page.items[0]?.id);

    const likesBefore = await api("/api/feed?limit=20");
    const feedBefore = (await likesBefore.json()) as { items: Array<{ id: string; likes: number }> };
    const startLikes = feedBefore.items.find((item) => item.id === "note-os")?.likes ?? 0;
    await api(
      "/api/reactions",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "like", noteId: "note-os" }),
      },
      cookie,
    );
    await api(
      "/api/reactions",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "like", noteId: "note-os" }),
      },
      cookie,
    );
    const likesAfter = await api("/api/feed?limit=20");
    const feedAfter = (await likesAfter.json()) as { items: Array<{ id: string; likes: number }> };
    expect(feedAfter.items.find((item) => item.id === "note-os")?.likes).toBe(startLikes + 1);
  });

  it("posts a chat message, paginates history, and records typing", async () => {
    const cookie = await signIn();
    const posted = await api(
      "/api/chat/lounge-build",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ body: "hello lounge", kind: "text" }),
      },
      cookie,
    );
    expect(posted.status).toBe(200);
    const history = await api("/api/chat/lounge-build?limit=2", {}, cookie);
    const data = (await history.json()) as { messages: unknown[]; next: string | null };
    expect(data.messages.length).toBeGreaterThan(0);
    expect(data.next).toBeTruthy();
    const older = await api(`/api/chat/lounge-build?limit=2&cursor=${encodeURIComponent(data.next!)}`, {}, cookie);
    expect(older.status).toBe(200);
    const typing = await api("/api/chat/lounge-build/typing", { method: "POST" }, cookie);
    expect(typing.status).toBe(200);
    const reacted = await api(
      "/api/reactions",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ messageId: "msg-safe", emoji: "👍" }),
      },
      cookie,
    );
    expect(reacted.status).toBe(200);
  });

  it("enforces upload size and type limits and serves media", async () => {
    const cookie = await signIn();
    const big = await api(
      "/api/uploads/sign",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind: "gif", mime: "image/gif", name: "a.gif", size: 3 * 1024 * 1024 }),
      },
      cookie,
    );
    expect(big.status).toBe(400);
    const badType = await api(
      "/api/uploads/sign",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind: "meme", mime: "application/pdf", name: "a.pdf", size: 1200 }),
      },
      cookie,
    );
    expect(badType.status).toBe(400);
    const signed = await api(
      "/api/uploads/sign",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind: "meme", mime: "image/png", name: "a.png", size: PNG.length }),
      },
      cookie,
    );
    expect(signed.status).toBe(200);
    const ticket = (await signed.json()) as { id: string; uploadUrl: string };
    const put = await api(ticket.uploadUrl, { method: "PUT", body: PNG, headers: { "content-type": "image/png" } }, cookie);
    expect(put.status).toBe(200);
    const hiddenMedia = await api(`/api/media/${ticket.id}?w=64&fmt=webp`);
    expect(hiddenMedia.status).toBe(403);
    const hiddenFile = await api(`/api/files/${ticket.id}`);
    expect(hiddenFile.status).toBe(403);
    const media = await api(`/api/media/${ticket.id}?w=64&fmt=webp`, {}, cookie);
    expect(media.status).toBe(200);
    const file = await api(`/api/files/${ticket.id}`, {}, cookie);
    expect(file.status).toBe(200);

    const form = new FormData();
    form.set("kind", "meme");
    form.set("file", new File([PNG], "dot.png", { type: "image/png" }));
    const legacy = await api("/api/uploads", { method: "POST", body: form }, cookie);
    expect(legacy.status).toBe(200);
    const huge = new FormData();
    huge.set("kind", "gif");
    huge.set("file", new File([new Uint8Array(2 * 1024 * 1024 + 10)], "big.gif", { type: "image/gif" }));
    const tooBig = await api("/api/uploads", { method: "POST", body: huge }, cookie);
    expect(tooBig.status).toBe(400);
    const text = new FormData();
    text.set("kind", "meme");
    text.set("file", new File(["nope"], "note.txt", { type: "text/plain" }));
    const wrong = await api("/api/uploads", { method: "POST", body: text }, cookie);
    expect(wrong.status).toBe(400);
  });

  it("rejects a session cookie that is only a user id", async () => {
    const forged = await api("/api/activity?limit=1", {}, "campusly_session=u-vishnu");
    expect(forged.status).toBe(401);
    const cookie = await signIn();
    const allowed = await api("/api/activity?limit=1", {}, cookie);
    expect(allowed.status).toBe(200);
  });

  it("keeps festival photos on the public event page", async () => {
    const cookie = await signIn();
    const form = new FormData();
    form.set("photo", new File([PNG], "fest.png", { type: "image/png" }));
    form.set("caption", "Main gate");
    const posted = await api("/api/events/evt-unifest/photos", { method: "POST", body: form }, cookie);
    expect(posted.status).toBe(200);
    const page = await api("/events/evt-unifest", {}, cookie);
    const html = await page.text();
    const uploadId = html.match(/\/api\/files\/([0-9a-f-]{36})/)?.[1];
    expect(uploadId).toBeTruthy();
    const photo = await api(`/api/files/${uploadId}`);
    expect(photo.status).toBe(200);
  });

  it("searches and lists notifications", async () => {
    const cookie = await signIn();
    const search = await api("/api/search?q=Knapsack");
    const found = (await search.json()) as { snippets: unknown[] };
    expect(found.snippets.length).toBeGreaterThan(0);
    const activity = await api("/api/activity?limit=2", {}, cookie);
    expect(activity.status).toBe(200);
    const notes = (await activity.json()) as { items: unknown[]; next: string | null };
    expect(notes.items.length).toBeGreaterThan(0);
    expect(notes.next).toBeTruthy();
  });

  it("blocks private circles for non-members and allows public share reads signed out", async () => {
    const outsider = await signIn("riya.sharma@vgu.ac.in");
    const denied = await api("/api/circles?id=cir-vidhi", {}, outsider);
    expect(denied.status).toBe(403);
    const lounge = await api("/api/chat/lounge-vidhi", {}, outsider);
    expect(lounge.status).toBe(403);
    const dmOut = await api("/api/chat/dm-riya", {}, outsider);
    expect(dmOut.status).toBe(200);
    const stranger = await signIn("mohit.kumar@vgu.ac.in");
    const dmDenied = await api("/api/chat/dm-riya", {}, stranger);
    expect(dmDenied.status).toBe(403);
    const dmAnon = await api("/api/chat/dm-riya");
    expect(dmAnon.status).toBe(401);
    const dmLive = await api("/api/live?channel=dm-riya");
    expect(dmLive.status).toBe(401);
    const dmPost = await api(
      "/api/chat/dm-riya",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ body: "not a member" }),
      },
      stranger,
    );
    expect(dmPost.status).toBe(403);
    const member = await signIn();
    const allowed = await api("/api/circles?id=cir-vidhi", {}, member);
    expect(allowed.status).toBe(200);
    const listed = await api("/api/circles");
    expect(listed.status).toBe(200);
    const join = await api(
      "/api/circles",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ circleId: "cir-place" }),
      },
      outsider,
    );
    expect(join.status).toBe(200);
    const share = await api("/share/notes/note-dp-trees");
    expect(share.status).toBe(200);
    expect(await share.text()).toContain("READ-ONLY SHARED LINK");
  });

  it("rate limits repeated otp attempts", async () => {
    let last = 200;
    for (let i = 0; i < 12; i += 1) {
      const res = await api(
        "/api/auth",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ action: "send", email: "vishnu.kumar@vgu.ac.in" }),
        },
        undefined,
        "203.0.113.9",
      );
      last = res.status;
    }
    expect(last).toBe(429);
  });

  it("submits news after a link check and rejects a blocked link", async () => {
    const cookie = await signIn();
    const res = await api(
      "/api/news",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ title: "Campus notice", url: "https://vgu.ac.in", summary: "ok" }),
      },
      cookie,
    );
    expect(res.status).toBe(200);
    const blocked = await api(
      "/api/news",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ title: "Bad", url: "https://githab.com/phish", summary: "no" }),
      },
      cookie,
    );
    expect(blocked.status).toBe(400);
  });

  it("covers profile, reports, chat rooms, klipy, live, and job drain", async () => {
    const email = `api-${Date.now()}@vgu.ac.in`;
    const admin = await signIn("alok.kumar@vgu.ac.in");
    await api(
      "/api/admin/pilot",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "invite", email, reason: "api test" }),
      },
      admin,
    );
    const cookie = await signIn(email);
    const profile = await api(
      "/api/profile",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ skip: true, interests: [] }),
      },
      cookie,
    );
    expect(profile.status).toBe(200);
    const report = await api(
      "/api/reports",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ targetKind: "note", targetId: "note-dp-trees", reason: "inaccurate" }),
      },
      cookie,
    );
    expect(report.status).toBe(200);
    const theme = await api(
      "/api/chat",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ conversationId: "lounge-build", theme: "mango" }),
      },
      cookie,
    );
    expect(theme.status).toBe(200);
    const dm = await api(
      "/api/chat",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ userId: "u-riya" }),
      },
      cookie,
    );
    expect(dm.status).toBe(200);
    const klipy = await api("/api/klipy?kind=gifs&q=chai");
    expect(klipy.status).toBe(200);
    const live = await api("/api/live?channel=lounge-build");
    expect(live.status).toBe(200);
    expect(live.headers.get("content-type")).toContain("text/event-stream");
    await live.body?.cancel();
    const drainOut = await api("/api/jobs/drain", { method: "POST" });
    expect(drainOut.status).toBe(401);
    const drain = await api("/api/jobs/drain", { method: "POST" }, cookie);
    expect(drain.status).toBe(200);
    const logout = await api(
      "/api/auth",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "logout" }),
      },
      cookie,
    );
    expect(logout.status).toBe(200);
  });

  it("gates pilot sign-in and records the waitlist", async () => {
    const invited = await signIn("vishnu.kumar@vgu.ac.in");
    expect(invited).toContain("campusly_session");

    const outsider = `wait-${Date.now()}@vgu.ac.in`;
    const blocked = await api("/api/auth", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "verify", email: outsider, code: "482917" }),
    });
    expect(blocked.status).toBe(403);
    const blockedBody = (await blocked.json()) as { waitlist?: boolean; error?: string };
    expect(blockedBody.waitlist).toBe(true);
    expect(blockedBody.error).toBe("Campusly is in private beta");

    const wait = await api("/api/waitlist", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: outsider }),
    });
    expect(wait.status).toBe(200);

    const admin = await signIn("alok.kumar@vgu.ac.in");
    const listed = await api("/api/admin/pilot?month=2027-01", {}, admin);
    expect(listed.status).toBe(200);
    const listedBody = (await listed.json()) as {
      waitlist: Array<{ email: string }>;
      analytics: { month: string; weeks: unknown[] };
    };
    expect(listedBody.waitlist.some((row) => row.email === outsider)).toBe(true);
    expect(listedBody.analytics.month).toBe("2027-01");
    expect(listedBody.analytics.weeks.length).toBeGreaterThan(0);

    const friend = `friend-${Date.now()}@vgu.ac.in`;
    const invite = await api(
      "/api/admin/pilot",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "invite", email: friend, reason: "pilot test" }),
      },
      admin,
    );
    expect(invite.status).toBe(200);
    const friendCookie = await signIn(friend);
    expect(friendCookie).toContain("campusly_session");

    const linkRes = await api(
      "/api/admin/pilot",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "link", reason: "pilot link" }),
      },
      admin,
    );
    const link = (await linkRes.json()) as { token: string };
    const linked = `link-${Date.now()}@vgu.ac.in`;
    const first = await api("/api/auth", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "verify", email: linked, code: "482917", invite: link.token }),
    });
    expect(first.status).toBe(200);
    const second = await api("/api/auth", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "verify", email: `again-${Date.now()}@vgu.ac.in`, code: "482917", invite: link.token }),
    });
    expect(second.status).toBe(403);

    const expired = await api(
      "/api/admin/pilot",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "link", hours: 0, reason: "expired link" }),
      },
      admin,
    );
    const expiredLink = (await expired.json()) as { token: string };
    const expiredUse = await api("/api/auth", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        action: "verify",
        email: `late-${Date.now()}@vgu.ac.in`,
        code: "482917",
        invite: expiredLink.token,
      }),
    });
    expect(expiredUse.status).toBe(403);
  });

  it("keeps faculty pending until admin approve or allowlist", async () => {
    const admin = await signIn("alok.kumar@vgu.ac.in");
    const stamp = Date.now();
    const roll = `25tec2cs${String(stamp).slice(-3)}@vgu.ac.in`;
    const named = `faculty.person.${stamp}@vgu.ac.in`;
    const listed = `allow.listed.${stamp}@vgu.ac.in`;
    for (const email of [roll, named, listed]) {
      await api(
        "/api/admin/pilot",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ action: "invite", email, reason: "faculty test" }),
        },
        admin,
      );
    }

    const rollCookie = await signIn(roll);
    const rollProfile = await api("/api/profile", {}, rollCookie);
    const rollBody = (await rollProfile.json()) as { guess?: { year: number }; canRequestFaculty?: boolean };
    expect(rollBody.guess?.year).toBe(2025);
    expect(rollBody.canRequestFaculty).toBe(false);
    const rollRequest = await api(
      "/api/faculty",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ department: "CSE", designation: "Professor" }),
      },
      rollCookie,
    );
    expect(rollRequest.status).toBe(403);

    const namedCookie = await signIn(named);
    const namedProfile = await api("/api/profile", {}, namedCookie);
    const namedBody = (await namedProfile.json()) as { guess?: unknown; canRequestFaculty?: boolean };
    expect(namedBody.guess).toBeNull();
    expect(namedBody.canRequestFaculty).toBe(true);
    const requested = await api(
      "/api/faculty",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ department: "CSE", designation: "Assistant Professor" }),
      },
      namedCookie,
    );
    expect(requested.status).toBe(200);
    const pending = await api("/api/faculty", {}, namedCookie);
    const pendingBody = (await pending.json()) as { role?: string; badge?: boolean; request?: { status: string } };
    expect(pendingBody.role).toBe("student");
    expect(pendingBody.badge).toBe(false);
    expect(pendingBody.request?.status).toBe("pending");

    const users = await api("/api/admin/moderation?tab=users&q=" + encodeURIComponent(named), {}, admin);
    const userRows = (await users.json()) as { items: Array<{ id: string; email: string }> };
    const facultyUser = userRows.items.find((row) => row.email === named);
    expect(facultyUser).toBeTruthy();
    const approved = await api(
      "/api/admin/moderation",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "approve_faculty", userId: facultyUser!.id, reason: "faculty test" }),
      },
      admin,
    );
    expect(approved.status).toBe(200);
    const after = await api("/api/faculty", {}, namedCookie);
    const afterBody = (await after.json()) as { role?: string; badge?: boolean };
    expect(afterBody.role).toBe("faculty");
    expect(afterBody.badge).toBe(true);

    const imported = await api(
      "/api/admin/moderation",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "import_faculty",
          csv: `email,department,designation\n${listed},CSE,Professor`,
          reason: "faculty allowlist",
        }),
      },
      admin,
    );
    expect(imported.status).toBe(200);
    const listedCookie = await signIn(listed);
    const listedStatus = await api("/api/faculty", {}, listedCookie);
    const listedBody = (await listedStatus.json()) as { role?: string; badge?: boolean };
    expect(listedBody.role).toBe("faculty");
    expect(listedBody.badge).toBe(true);
  });

  it("increments the follower count when a student follows another student's startup", async () => {
    const cookie = await signIn("vishnu.kumar@vgu.ac.in");
    const before = await api("/api/startups", {}, cookie);
    const beforeBody = (await before.json()) as { items: Array<{ id: string; followers_count: number; submitter_id: string }> };
    const target = beforeBody.items.find((item) => item.id === "startup-agrosense");
    expect(target?.submitter_id).toBe("u-karan");
    const start = target?.followers_count ?? 0;
    const followed = await api(
      "/api/startups",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "follow", id: "startup-agrosense" }),
      },
      cookie,
    );
    expect(followed.status).toBe(200);
    const followedBody = (await followed.json()) as { following?: boolean; followersCount?: number };
    expect(followedBody.following).toBe(true);
    expect(followedBody.followersCount).toBe(start + 1);
    const unfollowed = await api(
      "/api/startups",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "unfollow", id: "startup-agrosense" }),
      },
      cookie,
    );
    expect(unfollowed.status).toBe(200);
    const unfollowedBody = (await unfollowed.json()) as { following?: boolean; followersCount?: number };
    expect(unfollowedBody.following).toBe(false);
    expect(unfollowedBody.followersCount).toBe(start);
  });

  it("does not publicly cache signed-in startup pages or the listing API", async () => {
    const guestPage = await api("/startups", { redirect: "manual" });
    expect(guestPage.headers.get("cache-control") || "").toContain("private");
    expect(guestPage.headers.get("cache-control") || "").toContain("no-store");
    expect(guestPage.headers.get("cache-control") || "").not.toContain("s-maxage");
    const guestApi = await api("/api/startups");
    expect(guestApi.status).toBe(401);
    expect(guestApi.headers.get("cache-control") || "").toContain("no-store");
    const cookie = await signIn("riya.sharma@vgu.ac.in");
    const page = await api("/startups", {}, cookie);
    expect(page.status).toBe(200);
    expect(page.headers.get("cache-control") || "").toContain("private");
    expect(page.headers.get("cache-control") || "").toContain("no-store");
    expect(page.headers.get("vary") || "").toMatch(/cookie/i);
    const listed = await api("/api/startups", {}, cookie);
    expect(listed.status).toBe(200);
    expect(listed.headers.get("cache-control") || "").toContain("private");
    expect(listed.headers.get("cache-control") || "").toContain("no-store");
    expect(listed.headers.get("vary") || "").toMatch(/cookie/i);
    const form = await api("/startups/new", {}, cookie);
    expect(form.status).toBe(200);
    expect(form.headers.get("cache-control") || "").toContain("no-store");
    expect(await form.text()).toContain("riya.sharma@vgu.ac.in");
  });

  it("serves cached public share pages and a push public key", async () => {
    const share = await api("/share/notes/note-dp-trees");
    expect(share.status).toBe(200);
    expect(share.headers.get("cache-control") || "").toContain("s-maxage");
    expect(await share.text()).toContain("og:title");
    const snippet = await api("/share/snippets/snip-x402");
    expect(snippet.status).toBe(200);
    const health = await api("/api/health");
    expect(health.status).toBe(200);
    const push = await api("/api/push");
    expect(push.status).toBe(200);
    const pushBody = (await push.json()) as { publicKey?: string };
    expect(pushBody.publicKey).toBeTruthy();
    const cookie = await signIn();
    const lost = await api("/lost-found", {}, cookie);
    expect(lost.status).toBe(200);
    expect(await lost.text()).toContain("Sample · Blue water bottle");
    const saved = await api(
      "/api/push",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          endpoint: "https://push.example/api-sub",
          keys: { p256dh: "p256", auth: "auth" },
        }),
      },
      cookie,
    );
    expect(saved.status).toBe(200);
  });

  it("marks activity read and stores notification preferences", async () => {
    const cookie = await signIn();
    const prefs = await api(
      "/api/profile",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ preferences: { weeklyDigest: false, notifyNotes: false } }),
      },
      cookie,
    );
    expect(prefs.status).toBe(200);
    const profile = (await (await api("/api/profile", {}, cookie)).json()) as {
      user?: { preferences?: { weeklyDigest?: boolean; notifyNotes?: boolean } };
    };
    expect(profile.user?.preferences?.weeklyDigest).toBe(false);
    expect(profile.user?.preferences?.notifyNotes).toBe(false);
    await api(
      "/api/profile",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ preferences: { weeklyDigest: true, notifyNotes: true } }),
      },
      cookie,
    );

    const read = await api(
      "/api/activity",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "readAll" }),
      },
      cookie,
    );
    expect(read.status).toBe(200);
    const activity = (await (await api("/api/activity?limit=50", {}, cookie)).json()) as {
      items?: Array<{ unread?: boolean }>;
    };
    expect((activity.items ?? []).every((row) => row.unread === false)).toBe(true);
    const bad = await api(
      "/api/activity",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "nope" }),
      },
      cookie,
    );
    expect(bad.status).toBe(400);
  });
});
