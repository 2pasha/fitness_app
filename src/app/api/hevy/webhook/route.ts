import { NextRequest, NextResponse } from "next/server";
import { getRuntimeConfig } from "@/lib/config";
import {
  syncHevyToSupabase,
  syncSingleWorkoutFromHevy,
} from "@/lib/hevy/sync";
import {
  extractWebhookWorkoutId,
  isAuthorizedWebhookRequest,
} from "@/lib/hevy/webhook-utils";

export async function GET() {
  return NextResponse.json({
    ok: true,
    endpoint: "/api/hevy/webhook",
  });
}

export async function POST(req: NextRequest) {
  try {
    const cfg = getRuntimeConfig();
    if (cfg.hevyWebhookSecret) {
      const provided =
        req.headers.get("authorization") ||
        req.headers.get("x-webhook-secret");
      if (!isAuthorizedWebhookRequest(provided, cfg.hevyWebhookSecret)) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
    }

    const body = await req.json().catch(() => null);
    const workoutId = extractWebhookWorkoutId(body);

    if (workoutId) {
      const result = await syncSingleWorkoutFromHevy(workoutId, {
        fromWebhook: true,
      });
      return NextResponse.json({
        ok: true,
        ...result,
      });
    }

    const syncResult = await syncHevyToSupabase(false);
    return NextResponse.json({
      ok: true,
      mode: syncResult.mode,
      workoutsSynced: syncResult.workoutsSynced,
      workoutsDeleted: syncResult.workoutsDeleted,
      syncedAt: syncResult.syncedAt,
    });
  } catch (err: unknown) {
    console.error("Hevy webhook processing error:", err);
    const message =
      err instanceof Error ? err.message : "Failed to process Hevy webhook";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
