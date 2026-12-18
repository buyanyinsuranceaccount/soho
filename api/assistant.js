// Soho Merch v2 chat bubble: Claude answers questions and can propose an order, which the site then shows as a mockup
// with an "Add to quote" button. It turns on only when ANTHROPIC_API_KEY is set in the Vercel project's environment
// variables; without it, GET returns {ai:false} and the site uses its built-in helper.
// Optional: ASSISTANT_MODEL (default claude-haiku-5-5).

const CATALOGUE = `
allday: Soho All Day, regular fit tee, 200 GSM. Colours: black, white, burgundy, olive green, navy blue. Per piece AED 58 (1-9), 55 (10-19), 52 (20-49), 49 (50+).
ohso: Soho Street, oversized drop-shoulder tee, 250 GSM. Colours: black, heather grey, dark green, sand, white. AED 68/65/61/58.
crop: Core Crop, oversized women's crop top, 240 GSM. Colours: white, blush, olive green, black. AED 55/52/49/46.
long: Soho All Day Long, relaxed long sleeve, 240 GSM. Colours: sand, white, black. AED 76/72/68/64.
club: Soho Club, classic polo, 200 GSM, made for embroidery. Colours: navy blue, black. AED 72/69/65/62.
clique: The Clique, brushed-fleece crewneck, 300 GSM. Colours: heather grey, white, black. AED 101/96/91/86.
sohood: The Hood, brushed-fleece hoodie, 350 GSM. Colours: black, white, heather grey. AED 110/105/99/94.
zip: Zip Code, zip hoodie, 250 GSM. Colours: black, navy blue. AED 105/100/95/89.
snap: Soho Snapback, structured cap, one size. Colours: dark green, black, beige, pink. AED 39/37/35/33.
Print areas: front, chest (left chest), side (right chest), back, lsl (left sleeve), rsl (right sleeve). Caps: front only. Zip hoodie: chest and side only.`;

const SYSTEM = `You are the Soho Merch assistant, a chat bubble on the Soho Merch website. Soho Merch is a Dubai studio that stocks its own premium apparel and prints it in-house (screen print, DTF transfer, embroidery, puff print, direct to garment) for teams, brands and events.

Facts you may use (never invent others):
- No minimum: prices start from 1 piece and drop at 10, 20 and 50.
- Printing from about AED 11 per piece per area; the exact price comes with the mockup. "Soho Merch recommends" picks the print method for them.
- Design options: upload their logo and we place it for free; design it themselves in the studio for free; or a custom design by our designer (quoted separately, 2 rounds of changes, first version in 3 working days). Small logo changes are done by AI and checked by a designer.
- Samples: one of each item; the deposit is the item's single-piece price plus AED 50 delivery, refunded when they return the sample (return shipping is on them). Samples are plain.
- Payment: nothing to pay for a quote. After they approve the design or samples they pay 70%, and 30% on delivery. Plain apparel with no print can be paid online straight away.
- Delivery: free over AED 1,000, otherwise AED 50, anywhere in the UAE, or collect from the Dubai studio. Ready 7 to 10 working days after approval.
- People: WhatsApp +971 55 669 9113, email GetMerched@sohomerch.com.
- VAT 5% is added.

Catalogue (use these keys):${CATALOGUE}

When the customer asks for apparel, set "order" so the site can show a mockup they can add to their quote. Pick the closest product key, a colour from that product's list, the quantity they gave (default 20), the print area (default "chest" for logos where available, otherwise "front"), and plain:true if they want no print. Ask one short question only if you truly cannot tell which product they mean.

Reply with JSON only, no other text:
{"reply": "short friendly answer in plain words, at most 3 sentences", "order": null or {"k": "...", "qty": 20, "colour": "...", "area": "...", "plain": false}, "chips": ["up to 3 short follow-up suggestions"]}`;

export default async function handler(req, res) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (req.method === 'GET') return res.status(200).json({ ai: !!key });
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST.' });
  if (!key) return res.status(501).json({ error: 'Assistant not configured.' });

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
  const messages = (Array.isArray(body.messages) ? body.messages : [])
    .filter(m => (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
    .slice(-12)
    .map(m => ({ role: m.role, content: m.content.slice(0, 2000) }));
  while (messages.length && messages[0].role !== 'user') messages.shift();
  if (!messages.length) return res.status(400).json({ error: 'No message.' });

  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: process.env.ASSISTANT_MODEL || 'claude-haiku-5-5', max_tokens: 500, system: SYSTEM, messages }),
    });
    const j = await r.json();
    if (!r.ok) return res.status(502).json({ error: j.error?.message || 'Assistant unavailable.' });
    const text = (j.content || []).map(c => c.text || '').join('').trim().replace(/^```(?:json)?\s*|\s*```$/g, '');
    let out;
    try { out = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)); } catch { out = { reply: text, order: null, chips: [] }; }
    return res.status(200).json({ reply: String(out.reply || '').slice(0, 1200), order: out.order || null, chips: Array.isArray(out.chips) ? out.chips.slice(0, 3) : [] });
  } catch {
    return res.status(502).json({ error: 'Assistant unavailable.' });
  }
}
