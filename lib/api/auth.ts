/**
 * BRIGHT EDGE AI — Shared auth helper for API routes.
 *
 * Middleware protects /app/** pages, but NOT /api routes: each route must
 * verify the session itself. This helper centralises that check and returns
 * a ready-to-use request-scoped Supabase client plus the authenticated user,
 * or null so the route can answer 401.
 */

import { createClient } from "@/lib/supabase/server";

type ServerClient = NonNullable<Awaited<ReturnType<typeof createClient>>>;

export interface AuthedRequest {
  supabase: ServerClient;
  user: { id: string; email?: string };
}

export async function getAuthedRequest(): Promise<AuthedRequest | null> {
  const supabase = await createClient();
  if (!supabase) return null;

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  return { supabase, user: { id: user.id, email: user.email } };
}
