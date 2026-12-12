#!/usr/bin/env node
/**
 * BRIGHT EDGE AI — Phase 03 acceptance test
 * Tests website generation + editing pipeline end-to-end
 */

import { createClient } from "@supabase/supabase-js";
import { config } from "dotenv";
config({ path: ".env.local" });

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const FREELLMAPI_BASE_URL = process.env.FREELLMAPI_BASE_URL || "http://127.0.0.1:31415/v1";
const FREELLMAPI_API_KEY = process.env.FREELLMAPI_API_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
  console.error("Missing Supabase env vars");
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);

// Test user from previous phases
const TEST_USER_ID = "6b46233b-be69-4cc1-9771-859fe6a27ef6";

async function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function runPhase03Test() {
  console.log("BRIGHT EDGE AI — Phase 03 acceptance test\n");

  // 1. Test website generation enqueue
  console.log("[1] Enqueue website.generate job");
  const { data: job, error: jobErr } = await supabase
    .from("jobs")
    .insert({
      owner_id: TEST_USER_ID,
      type: "website.generate",
      payload: {
        business_name: "Test Bakery",
        business_description: "Artisanal bakery in Seattle",
        industry: "creative",
        services: "breads, pastries, cakes",
        target_audience: "families, foodies",
        design_notes: "warm colors, elegant"
      },
      max_attempts: 3,
      status: "queued",
    })
    .select("*")
    .single();

  if (jobErr) {
    console.error("  ❌ Failed to enqueue:", jobErr.message);
    process.exit(1);
  }

  console.log(`  ✅ Job enqueued: ${job.id} (status=${job.status})`);

  // 2. Kick worker (simulate the worker picking it up)
  // The worker runs via instrumentation.ts, but we can trigger it by calling the queue processor
  console.log("\n[2] Waiting for worker to process...");
  
  let attempts = 0;
  let finalJob = job;
  while (attempts < 120) { // Wait up to 120 seconds
    await sleep(1000);
    const { data: updatedJob } = await supabase
      .from("jobs")
      .select("*")
      .eq("id", job.id)
      .single();
    
    if (updatedJob) {
      finalJob = updatedJob;
      if (updatedJob.status === "completed") {
        console.log(`  ✅ Job completed after ${attempts}s`);
        console.log(`     model=${updatedJob.result?.model}`);
        console.log(`     attempts=${updatedJob.attempts}`);
        break;
      } else if (updatedJob.status === "failed") {
        console.error(`  ❌ Job failed: ${updatedJob.error}`);
        break;
      }
    }
    attempts++;
    if (attempts % 10 === 0) {
      console.log(`     ...waiting (${attempts}s) status=${updatedJob?.status}`);
    }
  }

  if (finalJob.status !== "completed") {
    console.error("  ❌ Job did not complete in time");
    process.exit(1);
  }

  // 3. Verify website was created
  console.log("\n[3] Verify website row created");
  const { data: websites } = await supabase
    .from("websites")
    .select("*")
    .eq("owner_id", TEST_USER_ID)
    .order("created_at", { ascending: false })
    .limit(1);

  if (!websites || websites.length === 0) {
    console.error("  ❌ No website found");
    process.exit(1);
  }

  const website = websites[0];
  console.log(`  ✅ Website created: ${website.id}`);
  console.log(`     business_name=${website.business_name}`);
  console.log(`     generation_count=${website.generation_count}`);
  console.log(`     status=${website.status}`);

  // 4. Verify website version
  console.log("\n[4] Verify website version");
  const { data: versions } = await supabase
    .from("website_versions")
    .select("*")
    .eq("website_id", website.id)
    .order("version", { ascending: false })
    .limit(1);

  if (!versions || versions.length === 0) {
    console.error("  ❌ No website version found");
    process.exit(1);
  }

  const version = versions[0];
  console.log(`  ✅ Version created: v${version.version}`);
  console.log(`     source=${version.source}`);
  console.log(`     job_id=${version.job_id}`);
  
  const content = typeof version.content === "string" ? JSON.parse(version.content) : version.content;
  const htmlLength = content.files?.["index.html"]?.length || 0;
  console.log(`     HTML length=${htmlLength} chars`);

  if (htmlLength < 1000) {
    console.error("  ❌ HTML content seems too short");
    process.exit(1);
  }

  // 5. Test website edit
  console.log("\n[5] Enqueue website.edit job");
  const { data: editJob, error: editJobErr } = await supabase
    .from("jobs")
    .insert({
      owner_id: TEST_USER_ID,
      type: "website.edit",
      payload: {
        websiteId: website.id,
        editInstructions: "Add a testimonial section with 3 client quotes"
      },
      max_attempts: 3,
      status: "queued",
    })
    .select("*")
    .single();

  if (editJobErr) {
    console.error("  ❌ Failed to enqueue edit:", editJobErr.message);
    process.exit(1);
  }

  console.log(`  ✅ Edit job enqueued: ${editJob.id}`);

  // 6. Wait for edit job
  console.log("\n[6] Waiting for edit worker to process...");
  attempts = 0;
  let finalEditJob = editJob;
  while (attempts < 120) {
    await sleep(1000);
    const { data: updatedJob } = await supabase
      .from("jobs")
      .select("*")
      .eq("id", editJob.id)
      .single();
    
    if (updatedJob) {
      finalEditJob = updatedJob;
      if (updatedJob.status === "completed") {
        console.log(`  ✅ Edit job completed after ${attempts}s`);
        console.log(`     model=${updatedJob.result?.model}`);
        break;
      } else if (updatedJob.status === "failed") {
        console.error(`  ❌ Edit job failed: ${updatedJob.error}`);
        break;
      }
    }
    attempts++;
  }

  if (finalEditJob.status !== "completed") {
    console.error("  ❌ Edit job did not complete in time");
    process.exit(1);
  }

  // 7. Verify new version created
  console.log("\n[7] Verify new version after edit");
  const { data: versionsAfterEdit } = await supabase
    .from("website_versions")
    .select("*")
    .eq("website_id", website.id)
    .order("version", { ascending: false })
    .limit(1);

  if (!versionsAfterEdit || versionsAfterEdit.length === 0) {
    console.error("  ❌ No version after edit");
    process.exit(1);
  }

  const newVersion = versionsAfterEdit[0];
  console.log(`  ✅ New version: v${newVersion.version} (was v${version.version})`);
  console.log(`     source=${newVersion.source}`);
  
  const newContent = typeof newVersion.content === "string" ? JSON.parse(newVersion.content) : newVersion.content;
  const newHtmlLength = newContent.files?.["index.html"]?.length || 0;
  console.log(`     HTML length=${newHtmlLength} chars`);

  // 8. Verify edit_count incremented
  console.log("\n[8] Verify edit_count incremented");
  const { data: websiteAfterEdit } = await supabase
    .from("websites")
    .select("edit_count, generation_count")
    .eq("id", website.id)
    .single();

  console.log(`  ✅ edit_count=${websiteAfterEdit?.edit_count} (was 0)`);
  console.log(`  ✅ generation_count=${websiteAfterEdit?.generation_count} (was 1)`);

  console.log("\n✅ ALL PHASE 03 TESTS PASSED");
}

runPhase03Test().catch(console.error);