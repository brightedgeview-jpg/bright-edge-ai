/**
 * BRIGHT EDGE AI — Next.js instrumentation hook.
 *
 * Runs once when the server process boots. Used to start the background
 * queue worker in the Node runtime (never in edge middleware or the
 * browser bundle). The worker also re-queues jobs that were left 'running'
 * by a previous process, making it restart-safe.
 */

export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  try {
    const { isSupabaseConfigured } = await import("@/lib/config");
    if (!isSupabaseConfigured) {
      console.warn("[instrumentation] Supabase not configured — queue worker not started.");
      return;
    }
    const { ensureWorkerStarted } = await import("@/lib/ai/queue");
    ensureWorkerStarted();
    console.log("[instrumentation] Queue worker started.");
  } catch (err) {
    console.error("[instrumentation] Failed to start queue worker:", err);
  }
}
