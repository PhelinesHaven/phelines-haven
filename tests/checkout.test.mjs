import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const index = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const product = readFileSync(new URL("../product.html", import.meta.url), "utf8");
const checkout = readFileSync(new URL("../checkout.html", import.meta.url), "utf8");
const edge = readFileSync(new URL("../supabase/functions/create-checkout-order/index.ts", import.meta.url), "utf8");
const migration = readFileSync(new URL("../supabase/migrations/202612100001_guest_checkout_order_rpc.sql", import.meta.url), "utf8");

test("storefront cart persists and routes to secure checkout", () => {
  assert.match(index, /ph_cart_v1/);
  assert.match(index, /location\.href="\/checkout\.html"/);
  assert.match(index, /Proceed to secure checkout/);
  assert.match(product, /ph_cart_v1/);
  assert.match(product, /location\.href="\/checkout\.html"/);
});

test("checkout displays the owner's M-Pesa PayBill instructions", () => {
  assert.match(checkout, /714777/);
  assert.match(checkout, /0748888230/);
  assert.match(checkout, /PENDING VERIFICATION/);
  assert.match(checkout, /functions\/v1\/create-checkout-order/);
  assert.match(checkout, /Delivery fee is confirmed separately/);
});

test("public checkout never embeds the Supabase service role key", () => {
  assert.doesNotMatch(index + product + checkout, /SUPABASE_SERVICE_ROLE_KEY/);
  assert.match(edge, /Deno\.env\.get\("SUPABASE_SERVICE_ROLE_KEY"\)/);
  assert.match(edge, /create_guest_checkout_order/);
  assert.match(edge, /combined/);
});

test("database RPC is executable only by service_role", () => {
  assert.match(migration, /revoke all on function[\s\S]*from public,anon,authenticated/i);
  assert.match(migration, /grant execute on function[\s\S]*to service_role/i);
  assert.match(migration, /values\(null,'pending','pending','mpesa_paybill'/i);
});

test("checkout page inline JavaScript parses", () => {
  const scripts = [...checkout.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)].map(m => m[1]).filter(s => s.trim());
  assert.ok(scripts.length > 0);
  for (const script of scripts) assert.doesNotThrow(() => new Function(script));
});

test("homepage is one valid document with a single catalogue loader", () => {
  assert.equal((index.match(/<html\\b/gi) || []).length, 1);
  assert.equal((index.match(/<\\/html>/gi) || []).length, 1);
  assert.equal((index.match(/<body\\b/gi) || []).length, 1);
  assert.equal((index.match(/<\\/body>/gi) || []).length, 1);
  assert.equal((index.match(/async function loadLiveProducts/g) || []).length, 1);
  const scripts = [...index.matchAll(/<script([^>]*)>([\\s\\S]*?)<\\/script>/gi)].filter(m => !m[1].includes("application/ld+json"));
  for (const script of scripts) assert.doesNotThrow(() => new Function(script[2]));
  const productScripts = [...product.matchAll(/<script([^>]*)>([\\s\\S]*?)<\\/script>/gi)].filter(m => !m[1].includes("application/ld+json"));
  for (const script of productScripts) assert.doesNotThrow(() => new Function(script[2]));
});
