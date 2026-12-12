/**
 * BRIGHT EDGE AI — Central FreeLLMAPI client.
 *
 * The ONLY AI gateway used by the entire application. Every AI feature
 * (chat, agents, website generation, editing) must go through this module —
 * never implement a separate model connection elsewhere.
 *
 * Design notes, verified against the live gateway (OpenAPI 0.4.1):
 * - OpenAI-compatible: POST /v1/chat/completions (stream via SSE `data:` chunks).
 * - Auth: `Authorization: Bearer <key>` — key lives server-side only.
 * - Unauthenticated requests → 401. Unknown model → 404 (often empty body).
 * - Rate limits → 429 (honour Retry-After); the gateway also fails over
 *   between free providers internally, but callers must still handle 429s.
 * - Some models emit `delta.reasoning_content` alongside `delta.content`.
 * - GET /v1/models returns availability metadata per model.
 * - GET /v1/usage returns monthly usage totals.
 *
 * Security: the API key is never returned, logged, or included in errors.
 * Request/response contents are never logged — only counts and durations.
 */

import { freellmApiBaseUrl, freellmApiKey, isFreellmConfigured } from "@/lib/config";

/* ── Errors ─────────────────────────────────────────────────────────────── */

export type AiErrorKind =
  | "not_configured"
  | "auth"
  | "rate_limit"
  | "timeout"
  | "network"
  | "bad_request"
  | "model_not_found"
  | "model_unavailable"
  | "no_eligible_model"
  | "server"
  | "cancelled"
  | "unknown";

export class AiError extends Error {
  kind: AiErrorKind;
  status?: number;
  retryAfterMs?: number;

  constructor(kind: AiErrorKind, message: string, status?: number, retryAfterMs?: number) {
    super(message);
    this.name = "AiError";
    this.kind = kind;
    this.status = status;
    this.retryAfterMs = retryAfterMs;
  }

  /** Whether a retry has any chance of succeeding. */
  get retryable(): boolean {
    return (
      this.kind === "rate_limit" ||
      this.kind === "timeout" ||
      this.kind === "network" ||
      this.kind === "server"
    );
  }

  /** Safe, client-presentable message (never contains credentials). */
  get publicMessage(): string {
    switch (this.kind) {
      case "not_configured":
        return "The AI gateway is not configured. Add FREELLMAPI_API_KEY to the server environment.";
      case "auth":
        return "The AI gateway rejected the API key. Check FREELLMAPI_API_KEY on the server.";
      case "rate_limit":
        return "The AI gateway is rate-limited right now. Try again shortly.";
      case "timeout":
        return "The AI request timed out. Try again, or use a smaller request.";
      case "network":
        return "Could not reach the AI gateway. Make sure FreeLLMAPI is running locally.";
      case "model_not_found":
        return "The selected model is not available on the gateway.";
      case "model_unavailable":
        return "The selected model is currently unavailable on the gateway.";
      case "no_eligible_model":
        return "No eligible free model is available for this request. Stopping rather than falling back.";
      default:
        return this.message || "The AI request failed.";
    }
  }
}

/* ── Types ──────────────────────────────────────────────────────────────── */

export interface GatewayModel {
  id: string;
  name?: string;
  owned_by?: string;
  context_window?: number | null;
  max_context_window?: number | null;
  available?: boolean;
  unavailable_reason?: string | null;
  execution_status?: string;
  supported_parameters?: string[];
}

export interface GatewayUsage {
  month: string;
  resetsAt: string | null;
  requests: number;
  tokens: number;
  byPlatform: Array<{ platform: string; requests: number; tokens: number }>;
}

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface UsageInfo {
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
}

export interface ChatResult {
  id: string | null;
  /** Model that actually served the request (the router may pick one). */
  model: string;
  content: string;
  reasoning: string;
  finishReason: string | null;
  usage: UsageInfo | null;
  durationMs: number;
}

export type StreamEvent =
  | { type: "model"; model: string }
  | { type: "content"; text: string }
  | { type: "reasoning"; text: string }
  | { type: "done"; result: ChatResult }
  | { type: "error"; error: AiError };

export interface ChatOptions {
  model: string;
  messages: ChatMessage[];
  maxTokens?: number;
  temperature?: number;
  stop?: string[];
  /** Caller cancellation — checked between retries and during streaming. */
  signal?: AbortSignal;
  timeoutMs?: number;
  maxRetries?: number;
}

interface FetchOptions {
  timeoutMs: number;
  signal?: AbortSignal;
  maxRetries: number;
}

const DEFAULT_TIMEOUT_MS = 120_000;
const MODEL_CACHE_TTL_MS = 30_000;

/* ── Client ─────────────────────────────────────────────────────────────── */

class FreeLLMClient {
  private modelCache: { models: GatewayModel[]; at: number } | null = null;
  /** Timestamp of the last successful gateway request (module lifetime). */
  lastSuccessAt: number | null = null;
  lastError: string | null = null;

  get configured(): boolean {
    return isFreellmConfigured;
  }

  /* ── Model listing ── */

  async listModels(force = false): Promise<GatewayModel[]> {
    if (!force && this.modelCache && Date.now() - this.modelCache.at < MODEL_CACHE_TTL_MS) {
      return this.modelCache.models;
    }
    const body = await this.requestJson<{ data?: GatewayModel[] }>(
      "GET",
      "/models",
      undefined,
      { timeoutMs: 15_000, maxRetries: 1 }
    );
    const models = Array.isArray(body?.data) ? body.data : [];
    this.modelCache = { models, at: Date.now() };
    return models;
  }

  async getModel(id: string): Promise<GatewayModel | null> {
    const models = await this.listModels();
    return models.find((m) => m.id === id) ?? null;
  }

  /** Assert a model id exists on the live gateway (free-only allowlist). */
  async assertAllowedModel(id: string): Promise<GatewayModel> {
    const models = await this.listModels();
    const model = models.find((m) => m.id === id);
    if (!model) {
      throw new AiError(
        "model_not_found",
        `Model "${id}" is not offered by FreeLLMAPI. Only models returned by /v1/models may be used.`,
        404
      );
    }
    if (model.available === false) {
      throw new AiError(
        "model_unavailable",
        `Model "${id}" is currently unavailable: ${model.unavailable_reason ?? "unknown reason"}.`
      );
    }
    return model;
  }

  /* ── Chat (non-streaming) ── */

  async chat(options: ChatOptions): Promise<ChatResult> {
    this.assertConfigured();
    await this.assertAllowedModel(options.model);

    const maxRetries = options.maxRetries ?? 2;
    const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    let lastError: AiError | null = null;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      if (options.signal?.aborted) {
        throw new AiError("cancelled", "Request cancelled before it started.");
      }
      try {
        const body = {
          model: options.model,
          messages: options.messages,
          max_tokens: options.maxTokens,
          temperature: options.temperature,
          stop: options.stop,
          stream: false,
        };
        const data = await this.requestJson<ChatCompletionResponse>(
          "POST",
          "/chat/completions",
          body,
          { timeoutMs, signal: options.signal, maxRetries: 0 }
        );
        const choice = data?.choices?.[0];
        const result: ChatResult = {
          id: data?.id ?? null,
          model: data?.model ?? options.model,
          content: choice?.message?.content ?? "",
          reasoning: choice?.message?.reasoning_content ?? "",
          finishReason: choice?.finish_reason ?? null,
          usage: data?.usage ?? null,
          durationMs: 0,
        };
        if (options.signal?.aborted) {
          throw new AiError("cancelled", "Request cancelled.");
        }
        this.noteSuccess();
        return result;
      } catch (error) {
        lastError = toAiError(error);
        if (!lastError.retryable || attempt === maxRetries) break;
        await this.sleep(backoffDelay(attempt, lastError.retryAfterMs), options.signal);
      }
    }
    throw lastError ?? new AiError("unknown", "AI request failed.");
  }

  /* ── Chat (streaming, SSE) ──
   * Single attempt by design: streaming requests are long-lived; callers
   * surface errors to the user (with a retry affordance) instead of
   * transparently restarting mid-stream.
   */

  async *stream(options: ChatOptions): AsyncGenerator<StreamEvent> {
    this.assertConfigured();
    await this.assertAllowedModel(options.model);

    const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeoutMs);
    const onExternalAbort = () => controller.abort();
    options.signal?.addEventListener("abort", onExternalAbort);

    const started = Date.now();
    let content = "";
    let reasoning = "";
    let servedModel = options.model;
    let completionId: string | null = null;
    let finishReason: string | null = null;
    let usage: UsageInfo | null = null;

    try {
      const response = await fetch(`${this.baseUrl()}/chat/completions`, {
        method: "POST",
        headers: this.headers(),
        body: JSON.stringify({
          model: options.model,
          messages: options.messages,
          max_tokens: options.maxTokens,
          temperature: options.temperature,
          stop: options.stop,
          stream: true,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const error = await mapHttpError("POST /chat/completions", response);
        this.noteFailure(error);
        yield { type: "error", error };
        return;
      }
      if (!response.body) {
        throw new AiError("network", "Gateway returned an empty stream.");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        // SSE frames are separated by a blank line.
        let separator: number;
        while ((separator = buffer.indexOf("\n\n")) !== -1) {
          const frame = buffer.slice(0, separator);
          buffer = buffer.slice(separator + 2);
          for (const line of frame.split("\n")) {
            const trimmed = line.trim();
            if (!trimmed.startsWith("data:")) continue;
            const payload = trimmed.slice(5).trim();
            if (!payload || payload === "[DONE]") continue;

            let chunk: ChatCompletionChunk;
            try {
              chunk = JSON.parse(payload);
            } catch {
              continue; // tolerate keepalives / malformed frames
            }
            if (chunk.model) servedModel = chunk.model;
            if (chunk.id) completionId = chunk.id;
            if (chunk.usage) usage = chunk.usage;
            const delta = chunk.choices?.[0]?.delta;
            const chunkFinish = chunk.choices?.[0]?.finish_reason;
            if (chunkFinish) finishReason = chunkFinish;
            if (delta?.content) {
              content += delta.content;
              yield { type: "content", text: delta.content };
            }
            if (delta?.reasoning_content) {
              reasoning += delta.reasoning_content;
              yield { type: "reasoning", text: delta.reasoning_content };
            }
          }
        }
      }

      if (options.signal?.aborted) {
        throw new AiError("cancelled", "Stream cancelled by caller.");
      }

      const result: ChatResult = {
        id: completionId,
        model: servedModel,
        content,
        reasoning,
        finishReason,
        usage,
        durationMs: Date.now() - started,
      };
      this.noteSuccess();
      logAi("stream_complete", {
        model: servedModel,
        contentChars: content.length,
        promptTokens: usage?.prompt_tokens,
        completionTokens: usage?.completion_tokens,
        durationMs: result.durationMs,
      });
      yield { type: "done", result };
    } catch (error) {
      const aiError =
        timedOut && !(error instanceof AiError)
          ? new AiError("timeout", `Gateway stream timed out after ${timeoutMs}ms.`)
          : toAiError(error);
      this.noteFailure(aiError);
      logAi("stream_error", { model: options.model, kind: aiError.kind });
      yield { type: "error", error: aiError };
    } finally {
      clearTimeout(timer);
      options.signal?.removeEventListener("abort", onExternalAbort);
    }
  }

  /* ── Usage ── */

  async usage(): Promise<GatewayUsage | null> {
    if (!isFreellmConfigured) return null;
    try {
      const body = await this.requestJson<UsageResponse>("GET", "/usage", undefined, {
        timeoutMs: 10_000,
        maxRetries: 0,
      });
      if (!body || typeof body !== "object") return null;
      return {
        month: String(body.month ?? ""),
        resetsAt: body.resetsAt ?? null,
        requests: Number(body.requests ?? 0),
        tokens: Number(body.tokens ?? 0),
        byPlatform: Array.isArray(body.byPlatform)
          ? body.byPlatform.map((p) => ({
              platform: String(p.platform ?? ""),
              requests: Number(p.requests ?? 0),
              tokens: Number(p.tokens ?? 0),
            }))
          : [],
      };
    } catch {
      return null; // usage is advisory; never block features on it
    }
  }

  /* ── Internals ── */

  private assertConfigured(): void {
    if (!isFreellmConfigured) {
      throw new AiError("not_configured", "FREELLMAPI_API_KEY is not set on the server.");
    }
  }

  private baseUrl(): string {
    return freellmApiBaseUrl.replace(/\/+$/, "");
  }

  private headers(): Record<string, string> {
    return {
      "Content-Type": "application/json",
      Authorization: `Bearer ${freellmApiKey ?? ""}`,
    };
  }

  private async requestJson<T>(
    method: "GET" | "POST",
    path: string,
    body: unknown,
    options: FetchOptions
  ): Promise<T> {
    let lastError: AiError | null = null;
    for (let attempt = 0; attempt <= options.maxRetries; attempt++) {
      if (options.signal?.aborted) throw new AiError("cancelled", "Request cancelled.");
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), options.timeoutMs);
      const onExternalAbort = () => controller.abort();
      options.signal?.addEventListener("abort", onExternalAbort);
      try {
        const response = await fetch(`${this.baseUrl()}${path}`, {
          method,
          headers: this.headers(),
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: controller.signal,
        });
        if (!response.ok) {
          const error = await mapHttpError(`${method} ${path}`, response);
          if (error.retryable && attempt < options.maxRetries) {
            lastError = error;
            continue;
          }
          throw error;
        }
        this.noteSuccess();
        return (await response.json()) as T;
      } catch (error) {
        const aiError = toAiError(error);
        if (aiError.retryable && attempt < options.maxRetries) {
          lastError = aiError;
          await this.sleep(backoffDelay(attempt, aiError.retryAfterMs), options.signal);
          continue;
        }
        throw aiError;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", onExternalAbort);
      }
    }
    throw lastError ?? new AiError("unknown", "AI request failed.");
  }

  private sleep(ms: number, signal?: AbortSignal): Promise<void> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(resolve, ms);
      if (signal) {
        const abort = () => {
          clearTimeout(timer);
          reject(new AiError("cancelled", "Cancelled while waiting to retry."));
        };
        if (signal.aborted) return abort();
        signal.addEventListener("abort", abort, { once: true });
      }
    });
  }

  private noteSuccess(): void {
    this.lastSuccessAt = Date.now();
    this.lastError = null;
  }

  private noteFailure(error: AiError): void {
    this.lastError = `${error.kind}: ${error.message}`;
  }
}

/* ── Shared helpers ─────────────────────────────────────────────────────── */

async function mapHttpError(path: string, response: Response): Promise<AiError> {
  const status = response.status;
  let bodyText = "";
  try {
    bodyText = await response.text();
  } catch {
    /* empty body */
  }
  let apiMessage = "";
  if (bodyText) {
    try {
      const parsed = JSON.parse(bodyText);
      apiMessage = parsed?.error?.message ?? parsed?.message ?? "";
    } catch {
      apiMessage = bodyText.slice(0, 200);
    }
  }

  if (status === 401 || status === 403) {
    return new AiError("auth", apiMessage || "Gateway rejected the credentials.", status);
  }
  if (status === 429) {
    const retryAfterHeader = response.headers.get("retry-after");
    let retryAfterMs: number | undefined;
    if (retryAfterHeader) {
      const seconds = Number(retryAfterHeader);
      retryAfterMs = Number.isFinite(seconds)
        ? seconds * 1000
        : Date.parse(retryAfterHeader) - Date.now() || undefined;
    }
    return new AiError("rate_limit", apiMessage || "Rate limited by the gateway.", status, retryAfterMs);
  }
  if (status === 404) {
    // Verified behaviour: unknown model returns 404, frequently with an empty body.
    return new AiError("model_not_found", apiMessage || `Gateway returned 404 for ${path}.`, status);
  }
  if (status === 400 || status === 422) {
    return new AiError("bad_request", apiMessage || `Gateway rejected the request (${status}).`, status);
  }
  if (status >= 500) {
    return new AiError("server", apiMessage || `Gateway server error (${status}).`, status);
  }
  return new AiError("unknown", apiMessage || `Gateway returned ${status}.`, status);
}

function toAiError(error: unknown): AiError {
  if (error instanceof AiError) return error;
  if (error instanceof DOMException && error.name === "AbortError") {
    return new AiError("timeout", "AI request timed out.");
  }
  if (error instanceof Error && error.name === "AbortError") {
    return new AiError("timeout", "AI request timed out.");
  }
  if (error instanceof TypeError) {
    return new AiError("network", `Could not reach the AI gateway: ${error.message}`);
  }
  return new AiError("unknown", error instanceof Error ? error.message : "Unknown AI error.");
}

function backoffDelay(attempt: number, retryAfterMs?: number): number {
  if (retryAfterMs && retryAfterMs > 0) return Math.min(retryAfterMs, 30_000);
  const base = 500 * 2 ** attempt;
  return base + Math.random() * 250;
}

/** Structured log WITHOUT secrets or content. */
function logAi(event: string, fields: Record<string, unknown>): void {
  console.info(`[ai] ${event}`, fields);
}

/* ── Gateway response shapes (subset) ───────────────────────────────────── */

interface ChatCompletionResponse {
  id?: string;
  model?: string;
  choices?: Array<{
    finish_reason?: string | null;
    message?: { content?: string; reasoning_content?: string };
  }>;
  usage?: UsageInfo;
}

interface ChatCompletionChunk {
  id?: string;
  model?: string;
  choices?: Array<{
    finish_reason?: string | null;
    delta?: { content?: string; reasoning_content?: string };
  }>;
  usage?: UsageInfo;
}

interface UsageResponse {
  month?: string;
  resetsAt?: string;
  requests?: number;
  tokens?: number;
  byPlatform?: Array<{ platform: string; requests: number; tokens: number }>;
}

/* ── Singleton (survives dev-server HMR) ────────────────────────────────── */

const globalForAi = globalThis as unknown as { __brightEdgeAiClient?: FreeLLMClient };

export const ai: FreeLLMClient =
  globalForAi.__brightEdgeAiClient ?? (globalForAi.__brightEdgeAiClient = new FreeLLMClient());
