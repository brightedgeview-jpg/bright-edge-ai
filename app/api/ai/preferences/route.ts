/**
 * BRIGHT EDGE AI — /api/ai/preferences
 *
 * GET    → the owner's model preferences (nulls = dynamic resolution)
 * PUT    → validate + save model pins (ids verified against the LIVE
 *          gateway list server-side; unknown ids are rejected with 400)
 * DELETE → clear all pins
 *
 * Every path requires an authenticated session (RLS owner-scoped).
 */

import { NextRequest, NextResponse } from "next/server";
import { getAuthedRequest } from "@/lib/api/auth";
import {
  getAiPreferences,
  upsertAiPreferences,
  resetAiPreferences,
  isPreferenceField,
  type PreferencePatch,
} from "@/lib/ai/preferences";
import { isFreellmConfigured } from "@/lib/config";

export async function GET() {
  const authed = await getAuthedRequest();
  if (!authed) {
    return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  }

  try {
    const preferences = await getAiPreferences();
    return NextResponse.json({ preferences });
  } catch (error) {
    console.error("[api/ai/preferences GET] failed:", error);
    return NextResponse.json({ error: "Failed to load preferences." }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  const authed = await getAuthedRequest();
  if (!authed) {
    return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  }

  if (!isFreellmConfigured) {
    return NextResponse.json(
      { error: "AI gateway is not configured on the server; model pins cannot be verified." },
      { status: 503 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  // Only known preference fields are accepted; everything else is ignored.
  const patch: PreferencePatch = {};
  for (const [key, value] of Object.entries(body)) {
    if (!isPreferenceField(key)) {
      return NextResponse.json({ error: `Unknown preference field: ${key}` }, { status: 400 });
    }
    if (value !== null && typeof value !== "string") {
      return NextResponse.json({ error: `${key} must be a string or null.` }, { status: 400 });
    }
    patch[key] = value as string | null;
  }

  if (Object.keys(patch).length === 0) {
    return NextResponse.json({ error: "No preference fields provided." }, { status: 400 });
  }

  try {
    const { preferences, warnings } = await upsertAiPreferences(patch);
    return NextResponse.json({ preferences, warnings });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    // Validation failures (unknown/unavailable model) are client errors.
    const status = /not offered by FreeLLMAPI/i.test(message) ? 400 : 500;
    if (status === 500) console.error("[api/ai/preferences PUT] failed:", error);
    return NextResponse.json({ error: message }, { status });
  }
}

export async function DELETE() {
  const authed = await getAuthedRequest();
  if (!authed) {
    return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  }

  try {
    const preferences = await resetAiPreferences();
    return NextResponse.json({ preferences, warnings: [] });
  } catch (error) {
    console.error("[api/ai/preferences DELETE] failed:", error);
    return NextResponse.json({ error: "Failed to reset preferences." }, { status: 500 });
  }
}
