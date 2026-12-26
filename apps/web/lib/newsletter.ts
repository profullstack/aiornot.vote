import "server-only";
import { sqlClient } from "./db";
import { sendEmail } from "./email";
import { c0mputeChat } from "@aiornot/seed/c0mpute";

export type GeneratedNewsletter = { subject: string; html: string };

const SYSTEM =
  "You write email newsletters for AIorNot.vote, a game where people guess whether a photo/video/post is AI-generated or real. " +
  "Voice: sharp, playful, a little irreverent, concise. " +
  "Answer in exactly this form: the first line is `Subject: ` and a subject of at most 70 characters, no emoji spam. Then a blank line, then the EMAIL BODY as HTML " +
  "(no <html>/<head>/<body> tags, no markdown). Use simple inline-friendly tags: " +
  "<h2>, <p>, <ul><li>, <a href>. Keep it short (120-220 words). Always end with a clear CTA linking to https://aiornot.pwa.pit.world/play .";

/** Read "Subject: …" then HTML out of a reply; throws when either is missing. */
export function parseNewsletter(text: string): GeneratedNewsletter {
  const clean = text.replace(/^```\w*\s*$/gm, "").trim();
  const subject = clean.match(/^\W*subject\W*:\W*(.+?)[\s*"`]*$/im)?.[1]?.trim();
  const start = clean.search(/<(h[1-6]|p|ul|ol|div|table)\b/i);
  const end = clean.lastIndexOf(">");
  if (!subject || start < 0 || end < start) throw new Error("the draft had no subject or no HTML body");
  return { subject: subject.slice(0, 120), html: clean.slice(start, end + 1) };
}

/** Draft a newsletter on c0mpute from an admin prompt. Returns subject + HTML body. */
export async function generateNewsletter(prompt: string): Promise<GeneratedNewsletter> {
  const clean = prompt.trim().slice(0, 2000);
  if (!clean) throw new Error("Enter a prompt.");
  return c0mputeChat(
    [
      { role: "system", content: SYSTEM },
      { role: "user", content: clean },
    ],
    { accept: parseNewsletter },
  );
}

export async function countActiveRecipients(): Promise<number> {
  const r = await sqlClient.execute(
    "SELECT COUNT(*) c FROM users WHERE status = 'active' AND email_verified_at IS NOT NULL",
  );
  return Number(r.rows[0]?.c ?? 0);
}

const FOOTER =
  '<hr style="margin:24px 0;border:none;border-top:1px solid #333"><p style="font-size:12px;color:#888">' +
  'You\'re getting this because you have a verified AIorNot.vote account. ' +
  '<a href="https://aiornot.pwa.pit.world">aiornot.vote</a> · © Profullstack, Inc.</p>';

/**
 * Send the newsletter to every active, verified user. Best-effort with small
 * concurrency; individual failures are counted, not fatal.
 */
export async function sendNewsletterToAll(subject: string, html: string): Promise<{ sent: number; failed: number; total: number }> {
  const r = await sqlClient.execute(
    "SELECT email FROM users WHERE status = 'active' AND email_verified_at IS NOT NULL",
  );
  const emails = r.rows.map((x) => x.email as string).filter(Boolean);
  const body = html + FOOTER;
  let sent = 0;
  let failed = 0;

  const CONCURRENCY = 4;
  for (let i = 0; i < emails.length; i += CONCURRENCY) {
    const chunk = emails.slice(i, i + CONCURRENCY);
    const results = await Promise.allSettled(
      chunk.map((to) =>
        sendEmail({ to, subject, html: body, text: html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() }),
      ),
    );
    for (const res of results) (res.status === "fulfilled" ? sent++ : failed++);
  }
  return { sent, failed, total: emails.length };
}
