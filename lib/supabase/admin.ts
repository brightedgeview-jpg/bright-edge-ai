/**
 * BRIGHT EDGE AI — Service-role Supabase client (SERVER ONLY).
 *
 * Used exclusively by the background queue worker and agent run persistence,
 * which must act across owners (claim_job() is SECURITY DEFINER for the same
 * reason — see supabase/migrations/0002_ai.sql). Never import this module
 * from client code, and never use it to bypass ownership checks in
 * request-scoped routes: handlers must always scope writes with the
 * job's owner_id.
 *
 * The service-role key stays in server env vars and is never logged.
 */

import { createClient as createSupabaseClient, SupabaseClient } from "@supabase/supabase-js";
import { supabaseServiceRoleKey, supabaseUrl } from "@/lib/config";

let adminClient: SupabaseClient | null = null;

export function getAdminClient(): SupabaseClient {
  if (!supabaseUrl || !supabaseServiceRoleKey) {
    throw new Error(
      "Service-role client unavailable: SUPABASE_SERVICE_ROLE_KEY is not configured."
    );
  }
  if (!adminClient) {
    adminClient = createSupabaseClient(supabaseUrl, supabaseServiceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return adminClient;
}
