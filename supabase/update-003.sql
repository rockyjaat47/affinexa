-- ===================== v3: Razorpay payment recovery =====================
-- If a member paid but the browser closed (or verification failed), the order stays "created"/"failed".
-- sync_payment asks Razorpay directly whether the order was paid and, if so, activates the package.
-- Callable by the order's owner or by an admin. Safe to call many times (fulfil happens once).
create or replace function public.sync_payment(p_order bigint) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
declare o orders; kid text; ksec text; resp extensions.http_response; body json; p json;
begin
  select * into o from orders where id = p_order;
  if o.id is null or (o.user_id <> auth.uid() and not public.is_admin()) then raise exception 'Order not found'; end if;
  if o.status = 'paid' then return true; end if;
  if o.gateway_order_id is null then return false; end if;
  select value into kid from private.secrets where key = 'razorpay_key_id';
  select value into ksec from private.secrets where key = 'razorpay_key_secret';
  if coalesce(kid, '') = '' or coalesce(ksec, '') = '' then raise exception 'Razorpay keys are not set'; end if;
  select * into resp from extensions.http((
    'GET', 'https://api.razorpay.com/v1/orders/' || o.gateway_order_id || '/payments',
    array[extensions.http_header('Authorization', 'Basic ' || replace(encode(convert_to(kid || ':' || ksec, 'utf8'), 'base64'), E'\n', ''))],
    null, null
  )::extensions.http_request);
  if resp.status <> 200 then raise exception 'Payment gateway error (%)', resp.status; end if;
  body := resp.content::json;
  for p in select * from json_array_elements(body->'items') loop
    if p->>'status' = 'captured' and (p->>'amount')::int = o.amount * 100 then
      perform private.fulfill_order(o.id, p->>'id');
      return true;
    end if;
  end loop;
  return false;
end $$;

revoke execute on function public.sync_payment from anon, public;
grant execute on function public.sync_payment to authenticated;
