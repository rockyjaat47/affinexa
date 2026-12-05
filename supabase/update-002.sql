-- ===================== v2: online status, sponsor, team details, payout email, site photo =====================
alter table public.profiles add column if not exists last_seen timestamptz;

-- Heartbeat: the member panel calls this every minute; "online" = seen in the last 5 minutes.
create or replace function public.touch_seen() returns void
language sql security definer set search_path = public as $$
  update profiles set last_seen = now() where id = auth.uid() and (last_seen is null or last_seen < now() - interval '50 seconds');
$$;

create or replace function public.my_sponsor() returns table (name text, ref_code text, phone text, email text, pkg text, last_seen timestamptz)
language sql stable security definer set search_path = public as $$
  select s.name, s.ref_code, s.phone, s.email, p.name, s.last_seen
  from profiles me join profiles s on s.id = me.referred_by left join packages p on p.id = s.package_id
  where me.id = auth.uid();
$$;

drop function if exists public.my_referrals();
create function public.my_referrals() returns table (name text, email text, phone text, status text, pkg text, created_at timestamptz,
  earned bigint, ref_code text, last_seen timestamptz, activated_at timestamptz)
language sql stable security definer set search_path = public as $$
  select u.name, u.email, u.phone, u.status, p.name, u.created_at,
         coalesce((select sum(c.amount) from commissions c where c.user_id = auth.uid() and c.buyer_id = u.id), 0),
         u.ref_code, u.last_seen,
         (select min(o.paid_at) from orders o where o.user_id = u.id and o.status = 'paid')
  from profiles u left join packages p on p.id = u.package_id
  where u.referred_by = auth.uid() order by u.created_at desc;
$$;

revoke execute on function public.touch_seen, public.my_sponsor, public.my_referrals from anon, public;
grant execute on function public.touch_seen, public.my_sponsor, public.my_referrals to authenticated;

-- Admin may store the Resend API key (for payout emails) alongside the Razorpay keys.
create or replace function public.admin_set_secret(p_key text, p_value text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  if p_key not in ('razorpay_key_id', 'razorpay_key_secret', 'resend_api_key') then raise exception 'Unknown key'; end if;
  insert into private.secrets (key, value) values (p_key, p_value) on conflict (key) do update set value = excluded.value;
end $$;
create or replace function public.admin_payment_status() returns json
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  return json_build_object(
    'key_id', coalesce((select value from private.secrets where key = 'razorpay_key_id'), ''),
    'has_secret', exists (select 1 from private.secrets where key = 'razorpay_key_secret' and value <> ''),
    'has_resend', exists (select 1 from private.secrets where key = 'resend_api_key' and value <> ''));
end $$;

-- Payout email: sent the moment an admin marks a withdrawal paid (or rejected). Never blocks the update.
alter table public.withdrawals add column if not exists email_status text default '';
create or replace function private.payout_email() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
declare k text; u profiles; site text; frm text; subj text; html text; resp extensions.http_response;
begin
  if new.status = old.status or new.status not in ('paid', 'rejected') then return new; end if;
  select value into k from private.secrets where key = 'resend_api_key';
  if coalesce(k, '') = '' then new.email_status := 'not sent: email not set up'; return new; end if;
  select * into u from profiles where id = new.user_id;
  site := coalesce((select value from settings where key = 'site_name'), 'Affinexa');
  frm := coalesce(nullif((select value from settings where key = 'mail_from'), ''), site || ' <payouts@affinexa.courses>');
  if new.status = 'paid' then
    subj := 'Payout of ₹' || new.amount || ' sent';
    html := '<p>Hi ' || coalesce(nullif(u.name, ''), 'there') || ',</p><p>Your payout of <b>₹' || new.amount || '</b> has been sent to <b>' || new.method || '</b>.</p>'
         || case when coalesce(new.note, '') <> '' then '<p>Reference / UTR: <b>' || new.note || '</b></p>' else '' end
         || '<p>It can take a few hours to show in your account.</p><p>— Team ' || site || '</p>';
  else
    subj := 'Payout request of ₹' || new.amount || ' was not processed';
    html := '<p>Hi ' || coalesce(nullif(u.name, ''), 'there') || ',</p><p>Your payout request of <b>₹' || new.amount || '</b> was not processed and the amount is back in your wallet.</p>'
         || case when coalesce(new.note, '') <> '' then '<p>Reason: ' || new.note || '</p>' else '' end || '<p>— Team ' || site || '</p>';
  end if;
  begin
    perform extensions.http_set_curlopt('CURLOPT_TIMEOUT', '8');
    select * into resp from extensions.http(('POST', 'https://api.resend.com/emails',
      array[extensions.http_header('Authorization', 'Bearer ' || k)], 'application/json',
      json_build_object('from', frm, 'to', json_build_array(u.email), 'subject', subj, 'html', html)::text)::extensions.http_request);
    new.email_status := case when resp.status between 200 and 299 then 'sent' else 'failed (' || resp.status || ')' end;
  exception when others then new.email_status := 'failed: ' || left(sqlerrm, 80);
  end;
  return new;
end $$;
drop trigger if exists afx_payout_email on public.withdrawals;
create trigger afx_payout_email before update on public.withdrawals for each row execute function private.payout_email();

-- Public bucket for site images (teacher photo). Anyone can view; only admins can upload or change.
insert into storage.buckets (id, name, public) values ('site', 'site', true) on conflict (id) do update set public = true;
drop policy if exists afx_site_read on storage.objects;
drop policy if exists afx_site_admin_ins on storage.objects;
drop policy if exists afx_site_admin_upd on storage.objects;
drop policy if exists afx_site_admin_del on storage.objects;
create policy afx_site_read on storage.objects for select using (bucket_id = 'site');
create policy afx_site_admin_ins on storage.objects for insert to authenticated with check (bucket_id = 'site' and public.is_admin());
create policy afx_site_admin_upd on storage.objects for update to authenticated using (bucket_id = 'site' and public.is_admin());
create policy afx_site_admin_del on storage.objects for delete to authenticated using (bucket_id = 'site' and public.is_admin());

-- Contact details
insert into public.settings (key, value) values
  ('support_phone', '+91 73858 25247'), ('whatsapp', '917385825247'), ('support_email', 'affinexa47@gmail.com'),
  ('hero_image', ''), ('teacher_name', ''), ('teacher_role', 'Lead Mentor'), ('mail_from', '')
on conflict (key) do update set value = excluded.value
  where public.settings.key in ('support_phone', 'whatsapp', 'support_email');
