/**
 * BRIGHT EDGE AI — GET /api/ai/models
 *
 * Returns the live FreeLLMAPI model catalog with availability status.
 * Authenticated owners only (no anonymous AI access). Only model metadata
 * is returned — never credentials or gateway internals.
 */

import { NextResponse } from "next/server";
import { getAuthedRequest } from "@/lib/api/auth";
import { listModelsWithStatus } from "@/lib/ai/models";
import { isFreellmConfigured } from "@/lib/config";

export async function GET() {
  const authed = await getAuthedRequest();
  if (!authed) {
    return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  }

  if (!isFreellmConfigured) {
    return NextResponse.json(
      { error: "AI gateway is not configured on the server.", models: [], total: 0, available: 0, reachable: false },
      { status: 503 }
    );
  }

  const result = await listModelsWithStatus(false);
  return NextResponse.json(result);
}
