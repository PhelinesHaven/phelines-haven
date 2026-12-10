import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import assert from "node:assert/strict";
import { version8Price, validateProduct, findDuplicate, assertPhotoQueue, assertImageKitUrl, descriptionBackupPatch, publicationStatuses, assertBatchSize } from "../scripts/version-8.mjs";

test("Version 8 pricing tiers and exact boundaries", () => {
  assert.equal(version8Price(19999.99, true), 26000);
  assert.equal(version8Price(20000, true), 25000);
  assert.equal(version8Price(39999.99, true), 50000);
  assert.equal(version8Price(40000, true), 48000);
  assert.equal(version8Price(60000, true), 72000);
  assert.equal(version8Price(60000.01, true), 70500);
});
test("nearest KSh 50 rounding and minimum floor", () => {
  assert.equal(version8Price(100, true), 200);
  assert.equal(version8Price(1000, true), 1300);
  assert.equal(version8Price(1010, true), 1300);
});
test("missing, null, zero, retail-estimate and unverified costs are rejected", () => {
  for (const [cost, verified] of [[undefined,true],[null,true],[0,true],[1000,false],["1000",true],[NaN,true]]) {
    assert.throws(() => version8Price(cost, verified), /verified supplier purchase cost/);
  }
});
test("duplicate detector checks every identity field across each source", () => {
  const p={name:"Glow Oil",brand:"Davey",pack_size:"200ml",slug:"glow-oil"};
  assert.equal(findDuplicate(p,[{name:"Supabase public.products",products:[{name:"Glow Oil"}]}]).source,"Supabase public.products");
  assert.equal(findDuplicate(p,[{name:"product-names.json",products:[{name:"Different",brand:"Davey"}]}]),null);
  assert.equal(findDuplicate(p,[{name:"product-names.json",products:[{name:"Glow Oil"}]}]).source,"product-names.json");
  assert.equal(findDuplicate(p,[{name:"sitemap-products.xml",products:[{slug:"glow-oil"}]}]).source,"sitemap-products.xml");
  assert.equal(findDuplicate(p,[]),null);
});
test("photo queue limit is exactly 40 non-empty lines", () => {
  assert.equal(assertPhotoQueue(Array(40).fill("x")),40);
  assert.throws(() => assertPhotoQueue(Array(41).fill("x")), /maximum is 40/);
});
test("ImageKit URL validation", () => {
  assert.equal(assertImageKitUrl("https://ik.imagekit.io/shop/item.jpg"),"https://ik.imagekit.io/shop/item.jpg");
  assert.throws(() => assertImageKitUrl("https://example.com/item.jpg"),/ImageKit/);
  assert.throws(() => assertImageKitUrl("http://ik.imagekit.io/item.jpg"),/ImageKit/);
});
test("pre-publish rejects unverified supplier cost and incomplete product metadata", () => {
  const base={name:"Glow Oil",slug:"glow-oil",brand:"Davey",category_id:1,pack_size:"200ml",supplier_name:"Supplier",supplier_url:"https://supplier.example/item",kenyan_available:true,pcpb_required:false,supplier_cost:1668,supplier_cost_verified:true,image_url:"https://ik.imagekit.io/shop/glow.jpg",image_matches_product:true};
  assert.equal(validateProduct(base).selling_price,2150);
  assert.throws(()=>validateProduct({...base,supplier_cost_verified:false}),/Verified supplier purchase cost/);
  assert.throws(()=>validateProduct({...base,image_url:"https://example.com/a.jpg"}),/ImageKit/);
  assert.throws(()=>validateProduct({...base,pack_size:""}),/pack_size/);
  assert.throws(()=>validateProduct({...base,pcpb_required:true}),/PCPB/);
  assert.throws(()=>validateProduct({...base,image_matches_product:false}),/Exact product/);
});
test("description backup is preserved before update", () => {
  assert.deepEqual(descriptionBackupPatch({description:"old"}, "new"),{description_backup:"old",description:"new"});
  assert.deepEqual(descriptionBackupPatch({description:"same"}, "same"),{});
});
test("publication reports database, deployment and Google indexing separately", () => {
  assert.deepEqual(publicationStatuses({databaseActivated:true}),{database_activation:"confirmed",github_pages_deployment:"not_confirmed",google_indexing:"not_confirmed"});
});

test("batch sizing targets 40-50 without a catalogue-wide cap", () => { assert.doesNotThrow(() => assertBatchSize(Array(40).fill({}))); assert.doesNotThrow(() => assertBatchSize(Array(50).fill({}))); assert.throws(() => assertBatchSize(Array(39).fill({})), /40–50/); assert.throws(() => assertBatchSize(Array(51).fill({})), /40–50/); });

test("no other publishing script contains a legacy flat 30 percent price formula", () => {
  const dir = new URL("../scripts/", import.meta.url);
  const files = fs.readdirSync(dir).filter(name => name.endsWith(".mjs") && name !== "version-8.mjs");
  for (const name of files) {
    const source = fs.readFileSync(new URL(name, dir), "utf8");
    assert.doesNotMatch(source, /(?:0\\.3\\s*\\*|\\*\\s*1\\.3|30\\s*%\\s*markup)/i, name + " contains a legacy flat 30% markup fallback");
  }
});
