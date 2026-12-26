import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("./db", () => ({ sqlClient: {} }));
vi.mock("./email", () => ({ sendEmail: vi.fn() }));

import { c0mputeImage } from "@aiornot/seed/c0mpute";
import { generateNewsletter, parseNewsletter } from "./newsletter";

const chat = (content: string) => Response.json({ choices: [{ message: { content } }] });

describe("AI on c0mpute", () => {
  const fetchMock = vi.fn();
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("C0MPUTE_API_KEY", "k");
    vi.stubEnv("C0MPUTE_MODELS", "a,b");
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("reads subject and HTML out of a fenced, chatty reply", () => {
    expect(parseNewsletter("Sure!\n**Subject:** Can you spot it?\n\n```html\n<h2>Hi</h2><p>Go</p>\n```\nEnjoy")).toEqual({
      subject: "Can you spot it?",
      html: "<h2>Hi</h2><p>Go</p>",
    });
  });

  it("tries the next c0mpute model when a draft is unusable, and only calls c0mpute", async () => {
    fetchMock.mockResolvedValueOnce(chat("no idea")).mockResolvedValueOnce(chat("Subject: Yo\n\n<p>Play</p>"));
    await expect(generateNewsletter("weekly")).resolves.toEqual({ subject: "Yo", html: "<p>Play</p>" });
    expect(fetchMock.mock.calls.map((c) => JSON.parse(c[1].body).model)).toEqual(["a", "b"]);
    expect(fetchMock.mock.calls.every((c) => String(c[0]).startsWith("https://infernetprotocol.com/"))).toBe(true);
  });

  it("polls an image job until the picture is ready", async () => {
    fetchMock
      .mockResolvedValueOnce(Response.json({ id: "j1" }, { status: 202 }))
      .mockResolvedValueOnce(Response.json({ status: "pending" }, { status: 202 }))
      .mockResolvedValueOnce(new Response(new Uint8Array([1, 2]), { headers: { "content-type": "image/png" } }));
    expect([...(await c0mputeImage("cat", { pollMs: 1 }))]).toEqual([1, 2]);
  });
});
