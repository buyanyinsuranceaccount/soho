// Creates a Stripe Checkout page for a payment row (sample deposit, full payment, 70% deposit or 30% balance).
// The amount always comes from the database, never from the browser.
import { createClient } from "npm:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "content-type": "application/json" } });
const SITE = Deno.env.get("SITE_URL") ?? "https://soho-djna.vercel.app";
const ALLOWED = [/^https:\/\/([a-z0-9-]+\.)*vercel\.app$/, /^https:\/\/(www\.)?sohomerch\.com$/, /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/];
const LABEL: Record<string, string> = {
  sample_deposit: "Sample deposit (refunded when you return the samples)",
  full: "Order payment",
  deposit: "70% payment to start printing",
  balance: "Final 30% payment",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ message: "Use POST." }, 405);
  const key = Deno.env.get("STRIPE_SECRET_KEY");
  if (!key) return json({ message: "Online payment isn’t switched on yet. We’ll send you a payment link instead." }, 501);

  let body: { payment_id?: string; origin?: string };
  try { body = await req.json(); } catch { return json({ message: "Bad request." }, 400); }
  if (!body.payment_id || !/^[0-9a-f-]{36}$/.test(body.payment_id)) return json({ message: "Missing payment." }, 400);

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: pay } = await db.from("payments").select("id,kind,amount,status,quote_id,order_id").eq("id", body.payment_id).single();
  if (!pay) return json({ message: "Payment not found." }, 404);
  if (pay.status === "paid") return json({ message: "This has already been paid. Thank you." }, 409);
  if (pay.status !== "pending" || pay.kind === "refund") return json({ message: "This payment can’t be paid online." }, 409);

  let ref = "", email = "";
  if (pay.order_id) {
    const { data: o } = await db.from("orders").select("ref,contact").eq("id", pay.order_id).single();
    ref = o?.ref ?? ""; email = o?.contact?.email ?? "";
  }
  if (pay.quote_id && !ref) {
    const { data: q } = await db.from("quotes").select("ref,contact").eq("id", pay.quote_id).single();
    ref = q?.ref ?? ""; email = q?.contact?.email ?? "";
  }
  const origin = body.origin && ALLOWED.some((r) => r.test(body.origin!)) ? body.origin : SITE;
  const inPortal = pay.kind === "deposit" || pay.kind === "balance";
  const success = inPortal ? `${origin}/v2/portal?paid=1#/invoices` : `${origin}/v2/quote?ref=${encodeURIComponent(ref)}&paid=1`;
  const cancel = inPortal ? `${origin}/v2/portal#/invoices` : `${origin}/v2/quote?ref=${encodeURIComponent(ref)}&cancelled=1`;

  const f = new URLSearchParams();
  f.set("mode", "payment");
  f.set("success_url", success);
  f.set("cancel_url", cancel);
  if (email) f.set("customer_email", email);
  f.set("client_reference_id", pay.id);
  f.set("metadata[payment_id]", pay.id);
  f.set("payment_intent_data[metadata][payment_id]", pay.id);
  f.set("line_items[0][quantity]", "1");
  f.set("line_items[0][price_data][currency]", "aed");
  f.set("line_items[0][price_data][unit_amount]", String(Math.round(Number(pay.amount) * 100)));
  f.set("line_items[0][price_data][product_data][name]", `${LABEL[pay.kind] ?? "Payment"}${ref ? ` · ${ref}` : ""}`);

  const r = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: f,
  });
  const s = await r.json();
  if (!r.ok) { console.error("stripe", s?.error?.message); return json({ message: "We couldn’t open the payment page. Try again in a minute." }, 502); }
  await db.from("payments").update({ stripe_session: s.id }).eq("id", pay.id);
  return json({ url: s.url });
});
