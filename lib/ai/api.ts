/**
 * BRIGHT EDGE AI — Client-side API helpers for AI features.
 *
 * All requests go to our Next.js API routes (`/api/ai/*`), which verify user
 * auth and handle FreeLLMAPI credentials strictly server-side.
 */

import type { AiConversation, AiMessage, AiPreferencesRow } from "@/lib/types";
import type { ModelListResult } from "@/lib/ai/models";

const BASE = "/api/ai";

async function requestJson<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, { credentials: "same-origin", ...options });
  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(errorBody.error || `Request failed with status ${res.status}`);
  }
  return res.json() as Promise<T>;
}

/* ── Models ────────────────────────────────────────────────────────────── */

export async function fetchModelList(): Promise<ModelListResult> {
  return requestJson<ModelListResult>(`${BASE}/models`);
}

/* ── Preferences ────────────────────────────────────────────────────────── */

export async function fetchAiPreferences(): Promise<AiPreferencesRow | null> {
  const data = await requestJson<{ preferences: AiPreferencesRow | null }>(`${BASE}/preferences`);
  return data.preferences;
}

export async function updateAiPreferences(
  patch: Partial<Omit<AiPreferencesRow, "owner_id" | "updated_at">>
): Promise<{ preferences: AiPreferencesRow; warnings: string[] }> {
  return requestJson<{ preferences: AiPreferencesRow; warnings: string[] }>(`${BASE}/preferences`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(patch),
  });
}

export async function resetAiPreferences(): Promise<AiPreferencesRow> {
  const data = await requestJson<{ preferences: AiPreferencesRow }>(`${BASE}/preferences`, {
    method: "DELETE",
  });
  return data.preferences;
}

/* ── Conversations ──────────────────────────────────────────────────────── */

export async function listConversations(
  contextType: string = "assistant"
): Promise<AiConversation[]> {
  const data = await requestJson<{ conversations: AiConversation[] }>(
    `${BASE}/conversations?context_type=${encodeURIComponent(contextType)}`
  );
  return data.conversations;
}

export async function createConversation(params: {
  title?: string;
  context_type?: string;
  context_id?: string;
  model?: string;
}): Promise<AiConversation> {
  const data = await requestJson<{ conversation: AiConversation }>(`${BASE}/conversations`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });
  return data.conversation;
}

export async function deleteConversation(id: string): Promise<void> {
  await requestJson<{ success: boolean }>(`${BASE}/conversations/${id}`, {
    method: "DELETE",
  });
}

/* ── Chat ───────────────────────────────────────────────────────────────── */

export interface SendMessageOptions {
  conversationId?: string;
  messages: Array<{ role: "user" | "assistant" | "system"; content: string }>;
  preference?: "best_free" | "fast" | "coding" | "manual";
  model?: string;
  stream?: boolean;
  onChunk?: (text: string) => void;
  onReasoning?: (text: string) => void;
}

export interface SendMessageResult {
  messageId?: string;
  content: string;
  reasoning?: string;
  model: string;
  usage?: { prompt_tokens: number; completion_tokens: number; total_tokens: number };
}

export async function sendMessage(opts: SendMessageOptions): Promise<SendMessageResult> {
  const { conversationId, messages, preference, model, stream, onChunk, onReasoning } = opts;

  if (stream && onChunk) {
    const res = await fetch(`${BASE}/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ conversationId, messages, preference, model, stream: true }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || "Chat stream request failed");
    }
    if (!res.body) throw new Error("No response body received for SSE stream");

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let fullContent = "";
    let fullReasoning = "";
    let finalModel = "";
    let finalMessageId: string | undefined;
    let finalUsage: SendMessageResult["usage"];

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      let sep: number;
      while ((sep = buffer.indexOf("\n\n")) !== -1) {
        const frame = buffer.slice(0, sep);
        buffer = buffer.slice(sep + 2);
        for (const line of frame.split("\n")) {
          const trimmed = line.trim();
          if (!trimmed.startsWith("data:")) continue;
          const payload = trimmed.slice(5).trim();
          if (payload === "[DONE]") continue;

          try {
            const event = JSON.parse(payload);
            if (event.type === "content" && event.text) {
              fullContent += event.text;
              onChunk(event.text);
            } else if (event.type === "reasoning" && event.text) {
              fullReasoning += event.text;
              onReasoning?.(event.text);
            } else if (event.type === "done") {
              if (event.messageId) finalMessageId = event.messageId;
              if (event.model) finalModel = event.model;
              if (event.usage) finalUsage = event.usage;
            } else if (event.type === "error") {
              throw new Error(event.message || "Error during AI streaming");
            }
          } catch (err) {
            if (err instanceof Error && err.message.includes("AI streaming")) throw err;
            // JSON parse error tolerable for keepalives
          }
        }
      }
    }

    return {
      messageId: finalMessageId,
      content: fullContent,
      reasoning: fullReasoning || undefined,
      model: finalModel,
      usage: finalUsage,
    };
  }

  return requestJson<SendMessageResult>(`${BASE}/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ conversationId, messages, preference, model, stream: false }),
  });
}
