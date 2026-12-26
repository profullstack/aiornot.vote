import { getClient, newId } from "@aiornot/db";
import type { Client } from "@libsql/client";
import { c0mputeChat, jsonFrom } from "./c0mpute";

const SYSTEM = [
  "You write short, punchy, concrete tips for a game where players guess whether a",
  "photorealistic image is AI-generated or a real photo. Each tip teaches one specific",
  "tell (hands, teeth, eyes, ears, hair, jewelry, text/signage, reflections, symmetry,",
  "repeated patterns, over-smooth skin, warped edges, impossible physics, lighting/",
  "shadows, vehicle geometry like bikes/scooters, tiling artifacts, using the zoom",
  "magnifier). Each tip < 140 chars, starts with a verb, no numbering, no quotes.",
].join(" ");

/**
 * Generate a batch of fresh game tips on c0mpute and insert them (dedup by
 * unique text). Meant to be run occasionally to top up the tip pool — never in
 * the hot request path. Requires C0MPUTE_API_KEY.
 */
export async function generateTips(opts: { count?: number; client?: Client } = {}): Promise<{ added: number }> {
  const client = opts.client ?? getClient();
  const count = Math.min(40, Math.max(1, opts.count ?? 10));

  const existing = await client.execute("SELECT text FROM tips LIMIT 200");
  const have = existing.rows.map((r) => r.text as string);

  // Small batches: the network's models are small, and code drops the misfits.
  const tips = await c0mputeChat(
    [
      { role: "system", content: SYSTEM },
      {
        role: "user",
        content: `Give ${count} NEW distinct tips as a JSON array of strings, and nothing else. Do not repeat any of these existing tips:\n${have.slice(-40).join("\n")}`,
      },
    ],
    {
      temperature: 0.9,
      maxTokens: 80 * count + 200,
      accept: (text) => {
        const arr = jsonFrom(text, "array") as unknown[];
        const strings = arr.filter((t): t is string => typeof t === "string" && t.trim().length > 0);
        if (strings.length === 0) throw new Error("no tips in the answer");
        return strings;
      },
    },
  );

  let added = 0;
  for (const raw of tips) {
    const text = raw.trim().replace(/^["']|["']$/g, "").replace(/\.$/, "");
    if (!text || text.length > 180) continue;
    const r = await client.execute({
      sql: "INSERT OR IGNORE INTO tips (id, text) VALUES (?, ?)",
      args: [newId("tip"), text],
    });
    added += r.rowsAffected;
  }
  return { added };
}
