/**
 * BRIGHT EDGE AI — POST /api/ai/website/edit
 *
 * Enqueue a website editing job. The worker will resolve a live
 * FreeLLMAPI model and apply natural-language edits to the
 * existing website HTML, persisting the result as a new version.
 *
 * Body: { websiteId, editInstructions }
 *
 * Requires authenticated session. The job type "website.edit" is
 * on the server allowlist (lib/ai/handlers.ts).
 */

import { NextRequest, NextResponse } from "next/server";
import { getAuthedRequest } from "@/lib/api/auth";
import { isJobType } from "@/lib/ai/handlers";
import { kickWorker } from "@/lib/ai/queue";

export async function POST(req: NextRequest) {
  const authed = await getAuthedRequest();
  if (!authed) {
    return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const required = ["websiteId", "editInstructions"];
  for (const field of required) {
    if (!(field in body) || typeof body[field] !== "string") {
      return NextResponse.json(
        { error: `Missing or invalid required field: ${field}` },
        { status: 400 }
      );
    }
  }

  if (!isJobType("website.edit")) {
    return NextResponse.json(
      { error: `Website edit job type is not enabled.` },
      { status: 500 }
    );
  }

  const { data, error } = await authed.supabase
    .from("jobs")
    .insert({
      owner_id: authed.user.id,
      type: "website.edit",
      payload: body,
      max_attempts: 3,
      status: "queued",
    })
    .select("*")
    .single();

  if (error) {
    console.error("[api/ai/website/edit POST] failed:", error.message);
    return NextResponse.json({ error: "Failed to enqueue job." }, { status: 500 });
  }

  kickWorker();
  return NextResponse.json({ job: data }, { status: 201 });
}