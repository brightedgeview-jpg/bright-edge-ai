import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

import { createClient } from '@supabase/supabase-js';
import { handleJob } from '../lib/ai/handlers.js';

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

const TEST_USER_ID = "6b46233b-be69-4cc1-9771-859fe6a27ef6";

async function test() {
  const ctx = {
    supabase,
    jobId: 'test-job-' + Date.now(),
    ownerId: TEST_USER_ID,
    workerId: 'test-worker',
    isCancelled: async () => false,
  };

  const payload = {
    business_name: "Test Bakery",
    business_description: "Artisanal bakery in Seattle",
    industry: "creative",
    services: "breads, pastries, cakes",
    target_audience: "families, foodies",
    design_notes: "warm colors, elegant"
  };

  try {
    console.log("Calling handleJob for website.generate...");
    const result = await handleJob("website.generate", payload, ctx);
    console.log("Result:", JSON.stringify(result, null, 2));
  } catch (err) {
    console.error("Error:", err);
    console.error("Error name:", err?.name);
    console.error("Error message:", err?.message);
    console.error("Error kind:", err?.kind);
    console.error("Error stack:", err?.stack);
    console.error("Error constructor:", err?.constructor?.name);
    console.error("Error keys:", Object.keys(err || {}));
  }
}

test();