/**
 * BRIGHT EDGE AI — POST /api/ai/chat
 *
 * The single chat entry point for the assistant UI. Requires an
 * authenticated session. Model selection always goes through the central
 * client (`ai`) and the live gateway allowlist — a client-suggested model id
 * is validated against /v1/models before use, never trusted blindly.
 *
 * Body: { conversationId?, messages: [{role, content}], preference?, model?, stream? }
 *  - conversationId  → persist the exchange (ownership is verified; RLS too)
 *  - preference      → "best_free" | "fast" | "coding" | "manual" (default best_free)
 *  - model           → explicit override, validated against the live list
 *
 * Streaming: SSE frames `data: {"type":...}` mirroring the client's
 * StreamEvent union, terminated by `data: [DONE]`.
 */

import { NextRequest, NextResponse } from "next/server";
import { getAuthedRequest } from "@/lib/api/auth";
import { AiError, type ChatMessage } from "@/lib/ai/client";
import {
  chatWithResolution,
  streamWithResolution,
  type ModelPreference,
} from "@/lib/ai/models";
import { getAiPreferences } from "@/lib/ai/preferences";
import { isFreellmConfigured } from "@/lib/config";

const PREFERENCES: readonly ModelPreference[] = ["best_free", "fast", "coding", "manual"];
const MAX_MESSAGES = 40;
const MAX_MESSAGE_CHARS = 16_000;

interface ParsedBody {
  conversationId?: string;
  messages: ChatMessage[];
  preference?: ModelPreference;
  model?: string;
  stream: boolean;
}

function parseBody(raw: unknown): { ok: true; body: ParsedBody } | { ok: false; error: string } {
  if (typeof raw !== "object" || raw === null) return { ok: false, error: "Invalid JSON body." };
  const body = raw as Record<string, unknown>;

  if (!Array.isArray(body.messages) || body.messages.length === 0) {
    return { ok: false, error: "messages must be a non-empty array." };
  }
  if (body.messages.length > MAX_MESSAGES) {
    return { ok: false, error: `Too many messages (max ${MAX_MESSAGES}).` };
  }
  const messages: ChatMessage[] = [];
  for (const m of body.messages) {
    const msg = m as Record<string, unknown>;
    if (
      !msg ||
      typeof msg.content !== "string" ||
      typeof msg.role !== "string" ||
      !["user", "assistant", "system"].includes(msg.role) ||
      msg.content.length > MAX_MESSAGE_CHARS
    ) {
      return { ok: false, error: "Each message needs a valid role and content (<= 16k chars)." };
    }
    messages.push({ role: msg.role as ChatMessage["role"], content: msg.content });
  }

  const preference =
    typeof body.preference === "string" && PREFERENCES.includes(body.preference as ModelPreference)
      ? (body.preference as ModelPreference)
      : undefined;

  return {
    ok: true,
    body: {
      conversationId: typeof body.conversationId === "string" ? body.conversationId : undefined,
      messages,
      preference,
      model: typeof body.model === "string" && body.model.trim() ? body.model.trim() : undefined,
      stream: body.stream === true,
    },
  };
}

/**
 * Resolution inputs for the chat call: the caller's preference, an optional
 * explicit model id (validated live), and the owner's pinned model. The
 * actual model choice happens at call time via chatWithResolution /
 * streamWithResolution, which walk the verified candidate list.
 */
async function resolveChatInputs(
  preference: ModelPreference,
  explicitModel?: string
): Promise<{ preference: ModelPreference; manualModelId: string | null; pinnedModelId: string | null }> {
  // An explicit client-supplied id is only honoured after live verification
  // (treated as a manual selection — never silently substituted).
  if (explicitModel) {
    return { preference: "manual", manualModelId: explicitModel, pinnedModelId: null };
  }
  const prefs = await getAiPreferences();
  if (preference === "manual") {
    return { preference, manualModelId: prefs?.manual_model ?? null, pinnedModelId: null };
  }
  const pinned =
    preference === "best_free"
      ? prefs?.best_free_model
      : preference === "fast"
        ? prefs?.fast_model
        : prefs?.coding_model;
  return { preference, manualModelId: null, pinnedModelId: pinned ?? null };
}

export async function POST(req: NextRequest) {
  const authed = await getAuthedRequest();
  if (!authed) {
    return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  }
  if (!isFreellmConfigured) {
    return NextResponse.json(
      { error: "AI gateway is not configured on the server (FREELLMAPI_API_KEY missing)." },
      { status: 503 }
    );
  }

  let parsed;
  try {
    parsed = parseBody(await req.json());
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }
  const { conversationId, messages, stream } = parsed.body;
  const preference = parsed.body.preference ?? "best_free";

  // Verify conversation ownership BEFORE doing anything expensive.
  if (conversationId) {
    const { data: conversation, error } = await authed.supabase
      .from("ai_conversations")
      .select("id, owner_id")
      .eq("id", conversationId)
      .eq("owner_id", authed.user.id)
      .single();
    if (error || !conversation) {
      return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
    }
  }

  let inputs: Awaited<ReturnType<typeof resolveChatInputs>>;
  try {
    inputs = await resolveChatInputs(preference, parsed.body.model);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const status = error instanceof AiError ? 400 : 500;
    return NextResponse.json({ error: message }, { status });
  }

  const lastUser = [...messages].reverse().find((m) => m.role === "user");

  // Non-streaming path: one request, persist both messages.
  if (!stream) {
    try {
      const { result } = await chatWithResolution(
        inputs.preference,
        inputs.manualModelId,
        inputs.pinnedModelId,
        { messages, signal: req.signal }
      );
      let messageId: string | null = null;
      if (conversationId && lastUser) {
        const inserted = await authed.supabase
          .from("ai_messages")
          .insert([
            {
              owner_id: authed.user.id,
              conversation_id: conversationId,
              role: "user",
              content: lastUser.content,
            },
            {
              owner_id: authed.user.id,
              conversation_id: conversationId,
              role: "assistant",
              content: result.content,
              model: result.model,
              prompt_tokens: result.usage?.prompt_tokens ?? null,
              completion_tokens: result.usage?.completion_tokens ?? null,
            },
          ])
          .select("id, role");
        if (inserted.error) throw inserted.error;
        messageId = inserted.data?.find((r) => r.role === "assistant")?.id ?? null;
      }
      await touchConversation(conversationId, authed);
      return NextResponse.json({
        messageId,
        content: result.content,
        reasoning: result.reasoning || undefined,
        model: result.model,
        usage: result.usage,
      });
    } catch (error) {
      return chatErrorResponse(error);
    }
  }

  // Streaming path (SSE).
  const encoder = new TextEncoder();
  const sse = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: Record<string, unknown>) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
      };
      try {
        if (conversationId && lastUser) {
          const { error } = await authed.supabase.from("ai_messages").insert({
            owner_id: authed.user.id,
            conversation_id: conversationId,
            role: "user",
            content: lastUser.content,
          });
          if (error) throw error;
        }

        for await (const event of streamWithResolution(
          inputs.preference,
          inputs.manualModelId,
          inputs.pinnedModelId,
          { messages, signal: req.signal }
        )) {
          if (event.type === "done") {
            const result = event.result;
            let messageId: string | null = null;
            if (conversationId) {
              const inserted = await authed.supabase
                .from("ai_messages")
                .insert({
                  owner_id: authed.user.id,
                  conversation_id: conversationId,
                  role: "assistant",
                  content: result.content,
                  model: result.model,
                  prompt_tokens: result.usage?.prompt_tokens ?? null,
                  completion_tokens: result.usage?.completion_tokens ?? null,
                })
                .select("id")
                .single();
              if (inserted.error) throw inserted.error;
              messageId = inserted.data?.id ?? null;
            }
            await touchConversation(conversationId, authed);
            send({
              type: "done",
              messageId,
              model: result.model,
              usage: result.usage,
              finishReason: result.finishReason,
            });
          } else {
            send(event); // model | content | reasoning | error
          }
        }
        controller.enqueue(encoder.encode("data: [DONE]\n\n"));
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        send({ type: "error", message });
        controller.enqueue(encoder.encode("data: [DONE]\n\n"));
      } finally {
        controller.close();
      }
    },
  });

  return new NextResponse(sse, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}

async function touchConversation(
  conversationId: string | undefined,
  authed: NonNullable<Awaited<ReturnType<typeof getAuthedRequest>>>
): Promise<void> {
  if (!conversationId) return;
  await authed.supabase
    .from("ai_conversations")
    .update({ updated_at: new Date().toISOString() })
    .eq("id", conversationId)
    .eq("owner_id", authed.user.id);
}

function chatErrorResponse(error: unknown): NextResponse {
  if (error instanceof AiError) {
    // Client-presentable message only; never credentials or raw gateway output.
    return NextResponse.json({ error: error.publicMessage, kind: error.kind }, { status: 502 });
  }
  console.error("[api/ai/chat] unexpected error:", error);
  return NextResponse.json({ error: "The chat request failed." }, { status: 500 });
}
