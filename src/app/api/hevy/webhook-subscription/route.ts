import { NextRequest, NextResponse } from "next/server";
import { getRuntimeConfig } from "@/lib/config";
import { HevyClient } from "@/lib/hevy/client";
import { getSupabaseAdmin } from "@/lib/supabase/server";

const SPOTTER_FOLDER_NAME = "Spotter AI";

function isLocalhostUrl(rawUrl: string): boolean {
  try {
    const u = new URL(rawUrl);
    const host = u.hostname.toLowerCase();
    return (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "0.0.0.0" ||
      host.endsWith(".local")
    );
  } catch {
    return false;
  }
}

export async function GET(req: NextRequest) {
  try {
    const cfg = getRuntimeConfig();
    const hasHevyApiKey = Boolean(cfg.hevyApiKey);
    const baseUrl = (cfg.appPublicUrl || req.nextUrl.origin).replace(/\/$/, "");
    const suggestedWebhookUrl = `${baseUrl}/api/hevy/webhook`;

    let subscription = null;
    let subscriptionError: string | null = null;
    if (hasHevyApiKey) {
      try {
        const hevy = new HevyClient();
        subscription = await hevy.getWebhookSubscription();
      } catch (err) {
        subscriptionError =
          err instanceof Error
            ? err.message
            : "Failed to check Hevy webhook subscription";
      }
    }

    let lastSyncAt: string | null = null;
    let lastWebhookAt: string | null = null;
    let lastWebhookWorkoutId: string | null = null;

    const supabase = getSupabaseAdmin();
    if (supabase) {
      const { data: settingsRow } = await supabase
        .from("app_settings")
        .select("*")
        .eq("id", 1)
        .maybeSingle();

      if (settingsRow) {
        lastSyncAt =
          typeof settingsRow.last_sync_at === "string"
            ? settingsRow.last_sync_at
            : null;
        lastWebhookAt =
          typeof settingsRow.last_webhook_at === "string"
            ? settingsRow.last_webhook_at
            : null;
        lastWebhookWorkoutId =
          typeof settingsRow.last_webhook_workout_id === "string"
            ? settingsRow.last_webhook_workout_id
            : null;
      }
    }

    return NextResponse.json({
      subscription,
      subscriptionError,
      suggestedWebhookUrl,
      hasWebhookSecret: Boolean(cfg.hevyWebhookSecret),
      hasHevyApiKey,
      lastSyncAt,
      lastWebhookAt,
      lastWebhookWorkoutId,
      folderName: SPOTTER_FOLDER_NAME,
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to load webhook settings";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const cfg = getRuntimeConfig();
    const body = (await req.json().catch(() => ({}))) as {
      url?: string;
      authHeader?: string;
    };

    const rawUrl = (body.url || "").trim();
    if (!rawUrl) {
      return NextResponse.json(
        { error: "Webhook URL is required." },
        { status: 400 }
      );
    }

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(rawUrl);
    } catch {
      return NextResponse.json(
        { error: "Please enter a valid URL." },
        { status: 400 }
      );
    }

    if (parsedUrl.protocol !== "https:" || isLocalhostUrl(rawUrl)) {
      return NextResponse.json(
        {
          error:
            "Hevy requires a publicly reachable HTTPS URL (localhost cannot receive webhooks). Deploy to Vercel or use an HTTPS tunnel.",
        },
        { status: 400 }
      );
    }

    const effectiveAuthHeader =
      body.authHeader?.trim() ||
      (cfg.hevyWebhookSecret ? `Bearer ${cfg.hevyWebhookSecret}` : "");

    const hevy = new HevyClient();
    const subscription = await hevy.createWebhookSubscription(
      rawUrl,
      effectiveAuthHeader || undefined
    );

    return NextResponse.json({
      success: true,
      subscription,
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error
        ? err.message
        : "Failed to register Hevy webhook subscription";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE() {
  try {
    const hevy = new HevyClient();
    await hevy.deleteWebhookSubscription();
    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    const message =
      err instanceof Error
        ? err.message
        : "Failed to delete Hevy webhook subscription";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
