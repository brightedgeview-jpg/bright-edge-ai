/**
 * BRIGHT EDGE AI — /api/ai/conversations/[id]
 *
 * GET    → the owner's conversation (404 unless owned)
 * DELETE → delete the conversation (messages cascade via FK)
 *
 * Owner-scoped: explicit owner_id filter on top of RLS.
 */

import { NextRequest, NextResponse } from "next/server";
import { getAuthedRequest } from "@/lib/api/auth";

type RouteContext = { params: Promise<{ id: string }> };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(_req: NextRequest, ctx: RouteContext) {
  const authed = await getAuthedRequest();
  if (!authed) {
    return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  }

  const { id } = await ctx.params;
  if (!UUID_RE.test(id)) {
    return NextResponse.json({ error: "Invalid conversation id." }, { status: 400 });
  }

  const { data, error } = await authed.supabase
    .from("ai_conversations")
    .select("*")
    .eq("id", id)
    .eq("owner_id", authed.user.id)
    .single();

  if (error || !data) {
    return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
  }
  return NextResponse.json({ conversation: data });
}

export async function DELETE(_req: NextRequest, ctx: RouteContext) {
  const authed = await getAuthedRequest();
  if (!authed) {
    return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  }

  const { id } = await ctx.params;
  if (!UUID_RE.test(id)) {
    return NextResponse.json({ error: "Invalid conversation id." }, { status: 400 });
  }

  const { data, error } = await authed.supabase
    .from("ai_conversations")
    .delete()
    .eq("id", id)
    .eq("owner_id", authed.user.id)
    .select("id");

  if (error) {
    console.error("[api/ai/conversations DELETE] failed:", error.message);
    return NextResponse.json({ error: "Failed to delete conversation." }, { status: 500 });
  }
  if (!data || data.length === 0) {
    return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
  }
  return NextResponse.json({ success: true });
}
