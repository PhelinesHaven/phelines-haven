// Publish a verified 40-50 product batch under Version 8. Never modifies existing prices or descriptions.
import fs from "node:fs";
import { SITE, validateProduct, findDuplicate, assertPhotoQueue, assertBatchSize, publicationStatuses } from "./version-8.mjs";

const file=process.env.VERSION8_PRODUCTS_FILE||"data/version-8-batch.json";
if(!fs.existsSync(file)) throw new Error("Candidate batch file is missing: "+file);
const candidates=JSON.parse(fs.readFileSync(file,"utf8"));
if(!Array.isArray(candidates)) throw new Error("Candidate batch must be a JSON array.");
assertBatchSize(candidates);
const base=process.env.SUPABASE_URL;
const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
if(!base||!key) throw new Error("Supabase service credentials are required.");
const headers={apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json"};
async function remoteJson(url){const r=await fetch(url);if(!r.ok)throw new Error("Required duplicate index unavailable: "+url+" ("+r.status+")");return r.json();}
async function remoteText(url){const r=await fetch(url);if(!r.ok)throw new Error("Required sitemap unavailable: "+url+" ("+r.status+")");return r.text();}
const names=fs.existsSync("product-names.json")?JSON.parse(fs.readFileSync("product-names.json","utf8")):await remoteJson(SITE+"/product-names.json");
const nameList=Array.isArray(names)?names:(names.products||[]);
let sitemap;
if(fs.existsSync("sitemap-products.xml")) sitemap=fs.readFileSync("sitemap-products.xml","utf8");
else if(fs.existsSync("product-sitemap.xml")) sitemap=fs.readFileSync("product-sitemap.xml","utf8");
else { try{sitemap=await remoteText(SITE+"/sitemap-products.xml");}catch{sitemap=await remoteText(SITE+"/product-sitemap.xml");} }
const sitemapProducts=[...sitemap.matchAll(/<loc>[^<]*\/product\/([^/<]+)\/?<\/loc>/g)].map(m=>({slug:m[1]}));
const queue="data/photo-queue.txt";
if(fs.existsSync(queue)) assertPhotoQueue(fs.readFileSync(queue,"utf8").split(/\r?\n/));
const dbUrl=base.replace(/\/$/,"")+"/rest/v1/products?select=name,code,sku,brand,active_ingredient,model,pack_size,slug";
const dbResponse=await fetch(dbUrl,{headers});
if(!dbResponse.ok) throw new Error("Supabase duplicate lookup failed: "+dbResponse.status+" "+await dbResponse.text());
const dbProducts=await dbResponse.json();
const sources=[{name:"Supabase public.products",products:dbProducts},{name:"product-names.json",products:nameList},{name:"sitemap-products.xml",products:sitemapProducts}];
const prepared=[];
for(const candidate of candidates){
  if(!candidate.category_id) throw new Error("category_id is required for "+candidate.name);
  const duplicate=findDuplicate(candidate,sources);
  if(duplicate) throw new Error("Duplicate in "+duplicate.source+": "+candidate.name+" (matched "+duplicate.matches.join(", ")+")");
  const valid=validateProduct(candidate);
  prepared.push(valid);
  for(const source of sources) source.products.push(valid);
}
let activated=0;
for(const p of prepared){
  const row={category_id:p.category_id,name:p.name,slug:p.slug,description:p.description||"",brand:p.brand,price:p.selling_price,sku:p.sku||null,code:p.code||null,active_ingredient:p.active_ingredient||null,model:p.model||null,source_url:p.supplier_url,image_url:p.image_url,supplier_cost:p.supplier_cost,supplier_cost_verified:true,supplier_name:p.supplier_name,supplier_url:p.supplier_url,pack_size:p.pack_size,kenyan_available:true,pcpb_required:p.pcpb_required??false,pcpb_registered:p.pcpb_registered??null,pcpb_registration_number:p.pcpb_registration_number??null,image_matches_product:true,is_active:true};
  if(Number.isInteger(p.stock_quantity)) row.stock_quantity=p.stock_quantity;
  const response=await fetch(base.replace(/\/$/,"")+"/rest/v1/products",{method:"POST",headers:{...headers,Prefer:"return=representation"},body:JSON.stringify(row)});
  if(!response.ok) throw new Error("Database insert failed after "+activated+" activations: "+response.status+" "+await response.text());
  activated++;
}
console.log(JSON.stringify({workflow:"PHELINE'S HAVEN VERSION 8",products_in_batch:prepared.length,activated_in_database:activated,prices_changed_on_existing_products:0,descriptions_changed_on_existing_products:0,statuses:publicationStatuses({databaseActivated:activated===prepared.length,pagesDeployed:false,googleIndexed:false})},null,2));
