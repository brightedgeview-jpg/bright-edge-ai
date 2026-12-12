import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

// Test the AI client directly
import { chatWithResolution } from '../lib/ai/models.js';

async function test() {
  try {
    const result = await chatWithResolution(
      "fast",
      null,
      null,
      {
        messages: [{ role: "user", content: "Reply with exactly: test ok" }],
        maxTokens: 10,
        temperature: 0,
      }
    );
    console.log("Result:", JSON.stringify(result, null, 2));
  } catch (err) {
    console.error("Error:", err);
    console.error("Error message:", err.message);
    console.error("Error name:", err.name);
    console.error("Error stack:", err.stack);
  }
}

test();