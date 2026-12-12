import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const payload = {
  business_name: "Test Bakery",
  business_description: "Artisanal bakery in Seattle",
  industry: "creative",
  services: "breads, pastries, cakes",
  target_audience: "families, foodies",
  design_notes: "warm colors, elegant"
};

const response = await fetch('http://localhost:3000/api/ai/chat', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    messages: [{
      role: 'user',
      content: 'Generate a complete responsive single-page website HTML with Tailwind CSS. Business info: ' + JSON.stringify(payload) + '. Output ONLY the complete HTML string — no analysis, no conversation, no markdown formatting, no triple-backtick code blocks. The HTML must include <head> with meta charset/viewport, Tailwind CDN, and body with these sections: header (logo+nav), hero (headline+CTA), services (3 cards), about (paragraph+bullets), contact (form+address), footer. All classes must be Tailwind responsive. No JS needed beyond what Tailwind provides.'
    }],
    modelPreference: 'fast',
    maxTokens: 500,
    temperature: 0,
  }),
});

const data = await response.json();
console.log('Status:', response.status);
console.log('Response:', JSON.stringify(data, null, 2));