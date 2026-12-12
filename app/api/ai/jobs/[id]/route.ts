/**
 * BRIGHT EDGE AI — /api/ai/jobs/[id]
 *
 * GET   → inspect status, result or error of a specific job
 * PATCH → cancel or retry a job
 *
 * Owner-scoped: explicit owner_id filter on top of RLS.
 */

import { NextRequest, NextResponse } from "next/server";
import { getAuthedRequest } from "@/lib/api/auth";
import { kickWorker } from "@/lib/ai/queue";
import type { Job } from "@/lib/types";

type RouteContext = { params: Promise<{ id: string }> };
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(_req: NextRequest, ctx: RouteContext) {
  const authed = await getAuthedRequest();
  if (!authed) {
    return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  }

  const { id } = await ctx.params;
  if (!UUID_RE.test(id)) {
    return NextResponse.json({ error: "Invalid job id." }, { status: 400 });
  }

  const { data, error } = await authed.supabase
    .from("jobs")
    .select("*")
    .eq("id", id)
    .eq("owner_id", authed.user.id)
    .single();

  if (error || !data) {
    return NextResponse.json({ error: "Job not found." }, { status: 404 });
  }
  return NextResponse.json({ job: data as Job });
}

export async function PATCH(req: NextRequest, ctx: RouteContext) {
  const authed = await getAuthedRequest();
  if (!authed) {
    return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  }

  const { id } = await ctx.params;
  if (!UUID_RE.test(id)) {
    return NextResponse.json({ error: "Invalid job id." }, { status: 400 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const action = body.action;
  if (action !== "cancel" && action !== "retry") {
    return NextResponse.json({ error: 'Action must be "cancel" or "retry".' }, { status: 400 });
  }

  // Fetch current state
  const { data: job, error: fetchErr } = await authed.supabase
    .from("jobs")
    .select("*")
    .eq("id", id)
    .eq("owner_id", authed.user.id)
    .single();

  if (fetchErr || !job) {
    return NextResponse.json({ error: "Job not found." }, { status: 404 });
  }

  if (action === "cancel") {
    if (["completed", "failed", "cancelled"].includes(job.status)) {
      return NextResponse.json(
        { error: `Cannot cancel job in "${job.status}" state.` },
        { status: 400 }
      );
    }
    const { data: updated, error: updateErr } = await authed.supabase
      .from("jobs")
      .update({
        cancel_requested: true,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .eq("owner_id", authed.user.id)
      .select("*")
      .single();

    if (updateErr) throw updateErr;
    return NextResponse.json({ job: updated as Job });
  }

  // Action === 'retry'
  if (["queued", "running"].includes(job.status)) {
    return NextResponse.json(
      { error: `Cannot retry job currently in "${job.status}" state.` },
      { status: 400 }
    );
  }

  const { data: updated, error: updateErr } = await authed.supabase
    .from("jobs")
    .update({
      status: "queued",
      attempts: 0,
      error: null,
      result: null,
      cancel_requested: false,
      worker_id: null,
      available_at: new Date().toISOString(),
      started_at: null,
      finished_at: null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("owner_id", authed.user.id)
    .select("*")
    .single();

  if (updateErr) throw updateErr;
  kickWorker();
  return NextResponse.json({ job: updated as Job });
}
