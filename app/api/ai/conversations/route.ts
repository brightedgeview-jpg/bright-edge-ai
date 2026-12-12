/**
 * BRIGHT EDGE AI — /api/ai/conversations
 *
 * GET  → list the owner's conversations (newest first), optionally filtered
 *        by context_type / context_id. Use ?include=messages to embed them.
 * POST → create a conversation (title, context_type, context_id, model).
 *
 * Owner-scoped: RLS plus an explicit owner_id filter.
 */

import { NextRequest, NextResponse } from "next/server";
import { getAuthedRequest } from "@/lib/api/auth";
import type { AiConversation, AiContextType } from "@/lib/types";

const CONTEXT_TYPES: readonly AiContextType[] = ["assistant", "website_builder"];

export async function GET(req: NextRequest) {
  const authed = await getAuthedRequest();
  if (!authed) {
    return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const contextType = searchParams.get("context_type");
  const contextId = searchParams.get("context_id");
  const includeMessages = searchParams.get("include") === "messages";
  const limitRaw = Number(searchParams.get("limit") ?? 50);
  const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(1, limitRaw), 100) : 50;

  let query = authed.supabase
    .from("ai_conversations")
    .select(includeMessages ? "*, ai_messages(*)" : "*")
    .eq("owner_id", authed.user.id)
    .order("updated_at", { ascending: false })
    .limit(limit);

  if (contextType) {
    if (!CONTEXT_TYPES.includes(contextType as AiContextType)) {
      return NextResponse.json({ error: "Invalid context_type." }, { status: 400 });
    }
    query = query.eq("context_type", contextType);
  }
  if (contextId) query = query.eq("context_id", contextId);

  const { data, error } = await query;
  if (error) {
    console.error("[api/ai/conversations GET] failed:", error.message);
    return NextResponse.json({ error: "Failed to load conversations." }, { status: 500 });
  }

  const conversations = (data ?? []).map((row) => {
    if (includeMessages && row && typeof row === "object" && "ai_messages" in row) {
      const { ai_messages, ...conversation } = row as Record<string, unknown>;
      // PostgREST embed name ai_messages → camelCase-free key expected by UI.
      return { ...conversation, messages: ai_messages };
    }
    return row;
  });

  return NextResponse.json({ conversations });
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

  const title =
    typeof body.title === "string" && body.title.trim() !== ""
      ? body.title.trim().slice(0, 200)
      : "New conversation";

  const contextType =
    typeof body.context_type === "string" && CONTEXT_TYPES.includes(body.context_type as AiContextType)
      ? (body.context_type as AiContextType)
      : "assistant";

  const insert: Record<string, unknown> = {
    owner_id: authed.user.id,
    title,
    context_type: contextType,
  };
  if (typeof body.context_id === "string") insert.context_id = body.context_id;
  if (typeof body.model === "string" && body.model.trim() !== "") insert.model = body.model.trim();

  const { data, error } = await authed.supabase
    .from("ai_conversations")
    .insert(insert)
    .select("*")
    .single();

  if (error) {
    console.error("[api/ai/conversations POST] failed:", error.message);
    return NextResponse.json({ error: "Failed to create conversation." }, { status: 500 });
  }

  return NextResponse.json({ conversation: data as AiConversation }, { status: 201 });
}
