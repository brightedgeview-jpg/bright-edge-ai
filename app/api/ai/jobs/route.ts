/**
 * BRIGHT EDGE AI — /api/ai/jobs
 *
 * GET  → list owner's jobs (newest first), optionally filtered by status.
 * POST → enqueue a new job (type must be on the server's allowlist).
 *
 * Inserting a job fires `kickWorker()` so the in-process worker claims it
 * promptly without waiting out the poll interval.
 */

import { NextRequest, NextResponse } from "next/server";
import { getAuthedRequest } from "@/lib/api/auth";
import { isJobType, JOB_TYPES } from "@/lib/ai/handlers";
import { kickWorker } from "@/lib/ai/queue";
import type { Job, JobStatus } from "@/lib/types";

const JOB_STATUSES: readonly JobStatus[] = ["queued", "running", "completed", "failed", "cancelled"];

export async function GET(req: NextRequest) {
  const authed = await getAuthedRequest();
  if (!authed) {
    return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status");
  const limitRaw = Number(searchParams.get("limit") ?? 50);
  const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(1, limitRaw), 100) : 50;

  let query = authed.supabase
    .from("jobs")
    .select("*")
    .eq("owner_id", authed.user.id)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (status) {
    if (!JOB_STATUSES.includes(status as JobStatus)) {
      return NextResponse.json({ error: "Invalid status filter." }, { status: 400 });
    }
    query = query.eq("status", status);
  }

  const { data, error } = await query;
  if (error) {
    console.error("[api/ai/jobs GET] failed:", error.message);
    return NextResponse.json({ error: "Failed to list jobs." }, { status: 500 });
  }

  return NextResponse.json({ jobs: (data as Job[]) ?? [] });
}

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

  if (!isJobType(body.type)) {
    return NextResponse.json(
      { error: `Invalid job type. Supported: ${JOB_TYPES.join(", ")}` },
      { status: 400 }
    );
  }

  const payload =
    typeof body.payload === "object" && body.payload !== null
      ? (body.payload as Record<string, unknown>)
      : {};

  const maxAttempts =
    typeof body.max_attempts === "number" && Number.isInteger(body.max_attempts)
      ? Math.min(Math.max(1, body.max_attempts), 10)
      : 3;

  const { data, error } = await authed.supabase
    .from("jobs")
    .insert({
      owner_id: authed.user.id,
      type: body.type,
      payload,
      max_attempts: maxAttempts,
      status: "queued",
    })
    .select("*")
    .single();

  if (error) {
    console.error("[api/ai/jobs POST] failed:", error.message);
    return NextResponse.json({ error: "Failed to enqueue job." }, { status: 500 });
  }

  kickWorker();
  return NextResponse.json({ job: data as Job }, { status: 201 });
}
