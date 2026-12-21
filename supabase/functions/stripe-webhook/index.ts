// Stripe tells us a payment went through; we mark it paid and move the order along.
import { createClient } from "npm:@supabase/supabase-js@2";

const enc = new TextEncoder();
async function hmacHex(secret: string, msg: string) {
  const k = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", k, enc.encode(msg));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function safeEq(a: string, b: string) {
  if (a.length !== b.length) return false;
  let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

Deno.serve(async (req) => {
  const secret = Deno.env.get("STRIPE_WEBHOOK_SECRET");
  if (!secret) return new Response("not configured", { status: 501 });
  const raw = await req.text();
  const head = req.headers.get("stripe-signature") ?? "";
  const parts = Object.fromEntries(head.split(",").map((p) => p.split("=")).filter((p) => p.length === 2)) as Record<string, string>;
  const v1s = head.split(",").filter((p) => p.startsWith("v1=")).map((p) => p.slice(3));
  const t = parts.t;
  if (!t || !v1s.length) return new Response("bad signature", { status: 400 });
  if (Math.abs(Date.now() / 1000 - Number(t)) > 300) return new Response("too old", { status: 400 });
  const want = await hmacHex(secret, `${t}.${raw}`);
  if (!v1s.some((v) => safeEq(v, want))) return new Response("bad signature", { status: 400 });

  const ev = JSON.parse(raw);
  if (ev.type === "checkout.session.completed" || ev.type === "checkout.session.async_payment_succeeded") {
    const s = ev.data.object;
    if (s.payment_status !== "paid") return new Response("ok");
    const id = s.metadata?.payment_id ?? s.client_reference_id;
    if (!id) return new Response("ok");
    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { error } = await db.rpc("apply_payment", { p_payment: id, p_method: "stripe", p_session: s.id, p_intent: s.payment_intent ?? null });
    if (error) { console.error(error.message); return new Response("retry", { status: 500 }); }
  }
  return new Response("ok");
});
