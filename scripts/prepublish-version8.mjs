// Dry-run Version 8 pre-publish gate. No database writes are performed here.
import fs from "node:fs";
import { SITE, validateProduct, findDuplicate, assertPhotoQueue, assertBatchSize } from "./version-8.mjs";

const inputPath = process.env.VERSION8_PRODUCTS_FILE || "data/version-8-batch.json";
if (!fs.existsSync(inputPath)) throw new Error(`Missing candidate batch file: ${inputPath}`);
const candidates = JSON.parse(fs.readFileSync(inputPath, "utf8"));
if (!Array.isArray(candidates) || candidates.length === 0) throw new Error("Candidate batch must be a non-empty JSON array.");
assertBatchSize(candidates);

const namesPath = "product-names.json";
const nameProducts = fs.existsSync(namesPath) ? JSON.parse(fs.readFileSync(namesPath, "utf8")) : await (async()=>{const r=await fetch(SITE+"/product-names.json");if(!r.ok)throw new Error("product-names.json duplicate index is required.");return r.json();})();
const nameList = Array.isArray(nameProducts) ? nameProducts : (nameProducts.products || []);
let sitemapPath = fs.existsSync("sitemap-products.xml") ? "sitemap-products.xml" : fs.existsSync("product-sitemap.xml") ? "product-sitemap.xml" : null;
let sitemapXml;
if (sitemapPath) sitemapXml = fs.readFileSync(sitemapPath, "utf8");
else {
  let response = await fetch(SITE + "/sitemap-products.xml");
  if (!response.ok) response = await fetch(SITE + "/product-sitemap.xml");
  if (!response.ok) throw new Error("A generated product sitemap is required for duplicate checks.");
  sitemapPath = "live product sitemap";
  sitemapXml = await response.text();
}
const sitemapProducts = [];
for (const match of sitemapXml.matchAll(/<loc>[^<]*\\/product\\/([^/<]+)\\/?<\\/loc>/g)) {
  sitemapProducts.push({ slug: match[1].replace(/&amp;/g, "&") });
}
const queuePath = "data/photo-queue.txt";
if (fs.existsSync(queuePath)) assertPhotoQueue(fs.readFileSync(queuePath, "utf8").split(/\r?\n/));

let databaseProducts = [];
if (process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
  const url = process.env.SUPABASE_URL.replace(/\/$/, "") + "/rest/v1/products?select=name,code,sku,brand,active_ingredient,model,pack_size,slug";
  const response = await fetch(url, { headers: { apikey: process.env.SUPABASE_SERVICE_ROLE_KEY, Authorization: "Bearer " + process.env.SUPABASE_SERVICE_ROLE_KEY } });
  if (!response.ok) throw new Error("Supabase duplicate check failed: " + response.status + " " + await response.text());
  databaseProducts = await response.json();
} else {
  throw new Error("Supabase credentials are required; cannot skip the live database duplicate check.");
}
const sources = [
  { name: "Supabase public.products", products: databaseProducts },
  { name: "product-names.json", products: nameList },
  { name: sitemapPath || "sitemap-products.xml", products: sitemapProducts }
];
const prepared = [];
for (const candidate of candidates) {
  const duplicate = findDuplicate(candidate, sources);
  if (duplicate) throw new Error(`Duplicate product detected in ${duplicate.source}: ${candidate.name} (matched ${duplicate.matches.join(", ")}).`);
  prepared.push(validateProduct(candidate));
}
console.log(JSON.stringify({ workflow: "PHELINE'S HAVEN VERSION 8", candidates: prepared.length, batch_target: "40-50 (no total catalogue cap)", status: "validated_not_published", products: prepared.map(p => ({ name: p.name, slug: p.slug, supplier_cost: p.supplier_cost, selling_price: p.selling_price })) }, null, 2));
