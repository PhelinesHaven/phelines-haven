# PHELINE'S HAVEN — VERSION 8 PRODUCT PUBLISHING WORKFLOW

**Status:** Default operating procedure  
**Applies to:** All product sourcing, catalogue maintenance, pricing, and publishing for Pheline's Haven (https://phelineshaven.co.ke/).

This document is the authoritative Version 8 workflow. It supersedes the previous flat 30% pricing rule.

## Mandatory rules

1. **Publish efficiently.** Do not impose arbitrary product limits, unnecessary approval holds, or repeated confirmation requests. Continue with eligible, verified products in useful batches.
2. **Check duplicates first.** Search the live product database's `public.products` records, `product-names.json`, and `sitemap-products.xml`. Compare product name, code, brand, active ingredient, model, pack size, and slug before adding anything.
3. **Verify product information.** Use genuine specifications, pack sizes, supplier details, Kenyan availability, and applicable PCPB registration. Do not invent missing facts or registration details.
4. **Use genuine product images.** Store product images in ImageKit only. Match the exact product and pack size. Never use competitor-branded images, unrelated photos, or placeholders.
5. **Apply Version 8 pricing.** Use actual supplier cost (COGS) and the following markup tiers:
   - COGS below KSh 20,000: add 30%.
   - COGS from KSh 20,000 through KSh 39,999.99: add 25%.
   - COGS from KSh 40,000 through KSh 60,000 inclusive: add 20%.
   - COGS above KSh 60,000: add 17.5%.
   - Round the calculated selling price to the nearest KSh 50.
   - Minimum selling price: KSh 200.
   - Formula: `max(KSh 200, round((COGS × (1 + applicable markup)) / 50) × 50)`.
6. **Never invent COGS.** Use actual supplier purchase costs. Use supplier-recommended selling prices as COGS only when the user explicitly instructs this exception (for example, the Rentokil price list).
7. **Preserve descriptions.** Before changing an existing product description, back it up in `description_backup`. Do not publish unverified claims or placeholder sentences.
8. **Publish in useful batches.** Target 40–50 products per batch; this is a target, not a limit. The `data/photo-queue.txt` push limit is 40 lines.
9. **Protect the website.** Never directly edit generated `/p/`, `/c/`, `/guides/`, `blog/index.html`, or `sitemap*.xml` files. Update source generators and tests instead. Never rewrite `.github/workflows/product-pages.yml`.
10. **Meet SEO requirements.** Use absolute canonical URLs, self-canonicals, and at least four inbound static product links per active product. Use `/?product=<slug>` only for human mobile-shell navigation.
11. **Verify every publication.** Check database records, generated product pages, HTTP status, canonical URLs, metadata, sitemap inclusion, images, mobile routing, and related links.
12. **Report honestly.** Distinguish products activated in the database from pages generated and publicly live. Never claim deployment or Google indexing without evidence.

## Version 8 command

Publish every eligible, verified product using Version 8. Do not impose unnecessary restrictions, arbitrary limits, approval holds, or repeated questions. Continue discovering and publishing eligible products in batches. Never fabricate missing costs, product details, registrations, or images. Verify each publication and report the actual results.

## Default status

Version 8 is the default workflow for **all Pheline's Haven product publishing tasks**. All future product sourcing, pricing, catalogue updates, and publishing work must follow this document unless the user explicitly changes the workflow.
