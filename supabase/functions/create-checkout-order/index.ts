import { createClient } from "npm:@supabase/supabase-js@2";
const cors = {"Access-Control-Allow-Origin":"https://phelineshaven.co.ke","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"};
function reply(status:number,body:Record<string,unknown>){return new Response(JSON.stringify(body),{status,headers:cors});}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return reply(405,{error:"Method not allowed"});
 const origin=req.headers.get("origin")||"";
 if(origin&&origin!=="https://phelineshaven.co.ke"&&origin!=="https://www.phelineshaven.co.ke")return reply(403,{error:"Origin not allowed"});
 const url=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 if(!url||!key)return reply(503,{error:"Checkout is temporarily unavailable. Please contact us on WhatsApp."});
 let payload:any;try{payload=await req.json();}catch{return reply(400,{error:"Invalid checkout request"});}
 if(!payload||typeof payload!=="object"||!payload.customer||!Array.isArray(payload.items))return reply(400,{error:"Please complete your delivery details and cart"});
 const supabase=createClient(url,key,{auth:{autoRefreshToken:false,persistSession:false}});
 const {data,error}=await supabase.rpc("create_guest_checkout_order",{p_customer:payload.customer,p_items:payload.items,p_payment_method:"mpesa_paybill",p_notes:typeof payload.notes==="string"?payload.notes.slice(0,500):null});
 if(error){const safe=/Enter |Invalid |Your cart|Quantity|Insufficient|product|stock|available|price/i.test(error.message)?error.message:"We could not create your order. Please try again or contact us on WhatsApp.";return reply(400,{error:safe});}
 return reply(200,{ok:true,order:data});
});