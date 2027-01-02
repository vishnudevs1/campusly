import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { buildNotePdf } from "@/lib/pdf";
import { api, signIn } from "./helpers";

function fixture(name: string) {
  return readFileSync(path.join(process.cwd(), "tests/fixtures/drop", name), "utf8").trim();
}

async function previewText(cookie: string, text: string) {
  const res = await api(
    "/api/drop",
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "preview", text }),
    },
    cookie,
  );
  expect(res.status).toBe(200);
  return (await res.json()) as {
    draft: {
      destination: string;
      bestGuess: string;
      title: string;
      confidence: number;
      fields: Record<string, unknown>;
      sourceUrl: string;
    };
    duplicate: { kind: string; title: string; href: string } | null;
    submission: { text: string; sourceUrl: string };
  };
}

async function confirm(cookie: string, body: Record<string, unknown>) {
  return api(
    "/api/drop",
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "confirm", ...body }),
    },
    cookie,
  );
}

describe("drop api", () => {
  it("classifies the WhatsApp forms line, writes a mandatory campus form, and dedupes a second drop", async () => {
    const cookie = await signIn();
    const text = fixture("forms-link.txt");
    const preview = await previewText(cookie, text);
    expect(preview.draft.destination).toBe("forms");
    expect(preview.draft.fields.mandatory).toBe(true);
    expect(preview.duplicate).toBeNull();

    const created = await confirm(cookie, {
      destination: "forms",
      title: preview.draft.title,
      sourceUrl: preview.draft.sourceUrl,
      text: preview.submission.text,
      fields: preview.draft.fields,
    });
    expect(created.status).toBe(200);
    const createdBody = (await created.json()) as { id: string; href: string; personal?: boolean; warning?: string };
    expect(createdBody.id).toMatch(/^frm-/);
    expect(createdBody.personal).toBe(false);
    expect(createdBody.warning).toMatch(/Never enter your password/i);

    const listed = await api("/api/forms", {}, cookie);
    const forms = (await listed.json()) as {
      items: Array<{ id: string; title: string; url: string; note: string; audience: string; author_id: string }>;
    };
    const row = forms.items.find((item) => item.id === createdBody.id);
    expect(row).toBeTruthy();
    expect(row?.url).toBe("https://forms.gle/akCSL9ha8mm7VLpN8");
    expect(row?.audience).toBe("everyone");
    expect(row?.note).toMatch(/Mandatory for all students/i);

    const second = await previewText(cookie, text);
    expect(second.duplicate?.kind).toBe("forms");
    const blocked = await confirm(cookie, {
      destination: "forms",
      title: preview.draft.title,
      sourceUrl: preview.draft.sourceUrl,
      fields: preview.draft.fields,
    });
    expect(blocked.status).toBe(409);
    const blockedBody = (await blocked.json()) as { duplicate?: { id: string } };
    expect(blockedBody.duplicate?.id).toBe(createdBody.id);
  });

  it("reads a PDF notice and writes it to the notices queue", async () => {
    const cookie = await signIn();
    const pdf = buildNotePdf("VGU Notice", fixture("notice.txt"));
    const form = new FormData();
    form.set("file", new File([new Uint8Array(pdf)], "notice.pdf", { type: "application/pdf" }));
    const res = await api("/api/drop", { method: "POST", body: form }, cookie);
    expect(res.status).toBe(200);
    const preview = (await res.json()) as {
      draft: { destination: string; title: string; fields: Record<string, unknown> };
      submission: { text: string; sourceUrl: string; fromPdf: boolean };
    };
    expect(preview.draft.destination).toBe("notices");
    expect(preview.submission.fromPdf).toBe(true);

    const created = await confirm(cookie, {
      destination: "notices",
      title: preview.draft.title,
      text: preview.submission.text,
      fields: preview.draft.fields,
    });
    expect(created.status).toBe(200);
    const createdBody = (await created.json()) as { id: string; queued?: boolean };
    expect(createdBody.queued).toBe(true);

    const queue = await api("/api/notices?queue=1", {}, cookie);
    const queueBody = (await queue.json()) as { items: Array<{ id: string; title: string; category: string }> };
    const row = queueBody.items.find((item) => item.id === createdBody.id);
    expect(row).toBeTruthy();
    expect(row?.category).toBe("exam");
  });

  it("drops a news link and an event poster into their sections", async () => {
    const cookie = await signIn();

    const newsPreview = await previewText(cookie, fixture("news-item.txt"));
    expect(newsPreview.draft.destination).toBe("news");
    const news = await confirm(cookie, {
      destination: "news",
      title: newsPreview.draft.title,
      sourceUrl: newsPreview.draft.sourceUrl,
      text: newsPreview.submission.text,
      fields: newsPreview.draft.fields,
    });
    expect(news.status).toBe(200);
    const newsBody = (await news.json()) as { id: string; approvalStatus: string };
    expect(newsBody.approvalStatus).toBe("approved");
    const newsList = await api("/api/news?limit=20");
    const newsItems = (await newsList.json()) as { items: Array<{ id: string; title: string }> };
    expect(newsItems.items.some((item) => item.id === newsBody.id)).toBe(true);

    const eventPreview = await previewText(cookie, fixture("event-poster.txt"));
    expect(eventPreview.draft.destination).toBe("events");
    const eventTitle = `Drop event ${Date.now()}`;
    const event = await confirm(cookie, {
      destination: "events",
      title: eventTitle,
      text: eventPreview.submission.text,
      fields: eventPreview.draft.fields,
    });
    expect(event.status).toBe(200);
    const eventBody = (await event.json()) as { id: string };
    const eventPage = await api(`/events/${eventBody.id}`, {}, cookie);
    expect(eventPage.status).toBe(200);
    expect(await eventPage.text()).toContain(eventTitle);
  });

  it("says not sure on junk, refuses to guess, then writes the section the student picks", async () => {
    const cookie = await signIn();
    const preview = await previewText(cookie, fixture("junk.txt"));
    expect(preview.draft.destination).toBe("not-sure");
    expect(preview.draft.confidence).toBeLessThan(0.3);

    const noSection = await confirm(cookie, {
      destination: "",
      title: preview.draft.title,
      text: preview.submission.text,
    });
    expect(noSection.status).toBe(400);

    const noteText = `Unit 3 DP notes\n\n${fixture("junk.txt")}\nMemoisation caches subproblem answers so each state is solved once.`;
    const created = await confirm(cookie, {
      destination: "notes",
      title: `Drop note ${Date.now()}`,
      text: noteText,
      fields: { body: noteText, subject: "DSA" },
    });
    expect(created.status).toBe(200);
    const noteBody = (await created.json()) as { id: string; href: string };
    expect(noteBody.href).toBe(`/notes/${noteBody.id}`);
    const notePage = await api(`/notes/${noteBody.id}`, {}, cookie);
    expect(notePage.status).toBe(200);
    expect(await notePage.text()).toContain("Memoisation caches");
  });

  it("writes deadlines, lost-found items, snippets, and startups", async () => {
    const cookie = await signIn();

    const deadlinePreview = await previewText(cookie, fixture("deadline.txt"));
    expect(deadlinePreview.draft.destination).toBe("deadlines");
    const deadline = await confirm(cookie, {
      destination: "deadlines",
      title: `Drop deadline ${Date.now()}`,
      fields: deadlinePreview.draft.fields,
    });
    expect(deadline.status).toBe(200);
    const deadlines = await api("/api/deadlines", {}, cookie);
    const deadlineItems = (await deadlines.json()) as { items: Array<{ id: string; title: string }> };
    expect(deadlineItems.items.some((item) => item.title.startsWith("Drop deadline"))).toBe(true);

    const lostPreview = await previewText(cookie, fixture("lost.txt"));
    expect(lostPreview.draft.destination).toBe("lost-found");
    const lost = await confirm(cookie, {
      destination: "lost-found",
      title: lostPreview.draft.title,
      fields: lostPreview.draft.fields,
    });
    expect(lost.status).toBe(200);
    const lostCreated = (await lost.json()) as { id: string };
    const lostList = await api("/api/lost-found", {}, cookie);
    const lostBody = (await lostList.json()) as { items: Array<{ id: string; item: string }> };
    expect(lostBody.items.some((item) => item.id === lostCreated.id)).toBe(true);

    const snippetPreview = await previewText(cookie, fixture("snippet.txt"));
    expect(snippetPreview.draft.destination).toBe("snippets");
    const snippet = await confirm(cookie, {
      destination: "snippets",
      title: `Drop snippet ${Date.now()}`,
      fields: snippetPreview.draft.fields,
    });
    expect(snippet.status).toBe(200);
    const snippetBody = (await snippet.json()) as { id: string; href: string };
    const snippetPage = await api(snippetBody.href, {}, cookie);
    expect(await snippetPage.text()).toContain("def bsearch");

    const startup = await confirm(cookie, {
      destination: "startups",
      title: `Nimbus Drop ${Date.now()}`,
      fields: {
        oneLiner: "Timetable sync for campus clubs",
        description: "Nimbus keeps club calendars in one place so students stop missing sessions.",
        stage: "MVP",
        category: "Campus",
        contact: "vishnu.kumar@vgu.ac.in",
        founders: "Vishnu Kumar",
      },
    });
    expect(startup.status).toBe(200);
    const startupBody = (await startup.json()) as { id: string; href: string; approvalStatus: string };
    expect(startupBody.approvalStatus).toBe("pending");
    const startupPage = await api(startupBody.href, {}, cookie);
    expect(await startupPage.text()).toContain("Nimbus Drop");
  });
});
