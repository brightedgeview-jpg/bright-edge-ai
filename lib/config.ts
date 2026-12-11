/**
 * BRIGHT EDGE AI — Environment configuration access.
 *
 * Centralizes all environment variable access so the rest of the app never
 * reads `process.env` directly. Every integration reports whether it is
 * configured, letting the UI show honest status instead of fake data.
 */

function get(key: string): string | undefined {
  const value = process.env[key];
  return value && value.trim() !== "" ? value : undefined;
}

function isConfigured(key: string): boolean {
  return Boolean(get(key));
}

/* ── Supabase ──────────────────────────────────────────────────────────── */

export const supabaseUrl = get("NEXT_PUBLIC_SUPABASE_URL");
export const supabaseAnonKey = get("NEXT_PUBLIC_SUPABASE_ANON_KEY");
export const supabaseServiceRoleKey = get("SUPABASE_SERVICE_ROLE_KEY");

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

/* ── FreeLLMAPI (AI gateway) ───────────────────────────────────────────── */

export const freellmApiBaseUrl =
  get("FREELLMAPI_BASE_URL") ?? "http://127.0.0.1:31415/v1";
export const freellmApiKey = get("FREELLMAPI_API_KEY");

export const isFreellmConfigured = Boolean(freellmApiKey);

/* ── Stripe ────────────────────────────────────────────────────────────── */

export const stripeSecretKey = get("STRIPE_SECRET_KEY");
export const stripeWebhookSecret = get("STRIPE_WEBHOOK_SECRET");
export const stripePublishableKey = get("NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY");

export const isStripeConfigured = Boolean(stripeSecretKey);

/* ── Cloudflare ────────────────────────────────────────────────────────── */

export const cloudflareApiToken = get("CLOUDFLARE_API_TOKEN");
export const cloudflareAccountId = get("CLOUDFLARE_ACCOUNT_ID");
export const cloudflareZoneId = get("CLOUDFLARE_ZONE_ID");

export const isCloudflareConfigured = Boolean(
  cloudflareApiToken && cloudflareAccountId
);

/* ── App ───────────────────────────────────────────────────────────────── */

export const appUrl = get("NEXT_PUBLIC_APP_URL") ?? "http://localhost:3000";
export const isProduction = process.env.NODE_ENV === "production";

/* ── Integration status map (consumed by Settings → Integrations) ─────── */

export type IntegrationStatus = {
  id: string;
  name: string;
  description: string;
  configured: boolean;
  requiredFor: string;
  setupUrl: string;
};

export const integrations: IntegrationStatus[] = [
  {
    id: "supabase",
    name: "Supabase",
    description:
      "PostgreSQL database, authentication, row level security, realtime and file storage.",
    configured: isSupabaseConfigured,
    requiredFor: "Authentication, data persistence, storage",
    setupUrl: "https://supabase.com/dashboard",
  },
  {
    id: "freellmapi",
    name: "FreeLLMAPI",
    description:
      "OpenAI-compatible AI gateway routing across free model tiers with automatic fallback.",
    configured: isFreellmConfigured,
    requiredFor: "AI website generation, outreach copywriting",
    setupUrl: "https://github.com/tashfeenahmed/FreeLLMAPI",
  },
  {
    id: "stripe",
    name: "Stripe",
    description: "Subscription billing, checkout and payment processing.",
    configured: isStripeConfigured,
    requiredFor: "Payments & subscriptions (Phase 06)",
    setupUrl: "https://dashboard.stripe.com/apikeys",
  },
  {
    id: "cloudflare",
    name: "Cloudflare",
    description:
      "Edge hosting for generated websites, custom domains and asset storage.",
    configured: isCloudflareConfigured,
    requiredFor: "Website publishing (Phase 03)",
    setupUrl: "https://dash.cloudflare.com/profile/api-tokens",
  },
];
