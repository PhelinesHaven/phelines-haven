-- Guest checkout RPC. Only the server-side Edge Function can execute this function.
create or replace function public.create_guest_checkout_order(
  p_customer jsonb,
  p_items jsonb,
  p_payment_method text default 'mpesa_paybill',
  p_notes text default null
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order_id uuid;
  v_order_number text;
  v_subtotal numeric(12,2) := 0;
  v_item jsonb;
  v_product record;
  v_qty integer;
  v_total numeric(12,2);
  v_count integer := 0;
  v_customer_name text;
  v_phone text;
  v_email text;
  v_address text;
  v_city text;
  v_county text;
begin
  if jsonb_typeof(p_customer) <> 'object' or jsonb_typeof(p_items) <> 'array' then raise exception 'Invalid checkout payload'; end if;
  v_customer_name := nullif(trim(p_customer->>'full_name'), '');
  v_phone := nullif(trim(p_customer->>'phone'), '');
  v_email := nullif(lower(trim(p_customer->>'email')), '');
  v_address := nullif(trim(p_customer->>'address_line1'), '');
  v_city := nullif(trim(p_customer->>'city'), '');
  v_county := nullif(trim(p_customer->>'county'), '');
  if v_customer_name is null or length(v_customer_name)>120 then raise exception 'Enter your full name'; end if;
  if v_phone is null or v_phone !~ '^(\+?254|0)[17][0-9]{8}$' then raise exception 'Enter a valid Kenyan phone number'; end if;
  if v_email is not null and (length(v_email)>254 or v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$') then raise exception 'Enter a valid email address'; end if;
  if v_address is null or length(v_address)>250 then raise exception 'Enter your delivery address'; end if;
  if v_city is null or length(v_city)>100 then raise exception 'Enter your town or city'; end if;
  if jsonb_array_length(p_items)<1 or jsonb_array_length(p_items)>30 then raise exception 'Your cart must contain 1 to 30 product lines'; end if;
  if p_payment_method not in ('mpesa_paybill') then raise exception 'Unsupported payment method'; end if;
  insert into public.orders(user_id,status,payment_status,payment_method,subtotal,shipping_fee,discount,total,currency,shipping_address,notes)
  values(null,'pending','pending','mpesa_paybill',0,0,0,0,'KES',jsonb_build_object('full_name',v_customer_name,'phone',v_phone,'email',v_email,'address_line1',v_address,'city',v_city,'county',v_county,'country','Kenya'),coalesce(nullif(trim(p_notes),''),'Delivery fee will be confirmed by our team before dispatch.'))
  returning id,order_number into v_order_id,v_order_number;
  for v_item in select value from jsonb_array_elements(p_items) loop
    v_count:=v_count+1;
    if coalesce(v_item->>'product_id','') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then raise exception 'Invalid product in cart'; end if;
    begin v_qty:=(v_item->>'quantity')::integer; exception when others then raise exception 'Invalid quantity'; end;
    if v_qty<1 or v_qty>20 then raise exception 'Quantity must be between 1 and 20'; end if;
    select id,name,sku,price,stock_quantity,is_active into v_product from public.products where id=(v_item->>'product_id')::uuid for update;
    if not found or v_product.is_active is distinct from true then raise exception 'A product in your cart is no longer available'; end if;
    if v_product.price is null or v_product.price<=0 then raise exception 'A product price needs confirmation before checkout'; end if;
    if v_product.stock_quantity<v_qty then raise exception 'Insufficient stock for %',v_product.name; end if;
    insert into public.order_items(order_id,product_id,product_name,sku,quantity,unit_price,total_price) values(v_order_id,v_product.id,v_product.name,v_product.sku,v_qty,v_product.price,v_product.price*v_qty);
    v_subtotal:=v_subtotal+(v_product.price*v_qty);
  end loop;
  if v_count=0 then raise exception 'Your cart is empty'; end if;
  v_total:=v_subtotal;
  update public.orders set subtotal=v_subtotal,total=v_total,updated_at=now() where id=v_order_id;
  return jsonb_build_object('order_id',v_order_id,'order_number',v_order_number,'subtotal',v_subtotal,'total',v_total,'currency','KES','payment_status','pending');
exception when others then
  if v_order_id is not null then delete from public.orders where id=v_order_id; end if;
  raise;
end;
$$;
revoke all on function public.create_guest_checkout_order(jsonb,jsonb,text,text) from public,anon,authenticated;
grant execute on function public.create_guest_checkout_order(jsonb,jsonb,text,text) to service_role;
