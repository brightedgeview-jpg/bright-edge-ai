import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

async function test() {
  // Clean up old failed job
  await supabase.from('jobs').delete().eq('id', '2d2fc031-0a41-4a2a-b6fa-2816aa07e5e2');
  
  // Enqueue fresh job
  const { data: job, error } = await supabase.from('jobs').insert({
    owner_id: '6b46233b-be69-4cc1-9771-859fe6a27ef6',
    type: 'website.generate',
    payload: {
      business_name: 'Test Bakery',
      business_description: 'Artisanal bakery in Seattle',
      industry: 'creative',
      services: 'breads, pastries, cakes',
      target_audience: 'families, foodies',
      design_notes: 'warm colors, elegant'
    },
    max_attempts: 3,
    status: 'queued',
  }).select('*').single();
  
  if (error) { console.error('Error:', error); return; }
  console.log('Job enqueued:', job.id, job.status);
  
  // Wait for completion
  for (let i = 0; i < 120; i++) {
    await new Promise(r => setTimeout(r, 1000));
    const { data: updated } = await supabase.from('jobs').select('*').eq('id', job.id).single();
    if (updated.status === 'completed') {
      console.log('Job completed!');
      console.log('Result:', JSON.stringify(updated.result, null, 2));
      break;
    } else if (updated.status === 'failed') {
      console.log('Job failed:', updated.error);
      break;
    }
    if (i % 10 === 0) console.log(`  ...waiting (${i}s) status=${updated.status}`);
  }
}

test();