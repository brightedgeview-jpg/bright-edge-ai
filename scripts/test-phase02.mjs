/**
 * BRIGHT EDGE AI — Phase 02 acceptance test (run manually, never in CI).
 *
 * Proves, with REAL requests and no mocks:
 *   1. FreeLLMAPI gateway accepts a genuine chat completion (direct smoke test).
 *   2. The persistent job queue processes an `ai.test_gateway` job end-to-end:
 *      insert (service role) → worker claim → real gateway call → result persisted.
 *
 * Secrets are read from .env.local into memory only and are NEVER printed.
 * A throwaway test user may be created (email_confirm: true); its credentials
 * are written to %TEMP%\opencode\phase02-test-user.json for browser testing.
 *
 * Usage: node scripts/test-phase02.mjs   (dev server must be running)
 */

import { readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

/* ── load env without printing it ──────────────────────────────────────── */
function loadEnv() {
  const raw = readFileSync(new URL("../.env.local", import.meta.url), "utf8");
  const env = {};
  for (const line of raw.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !line.trim().startsWith("#")) env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
  return env;
}

const env = loadEnv();
const SUPABASE_URL = env.NEXT_PUBLIC_SUPABASE_URL || env.SUPABASE_URL;
const SERVICE_ROLE = env.SUPABASE_SERVICE_ROLE_KEY;
const GATEWAY = env.FREELLMAPI_BASE_URL || "http://127.0.0.1:31415/v1";
const GATEWAY_KEY = env.FREELLMAPI_API_KEY;

for (const [k, v] of Object.entries({ SUPABASE_URL, SERVICE_ROLE, GATEWAY_KEY })) {
  if (!v) {
    console.error(`FATAL: ${k} missing in .env.local`);
    process.exit(1);
  }
}

const admin = createClient(SUPABASE_URL, SERVICE_ROLE, { auth: { persistSession: false } });

let failures = 0;
function ok(name) { console.log(`  ✅ ${name}`); }
function bad(name, detail) { failures++; console.log(`  ❌ ${name}${detail ? ` — ${detail}` : ""}`); }

/* ── 1. direct gateway smoke test ──────────────────────────────────────── */
async function gatewaySmokeTest() {
  console.log("\n[1] Direct FreeLLMAPI chat completion (model: gpt-oss-120b)");
  const t0 = Date.now();
  try {
    const res = await fetch(`${GATEWAY}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${GATEWAY_KEY}`,
      },
      body: JSON.stringify({
        model: "gpt-oss-120b",
        messages: [{ role: "user", content: "Reply with exactly: gateway ok" }],
        // Headroom for reasoning tokens (gpt-oss spends hidden tokens first).
        max_tokens: 500,
        temperature: 0,
      }),
    });
    const ms = Date.now() - t0;
    if (!res.ok) {
      bad("chat completion", `HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
      return;
    }
    const json = await res.json();
    const choice = json.choices?.[0];
    const content = String(choice?.message?.content ?? "");
    console.log(`     model=${json.model}  finish=${choice?.finish_reason}  ${ms}ms`);
    console.log(`     usage: prompt=${json.usage?.prompt_tokens} completion=${json.usage?.completion_tokens} (reasoning=${json.usage?.completion_tokens_details?.reasoning_tokens ?? 0})`);
    console.log(`     content: ${JSON.stringify(content.slice(0, 120))}`);
    // Success = well-formed completion with visible output (finish reason is
    // reported honestly; reasoning models may legitimately stop on length).
    if (content.trim().length > 0) ok("gateway chat completion");
    else bad("gateway chat completion", `empty content, finish=${choice?.finish_reason}`);
  } catch (err) {
    bad("chat completion", err.message);
  }
}

/* ── test user (service role; profile row created by DB trigger) ───────── */
async function ensureTestUser() {
  const { data: users } = await admin.auth.admin.listUsers({ perPage: 5 });
  const existing = users?.users?.[0];
  if (existing) {
    console.log(`\n    using existing user ${existing.id}`);
    return existing.id;
  }

  const email = `phase02-test+${Date.now()}@brightedge.local`;
  const password = randomBytes(16).toString("base64url");
  const { data: created, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error) { bad("create test user", error.message); return null; }

  const credFile = `${env.TEMP || process.env.TEMP || "/tmp"}\\opencode\\phase02-test-user.json`.replace(/\\\\/g, "\\");
  try {
    writeFileSync(credFile, JSON.stringify({ email, password }, null, 2));
    console.log(`\n    created test user ${created.user.id} (credentials saved to ${credFile})`);
  } catch {
    console.log(`\n    created test user ${created.user.id} (credentials NOT saved — file write failed)`);
  }
  return created.user.id;
}

/* ── 2. queue end-to-end: insert job → worker → result ─────────────────── */
async function queueEndToEnd() {
  console.log("\n[2] Queue end-to-end (ai.test_gateway via real worker)");

  const ownerId = await ensureTestUser();
  if (!ownerId) return;

  const { data: job, error: insErr } = await admin
    .from("jobs")
    .insert({ owner_id: ownerId, type: "ai.test_gateway", payload: { prompt: "Reply with exactly: gateway ok" } })
    .select("id, status")
    .single();
  if (insErr) { bad("insert job", insErr.message); return; }
  console.log(`     job ${job.id} inserted (status=${job.status})`);

  const deadline = Date.now() + 90_000;
  let final = null;
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 2000));
    const { data: row, error } = await admin.from("jobs").select("*").eq("id", job.id).single();
    if (error) { bad("poll job", error.message); return; }
    if (["completed", "failed", "cancelled"].includes(row.status)) { final = row; break; }
  }

  if (!final) { bad("job did not settle within 90s"); return; }
  console.log(`     final status=${final.status} attempts=${final.attempts} worker=${final.worker_id ?? "-"}`);
  if (final.status === "completed") {
    const r = final.result ?? {};
    console.log(`     model=${r.model}  resolvedReason=${r.resolvedReason}  ${r.durationMs}ms`);
    console.log(`     usage: ${JSON.stringify(r.usage ?? {})}`);
    console.log(`     content: ${JSON.stringify(String(r.content ?? "").slice(0, 120))}`);
    if (String(r.content ?? "").trim().length > 0) ok("queue → worker → gateway → result persisted");
    else bad("job completed but content empty", JSON.stringify(r).slice(0, 200));
  } else {
    bad("job failed", String(final.error).slice(0, 300));
  }
}

/* ── main ──────────────────────────────────────────────────────────────── */
console.log("BRIGHT EDGE AI — Phase 02 acceptance test");
await gatewaySmokeTest();
await queueEndToEnd();
console.log(failures === 0 ? "\nALL CHECKS PASSED" : `\n${failures} CHECK(S) FAILED`);
process.exit(failures === 0 ? 0 : 1);
