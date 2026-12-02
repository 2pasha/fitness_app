import { NextRequest, NextResponse } from "next/server";
import { buildDashboardAnalytics } from "@/lib/analytics/progression";
import { generateProgressAudit } from "@/lib/ai/coach";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const locale = body?.locale === "uk" ? "uk" : "en";
    const analytics = await buildDashboardAnalytics();
    const audit = await generateProgressAudit(analytics, locale);
    return NextResponse.json({ audit });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to generate progress audit";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
