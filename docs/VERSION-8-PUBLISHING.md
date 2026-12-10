# Version 8 publishing implementation

The policy source is `VERSION-8-WORKFLOW.md`; the executable pricing and validation rules are in `scripts/version-8.mjs`.

## Guarded publishing

1. Prepare a JSON array of 40–50 verified candidates at `data/version-8-batch.json` (or set `VERSION8_PRODUCTS_FILE`).
2. Every candidate must include product identity, category ID, brand, pack size, supplier name and URL, a numeric verified supplier purchase cost, verified Kenyan availability, PCPB fields when applicable, an HTTPS ImageKit URL, and `image_matches_product: true`.
3. Run `node --test tests/version-8.test.mjs`.
4. Run `node scripts/publish-version8.mjs` with `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` set. The script checks Supabase, `product-names.json`, and the product sitemap before inserting; it never edits existing prices or descriptions.
5. The GitHub Actions workflow `.github/workflows/publish-version8.yml` provides the manual dispatch path.

No batch size is a catalogue-wide cap. The 40–50 rule is the target size for an individual run. `data/photo-queue.txt`, when present, may contain no more than 40 non-empty lines.

## Existing catalogue safety

The prior `source_price` field is not automatically treated as verified COGS. Historical catalog update notes retain their old figures for audit history but explicitly mark the old flat-30% values as non-authoritative. Existing live prices are not mass-updated.

The scheduled enrichment script is SEO-metadata-only: it does not change descriptions, prices, or images. Existing descriptions therefore remain untouched. A Supabase `BEFORE UPDATE OF description` trigger now copies the old description into `description_backup` automatically before any future description change; the helper `descriptionBackupPatch` also provides a backup-first patch for script-side updates.

## SEO and verification

The product-page generator emits four static related-product links on each product page (where at least five active products exist), an absolute self-canonical URL, `product-names.json`, and both `product-sitemap.xml` and `sitemap-products.xml`. Query-string product routing remains on the human-facing `product.html?product=<slug>` path; generated static product pages remain canonical.

Publishing output reports database activation, Pages deployment, and Google indexing separately. A database insert does not imply a successful deployment, and a sitemap submission does not imply Google indexed a page.
