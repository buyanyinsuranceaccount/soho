// Incoming WhatsApp messages land in the client's message thread (or as a new lead if we don't know the number).
import { createClient } from "npm:@supabase/supabase-js@2";

const enc = new TextEncoder();
const digits = (p: string) => p.replace(/\D/g, "");

async function validSignature(raw: string, header: string | null) {
  const secret = Deno.env.get("WA_APP_SECRET");
  if (!secret || !header?.startsWith("sha256=")) return false;
  const k = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", k, enc.encode(raw)));
  const want = [...sig].map((b) => b.toString(16).padStart(2, "0")).join("");
  const got = header.slice(7);
  if (got.length !== want.length) return false;
  let r = 0; for (let i = 0; i < want.length; i++) r |= want.charCodeAt(i) ^ got.charCodeAt(i);
  return r === 0;
}

Deno.serve(async (req) => {
  const url = new URL(req.url);
  if (req.method === "GET") {
    // Meta checks the webhook once when it's added
    const ok = url.searchParams.get("hub.mode") === "subscribe" && url.searchParams.get("hub.verify_token") === Deno.env.get("WA_VERIFY_TOKEN");
    return ok ? new Response(url.searchParams.get("hub.challenge") ?? "") : new Response("forbidden", { status: 403 });
  }
  const raw = await req.text();
  if (!(await validSignature(raw, req.headers.get("x-hub-signature-256")))) return new Response("bad signature", { status: 401 });

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const body = JSON.parse(raw);
  for (const entry of body.entry ?? []) for (const ch of entry.changes ?? []) {
    const v = ch.value ?? {};
    const names: Record<string, string> = Object.fromEntries((v.contacts ?? []).map((c: any) => [c.wa_id, c.profile?.name ?? ""]));
    for (const m of v.messages ?? []) {
      const from = digits(m.from ?? "");
      const text = m.type === "text" ? m.text?.body : m.type === "button" ? m.button?.text : m.type === "interactive"
        ? (m.interactive?.button_reply?.title ?? m.interactive?.list_reply?.title) : `[${m.type} received on WhatsApp]`;
      if (!from || !text) continue;
      const { data: who } = await db.rpc("profile_by_phone", { p: from });
      if (who) {
        await db.from("messages").insert({ client_id: who, from_team: false, channel: "whatsapp", body: String(text).slice(0, 4000) });
      } else {
        await db.from("leads").insert({ kind: "contact", name: names[m.from] || "WhatsApp contact", phone: "+" + from,
          message: String(text).slice(0, 4000), data: { channel: "whatsapp" } });
        await db.from("activity").insert({ kind: "lead", body: `WhatsApp from +${from} (${names[m.from] || "new contact"}): ${String(text).slice(0, 160)}` });
      }
    }
  }
  return new Response("ok");
});
