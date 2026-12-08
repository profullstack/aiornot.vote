import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DAILY_GAME_SUBSCRIBE } from "../components/DailyGameSignup";

// Source checks, not a render: CI also runs these under bun's react-server condition, where
// react-dom/server is unavailable.
const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

describe("daily game email signup", () => {
  it("posts to pit.world as a games.pit.world opt-in, with the honeypot", () => {
    const source = read("../components/DailyGameSignup.tsx");
    expect(DAILY_GAME_SUBSCRIBE).toBe("https://pit.world/subscribe");
    expect(source).toContain('action={DAILY_GAME_SUBSCRIBE} method="post"');
    expect(source).toContain('name="site" value="games.pit.world"');
    expect(source).toContain('name="website"');
  });

  it("is on the home and Play pages and allowed by the CSP form-action", () => {
    expect(read("../app/page.tsx")).toContain("<DailyGameSignup />");
    expect(read("../app/play/page.tsx")).toContain("<DailyGameSignup />");
    expect(read("../next.config.mjs")).toContain("form-action 'self' https://pit.world");
  });
});
