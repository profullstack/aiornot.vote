/**
 * All AI in this app runs on the c0mpute network, with no paid provider behind
 * it. When c0mpute cannot answer, callers get an error that says so.
 */
const BASE = () => (process.env.C0MPUTE_URL || "https://infernetprotocol.com").replace(/\/+$/, "");
const DEFAULT_MODELS = "eriktonon/qwen3.8-uncensored:9b,devstral:24b";
export const DEFAULT_IMAGE_MODEL = "z-image-turbo";

export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

export const c0mputeConfigured = () => !!process.env.C0MPUTE_API_KEY;

function headers(): Record<string, string> {
  const key = process.env.C0MPUTE_API_KEY;
  if (!key) throw new Error("C0MPUTE_API_KEY is not set.");
  return { Authorization: `Bearer ${key}`, "Content-Type": "application/json" };
}

/**
 * Ask each c0mpute model in turn. `accept` turns the raw text into the value
 * the caller needs; if it throws, the next model is tried.
 */
export async function c0mputeChat<T = string>(
  messages: ChatMessage[],
  opts: { maxTokens?: number; temperature?: number; accept?: (text: string) => T } = {},
): Promise<T> {
  const h = headers();
  const models = (process.env.C0MPUTE_MODELS || DEFAULT_MODELS).split(",").map((s) => s.trim()).filter(Boolean);
  const timeout = Number(process.env.C0MPUTE_TIMEOUT_MS) || 90_000;
  let last = "no model configured";
  for (const model of models) {
    try {
      const res = await fetch(`${BASE()}/v1/chat/completions`, {
        method: "POST",
        headers: h,
        signal: AbortSignal.timeout(timeout),
        body: JSON.stringify({ model, messages, max_tokens: opts.maxTokens ?? 1200, temperature: opts.temperature ?? 0.7, p2p_only: true }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}: ${(await res.text()).slice(0, 120)}`);
      const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
      const text = (data.choices?.[0]?.message?.content ?? "").replace(/<think>[\s\S]*?<\/think>/g, "").trim();
      if (!text) throw new Error("empty answer");
      return opts.accept ? opts.accept(text) : (text as T);
    } catch (err) {
      last = `${model}: ${(err as Error).message}`;
    }
  }
  throw new Error(`c0mpute could not answer right now (${last})`);
}

/** The first JSON value of the wanted shape in a reply that may have prose or a code fence around it. */
export function jsonFrom(text: string, shape: "object" | "array"): unknown {
  const m = text.match(shape === "array" ? /\[[\s\S]*\]/ : /\{[\s\S]*\}/);
  if (!m) throw new Error("no JSON in the answer");
  return JSON.parse(m[0]);
}

/**
 * Draw one portrait image on a c0mpute worker. The job is queued and polled: a
 * CPU worker takes about 3 minutes once it starts.
 */
export async function c0mputeImage(
  prompt: string,
  opts: { model?: string; timeoutMs?: number; pollMs?: number } = {},
): Promise<Buffer> {
  const h = headers();
  const start = await fetch(`${BASE()}/api/chat/image`, {
    method: "POST",
    headers: h,
    signal: AbortSignal.timeout(30_000),
    body: JSON.stringify({ prompt: prompt.slice(0, 2000), size: "portrait", model: opts.model ?? DEFAULT_IMAGE_MODEL }),
  });
  const job = (await start.json().catch(() => ({}))) as { id?: string; error?: unknown };
  if (start.status !== 202 || !job.id) {
    throw new Error(`c0mpute image did not start (${start.status}): ${JSON.stringify(job.error ?? "").slice(0, 150)}`);
  }
  const deadline = Date.now() + (opts.timeoutMs ?? 20 * 60_000);
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, opts.pollMs ?? 10_000));
    let res: Response;
    try {
      res = await fetch(`${BASE()}/api/chat/image/${job.id}`, { headers: h, signal: AbortSignal.timeout(30_000) });
    } catch {
      continue; // a dropped poll does not lose the job
    }
    if (res.status === 200 && (res.headers.get("content-type") ?? "").startsWith("image/")) {
      return Buffer.from(await res.arrayBuffer());
    }
    const body = await res.text();
    if (res.status !== 202 && res.status < 500) throw new Error(`c0mpute image failed (${res.status}): ${body.slice(0, 150)}`);
    if (res.status === 502) throw new Error(`c0mpute image failed: ${body.slice(0, 150)}`);
  }
  throw new Error("c0mpute image timed out");
}
