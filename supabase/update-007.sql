-- ===================== v7: security hardening + Resend improvements =====================
-- Safe to run more than once.

-- ---------- 1. Payments ----------
-- Free demo payments can never work once real Razorpay keys are saved, even if demo_mode is switched on by mistake.
create or replace function public.demo_pay(p_order bigint) returns boolean
language plpgsql security definer set search_path = public as $$
declare o orders;
begin
  if coalesce((select value from settings where key = 'demo_mode'), 'false') <> 'true'
     or exists (select 1 from private.secrets where key like 'razorpay_%' and coalesce(value, '') <> '') then
    raise exception 'Demo payments are disabled';
  end if;
  select * into o from orders where id = p_order and user_id = auth.uid();
  if o.id is null then raise exception 'Order not found'; end if;
  perform private.fulfill_order(o.id, 'demo_' || extract(epoch from now())::bigint);
  return true;
end $$;

-- Asks Razorpay itself whether an order is paid. Only a CAPTURED payment (money really taken) of the exact
-- amount in INR counts. An authorised-only payment is captured first; if that fails, nothing is activated.
create or replace function private.razorpay_confirm(p_order bigint) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
declare o orders; kid text; ksec text; hdr extensions.http_header[]; resp extensions.http_response; p json;
begin
  select * into o from orders where id = p_order;
  if o.id is null or o.gateway_order_id is null then return false; end if;
  select value into kid from private.secrets where key = 'razorpay_key_id';
  select value into ksec from private.secrets where key = 'razorpay_key_secret';
  if coalesce(kid, '') = '' or coalesce(ksec, '') = '' then raise exception 'Razorpay keys are not set'; end if;
  hdr := array[extensions.http_header('Authorization', 'Basic ' || replace(encode(convert_to(kid || ':' || ksec, 'utf8'), 'base64'), E'\n', ''))];
  select * into resp from extensions.http(('GET', 'https://api.razorpay.com/v1/orders/' || o.gateway_order_id || '/payments', hdr, null, null)::extensions.http_request);
  if resp.status <> 200 then raise exception 'Payment gateway error (%)', resp.status; end if;
  for p in select * from json_array_elements(resp.content::json->'items') loop
    continue when (p->>'amount')::int is distinct from o.amount * 100 or p->>'currency' is distinct from 'INR';
    if p->>'status' = 'authorized' then
      select * into resp from extensions.http(('POST', 'https://api.razorpay.com/v1/payments/' || (p->>'id') || '/capture', hdr, 'application/json',
        json_build_object('amount', o.amount * 100, 'currency', 'INR')::text)::extensions.http_request);
      continue when resp.status <> 200;
      p := resp.content::json;
    end if;
    if p->>'status' = 'captured' then
      perform private.fulfill_order(o.id, p->>'id');
      return true;
    end if;
  end loop;
  return false;
end $$;

-- Browser says "paid": check the signature, then confirm with Razorpay.
create or replace function public.verify_payment(p_order bigint, p_payment_id text, p_signature text) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
declare o orders; ksec text; expected text;
begin
  select * into o from orders where id = p_order and user_id = auth.uid();
  if o.id is null or o.gateway_order_id is null then return false; end if;
  select value into ksec from private.secrets where key = 'razorpay_key_secret';
  if coalesce(ksec, '') = '' then return false; end if;
  expected := encode(extensions.hmac(o.gateway_order_id || '|' || p_payment_id, ksec, 'sha256'), 'hex');
  if expected is null or expected is distinct from p_signature then return false; end if;
  if o.status = 'paid' then return true; end if;
  return private.razorpay_confirm(o.id);
end $$;

create or replace function public.sync_payment(p_order bigint) returns boolean
language plpgsql security definer set search_path = public as $$
declare o orders;
begin
  select * into o from orders where id = p_order;
  if o.id is null or (o.user_id is distinct from auth.uid() and not public.is_admin()) then raise exception 'Order not found'; end if;
  if o.status = 'paid' then return true; end if;
  return private.razorpay_confirm(o.id);
end $$;

-- ---------- 2. Profile data written by members ----------
-- Names go into emails and other members' screens, so they cannot carry links, addresses or markup.
create or replace function private.clean_name(t text) returns text language sql immutable set search_path = pg_catalog as $$
  select left(btrim(regexp_replace(regexp_replace(regexp_replace(coalesce(t, ''), '[[:cntrl:]<>/:@\\]+', ' ', 'g'), '\.(?=[^[:space:]])', '. ', 'g'), '[[:space:]]+', ' ', 'g')), 60);
$$;

create or replace function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare ref uuid;
begin
  select id into ref from profiles
   where ref_code = upper(trim(coalesce(new.raw_user_meta_data->>'ref_code', ''))) and status = 'active';
  insert into profiles (id, name, email, phone, ref_code, referred_by)
  values (new.id, private.clean_name(new.raw_user_meta_data->>'name'), new.email,
          left(regexp_replace(coalesce(new.raw_user_meta_data->>'phone', ''), '[^0-9+ -]', '', 'g'), 16), private.new_ref_code(), ref)
  on conflict (id) do nothing;
  return new;
end $$;

-- NOT security definer: current_user must be the caller's role
create or replace function private.protect_profile() returns trigger
language plpgsql set search_path = public as $$
begin
  if current_user in ('authenticated', 'anon') and not public.is_admin() then
    new.role := old.role; new.status := old.status; new.package_id := old.package_id; new.verified := old.verified;
    new.ref_code := old.ref_code; new.referred_by := old.referred_by; new.email := old.email; new.created_at := old.created_at;
  end if;
  if current_user in ('authenticated', 'anon') and public.is_admin() and new.id = auth.uid() then
    new.role := old.role; new.status := old.status;  -- an admin cannot demote/block themself
  end if;
  if current_user in ('authenticated', 'anon') then
    -- same rules as private.clean_name (members cannot call functions in the private schema)
    if new.name is distinct from old.name then
      new.name := left(btrim(regexp_replace(regexp_replace(regexp_replace(coalesce(new.name, ''), '[[:cntrl:]<>/:@\\]+', ' ', 'g'), '\.(?=[^[:space:]])', '. ', 'g'), '[[:space:]]+', ' ', 'g')), 60);
    end if;
    -- photos must be the member's own upload, never an outside address (it could track everyone who opens the leaderboard)
    if new.avatar_url is distinct from old.avatar_url and coalesce(new.avatar_url, '') <> ''
       and not starts_with(new.avatar_url, 'https://nnahnmewxqlocqsrgejo.supabase.co/storage/v1/object/public/avatars/' || new.id || '/') then
      raise exception 'Please upload the photo from My Profile.';
    end if;
    new.phone := left(new.phone, 20); new.upi_id := left(new.upi_id, 100); new.bank_name := left(new.bank_name, 80);
    new.account_no := left(new.account_no, 34); new.ifsc := left(new.ifsc, 20);
  end if;
  return new;
end $$;

-- ---------- 3. Storage: photos stay viewable by link, but nobody can list everyone's folders (user ids) ----------
drop policy if exists afx_av_read on storage.objects;
create policy afx_av_read on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
drop policy if exists afx_site_read on storage.objects;
create policy afx_site_read on storage.objects for select to authenticated using (bucket_id = 'site' and public.is_admin());

-- ---------- 4. Emails (Resend) ----------
-- Keeps the delivery result in the log (pg_net forgets responses after about 6 hours).
create or replace function private.mail_sync() returns void
language sql security definer set search_path = public as $$
  update email_log l set status = case when r.status_code between 200 and 299 then 'sent'
      else left('failed (' || coalesce(r.status_code::text, r.error_msg, '?') || ')' || coalesce(': ' || substring(r.content from '"message"\s*:\s*"([^"]*)'), ''), 200) end
  from net._http_response r where r.id = l.request_id and l.status = 'queued';
$$;

create or replace function private.send_mail(p_to text, p_kind text, p_subject text, p_body text) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare k text; site text; frm text; url text; html text; rid bigint; subj text;
begin
  if coalesce(p_to, '') = '' then return; end if;
  if p_kind not in ('test', 'security') and coalesce((select value from settings where key = 'email_' || p_kind), 'true') = 'false' then return; end if;
  subj := left(regexp_replace(p_subject, '[[:cntrl:]]+', ' ', 'g'), 200);
  -- Emails that cost an attacker nothing to trigger are limited, so nobody can flood a person or use up the daily quota.
  if p_kind in ('welcome', 'referral', 'password', 'withdrawal', 'security', 'test') then
    if (select count(*) from email_log where to_email = p_to and kind = p_kind and created_at > now() - interval '1 hour') >= 5
       or (p_kind in ('welcome', 'referral')
           and (select count(*) from email_log where kind in ('welcome', 'referral') and request_id is not null and created_at > now() - interval '1 hour') >= 40) then
      return;
    end if;
  end if;
  select value into k from private.secrets where key = 'resend_api_key';
  if coalesce(k, '') = '' then
    insert into email_log (to_email, kind, subject, status) values (p_to, p_kind, subj, 'not sent: email not set up');
    return;
  end if;
  site := coalesce(nullif((select value from settings where key = 'site_name'), ''), 'Affinexa');
  url := 'https://affinexa.courses/';
  frm := coalesce(nullif((select value from settings where key = 'mail_from'), ''), site || ' <no-reply@affinexa.courses>');
  html := '<div style="background:#f4f3fa;padding:28px 12px;font-family:Arial,Helvetica,sans-serif">'
       || '<div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e7e6ef">'
       || '<div style="background:#5b34d6;background:linear-gradient(135deg,#8b5cf6,#4f46e5);padding:22px 28px;color:#ffffff;font-size:22px;font-weight:bold">' || private.h(site) || '</div>'
       || '<div style="padding:26px 28px;color:#16131f;font-size:15px;line-height:1.6">' || p_body
       || '<p style="margin-top:26px"><a href="' || url || '" style="background:#6d28d9;color:#ffffff;padding:11px 22px;border-radius:999px;text-decoration:none;font-weight:bold">Open ' || private.h(site) || '</a></p>'
       || '<p style="color:#6b6880;font-size:13px;margin-top:26px">— Team ' || private.h(site) || '</p></div>'
       || '<div style="padding:14px 28px;background:#fafafe;color:#6b6880;font-size:12px">You received this email because this address was used on ' || private.h(site) || '. We never ask for your password, OTP or UPI PIN. Need help? Reply to '
       || private.h(coalesce((select value from settings where key = 'support_email'), '')) || '</div></div></div>';
  begin
    perform private.mail_sync();
    select net.http_post(
      url := 'https://api.resend.com/emails',
      body := jsonb_strip_nulls(jsonb_build_object('from', frm, 'to', jsonb_build_array(p_to), 'subject', subj, 'html', html,
                                 'reply_to', nullif((select value from settings where key = 'support_email'), ''))),
      -- Resend rejects requests without a User-Agent
      headers := jsonb_build_object('Authorization', 'Bearer ' || k, 'Content-Type', 'application/json', 'User-Agent', 'website-mailer/1.0'),
      timeout_milliseconds := 10000) into rid;
    insert into email_log (to_email, kind, subject, status, request_id) values (p_to, p_kind, subj, 'queued', rid);
  exception when others then
    insert into email_log (to_email, kind, subject, status) values (p_to, p_kind, subj, 'failed: ' || left(sqlerrm, 80));
  end;
end $$;

-- Welcome + sponsor emails. Sent once the address is confirmed, so if "Confirm email" is switched on in
-- Supabase, nobody can make the site write to an address that is not theirs.
create or replace function private.mail_welcome(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare u profiles; sp profiles; site text := coalesce((select value from settings where key = 'site_name'), 'Affinexa');
begin
  select * into u from profiles where id = p_user;
  if u.id is null then return; end if;
  perform private.send_mail(u.email, 'welcome', 'Welcome to ' || site || '!',
    '<p>Hi ' || private.h(coalesce(nullif(u.name, ''), 'there')) || ',</p><p>Welcome to <b>' || private.h(site) || '</b>! Your account is ready.</p>'
    || '<p>Your member ID is <b>' || private.h(u.ref_code) || '</b>. Choose a package to unlock your courses and your affiliate links.</p>');
  if u.referred_by is not null then
    select * into sp from profiles where id = u.referred_by;
    perform private.send_mail(sp.email, 'referral', 'New sign-up with your link: ' || coalesce(nullif(u.name, ''), 'a new member'),
      '<p>Hi ' || private.h(coalesce(nullif(sp.name, ''), 'there')) || ',</p><p><b>' || private.h(u.name) || '</b> just signed up using your referral code.</p>'
      || '<p>You will earn your commission as soon as they buy a package. A quick welcome message from you helps!</p>');
  end if;
end $$;
create or replace function private.mail_on_signup() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from auth.users where id = new.id and email_confirmed_at is not null) then perform private.mail_welcome(new.id); end if;
  return new;
exception when others then return new;  -- never block a sign-up
end $$;
create or replace function private.mail_on_confirm() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.email_confirmed_at is null and new.email_confirmed_at is not null then perform private.mail_welcome(new.id); end if;
  return new;
exception when others then return new;
end $$;
drop trigger if exists afx_mail_confirm on auth.users;
create trigger afx_mail_confirm after update of email_confirmed_at on auth.users for each row execute function private.mail_on_confirm();

-- Security alert when the UPI / bank details change (someone who gets into an account would change these first). Always on.
create or replace function private.mail_on_payout_details() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(old.upi_id, '') || coalesce(old.account_no, '') <> '' then
    perform private.send_mail(new.email, 'security', 'Your payout details were changed',
      '<p>Hi ' || private.h(coalesce(nullif(new.name, ''), 'there')) || ',</p><p>The UPI or bank details on your account were changed on '
      || to_char(now() at time zone 'Asia/Kolkata', 'DD Mon YYYY, HH12:MI AM') || ' IST.</p>'
      || '<p>If this was you, no action is needed. If not, change your password right away and contact support before any withdrawal is paid.</p>');
  end if;
  return new;
exception when others then return new;
end $$;
drop trigger if exists afx_mail_payout_details on public.profiles;
create trigger afx_mail_payout_details after update of upi_id, bank_name, account_no, ifsc on public.profiles for each row
  when ((old.upi_id, old.bank_name, old.account_no, old.ifsc) is distinct from (new.upi_id, new.bank_name, new.account_no, new.ifsc))
  execute function private.mail_on_payout_details();

drop function if exists public.admin_email_log(int);
create function public.admin_email_log(p_limit int default 200) returns table (id bigint, created_at timestamptz, to_email text, kind text, subject text, status text)
language plpgsql volatile security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  perform private.mail_sync();
  return query select l.id, l.created_at, l.to_email, l.kind, l.subject, l.status from email_log l order by l.id desc limit greatest(least(p_limit, 1000), 1);
end $$;

create index if not exists email_log_recent on public.email_log (kind, created_at desc);

-- ---------- 5. Privileges ----------
revoke execute on function public.demo_pay, public.verify_payment, public.sync_payment, public.admin_email_log from anon, public;
grant execute on function public.demo_pay, public.verify_payment, public.sync_payment, public.admin_email_log to authenticated;
revoke execute on all functions in schema private from public, anon, authenticated;
revoke all on schema private from public, anon, authenticated;
