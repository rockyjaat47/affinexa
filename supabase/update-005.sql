-- ===================== v5: earning-target banner, remove user =====================
-- Safe to run more than once.

-- Banner image for Member Content items (used by Earning Target)
alter table public.content add column if not exists image_url text not null default '';

-- Admin: permanently remove a user (login + profile).
-- Only for accounts with no money history, so nobody else's earnings or payment records disappear.
-- Anyone with payments, commissions or payouts must be blocked instead.
create or replace function public.admin_delete_user(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare u profiles;
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  select * into u from profiles where id = p_user;
  if u.id is null then raise exception 'User not found'; end if;
  if u.id = auth.uid() then raise exception 'You cannot remove your own account.'; end if;
  if u.role = 'admin' then raise exception 'Admins cannot be removed. Change their role first.'; end if;
  if exists (select 1 from orders where user_id = p_user and status = 'paid')
     or exists (select 1 from commissions where user_id = p_user or buyer_id = p_user)
     or exists (select 1 from withdrawals where user_id = p_user) then
    raise exception 'This member has payments, commissions or payouts, so they cannot be removed. Block them instead.';
  end if;
  delete from auth.users where id = p_user;  -- cascades to profile and unpaid orders; their referrals keep working (sponsor set to none)
end $$;
revoke execute on function public.admin_delete_user from anon, public;
grant execute on function public.admin_delete_user to authenticated;
