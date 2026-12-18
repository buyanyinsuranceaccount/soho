// Soho Merch: "Pay now" for plain apparel orders (Michael, 18 Dec: no customisation, so they pay straight away).
// It turns on only when STRIPE_SECRET_KEY is set in the Vercel project's environment variables.
// Without it, it answers 501 and the site asks the customer to request a quote instead.
// Prices are worked out here from the price table below, never taken from the browser.
// Optional: SITE_URL (default https://soho-djna.vercel.app) for the return pages.

// Price per piece in AED by quantity tier: 1-9, 10-19, 20-49, 50+. Keep in step with v2/engine.js
// until Michael's price list replaces both.
const PRICES = {
  allday: { name: 'Soho All Day tee', t: [58, 55, 52, 49] },
  ohso: { name: 'Soho Street tee', t: [68, 65, 61, 58] },
  crop: { name: 'Core Crop', t: [55, 52, 49, 46] },
  long: { name: 'Soho All Day Long', t: [76, 72, 68, 64] },
  club: { name: 'Soho Club polo', t: [72, 69, 65, 62] },
  clique: { name: 'The Clique crewneck', t: [101, 96, 91, 86] },
  sohood: { name: 'The Hood', t: [110, 105, 99, 94] },
  zip: { name: 'Zip Code', t: [105, 100, 95, 89] },
  snap: { name: 'Soho Snapback', t: [39, 37, 35, 33] },
};
const FREE_DELIVERY = 1000, DELIVERY_FEE = 50, VAT = 0.05;
const tier = q => (q >= 50 ? 3 : q >= 20 ? 2 : q >= 10 ? 1 : 0);
const fils = aed => Math.round(aed * 100);

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ message: 'Use POST.' });
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return res.status(501).json({ message: 'Online payment isn’t switched on yet. Request a quote instead and we’ll send you a payment link.' });

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
  const items = Array.isArray(body.items) ? body.items.slice(0, 50) : [];
  const contact = body.contact || {};
  if (!items.length) return res.status(400).json({ message: 'Your quote is empty.' });

  const form = new URLSearchParams();
  let goods = 0, i = 0;
  for (const it of items) {
    const p = PRICES[it.k];
    const qty = Math.max(1, Math.min(5000, parseInt(it.qty, 10) || 0));
    if (!p) return res.status(400).json({ message: 'One of the products is no longer available. Remove it and try again.' });
    const unit = p.t[tier(qty)];
    goods += unit * qty;
    const sizes = it.sizes ? Object.entries(it.sizes).filter(([, n]) => n > 0).map(([z, n]) => `${n} ${z}`).join(', ') : 'One size';
    form.append(`line_items[${i}][quantity]`, String(qty));
    form.append(`line_items[${i}][price_data][currency]`, 'aed');
    form.append(`line_items[${i}][price_data][unit_amount]`, String(fils(unit * (1 + VAT))));
    form.append(`line_items[${i}][price_data][product_data][name]`, `${p.name}, ${String(it.colour || '').slice(0, 40)}`);
    form.append(`line_items[${i}][price_data][product_data][description]`, `Plain, no print. Sizes: ${sizes}. Price includes 5% VAT.`);
    i++;
  }
  const collect = body.delivery === 'collect';
  if (!collect && goods < FREE_DELIVERY) {
    form.append(`line_items[${i}][quantity]`, '1');
    form.append(`line_items[${i}][price_data][currency]`, 'aed');
    form.append(`line_items[${i}][price_data][unit_amount]`, String(fils(DELIVERY_FEE * (1 + VAT))));
    form.append(`line_items[${i}][price_data][product_data][name]`, 'Delivery in the UAE');
  }
  const site = process.env.SITE_URL || 'https://soho-djna.vercel.app';
  form.append('mode', 'payment');
  form.append('success_url', `${site}/v2/quote?paid={CHECKOUT_SESSION_ID}`);
  form.append('cancel_url', `${site}/v2/quote?pay=1`);
  if (contact.email) form.append('customer_email', String(contact.email).slice(0, 200));
  form.append('metadata[name]', String(contact.name || '').slice(0, 200));
  form.append('metadata[company]', String(contact.company || '').slice(0, 200));
  form.append('metadata[phone]', String(contact.phone || '').slice(0, 60));
  form.append('metadata[delivery]', collect ? 'Collect from the studio' : String(body.delivery || '').slice(0, 450));

  const r = await fetch('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form,
  });
  const j = await r.json();
  if (!r.ok) return res.status(502).json({ message: 'The payment page couldn’t be opened. Request a quote instead and we’ll send you a payment link.', detail: j.error?.message });
  return res.status(200).json({ url: j.url });
}
