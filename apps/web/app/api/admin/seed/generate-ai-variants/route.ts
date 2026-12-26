import { NextResponse } from "next/server";
import { requireAdminApi, audit } from "@/lib/admin";
import { readBoundedInteger } from "@/lib/bounded-integer";
import { generateAiVariantsBatch } from "@aiornot/seed";

export const runtime = "nodejs";
export const maxDuration = 300;

export async function POST(req: Request) {
  const auth = await requireAdminApi();
  if ("error" in auth) return auth.error;
  if (!process.env.C0MPUTE_API_KEY) {
    return NextResponse.json(
      { ok: false, error: "C0MPUTE_API_KEY is not configured." },
      { status: 400 },
    );
  }
  const body = await req.json().catch(() => ({}));
  const count = readBoundedInteger(body.count, { fallback: 5, min: 1, max: 10 });
  // An image takes minutes on the network, longer than a request can wait. The
  // batch records its own progress and result in seed_batches.
  const adminId = auth.user.id;
  void generateAiVariantsBatch({ count })
    .then((r) => audit(adminId, "seed.ai-variants", "seed_batch", r.batchId, { count }))
    .catch((err) => console.error(`[seed.ai-variants] ${(err as Error).message}`));
  return NextResponse.json({ ok: true, started: count, note: "Drawing in the background, about 3 minutes per image." });
}
