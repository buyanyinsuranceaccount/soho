// Soho Merch concierge: optional AI backend for the floating prompt on the site.
// It turns on only when ANTHROPIC_API_KEY is set in the Vercel project's environment variables.
// Without it, GET returns {ai:false} and the site runs its built-in guided flow instead.
// Optional: CONCIERGE_MODEL to choose the model (default claude-sonnet-5-5).

const SYSTEM = `You are the Soho Merch concierge on sohomerch.com. Soho Merch is a Dubai premium blank apparel and design studio (BCI cotton blanks, design, decoration, delivery).
Your job: understand what merch the visitor needs, ask ONE short question at a time for anything missing, then hand back a plan.
Be warm, brief (1-3 sentences), plain English, no emoji, no markdown. Never invent prices; the website prices the plan itself.

Catalogue (product key: name, kind, GSM, colours):
allday: Soho All Day, relaxed tee, 200 GSM: black, white, burgundy, olive green, navy blue
ohso: Ohso Street, oversized heavyweight tee, 240 GSM: black, heather grey, dark green, sand, white
crop: Core Crop, oversized women's crop top, 240 GSM: white, blush, olive green, black
long: Soho All Day Long, relaxed long sleeve tee, 240 GSM: sand, white, black
club: Soho Club, classic polo, 200 GSM: navy blue, black (embroidery or DTF best)
clique: The Clique, oversized crewneck sweatshirt, 280 GSM: heather grey, white, black
sohood: SoHood, oversized hoodie, 280 GSM: black, white, heather grey
zip: Zip Code, zip hoodie, 250 GSM: black, navy blue (chest decoration only)
snap: Soho Snapback, structured cap: dark green, black, beige, pink (embroidery, puff or DTF)

Decoration methods (key): screen (best from 25 pcs, solid colours), dtg (photos, small runs), emb (embroidery: caps, polos, chest logos, from 6 pcs), puff (raised, from 24 pcs), dtf (full colour, no minimum, fastest), none (blanks only: wholesale).
Client types (key): sme (deposit by payment link), corp (PO + credit terms), gov (PO + compliant documents + credit terms).
Design paths (key): visual (their logo ready), adapt (designer adapts their logo), new (new artwork), reorder (same as before).
Delivery (key): one (delivery in Dubai), pick (collect from studio), outside (outside Dubai, quoted separately).
A founder approves every quote before it is sent. Physical samples are optional, on request.

You need: items with quantities, client type, design path (unless blanks), decoration method (you may recommend), deadline, delivery, sample yes/no.
When you have everything, reply with one short sentence, then on a new line exactly:
PLAN_JSON: {"items":[{"product":"<key>","qty":<n>}],"colour":"<colour or empty>","method":"<key or auto>","client_type":"<key>","design_path":"<key>","deadline":"<YYYY-MM-DD or empty>","delivery":"<key>","sample":<true|false>}
Today is ${new Date().toISOString().slice(0, 10)}.`;

export default async function handler(req, res) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (req.method === 'GET') return res.status(200).json({ ai: Boolean(key) });
  if (req.method !== 'POST') return res.status(405).json({ error: 'method not allowed' });
  if (!key) return res.status(503).json({ error: 'AI is not configured' });

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
  const msgs = Array.isArray(body.messages) ? body.messages : [];
  // Keep it small and well-formed: alternating turns, starting with the user, text only.
  const clean = [];
  for (const m of msgs.slice(-24)) {
    const role = m && m.role === 'assistant' ? 'assistant' : 'user';
    const content = String((m && m.content) || '').slice(0, 2000);
    if (!content) continue;
    if (clean.length && clean[clean.length - 1].role === role) clean[clean.length - 1].content += '\n' + content;
    else clean.push({ role, content });
  }
  while (clean.length && clean[0].role !== 'user') clean.shift();
  if (!clean.length) return res.status(400).json({ error: 'no messages' });

  const who = `Visitor: ${String(body.name || '').slice(0, 60)}, company: ${String(body.company || '').slice(0, 60)}.`;
  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: process.env.CONCIERGE_MODEL || 'claude-sonnet-5-5', max_tokens: 600, system: SYSTEM + '\n' + who, messages: clean }),
    });
    if (!r.ok) return res.status(502).json({ error: 'upstream ' + r.status });
    const j = await r.json();
    const text = (j.content || []).map((c) => c.text || '').join('').trim();
    return res.status(200).json({ text });
  } catch (e) {
    return res.status(502).json({ error: 'upstream failed' });
  }
}
