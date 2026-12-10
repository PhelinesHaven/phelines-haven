import { createClient } from "npm:@supabase/supabase-js@2";

const allowedOrigins = new Set(["https://phelineshaven.co.ke", "https://www.phelineshaven.co.ke"]);
const attempts = new Map<string, { count: number; start: number }>();
function headers(origin: string) {
  const safeOrigin = allowedOrigins.has(origin) ? origin : "https://phelineshaven.co.ke";
  return {"Access-Control-Allow-Origin":safeOrigin,"Vary":"Origin","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"};
}
function reply(status: number, body: Record<string, unknown>, origin: string) {
  return new Response(JSON.stringify(body), { status, headers: headers(origin) });
}
Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin") || "";
  if (req.method === "OPTIONS") return new Response("ok", { headers: headers(origin) });
  if (req.method !== "POST") return reply(405, { error: "Method not allowed" }, origin);
  if (origin && !allowedOrigins.has(origin)) return reply(403, { error: "Origin not allowed" }, origin);
  const length = Number(req.headers.get("content-length") || 0);
  if (length > 20000) return reply(413, { error: "Checkout request is too large" }, origin);

  const ip = (req.headers.get("x-forwarded-for") || "unknown").split(",")[0].trim();
  const now = Date.now();
  const previous = attempts.get(ip);
  if (previous && now - previous.start < 10 * 60 * 1000 && previous.count >= 8) {
    return reply(429, { error: "Too many checkout attempts. Please wait a few minutes or contact us on WhatsApp." }, origin);
  }
  if (!previous || now - previous.start >= 10 * 60 * 1000) attempts.set(ip, { count: 1, start: now });
  else attempts.set(ip, { count: previous.count + 1, start: previous.start });

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceKey) return reply(503, { error: "Checkout is temporarily unavailable. Please contact us on WhatsApp." }, origin);

  let payload: any;
  try { payload = await req.json(); } catch { return reply(400, { error: "Invalid checkout request" }, origin); }
  if (!payload || typeof payload !== "object" || !payload.customer || !Array.isArray(payload.items)) {
    return reply(400, { error: "Please complete your delivery details and cart" }, origin);
  }

  const combined = new Map<string, number>();
  for (const item of payload.items) {
    const id = String(item?.product_id || "");
    const qty = Number(item?.quantity);
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id) || !Number.isInteger(qty) || qty < 1 || qty > 20) {
      return reply(400, { error: "Your cart contains an invalid product or quantity. Please refresh your bag." }, origin);
    }
    const next = (combined.get(id) || 0) + qty;
    if (next > 20) return reply(400, { error: "Maximum quantity per product is 20." }, origin);
    combined.set(id, next);
  }
  if (combined.size < 1 || combined.size > 30) return reply(400, { error: "Your cart must contain 1 to 30 product lines." }, origin);

  const supabase = createClient(supabaseUrl, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data, error } = await supabase.rpc("create_guest_checkout_order", {
    p_customer: payload.customer,
    p_items: Array.from(combined, ([product_id, quantity]) => ({ product_id, quantity })),
    p_payment_method: "mpesa_paybill",
    p_notes: typeof payload.notes === "string" ? payload.notes.slice(0, 500) : null,
  });
  if (error) {
    const safeMessage = /Enter |Invalid |Your cart|Quantity|Insufficient|product|stock|available|price/i.test(error.message)
      ? error.message
      : "We could not create your order. Please try again or contact us on WhatsApp.";
    return reply(400, { error: safeMessage }, origin);
  }
  return reply(200, { ok: true, order: data }, origin);
});