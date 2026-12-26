import "server-only";

export type AnalysisKind = "ai_scan" | "ai_verdict";

/**
 * Looking at an image needs a vision model, and c0mpute serves none yet: its
 * chat API takes text only and answers 400 to an image part. We do not call a
 * paid provider and do not guess from text, so scans and verdicts say plainly
 * that they are off. Results already stored in ai_analyses are still shown.
 *
 * When the network serves a vision model, do the call here.
 */
export const VISION_UNAVAILABLE =
  "AI Scan and AI Verdict are unavailable right now: the network we run on cannot look at images yet. Your reward was not spent.";

export async function analyzeImage(_imageUrl: string, _kind: AnalysisKind): Promise<string> {
  throw new Error(VISION_UNAVAILABLE);
}
