import crypto from "crypto";

function constantTimeMatch(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function isAuthorizedWebhookRequest(
  providedHeader: string | null | undefined,
  secret: string
): boolean {
  if (!secret) return true;
  if (!providedHeader) return false;
  const trimmed = providedHeader.trim();
  return (
    constantTimeMatch(trimmed, secret) ||
    constantTimeMatch(trimmed, `Bearer ${secret}`)
  );
}

export function extractWebhookWorkoutId(body: unknown): string | null {
  if (!body || typeof body !== "object") return null;
  const record = body as Record<string, unknown>;
  const payload =
    record.payload && typeof record.payload === "object"
      ? (record.payload as Record<string, unknown>)
      : null;

  const candidate =
    payload?.workoutId ??
    payload?.workout_id ??
    record.workoutId ??
    record.workout_id ??
    null;

  if (typeof candidate === "string" && candidate.trim().length > 0) {
    return candidate.trim();
  }
  return null;
}
