/**
 * BRIGHT EDGE AI — DB-backed job queue worker.
 *
 * Design (matches supabase/migrations/0002_ai.sql):
 * - Jobs persist in `public.jobs`; the worker claims them atomically via
 *   `claim_job(worker_id)` (FOR UPDATE SKIP LOCKED, SECURITY DEFINER).
 * - Single-instance, concurrency-1 by design: one long-running loop inside
 *   the Next.js node process. Started lazily on server boot
 *   (instrumentation.ts) and re-kicked after every job insert.
 * - Restart-safe: on boot it calls `requeue_running_jobs()` so jobs left
 *   'running' by a previous process are retried; per-job retries use
 *   exponential backoff via `available_at`, up to `max_attempts`.
 * - The worker runs with the service-role client (claim_job is SECURITY
 *   DEFINER across owners) and handlers MUST scope every write with the
 *   claimed job's owner_id.
 * - Cancellation: the API sets `cancel_requested`; the worker checks it
 *   before starting a job and between stages via AgentContext.isCancelled.
 *
 * The FreeLLMAPI key is only ever touched inside lib/ai/client — never here.
 */

import { getAdminClient } from "@/lib/supabase/admin";
import type { Job } from "@/lib/types";
import { handleJob, type JobHandlerContext } from "@/lib/ai/handlers";

const POLL_INTERVAL_MS = 2_000;
const ERROR_BACKOFF_MS = 5_000;
const MAX_BACKOFF_MS = 60_000;

let started = false;
let loop: Promise<void> | null = null;
/** Idempotent lazy start — safe to call from anywhere on the server. */
export function ensureWorkerStarted(): void {
  if (started) return;
  started = true;
  loop = runWorkerLoop().catch((err) => {
    console.error("[queue] worker crashed:", err);
    started = false; // allow a later kick to revive it
  });
}

/** Fire-and-forget "wake up" after a job is inserted; no-op if looping. */
export function kickWorker(): void {
  ensureWorkerStarted();
}

async function runWorkerLoop(): Promise<void> {
  const supabase = getAdminClient();
  const workerId = `worker-${process.pid}-${Date.now().toString(36)}`;

  // Restart recovery: requeue jobs abandoned by a previous process.
  try {
    const { data: requeued, error } = await supabase.rpc("requeue_running_jobs");
    if (error) throw error;
    if (requeued > 0) console.log(`[queue] requeued ${requeued} interrupted job(s)`);
  } catch (err) {
    console.error("[queue] requeue_running_jobs failed:", err);
  }

  while (true) {
    let claimed: Job | null = null;
    try {
      const { data, error } = await supabase.rpc("claim_job", { p_worker_id: workerId });
      if (error) throw error;
      // claim_job returns a row or null; but PostgREST may return an object with null fields
      const row = data as Record<string, unknown> | null;
      if (row && row.id && typeof row.id === "string") {
        claimed = row as unknown as Job;
      }
    } catch (err) {
      console.error("[queue] claim_job failed:", err);
      await sleep(POLL_INTERVAL_MS * 2);
      continue;
    }

    if (!claimed || !claimed.id) {
      // Idle: yield to the event loop; a kick wakes nothing (we poll).
      await sleep(POLL_INTERVAL_MS);
      continue;
    }

    await processJob(supabase, claimed, workerId);
  }
}

async function processJob(supabase: ReturnType<typeof getAdminClient>, job: Job, workerId: string): Promise<void> {
  // Cancelled while queued?
  const { data: fresh } = await supabase
    .from("jobs")
    .select("cancel_requested")
    .eq("id", job.id)
    .single();
  if (fresh?.cancel_requested) {
    await finalizeCancelled(supabase, job.id);
    return;
  }

  const isCancelled = async (): Promise<boolean> => {
    try {
      const { data } = await supabase
        .from("jobs")
        .select("cancel_requested")
        .eq("id", job.id)
        .single();
      return Boolean(data?.cancel_requested);
    } catch {
      return false;
    }
  };

  const ctx: JobHandlerContext = {
    supabase,
    jobId: job.id,
    ownerId: job.owner_id,
    workerId,
    isCancelled,
  };

  try {
    const result = await handleJob(job.type, job.payload ?? {}, ctx);
    await supabase
      .from("jobs")
      .update({
        status: "completed",
        result,
        error: null,
        finished_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", job.id);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);

    if (await isCancelled()) {
      await finalizeCancelled(supabase, job.id);
      return;
    }

    // Retry with backoff unless attempts are exhausted.
    const { data: current } = await supabase
      .from("jobs")
      .select("attempts, max_attempts")
      .eq("id", job.id)
      .single();
    const attempts = current?.attempts ?? job.attempts;
    const exhausted = attempts >= (current?.max_attempts ?? job.max_attempts);

    await supabase
      .from("jobs")
      .update({
        status: exhausted ? "failed" : "queued",
        error: message.slice(0, 2000),
        worker_id: null,
        available_at: exhausted
          ? null
          : new Date(Date.now() + Math.min(ERROR_BACKOFF_MS * attempts, MAX_BACKOFF_MS)).toISOString(),
        finished_at: exhausted ? new Date().toISOString() : null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", job.id);

    console.error(`[queue] job ${job.id} (${job.type}) ${exhausted ? "failed permanently" : "scheduled for retry"}:`, message);
  }
}

async function finalizeCancelled(supabase: ReturnType<typeof getAdminClient>, jobId: string): Promise<void> {
  await supabase
    .from("jobs")
    .update({
      status: "cancelled",
      cancel_requested: true,
      worker_id: null,
      finished_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", jobId);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
