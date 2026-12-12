/**
 * BRIGHT EDGE AI — Job handlers (queue → feature bridge).
 *
 * Runs inside the queue worker with the SERVICE-ROLE client. Every DB write
 * is explicitly scoped with ctx.ownerId (the claimed job's owner) — the
 * service role bypasses RLS, so ownership discipline here is what keeps
 * tenant isolation intact.
 *
 * PHASE 02 scope: one job type, `ai.test_gateway`, which proves the whole
 * queue path (insert → claim → execute → persist result) with a REAL
 * FreeLLMAPI request. Website generation/editing/testing handlers arrive
 * with Phase 03 and are intentionally not registered yet.
 *
 * Cancellation is honoured via ctx.isCancelled() before execution starts.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { AiError } from "@/lib/ai/client";
import { chatWithResolution } from "@/lib/ai/models";
import { getOwnerPreferences } from "@/lib/ai/preferences";

export interface JobHandlerContext {
  /** Service-role client (worker-only). */
  supabase: SupabaseClient;
  jobId: string;
  ownerId: string;
  workerId: string;
  isCancelled: () => Promise<boolean>;
}

export const JOB_TYPES = ["ai.test_gateway", "website.generate", "website.edit"] as const;
export type JobType = (typeof JOB_TYPES)[number];

export function isJobType(value: unknown): value is JobType {
  return typeof value === "string" && (JOB_TYPES as readonly string[]).includes(value);
}

export async function handleJob(
  type: string,
  payload: Record<string, unknown>,
  ctx: JobHandlerContext
): Promise<Record<string, unknown>> {
  switch (type as JobType) {
    case "ai.test_gateway":
      return runTestGateway(payload, ctx);
    case "website.generate":
      return runWebsiteGenerate(payload, ctx);
    case "website.edit":
      return runWebsiteEdit(payload, ctx);
    default:
      throw new Error(`Unknown job type: ${type}`);
  }
}

/* ── ai.test_gateway ─────────────────────────────────────────────────────── */

async function runTestGateway(
  _payload: Record<string, unknown>,
  ctx: JobHandlerContext
): Promise<Record<string, unknown>> {
  if (await ctx.isCancelled()) {
    throw new AiError("cancelled", "Test gateway job was cancelled before execution.");
  }

  const prefs = await getOwnerPreferences(ctx.supabase, ctx.ownerId);

  const resolved = await chatWithResolution(
    "fast",
    null,
    prefs?.fast_model ?? null,
    {
      messages: [{ role: "user", content: "Reply with exactly: gateway ok" }],
      maxTokens: 10,
      temperature: 0,
    }
  );

  return {
    model: resolved.result.model,
    resolvedReason: resolved.resolved.reason,
    attempts: resolved.attempts,
    content: resolved.result.content?.trim() ?? "",
  };
}

/* ── website.generate ────────────────────────────────────────────────────── */

async function runWebsiteGenerate(
  payload: Record<string, unknown>,
  ctx: JobHandlerContext
): Promise<Record<string, unknown>> {
  if (await ctx.isCancelled()) {
    throw new AiError("cancelled", "Website generation was cancelled before execution.");
  }

  console.log("[runWebsiteGenerate] Starting for job:", ctx.jobId);

  const prefs = await getOwnerPreferences(ctx.supabase, ctx.ownerId);
  console.log("[runWebsiteGenerate] Preferences:", prefs);

  let resolved;
  try {
    resolved = await chatWithResolution(
      "fast",
      null,
      prefs?.fast_model ?? null,
      {
        messages: [
          {
            role: "user",
            content:
              "Generate a complete responsive single-page website HTML with Tailwind CSS. " +
              "Business info: " +
              JSON.stringify(payload) +
              ". Output ONLY the complete HTML string — no analysis, no conversation, no markdown formatting, no triple-backtick code blocks. The HTML must include <head> with meta charset/viewport, Tailwind CDN, and body with these sections: header (logo+nav), hero (headline+CTA), services (3 cards), about (paragraph+bullets), contact (form+address), footer. All classes must be Tailwind responsive. No JS needed beyond what Tailwind provides. Make it complete and substantial.",
          },
        ],
        maxTokens: 3000,
        temperature: 0,
      }
    );
  } catch (err) {
    const e = err as Error;
    console.error("[runWebsiteGenerate] chatWithResolution error:", e);
    console.error("[runWebsiteGenerate] error name:", e.name);
    console.error("[runWebsiteGenerate] error message:", e.message);
    console.error("[runWebsiteGenerate] error kind:", (e as any).kind);
    console.error("[runWebsiteGenerate] error stack:", e.stack);
    throw e;
  }

  console.log("[runWebsiteGenerate] Resolved model:", resolved?.result?.model);
  console.log("[runWebsiteGenerate] Resolved reason:", resolved?.resolved?.reason);

  const htmlContent = resolved.result.content?.trim() ?? "";
  if (!htmlContent) {
    throw new AiError("server", "Website generation produced no HTML content.", 500);
  }

  console.log("[runWebsiteGenerate] HTML length:", htmlContent.length);

  // Persist to DB: create website row + version
  const baseSlug = (payload.business_name as string || "website")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  const slug = `${baseSlug}-${Date.now().toString(36)}`;

  console.log("[runWebsiteGenerate] Inserting website row...");
  const { data: website, error: websiteErr } = await ctx.supabase
    .from("websites")
    .insert({
      owner_id: ctx.ownerId,
      name: payload.business_name as string || "Generated Website",
      slug: slug,
      business_name: payload.business_name as string || null,
      business_description: payload.business_description as string || null,
      industry: payload.industry as string || null,
      services: payload.services as string || null,
      target_audience: payload.target_audience as string || null,
      design_notes: payload.design_notes as string || null,
      status: "draft" as const,
    })
    .select("*")
    .single();

  if (websiteErr) {
    console.error("[runWebsiteGenerate] Website insert error:", websiteErr);
    throw websiteErr;
  }

  console.log("[runWebsiteGenerate] Website created:", website.id);

  // Store as a website version
  console.log("[runWebsiteGenerate] Inserting website version...");
  const { error: versionErr } = await ctx.supabase
    .from("website_versions")
    .insert({
      website_id: website.id,
      owner_id: ctx.ownerId,
      version: (website.generation_count ?? 0) + 1,
      content: JSON.stringify({ files: { "index.html": htmlContent } }),
      source: "generate",
      prompt: JSON.stringify(payload),
      job_id: ctx.jobId,
    });

  if (versionErr) {
    console.error("[runWebsiteGenerate] Version insert error:", versionErr);
    throw versionErr;
  }

  console.log("[runWebsiteGenerate] Version created");

  // Update generation count
  console.log("[runWebsiteGenerate] Updating generation count...");
  await ctx.supabase
    .from("websites")
    .update({ generation_count: (website.generation_count ?? 0) + 1 })
    .eq("id", website.id);

  console.log("[runWebsiteGenerate] Done");

  return {
    websiteId: website.id,
    version: website.generation_count + 1,
    model: resolved.result.model,
    resolvedReason: resolved.resolved.reason,
    attempts: resolved.attempts,
    content: htmlContent,
  };
}

/* ── website.edit ───────────────────────────────────────────────────────── */

async function runWebsiteEdit(
  payload: Record<string, unknown>,
  ctx: JobHandlerContext
): Promise<Record<string, unknown>> {
  if (await ctx.isCancelled()) {
    throw new AiError("cancelled", "Website edit was cancelled before execution.");
  }

  console.log("[runWebsiteEdit] Starting for job:", ctx.jobId);

  const { websiteId, version, editInstructions } = payload as {
    websiteId: string;
    version?: number;
    editInstructions: string;
  };

  if (!websiteId || !editInstructions) {
    throw new AiError("bad_request", "websiteId and editInstructions are required.", 400);
  }

  // Load current website version
  const { data: currentVersion, error: loadErr } = await ctx.supabase
    .from("website_versions")
    .select("version, content, source, prompt")
    .eq("website_id", websiteId)
    .order("version", { ascending: false })
    .limit(1)
    .single();

  if (loadErr) throw loadErr;

  const currentContent = currentVersion?.content
    ? (typeof currentVersion.content === "string"
        ? JSON.parse(currentVersion.content)
        : currentVersion.content)
    : { files: {} };

  const resolved = await chatWithResolution(
    "fast",
    null,
    null,
    {
      messages: [
        {
          role: "user",
          content:
            "Edit the following website HTML according to the instructions. " +
            "Output ONLY the complete updated HTML string — no analysis, no conversation, no markdown, no triple-backtick code blocks. " +
            "The HTML must include <head> with meta charset/viewport, Tailwind CDN, and keep all existing sections unless instructed to remove them. " +
            "Current website content (index.html file): " +
            (currentContent.files?.["index.html"] ? currentContent.files["index.html"].slice(0, 2000) : "empty") +
            ". Edit instructions: " +
            editInstructions +
            ". Output only the new HTML string. Make it complete and substantial.",
        },
      ],
      maxTokens: 3000,
      temperature: 0,
    }
  );

  const newHtml = resolved.result.content?.trim() ?? "";
  if (!newHtml) {
    throw new AiError("server", "Website edit produced no HTML content.", 500);
  }

  // Create new version
  const newVersionNum = (currentVersion?.version ?? 0) + 1;
  console.log("[runWebsiteEdit] Inserting website version...");
  const { error: versionErr } = await ctx.supabase
    .from("website_versions")
    .insert({
      website_id: websiteId,
      owner_id: ctx.ownerId,
      version: newVersionNum,
      content: JSON.stringify({ files: { "index.html": newHtml } }),
      source: "edit",
      prompt: editInstructions,
      job_id: ctx.jobId,
    });

  if (versionErr) throw versionErr;

  // Update edit count on website
  await ctx.supabase
    .from("websites")
    .update({ edit_count: 1 })
    .eq("id", websiteId);

  // Update last_error if empty
  await ctx.supabase
    .from("websites")
    .update({ last_error: null })
    .eq("id", websiteId);

  return {
    websiteId,
    version: newVersionNum,
    model: resolved.result.model,
    resolvedReason: resolved.resolved.reason,
    attempts: resolved.attempts,
    content: newHtml,
  };
}

/* ── Shared helpers ─────────────────────────────────────────────────────── */