-- ===================== v6: commission cap, new leaderboard, verified badge, offer banner =====================
-- Safe to run more than once.

-- 1. Commission is limited to the earner's own package (a Starter member selling Gold earns the Starter commission).
create or replace function private.fulfill_order(p_order bigint, p_payment text) returns void
language plpgsql security definer set search_path = public as $$
declare o orders; pk packages; old_pk packages; buyer profiles; act profiles; pas profiles; a_amt int := 0; p_amt int := 0; own_a int; own_p int;
begin
  select * into o from orders where id = p_order for update;
  if o.id is null or o.status = 'paid' then return; end if;
  update orders set status = 'paid', gateway_payment_id = p_payment, paid_at = now() where id = o.id;
  update profiles set package_id = o.package_id,
         status = case when status = 'blocked' then 'blocked' else 'active' end where id = o.user_id;
  select * into pk from packages where id = o.package_id;
  select * into buyer from profiles where id = o.user_id;
  if o.type = 'upgrade' and o.from_package_id is not null then select * into old_pk from packages where id = o.from_package_id; end if;

  if o.ref_user_id is not null then
    select * into act from profiles where id = o.ref_user_id and status = 'active';
    if act.id is not null then
      -- Nobody earns more than the commission of the package they own; the rest stays with the company.
      select commission into own_a from packages where id = act.package_id;
      own_a := case when act.role = 'admin' then pk.commission else coalesce(own_a, 0) end;
      a_amt := greatest(0, least(pk.commission, own_a) - least(coalesce(old_pk.commission, 0), own_a));
      if a_amt > 0 then
        insert into commissions (user_id, buyer_id, order_id, amount, level) values (act.id, o.user_id, o.id, a_amt, 'active')
        on conflict (order_id, level) do nothing;
      end if;
      -- Passive: the active earner's own sponsor
      if act.referred_by is not null and act.referred_by <> o.user_id then
        select * into pas from profiles where id = act.referred_by and status = 'active';
        if pas.id is not null then
          select passive_commission into own_p from packages where id = pas.package_id;
          own_p := case when pas.role = 'admin' then pk.passive_commission else coalesce(own_p, 0) end;
          p_amt := greatest(0, least(pk.passive_commission, own_p) - least(coalesce(old_pk.passive_commission, 0), own_p));
          if p_amt > 0 then
            insert into commissions (user_id, buyer_id, order_id, amount, level) values (pas.id, o.user_id, o.id, p_amt, 'passive')
            on conflict (order_id, level) do nothing;
          end if;
        end if;
      end if;
    end if;
  end if;

  begin
    perform private.send_mail(buyer.email, 'payment', 'Payment received — ' || pk.name || ' Package is active',
      '<p>Hi ' || private.h(coalesce(nullif(buyer.name, ''), 'there')) || ',</p><p>We received your payment of <b>₹' || o.amount || '</b>. Your <b>'
      || private.h(pk.name) || ' Package</b> is now active.</p><p>Log in to start your courses and get your affiliate links.</p>'
      || case when coalesce(p_payment, '') <> '' then '<p style="color:#6b6880;font-size:13px">Payment ID: ' || private.h(p_payment) || '</p>' else '' end);
    if a_amt > 0 then
      perform private.send_mail(act.email, 'commission', 'You earned ₹' || a_amt || ' (active commission)',
        '<p>Hi ' || private.h(coalesce(nullif(act.name, ''), 'there')) || ',</p><p><b>' || private.h(buyer.name) || '</b> bought the <b>' || private.h(pk.name)
        || ' Package</b> using your link. <b>₹' || a_amt || '</b> has been added to your wallet as active commission.</p>');
    end if;
    if p_amt > 0 then
      perform private.send_mail(pas.email, 'commission', 'You earned ₹' || p_amt || ' (passive commission)',
        '<p>Hi ' || private.h(coalesce(nullif(pas.name, ''), 'there')) || ',</p><p>Your team member <b>' || private.h(act.name) || '</b> sold the <b>' || private.h(pk.name)
        || ' Package</b>. <b>₹' || p_amt || '</b> has been added to your wallet as passive commission.</p>');
    end if;
  exception when others then null;  -- emails must never undo a payment
  end;
end $$;

-- 2. Blue tick, given by the admin only
alter table public.profiles add column if not exists verified boolean not null default false;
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
  return new;
end $$;

-- 3. Leaderboard: top 10, members only (no admins, no blocked). Days start at midnight Indian time; 1 = today.
drop function if exists public.leaderboard(int);
create function public.leaderboard(p_days int) returns table (name text, avatar_url text, verified boolean, me boolean, total bigint, sales bigint)
language sql stable security definer set search_path = public as $$
  select u.name, u.avatar_url, u.verified, u.id = auth.uid(), sum(c.amount), count(*) filter (where c.level = 'active')
  from commissions c join profiles u on u.id = c.user_id
  where auth.uid() is not null and u.role <> 'admin' and u.status = 'active'
    and c.created_at >= (date_trunc('day', now() at time zone 'Asia/Kolkata') - make_interval(days => greatest(p_days, 1) - 1)) at time zone 'Asia/Kolkata'
  group by u.id, u.name, u.avatar_url, u.verified order by 5 desc, 6 desc, u.name limit 10;
$$;
revoke execute on function public.leaderboard from anon, public;
grant execute on function public.leaderboard to authenticated;

-- 4. Help text
update public.content set body = body || E'\n\nYou can earn up to the commission of your own package. If you sell a higher package, you get the commission of the package you own. Upgrade to earn more.'
where section = 'help' and title = 'How does the commission work?' and body not like '%commission of your own package%';
