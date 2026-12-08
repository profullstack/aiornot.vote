import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { DailyGameSignup, DAILY_GAME_SUBSCRIBE } from "../components/DailyGameSignup";

describe("daily game email signup", () => {
  it("posts to pit.world as a games.pit.world opt-in, with the honeypot", () => {
    const html = renderToStaticMarkup(createElement(DailyGameSignup));
    expect(DAILY_GAME_SUBSCRIBE).toBe("https://pit.world/subscribe");
    expect(html).toContain('action="https://pit.world/subscribe"');
    expect(html).toContain('method="post"');
    expect(html).toContain('name="site" value="games.pit.world"');
    expect(html).toContain('name="website"');
  });

  it("is allowed by the CSP form-action", () => {
    const config = readFileSync(new URL("../next.config.mjs", import.meta.url), "utf8");
    expect(config).toContain("form-action 'self' https://pit.world");
  });
});
