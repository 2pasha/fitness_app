export interface RuntimeConfig {
  hevyApiKey: string;
  geminiApiKey: string;
  supabaseUrl: string;
  supabaseServiceRoleKey: string;
  hevyWebhookSecret: string;
  appPublicUrl: string;
}

export function getRuntimeConfig(): RuntimeConfig {
  const vercelUrl = process.env.VERCEL_URL
    ? `https://${process.env.VERCEL_URL}`
    : "";

  return {
    hevyApiKey: process.env.HEVY_API_KEY || "",
    geminiApiKey: process.env.GEMINI_API_KEY || "",
    supabaseUrl:
      process.env.NEXT_PUBLIC_SUPABASE_URL ||
      "https://jvasthlswvlqabecvkpc.supabase.co",
    supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || "",
    hevyWebhookSecret: process.env.HEVY_WEBHOOK_SECRET || "",
    appPublicUrl: (process.env.NEXT_PUBLIC_APP_URL || vercelUrl || "").replace(
      /\/$/,
      ""
    ),
  };
}
