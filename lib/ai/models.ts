/**
 * BRIGHT EDGE AI — Model registry and selection policy.
 *
 * Model ids are NEVER invented: every id must come from the live
 * FreeLLMAPI /v1/models response, which is verified before every request
 * (see `resolveModel` and `ai.assertAllowedModel`).
 *
 * Free-only mode is enforced here, not merely displayed:
 * - Bright Edge may only call FreeLLMAPI, which aggregates free provider
 *   tiers exclusively.
 * - Only model ids present on the live gateway are eligible — an unknown
 *   or unavailable id is an error, never silently replaced with something
 *   outside the returned list.
 * - Preference resolution walks a candidate list of REAL ids (each verified
 *   in the live model list on 2026-12-11) and stops with `no_eligible_model`
 *   if none are available — it never falls back to a paid or unknown model.
 */

import {
  ai,
  AiError,
  type ChatMessage,
  type ChatResult,
  type GatewayModel,
  type StreamEvent,
} from "@/lib/ai/client";

export type ModelPreference = "best_free" | "fast" | "coding" | "manual";

export interface ResolvedModel {
  model: GatewayModel;
  preference: ModelPreference;
  /** How the model was chosen (for logs / UI transparency). */
  reason: string;
}

/**
 * Candidate model ids per preference, in priority order. Every id is a real
 * gateway id; the live list is the source of truth at request time.
 */
const PREFERENCE_CANDIDATES: Record<Exclude<ModelPreference, "manual">, string[]> = {
  // General-purpose, high quality — ordered by capability for agency work.
  best_free: [
    "gpt-oss-120b",
    "glm-5.3-flash",
    "gemini-3.5-flash",
    "qwen3.5-397b",
    "nemotron-3.5-super-vl",
    "llama-4-scout",
    "mistral-large-4",
  ],
  // Low-latency small models for snappy chat.
  fast: [
    "gemini-2.5-flash-lite",
    "gemini-flash-lite",
    "gpt-oss-20b",
    "llama-3.2-3b",
    "qwen3.5-0.8b",
    "lfm3-1.7b",
  ],
  // Code-heavy models for website generation and editing.
  coding: [
    "qwen2.5-coder-32b",
    "codestral-2508",
    "codestral",
    "mistral-code",
    "glm-4.7-flash",
    "gpt-oss-120b",
  ],
};

export interface ModelListResult {
  models: GatewayModel[];
  total: number;
  available: number;
  reachable: boolean;
  error: string | null;
}

/** List models with reachability summary — never throws. */
export async function listModelsWithStatus(force = false): Promise<ModelListResult> {
  try {
    const models = await ai.listModels(force);
    return {
      models,
      total: models.length,
      available: models.filter((m) => m.available !== false).length,
      reachable: true,
      error: null,
    };
  } catch (error) {
    const aiError = error instanceof AiError ? error : new AiError("unknown", String(error));
    return { models: [], total: 0, available: 0, reachable: false, error: aiError.publicMessage };
  }
}

/**
 * Resolve which concrete model to use for a preference. Always validated
 * against the live gateway list.
 *
 * `pinnedModelId` (from the owner's ai_preferences row) is tried first when
 * given; if it is unknown or unavailable the resolver continues down the
 * verified candidate list — it never substitutes a model outside the lists.
 */
export async function resolveModel(
  preference: ModelPreference,
  manualModelId?: string | null,
  pinnedModelId?: string | null
): Promise<ResolvedModel> {
  if (preference === "manual") {
    if (!manualModelId) {
      throw new AiError(
        "no_eligible_model",
        "Manual model selection is active but no model has been chosen. Pick one in Settings → AI Models."
      );
    }
    const model = await ai.getModel(manualModelId);
    if (!model) {
      throw new AiError(
        "model_not_found",
        `Selected model "${manualModelId}" is not offered by the gateway. Choose a model listed in Settings → AI Models.`,
        404
      );
    }
    if (model.available === false) {
      throw new AiError(
        "model_unavailable",
        `Selected model "${manualModelId}" is unavailable right now (${model.unavailable_reason ?? "unknown reason"}).`
      );
    }
    return { model, preference, reason: "manual selection" };
  }

  // Preference pinned to a specific model in Settings, if the owner chose one.
  const candidates = [...(pinnedModelId ? [pinnedModelId] : []), ...PREFERENCE_CANDIDATES[preference]];
  const unavailable: string[] = [];

  for (const id of candidates) {
    const model = await ai.getModel(id);
    if (!model) continue; // id no longer offered by the gateway
    if (model.available === false) {
      unavailable.push(id);
      continue;
    }
    return {
      model,
      preference,
      reason: unavailable.length
        ? `${preference}: skipped unavailable [${unavailable.join(", ")}]`
        : pinnedModelId && model.id === pinnedModelId
          ? `${preference}: owner-pinned model`
          : `${preference}: first available candidate`,
    };
  }

  throw new AiError(
    "no_eligible_model",
    `No eligible free model is currently available for the "${preference}" preference (checked: ${candidates.join(", ")}). Stopping instead of falling back to an unknown or paid model.`
  );
}

export function modelDisplayName(model: GatewayModel): string {
  return model.name ?? model.id;
}

/* ── Call-level resolution ────────────────────────────────────────────────
 *
 * The gateway's /v1/models `available` flag is catalog metadata and does not
 * always reflect live provider-key status — a model can be marked available
 * yet fail at call time ("No provider key is set up for any provider that
 * has this model"). Resolution therefore happens AT the call: walk the same
 * verified candidate list and move to the next candidate when the gateway
 * rejects the current one BEFORE any output has been produced.
 *
 * Hard rules, unchanged:
 * - Only ids from the live gateway list are ever tried.
 * - A manually selected model is never silently substituted — it fails
 *   honestly so the owner can pick another.
 * - Systemic failures (not configured, auth, network, cancellation) stop
 *   immediately; trying other models cannot help.
 * - Once any content has streamed to the user, a failure is surfaced as-is
 *   — no invisible mid-stream restarts.
 */

type AiErrorKind = AiError["kind"];

/** Kinds meaning "this model/request failed; another candidate may work". */
const MODEL_FALLBACK_KINDS: ReadonlySet<AiErrorKind> = new Set([
  "model_not_found",
  "model_unavailable",
  "bad_request",
  "server",
  "rate_limit",
  "timeout",
  "unknown",
]);

interface ResolvedChatOptions {
  messages: ChatMessage[];
  maxTokens?: number;
  temperature?: number;
  stop?: string[];
  signal?: AbortSignal;
  timeoutMs?: number;
}

export interface ResolvedChat {
  result: ChatResult;
  resolved: ResolvedModel;
  /** Ordered trail of candidates that were tried and rejected first. */
  attempts: string[];
}

/** Ordered candidate ids for a preference: owner pin first, then the list. */
function candidateIds(
  preference: Exclude<ModelPreference, "manual">,
  pinnedModelId: string | null | undefined
): string[] {
  return [pinnedModelId, ...PREFERENCE_CANDIDATES[preference]].filter(
    (id): id is string => typeof id === "string" && id.trim() !== ""
  );
}

function idsFor(
  preference: ModelPreference,
  manualModelId: string | null | undefined,
  pinnedModelId: string | null | undefined
): string[] {
  if (preference === "manual") {
    return manualModelId && manualModelId.trim() !== "" ? [manualModelId] : [];
  }
  return candidateIds(preference, pinnedModelId);
}

function noCandidatesError(preference: ModelPreference): AiError {
  return new AiError(
    "no_eligible_model",
    preference === "manual"
      ? "Manual model selection is active but no model has been chosen. Pick one in Settings → AI Models."
      : `No candidate models are configured for the "${preference}" preference.`
  );
}

function exhaustedError(preference: ModelPreference, attempts: string[]): AiError {
  return new AiError(
    "no_eligible_model",
    `No eligible free model could serve this request for the "${preference}" preference` +
      (attempts.length ? ` (attempted: ${attempts.join("; ")})` : "") +
      ". Stopping instead of falling back to an unknown or paid model."
  );
}

/**
 * Non-streaming chat with full resolution: preferences → live allowlist →
 * call. Model-level failures transparently advance to the next verified
 * candidate; systemic failures and manual selections surface honestly.
 */
export async function chatWithResolution(
  preference: ModelPreference,
  manualModelId: string | null | undefined,
  pinnedModelId: string | null | undefined,
  options: ResolvedChatOptions
): Promise<ResolvedChat> {
  const ids = idsFor(preference, manualModelId, pinnedModelId);
  if (ids.length === 0) throw noCandidatesError(preference);

  const attempts: string[] = [];
  for (const id of ids) {
    const model = await ai.getModel(id);
    if (!model) {
      attempts.push(`${id}: not on the live gateway`);
      continue;
    }
    if (model.available === false) {
      attempts.push(`${id}: gateway reports unavailable (${model.unavailable_reason ?? "unknown"})`);
      continue;
    }
    try {
      const result = await ai.chat({
        model: id,
        messages: options.messages,
        maxTokens: options.maxTokens,
        temperature: options.temperature,
        stop: options.stop,
        signal: options.signal,
        timeoutMs: options.timeoutMs,
      });
      return {
        result,
        resolved: {
          model,
          preference,
          reason: preference === "manual"
            ? "manual selection"
            : attempts.length > 0
              ? `${preference}: served by "${id}" after failed attempts [${attempts.join("; ")}]`
              : pinnedModelId === id
                ? `${preference}: owner-pinned model`
                : `${preference}: first available candidate`,
        },
        attempts,
      };
    } catch (error) {
      const aiError = error instanceof AiError ? error : new AiError("unknown", String(error));
      if (!MODEL_FALLBACK_KINDS.has(aiError.kind)) throw aiError; // systemic — stop
      attempts.push(`${id}: ${aiError.kind} (${aiError.message.slice(0, 120)})`);
      if (options.signal?.aborted) throw aiError;
    }
  }

  throw exhaustedError(preference, attempts);
}

/**
 * Streaming chat with the same resolution policy. A candidate is only
 * "committed" once it produces output; a model-level error before the first
 * content/reasoning event transparently advances to the next candidate.
 */
export async function* streamWithResolution(
  preference: ModelPreference,
  manualModelId: string | null | undefined,
  pinnedModelId: string | null | undefined,
  options: ResolvedChatOptions
): AsyncGenerator<StreamEvent> {
  const ids = idsFor(preference, manualModelId, pinnedModelId);
  if (ids.length === 0) {
    yield { type: "error", error: noCandidatesError(preference) };
    return;
  }

  const attempts: string[] = [];
  for (const id of ids) {
    const model = await ai.getModel(id);
    if (!model) {
      attempts.push(`${id}: not on the live gateway`);
      continue;
    }
    if (model.available === false) {
      attempts.push(`${id}: gateway reports unavailable (${model.unavailable_reason ?? "unknown"})`);
      continue;
    }

    let committed = false;
    try {
      for await (const event of ai.stream({
        model: id,
        messages: options.messages,
        maxTokens: options.maxTokens,
        temperature: options.temperature,
        stop: options.stop,
        signal: options.signal,
        timeoutMs: options.timeoutMs,
      })) {
        if (!committed && event.type === "error") {
          if (!MODEL_FALLBACK_KINDS.has(event.error.kind)) {
            yield event; // systemic — surface as-is
            return;
          }
          attempts.push(`${id}: ${event.error.kind} (${event.error.message.slice(0, 120)})`);
          break; // try the next verified candidate
        }
        if (event.type === "content" || event.type === "reasoning") committed = true;
        yield event;
      }
      return; // stream completed (done, or a post-commit error already yielded)
    } catch (error) {
      // ai.stream yields errors as events; a throw here is a bug or abort.
      const aiError = error instanceof AiError ? error : new AiError("unknown", String(error));
      yield { type: "error", error: aiError };
      return;
    }
  }

  yield { type: "error", error: exhaustedError(preference, attempts) };
}
