// Pheline's Haven Version 8 publishing policy. All publishing code must import this module.
export const SITE = "https://phelineshaven.co.ke";
export const BATCH_TARGET_MIN = 40;
export const BATCH_TARGET_MAX = 50;
export const PHOTO_QUEUE_LIMIT = 40;
export const MIN_SELLING_PRICE = 200;

export function version8Price(cost, verified) {
  if (verified !== true || typeof cost !== "number" || !Number.isFinite(cost) || cost <= 0) {
    throw new Error("Version 8 requires a positive, verified supplier purchase cost (COGS).");
  }
  const markup = cost < 20000 ? 0.30 : cost < 40000 ? 0.25 : cost <= 60000 ? 0.20 : 0.175;
  return Math.max(MIN_SELLING_PRICE, Math.round((cost * (1 + markup)) / 50) * 50);
}

const norm = value => String(value ?? "").normalize("NFKC").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const identityFields = ["name", "code", "sku", "brand", "active_ingredient", "model", "pack_size", "slug"];
export function productIdentities(product) {
  return identityFields.map(key => norm(product?.[key])).filter(Boolean);
}
export function findDuplicate(product, sources = []) {
  if (!productIdentities(product).length) throw new Error("Product has no usable identity fields.");
  const same = (a, b) => Boolean(norm(a) && norm(b) && norm(a) === norm(b));
  for (const source of sources) {
    for (const existing of source.products ?? []) {
      const matches = [];
      for (const key of ["name", "slug"]) if (same(product?.[key], existing?.[key])) matches.push(key);
      for (const key of ["code", "sku"]) {
        if (same(product?.[key], existing?.[key]) || same(product?.[key], existing?.[key === "code" ? "sku" : "code"])) matches.push(key);
      }
      const sameBrand = same(product?.brand, existing?.brand);
      const sameModel = same(product?.model, existing?.model);
      const sameIngredient = same(product?.active_ingredient, existing?.active_ingredient);
      const samePack = same(product?.pack_size, existing?.pack_size);
      if (sameBrand && ((sameModel && (!product?.pack_size || !existing?.pack_size || samePack)) || (sameIngredient && samePack))) {
        matches.push("brand+model/ingredient+pack_size");
      }
      if (matches.length) return { source: source.name, product: existing, matches };
    }
  }
  return null;
}
export function assertImageKitUrl(url) {
  let parsed;
  try { parsed = new URL(url); } catch { throw new Error("A valid exact-product ImageKit URL is required."); }
  if (parsed.protocol !== "https:" || !/(^|\.)ik\.imagekit\.io$/i.test(parsed.hostname)) {
    throw new Error("Product images must be hosted on ImageKit (https://*.ik.imagekit.io/).");
  }
  return parsed.toString();
}
export function validateProduct(p) {
  const required = ["name", "slug", "brand", "pack_size", "supplier_name", "supplier_url", "category_id"];
  const missing = required.filter(k => !String(p?.[k] ?? "").trim());
  if (missing.length) throw new Error("Missing required product metadata: " + missing.join(", "));
  if (!Number.isInteger(Number(p.category_id)) || Number(p.category_id) <= 0) throw new Error("A valid category_id is required.");
  let supplierUrl; try { supplierUrl = new URL(p.supplier_url); } catch { throw new Error("A valid supplier URL is required."); }
  if (!["https:", "http:"].includes(supplierUrl.protocol)) throw new Error("A valid supplier URL is required.");
  if (p.kenyan_available !== true) throw new Error("Kenyan availability must be verified.");
  if (p.pcpb_required === true && (!p.pcpb_registration_number || p.pcpb_registered !== true)) {
    throw new Error("Applicable PCPB registration must be verified before publication.");
  }
  if (p.supplier_cost_verified !== true || typeof p.supplier_cost !== "number" || !Number.isFinite(p.supplier_cost) || p.supplier_cost <= 0) {
    throw new Error("Verified supplier purchase cost is mandatory; retail estimates are not accepted.");
  }
  assertImageKitUrl(p.image_url);
  if (p.image_matches_product !== true) throw new Error("Exact product and pack-size image match must be verified.");
  return { ...p, selling_price: version8Price(p.supplier_cost, p.supplier_cost_verified) };
}
export function assertPhotoQueue(lines) {
  const count = lines.map(x => String(x).trim()).filter(Boolean).length;
  if (count > PHOTO_QUEUE_LIMIT) throw new Error(`data/photo-queue.txt has ${count} lines; maximum is ${PHOTO_QUEUE_LIMIT}.`);
  return count;
}
export function assertBatchSize(products) {
  if (products.length < BATCH_TARGET_MIN || products.length > BATCH_TARGET_MAX) {
    throw new Error(`A publishing batch must target 40–50 products; received ${products.length}. This does not cap total catalogue size.`);
  }
}
export function descriptionBackupPatch(existing, nextDescription) {
  if (String(existing?.description ?? "") === String(nextDescription ?? "")) return {};
  if (!String(existing?.description ?? "").trim()) return { description: nextDescription };
  return { description_backup: existing.description, description: nextDescription };
}
export function publicationStatuses({ databaseActivated = false, pagesDeployed = false, googleIndexed = false } = {}) {
  return { database_activation: databaseActivated ? "confirmed" : "not_confirmed", github_pages_deployment: pagesDeployed ? "confirmed" : "not_confirmed", google_indexing: googleIndexed ? "confirmed" : "not_confirmed" };
}
