/**
 * BRIGHT EDGE AI — AI model preferences (per-owner, DB-backed).
 *
 * Preferences pin which live gateway model each role uses. Every id written
 * here is validated against the live FreeLLMAPI /v1/models list at save time
 * (free-only allowlist: unknown ids are rejected, never stored "for later").
 * A preference of null means "resolve dynamically" (see lib/ai/models.ts).
 */

import { getAuthedRequest } from "@/lib/api/auth";
import { ai, AiError } from "@/lib/ai/client";
import type { AiPreferencesRow } from "@/lib/types";

export const PREFERENCE_FIELDS = [
  "best_free_model",
  "fast_model",
  "coding_model",
  "manual_model",
] as const;

export type PreferenceField = (typeof PREFERENCE_FIELDS)[number];

export function isPreferenceField(value: unknown): value is PreferenceField {
  return typeof value === "string" && (PREFERENCE_FIELDS as readonly string[]).includes(value);
}

/** Preferences of the authenticated user, or null when unset/unauthenticated. */
export async function getAiPreferences(): Promise<AiPreferencesRow | null> {
  const authed = await getAuthedRequest();
  if (!authed) return null;

  const { data, error } = await authed.supabase
    .from("ai_preferences")
    .select("*")
    .eq("owner_id", authed.user.id)
    .maybeSingle();

  if (error) throw error;
  return (data as AiPreferencesRow) ?? null;
}

export interface PreferencePatch {
  best_free_model?: string | null;
  fast_model?: string | null;
  coding_model?: string | null;
  manual_model?: string | null;
}

/**
 * Upsert preferences for the authenticated user. Every non-null model id is
 * verified against the live gateway list first: unknown ids → 404-style
 * error, currently-unavailable ids are stored but reported (they resolve
 * dynamically again if the gateway marks them unavailable later).
 */
export async function upsertAiPreferences(
  patch: PreferencePatch
): Promise<{ preferences: AiPreferencesRow; warnings: string[] }> {
  const authed = await getAuthedRequest();
  if (!authed) throw new AiError("auth", "Unauthenticated.", 401);

  const warnings: string[] = [];
  const clean: PreferencePatch = {};

  for (const field of PREFERENCE_FIELDS) {
    if (!(field in patch)) continue;
    const modelId = patch[field];
    if (modelId == null || modelId === "") {
      clean[field] = null; // explicit reset to dynamic resolution
      continue;
    }
    const model = await ai.getModel(modelId);
    if (!model) {
      throw new AiError(
        "model_not_found",
        `Model "${modelId}" is not offered by FreeLLMAPI — only live /v1/models ids may be saved.`,
        404
      );
    }
    if (model.available === false) {
      warnings.push(`${field}: "${modelId}" is currently unavailable (${model.unavailable_reason ?? "unknown"}); saved, but dynamic fallback applies until it returns.`);
    }
    clean[field] = modelId;
  }

  const { data, error } = await authed.supabase
    .from("ai_preferences")
    .upsert(
      { owner_id: authed.user.id, ...clean },
      { onConflict: "owner_id" }
    )
    .select("*")
    .single();

  if (error) throw error;
  return { preferences: data as AiPreferencesRow, warnings };
}

/** Clear all pins — every role returns to dynamic resolution. */
export async function resetAiPreferences(): Promise<AiPreferencesRow> {
  const authed = await getAuthedRequest();
  if (!authed) throw new AiError("auth", "Unauthenticated.", 401);

  const { data, error } = await authed.supabase
    .from("ai_preferences")
    .upsert(
      {
        owner_id: authed.user.id,
        best_free_model: null,
        fast_model: null,
        coding_model: null,
        manual_model: null,
      },
      { onConflict: "owner_id" }
    )
    .select("*")
    .single();

  if (error) throw error;
  return data as AiPreferencesRow;
}

/**
 * Get preferences for a specific owner_id using a service-role client.
 * Used by queue workers that run with service-role credentials.
 */
export async function getOwnerPreferences(
  supabase: any, // SupabaseClient with service-role
  ownerId: string
): Promise<AiPreferencesRow | null> {
  const { data, error } = await supabase
    .from("ai_preferences")
    .select("*")
    .eq("owner_id", ownerId)
    .maybeSingle();

  if (error) throw error;
  return (data as AiPreferencesRow) ?? null;
}
