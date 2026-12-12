// ============================================================
// WM Collections - order email alert (Supabase Edge Function)
// ------------------------------------------------------------
// Trigger: Supabase Database Webhook on INSERT into
// public.orders -> POSTs { type, table, record, ... } here.
// Sends the owner a full-detail email via Resend:
// articles bought, payment total/method, customer name,
// phone/WhatsApp and complete address, so he can contact
// the customer and confirm the order.
//
// ACTIVATION (owner, one time - email does NOT send until
// this is done; see README.txt "ORDER EMAIL ALERTS"):
//   1. Create free account at resend.com, verify a sending
//      domain (or use their test sender while testing).
//   2. supabase functions deploy order-email --no-verify-jwt
//   3. supabase secrets set RESEND_API_KEY=re_xxx
//        ORDER_NOTIFY_EMAIL=wmcollectionsfsd@gmail.com
//        ORDER_FROM_EMAIL="WM Collections <orders@yourdomain>"
//        WEBHOOK_SECRET=<long random string>
//   4. Supabase Dashboard -> Database -> Webhooks -> create
//      webhook: table orders, event INSERT, URL = this
//      function's URL, header x-webhook-secret = same secret.
// SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY are provided by
// Supabase automatically inside Edge Functions.
// ============================================================

const esc = (s: unknown) =>
  String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const money = (n: unknown) => "Rs " + Number(n || 0).toLocaleString("en-PK");

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });

  const secret = Deno.env.get("WEBHOOK_SECRET") || "";
  if (secret && req.headers.get("x-webhook-secret") !== secret) {
    return new Response("Unauthorized", { status: 401 });
  }

  let payload: any;
  try { payload = await req.json(); } catch {
    return new Response("Bad JSON", { status: 400 });
  }
  const o = payload?.record ?? payload;
  if (!o?.order_code) return new Response("No order record", { status: 400 });

  // Fetch the order items (webhook record has the order row only)
  let items: any[] = [];
  const sbUrl = Deno.env.get("SUPABASE_URL") || "";
  const sbKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  if (sbUrl && sbKey && o.id) {
    const r = await fetch(
      `${sbUrl}/rest/v1/order_items?order_id=eq.${o.id}` +
        `&select=product_name,unit_price,quantity&order=created_at`,
      { headers: { apikey: sbKey, Authorization: `Bearer ${sbKey}` } },
    );
    if (r.ok) items = await r.json();
  }

  const itemLines = items.length
    ? items.map((i) =>
        `- ${i.product_name} x${i.quantity} = ${money(i.unit_price * i.quantity)}`).join("\n")
    : "- (items: see admin panel)";
  const itemRows = items.length
    ? items.map((i) =>
        `<tr><td>${esc(i.product_name)} × ${esc(i.quantity)}</td>` +
        `<td align="right">${money(i.unit_price * i.quantity)}</td></tr>`).join("")
    : `<tr><td colspan="2">See admin panel for items</td></tr>`;

  const subject = `New Order ${o.order_code} - ${money(o.total)} - WM Collections`;
  const text =
`Assalam o Alaikum, a new order has been placed on WM Collections.

Order ID: ${o.order_code}
Status: Order Placed (Pending) - please confirm in the admin panel

ARTICLES BOUGHT
${itemLines}
Delivery: ${Number(o.shipping) === 0 ? "FREE (UAF)" : money(o.shipping)}
TOTAL PAYMENT: ${money(o.total)}
Payment method: ${o.payment_method || "Cash on Delivery"}

CUSTOMER
Name: ${o.customer_name || ""}
Phone / WhatsApp: ${o.customer_phone || ""}
Complete address: ${o.customer_address || ""}, ${o.customer_city || "Faisalabad"}

Contact the customer to confirm, then mark Confirmed in the admin panel.`;
  const html =
`<h2>New order ${esc(o.order_code)} — WM Collections</h2>
<p>Status: <b>Order Placed (Pending)</b> — please confirm in the admin panel.</p>
<h3>Articles bought</h3>
<table cellpadding="6" cellspacing="0" border="1" style="border-collapse:collapse">
${itemRows}
<tr><td>Delivery</td><td align="right">${Number(o.shipping) === 0 ? "FREE (UAF)" : money(o.shipping)}</td></tr>
<tr><td><b>Total payment</b></td><td align="right"><b>${money(o.total)}</b></td></tr>
</table>
<p>Payment method: <b>${esc(o.payment_method || "Cash on Delivery")}</b></p>
<h3>Customer</h3>
<p>Name: <b>${esc(o.customer_name)}</b><br>
Phone / WhatsApp: <a href="tel:${esc(o.customer_phone)}">${esc(o.customer_phone)}</a><br>
Complete address: ${esc(o.customer_address)}, ${esc(o.customer_city || "Faisalabad")}</p>
<p>Contact the customer to confirm, then mark <b>Confirmed</b> in the admin panel.</p>`;

  const apiKey = Deno.env.get("RESEND_API_KEY") || "";
  if (!apiKey) {
    console.error("RESEND_API_KEY secret is not set - email NOT sent");
    return new Response("RESEND_API_KEY not set", { status: 500 });
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: Deno.env.get("ORDER_FROM_EMAIL") || "WM Collections <onboarding@resend.dev>",
      to: [Deno.env.get("ORDER_NOTIFY_EMAIL") || "wmcollectionsfsd@gmail.com"],
      subject, text, html,
    }),
  });
  if (!res.ok) {
    console.error("Resend error", res.status, await res.text());
    return new Response("Email send failed", { status: 502 });
  }
  return new Response(JSON.stringify({ ok: true, order: o.order_code }),
    { headers: { "Content-Type": "application/json" } });
});
