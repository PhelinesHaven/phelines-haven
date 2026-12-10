// Safe SEO-only enrichment. Product descriptions, prices and image assets are never rewritten here.
// Product publication must pass scripts/prepublish-version8.mjs first.
const SUPABASE_URL=process.env.SUPABASE_URL;
const SERVICE_KEY=process.env.SUPABASE_SERVICE_ROLE_KEY;
if(!SUPABASE_URL||!SERVICE_KEY) throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required");
const headers={apikey:SERVICE_KEY,Authorization:"Bearer "+SERVICE_KEY,"Content-Type":"application/json"};
async function api(path,opt={}){const r=await fetch(SUPABASE_URL+path,{...opt,headers:{...headers,...(opt.headers||{})}});if(!r.ok)throw new Error(path+" -> "+r.status+" "+await r.text());return r.status===204?null:r.json();}
const clean=s=>String(s||"").replace(/\\s+/g," ").trim();
const products=await api("/rest/v1/products?select=id,name,brand,description,seo_title,seo_description&is_active=eq.true&order=updated_at.desc");
let updated=0,unchanged=0;
for(const p of products){
  const title=clean(p.seo_title)||(`${p.name} | Pheline's Haven Kenya`).slice(0,65);
  const description=clean(p.seo_description)||(`Shop ${p.name} by ${p.brand||"trusted brands"} at Pheline's Haven Kenya. Check product details, price and availability.`).slice(0,160);
  if(title===clean(p.seo_title)&&description===clean(p.seo_description)){unchanged++;continue;}
  await api("/rest/v1/products?id=eq."+encodeURIComponent(p.id),{method:"PATCH",headers:{"Prefer":"return=minimal"},body:JSON.stringify({seo_title:title,seo_description:description})});
  updated++;
}
console.log(JSON.stringify({products:products.length,seo_metadata_updated:updated,unchanged,descriptions_modified:0,prices_modified:0,images_modified:0},null,2));
