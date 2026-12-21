// Sends queued emails (Resend) and WhatsApp messages (Meta Cloud API). Called every minute by the database.
// Without keys, messages stay queued; anything older than 2 days is skipped so nothing floods out when keys arrive.
import { createClient } from "npm:@supabase/supabase-js@2";

const SITE = Deno.env.get("SITE_URL") ?? "https://soho-djna.vercel.app";
const clean = (s: unknown, n = 900) => String(s ?? "").replace(/[\r\n\t]+/g, " ").replace(/ {4,}/g, "   ").trim().slice(0, n) || "-";
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
const phone = (p: string) => {
  let d = p.replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (d.length === 10 && d.startsWith("05")) d = "971" + d.slice(1);
  if (d.length === 9 && d.startsWith("5")) d = "971" + d;
  return d;
};

type Row = { id: string; channel: string; to_addr: string; template: string; payload: Record<string, any>; attempts: number; created_at: string };

function emailFor(r: Row) {
  const p = r.payload; const team = r.template.startsWith("team_");
  const link = p.link ? SITE + p.link : null;
  const subject = team ? `Soho Merch: ${clean(p.body, 110)}` : clean(p.title ?? (p.kind === "brief" ? "We got your design brief" : "We got your message"), 120);
  const text = team ? p.body : p.body ?? "Thanks for getting in touch. We’ll reply within one working day.";
  const html = `<div style="font:16px/1.55 -apple-system,Segoe UI,Arial,sans-serif;color:#141114;max-width:560px">
<p style="font-size:22px;letter-spacing:-.01em;margin:0 0 18px"><b>soho</b>merch.</p>
${team ? "" : `<p>Hi ${esc(String(p.name ?? "").split(" ")[0] || "there")},</p>`}
<p>${esc(text)}</p>
${link ? `<p><a href="${esc(link)}" style="display:inline-block;background:#141114;color:#f1ede6;padding:12px 20px;border-radius:4px;text-decoration:none">${team ? "Open in the team view" : "Open your portal"}</a></p>` : ""}
<p style="color:#55575c;font-size:13px;margin-top:28px">Soho Merch · Premium apparel and printing, Dubai · +971 55 669 9113</p></div>`;
  return { subject, html, text: `${text}${link ? `\n\n${link}` : ""}` };
}

async function sendEmail(r: Row) {
  const key = Deno.env.get("RESEND_API_KEY");
  if (!key) return { wait: true };
  const m = emailFor(r);
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: Deno.env.get("EMAIL_FROM") ?? "Soho Merch <hello@sohomerch.com>", to: [r.to_addr], subject: m.subject, html: m.html, text: m.text,
      reply_to: Deno.env.get("EMAIL_REPLY_TO") ?? "GetMerched@sohomerch.com" }),
  });
  if (!res.ok) return { error: `resend ${res.status}: ${(await res.text()).slice(0, 300)}` };
  return { ok: true };
}

// One approved Meta template per kind of message. Names can be changed with WA_TPL_* secrets.
function waTemplate(r: Row) {
  const p = r.payload; const link = p.link ? SITE + p.link : SITE + "/v2/portal";
  if (r.template === "printer_reminder")
    return { name: Deno.env.get("WA_TPL_PRINTER") ?? "soho_printer_reminder", params: [clean(p.ref), clean(p.title, 200), String(p.day), clean(p.due)] };
  if (r.template.startsWith("team_"))
    return { name: Deno.env.get("WA_TPL_TEAM") ?? "soho_team_alert", params: [clean(p.body, 600)] };
  return { name: Deno.env.get("WA_TPL_CLIENT") ?? "soho_order_update",
           params: [clean(String(p.name ?? "").split(" ")[0] || "there", 60), clean(`${p.title ?? ""}. ${p.body ?? ""}`, 600), link] };
}

async function sendWhatsApp(r: Row) {
  const token = Deno.env.get("WA_TOKEN"), pid = Deno.env.get("WA_PHONE_ID");
  if (!token || !pid) return { wait: true };
  const to = phone(r.to_addr);
  if (to.length < 10) return { skip: "not a valid phone number" };
  const url = `https://graph.facebook.com/v21.0/${pid}/messages`;
  const hdr = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
  // A reply inside the 24-hour window can be plain text; otherwise Meta requires a template.
  if (r.template === "client_message") {
    const res = await fetch(url, { method: "POST", headers: hdr, body: JSON.stringify({ messaging_product: "whatsapp", to, type: "text", text: { body: String(r.payload.body ?? "").slice(0, 4000) } }) });
    if (res.ok) return { ok: true };
  }
  const t = waTemplate(r);
  const res = await fetch(url, { method: "POST", headers: hdr, body: JSON.stringify({
    messaging_product: "whatsapp", to, type: "template",
    template: { name: t.name, language: { code: Deno.env.get("WA_LANG") ?? "en" }, components: [{ type: "body", parameters: t.params.map((x) => ({ type: "text", text: x })) }] },
  }) });
  if (!res.ok) return { error: `whatsapp ${res.status}: ${(await res.text()).slice(0, 300)}` };
  return { ok: true };
}

Deno.serve(async (req) => {
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const given = req.headers.get("x-dispatch-secret") ?? "";
  const { data: ok } = await db.rpc("dispatch_secret_ok", { s: given });
  if (!ok) return new Response("forbidden", { status: 403 });

  const { data: rows } = await db.from("outbox").select("*").eq("status", "queued").order("created_at").limit(40);
  let sent = 0, waiting = 0;
  for (const r of (rows ?? []) as Row[]) {
    const old = Date.now() - new Date(r.created_at).getTime() > 2 * 86400e3;
    const out: any = r.channel === "email" ? await sendEmail(r) : await sendWhatsApp(r);
    if (out.wait) {
      waiting++;
      if (old) await db.from("outbox").update({ status: "skipped", error: "No key was set up when this was due." }).eq("id", r.id);
      continue;
    }
    if (out.ok) { sent++; await db.from("outbox").update({ status: "sent", sent_at: new Date().toISOString(), attempts: r.attempts + 1 }).eq("id", r.id); continue; }
    if (out.skip) { await db.from("outbox").update({ status: "skipped", error: out.skip }).eq("id", r.id); continue; }
    await db.from("outbox").update({ attempts: r.attempts + 1, error: out.error, status: r.attempts + 1 >= 4 ? "failed" : "queued" }).eq("id", r.id);
  }
  return new Response(JSON.stringify({ sent, waiting }), { headers: { "content-type": "application/json" } });
});
