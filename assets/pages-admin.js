import { sb, S, SITE, e, inr, dt, onSubmit, q, toast, go, loadBase, empty, toLocalInput, fromLocalInput, errMsg, avatar, uploadImage, banner, T } from './core.js?v=8';
import { TEXT, EDITOR } from './site-text.js?v=8';
const lvl = (l) => `<span class="badge lv-${l === 'passive' ? 'passive' : 'active'}">${l === 'passive' ? 'Passive' : 'Active'}</span>`;

const A = (html, after) => ({ layout: 'admin', html, after });
const stat = (cls, val, label) => `<div class="stat ${cls}"><div><b>${val}</b><span>${label}</span></div></div>`;
const pkgName = (id) => S.packages.find((p) => p.id === id)?.name || '—';
const people = async () => { const rows = await q(sb.from('profiles').select('id,name,email,phone,ref_code,referred_by,package_id,status,role,created_at,avatar_url').order('created_at', { ascending: false }).limit(5000)); const m = new Map(rows.map((r) => [r.id, r])); return { rows, m }; };
const who = (m, id) => (id && m.get(id) ? e(m.get(id).name || m.get(id).email) : '—');
const reloadPkgs = async () => { await loadBase(); S.packages = await q(sb.from('packages').select('*').order('sort')); };
const confirmRun = (sel, msg, fn) => document.querySelectorAll(sel).forEach((b) => (b.onclick = async () => {
  if (msg && !confirm(msg)) return; b.disabled = true;
  try { await fn(b.dataset); } catch (err) { toast(errMsg(err), 'error'); } finally { b.disabled = false; }
}));

// ---------------- Dashboard ----------------
export async function dashboard() {
  await reloadPkgs();
  const [{ rows }, orders, com, wd] = await Promise.all([people(), q(sb.from('orders').select('amount,status,created_at,paid_at').eq('status', 'paid')),
    q(sb.from('commissions').select('amount')), q(sb.from('withdrawals').select('amount,status'))]);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const rev = orders.reduce((a, o) => a + o.amount, 0), revToday = orders.filter((o) => new Date(o.paid_at || o.created_at) >= today).reduce((a, o) => a + o.amount, 0);
  const pendW = wd.filter((w) => w.status === 'pending');
  return A(`<h1>Admin Dashboard</h1>
  <div class="grid g4">${stat('s1', rows.filter((r) => r.status === 'active').length, 'Active members')}${stat('s2', rows.filter((r) => r.status === 'pending').length, 'Signed up, not paid')}
  ${stat('s3', inr(revToday), "Today's sales")}${stat('s4', inr(rev), 'Total sales')}</div>
  <div class="grid g4" style="margin-top:18px">${stat('s2', inr(com.reduce((a, c) => a + c.amount, 0)), 'Commissions credited')}
  ${stat('s1', `${pendW.length} · ${inr(pendW.reduce((a, w) => a + w.amount, 0))}`, 'Pending withdrawals')}${stat('s4', inr(rev - com.reduce((a, c) => a + c.amount, 0)), 'Company share')}${stat('s3', orders.length, 'Paid orders')}</div>
  ${S.settings.demo_mode === 'true' ? `<div class="flash error" style="margin-top:20px"><b>Demo payments are ON.</b> Anyone can activate a package without paying. Add Razorpay keys and turn demo mode off in <a href="#/admin/settings">Settings</a> before going live.</div>` : ''}
  <div class="card" style="margin-top:20px"><h3 style="margin-top:0">Packages</h3><div class="tbl"><table><tr><th>Package</th><th>Price</th><th>Active</th><th>Passive</th><th>Company</th><th>Members</th></tr>
  ${S.packages.map((p) => `<tr><td>${e(p.name)}${p.active ? '' : ' <span class="badge failed">hidden</span>'}</td><td>${inr(p.price)}</td><td>${inr(p.commission)}</td><td>${inr(p.passive_commission)}</td><td><b>${inr(p.price - p.commission - (p.passive_commission || 0))}</b></td><td>${rows.filter((r) => r.package_id === p.id && r.status === 'active').length}</td></tr>`).join('')}</table></div></div>`);
}

// ---------------- Users ----------------
export async function users(_, query) {
  const qs = (query.get('q') || '').toLowerCase(), st = query.get('status') || '';
  const { rows, m } = await people();
  const list = rows.filter((r) => (!st || r.status === st) && (!qs || [r.name, r.email, r.phone, r.ref_code].join(' ').toLowerCase().includes(qs)));
  return A(`<h1>Users <span class="badge">${list.length}</span></h1>
  <form class="row" id="f-us" style="margin-bottom:14px"><input name="q" value="${e(qs)}" placeholder="Name, email, phone or ID" style="max-width:300px">
    <select name="status" style="max-width:160px"><option value="">All</option>${['active', 'pending', 'blocked'].map((s) => `<option ${s === st ? 'selected' : ''}>${s}</option>`).join('')}</select><button class="btn sm">Filter</button></form>
  ${!list.length ? empty('users', 'No users found.') : `<div class="tbl"><table><tr><th>Name</th><th>Email / phone</th><th>ID</th><th>Package</th><th>Referred by</th><th>Status</th><th>Joined</th><th></th></tr>
  ${list.slice(0, 300).map((r) => `<tr><td>${avatar(r, 'mini-av')}<b>${e(r.name)}</b>${r.role === 'admin' ? ' <span class="badge">admin</span>' : ''}</td><td class="small">${e(r.email)}<br>${e(r.phone)}</td><td class="small">${e(r.ref_code)}</td>
  <td>${r.status === 'pending' ? '—' : e(pkgName(r.package_id))}</td><td class="small">${who(m, r.referred_by)}</td><td><span class="badge ${r.status}">${r.status}</span></td>
  <td class="small">${dt(r.created_at, false)}</td><td><div class="row" style="gap:6px;flex-wrap:nowrap"><a class="btn sm ghost" href="#/admin/user/${r.id}">Open</a>
  ${r.role === 'admin' ? '' : `${r.status === 'blocked' ? `<button class="btn sm green" data-blk="${r.id}" data-to="${r.package_id ? 'active' : 'pending'}">Unblock</button>` : `<button class="btn sm" style="background:#f59e0b;box-shadow:none" data-blk="${r.id}" data-to="blocked">Block</button>`}
  <button class="btn sm red" data-del="${r.id}" data-name="${e(r.name || r.email)}" title="Remove user"><i data-lucide="trash-2"></i></button>`}</div></td></tr>`).join('')}</table></div>`}
  <p class="small muted">Block = member cannot log in, nothing is deleted (undo any time). Remove = permanently deletes the account; only allowed for members with no payments, commissions or payouts.</p>`,
  () => {
    onSubmit('#f-us', async (d) => go(`#/admin/users?q=${encodeURIComponent(d.q)}&status=${d.status}`));
    const back = `#/admin/users?q=${encodeURIComponent(qs)}&status=${st}`;
    confirmRun('[data-blk]', null, async (d) => {
      if (!confirm(d.to === 'blocked' ? 'Block this member? They will be logged out and cannot log in.' : 'Unblock this member?')) return;
      await q(sb.from('profiles').update({ status: d.to }).eq('id', d.blk)); toast(d.to === 'blocked' ? 'Member blocked.' : 'Member unblocked.'); go(back);
    });
    confirmRun('[data-del]', null, async (d) => {
      if (!confirm(`Permanently remove ${d.name}? This cannot be undone.`)) return;
      await q(sb.rpc('admin_delete_user', { p_user: d.del })); toast('User removed.'); go(back);
    });
  });
}
export async function user({ id }) {
  const [{ m }, orders, com, wd] = await Promise.all([people(), q(sb.from('orders').select('*').eq('user_id', id).order('id', { ascending: false })),
    q(sb.from('commissions').select('*').eq('user_id', id).order('id', { ascending: false })), q(sb.from('withdrawals').select('*').eq('user_id', id).order('id', { ascending: false }))]);
  const u = m.get(id); if (!u) { go('#/admin/users'); return null; }
  const full = await q(sb.from('profiles').select('*').eq('id', id).single());
  const team = [...m.values()].filter((r) => r.referred_by === id);
  const earned = com.reduce((a, c) => a + c.amount, 0);
  return A(`<a class="small" href="#/admin/users">← Users</a><div class="row" style="gap:14px;margin:10px 0 6px">${avatar(full, 'pav-sm')}<h1 style="margin:0">${e(u.name)} <span class="badge ${u.status}">${u.status}</span></h1></div>
  <div class="grid g4" style="margin-bottom:18px">${stat('s4', inr(earned), 'Earned')}${stat('s1', inr(wd.filter((w) => w.status === 'paid').reduce((a, w) => a + w.amount, 0)), 'Paid out')}
  ${stat('s2', team.length, 'Direct referrals')}${stat('s3', u.status === 'pending' ? '—' : e(pkgName(u.package_id)), 'Package')}</div>
  <div class="grid g2"><div class="card"><h3 style="margin-top:0">Details</h3><div class="small" style="display:grid;gap:6px">
    <div>Email: <b>${e(u.email)}</b></div><div>Phone: <b>${e(u.phone)}</b></div><div>ID: <b>${e(u.ref_code)}</b></div><div>Referred by: <b>${who(m, u.referred_by)}</b></div>
    <div>Joined: ${dt(u.created_at)}</div><div>UPI: ${e(full.upi_id) || '—'}</div><div>Bank: ${e(full.bank_name)} ${e(full.account_no)} ${e(full.ifsc)}</div></div>
    <div class="row" style="margin-top:16px">${u.role === 'admin' ? '' : u.status === 'blocked' ? `<button class="btn sm" data-st="${u.package_id ? 'active' : 'pending'}">Unblock</button>` : '<button class="btn sm red" data-st="blocked">Block</button>'}
    ${u.role === 'admin' ? '' : '<button class="btn sm ghost" id="del" style="color:#dc2626">Remove user</button>'}
    ${u.role === 'admin' ? '' : `<button class="btn sm ghost" id="vf">${full.verified ? 'Remove blue tick' : 'Give blue tick'}</button>`}
    <button class="btn sm ghost" id="rs">Send password reset email</button>${full.avatar_url ? '<button class="btn sm ghost" id="rmav">Remove photo</button>' : ''}</div></div>
  <form class="card" id="f-act"><h3 style="margin-top:0">Activate / change package manually</h3><p class="small muted">Use this for cash or bank-transfer payments. It creates a paid order.</p>
    <label>Package</label><select name="pkg">${S.packages.map((p) => `<option value="${p.id}">${e(p.name)} — ${inr(p.price)}</option>`).join('')}</select>
    <label>Amount received (₹)</label><input name="amount" type="number" min="0" value="0">
    <label style="display:flex;gap:8px;align-items:center;margin-top:12px"><input type="checkbox" name="credit" style="width:auto"> Credit active + passive commission to the referrer and their sponsor</label>
    <button class="btn" style="margin-top:14px">Activate</button></form></div>
  <h2>Orders</h2>${!orders.length ? empty('credit-card', 'No orders.') : `<div class="tbl"><table><tr><th>#</th><th>Date</th><th>Package</th><th>Type</th><th>Amount</th><th>Status</th></tr>
  ${orders.map((o) => `<tr><td>${o.id}</td><td class="small">${dt(o.created_at)}</td><td>${e(pkgName(o.package_id))}</td><td>${o.type}</td><td>${inr(o.amount)}</td><td><span class="badge ${o.status === 'paid' ? 'active' : o.status}">${o.status}</span></td></tr>`).join('')}</table></div>`}
  <h2>Direct team</h2>${!team.length ? empty('users', 'No referrals.') : `<div class="tbl"><table><tr><th>Name</th><th>Email</th><th>Status</th><th>Joined</th></tr>
  ${team.map((t) => `<tr><td><a href="#/admin/user/${t.id}">${e(t.name)}</a></td><td class="small">${e(t.email)}</td><td><span class="badge ${t.status}">${t.status}</span></td><td class="small">${dt(t.created_at, false)}</td></tr>`).join('')}</table></div>`}`, () => {
    confirmRun('[data-st]', null, async (d) => { await q(sb.from('profiles').update({ status: d.st }).eq('id', id)); toast('Saved.'); go('#/admin/user/' + id); });
    const del = document.getElementById('del');
    if (del) del.onclick = async () => { if (!confirm(`Permanently remove ${u.name || u.email}? This cannot be undone.`)) return; try { await q(sb.rpc('admin_delete_user', { p_user: id })); toast('User removed.'); go('#/admin/users'); } catch (err) { toast(errMsg(err), 'error'); } };
    const vf = document.getElementById('vf');
    if (vf) vf.onclick = async () => { try { await q(sb.from('profiles').update({ verified: !full.verified }).eq('id', id)); toast('Saved.'); go('#/admin/user/' + id); } catch (err) { toast(errMsg(err), 'error'); } };
    const rm = document.getElementById('rmav');
    if (rm) rm.onclick = async () => { if (!confirm('Remove this member\'s profile photo?')) return; try { await q(sb.from('profiles').update({ avatar_url: '' }).eq('id', id)); toast('Photo removed.'); go('#/admin/user/' + id); } catch (err) { toast(errMsg(err), 'error'); } };
    document.getElementById('rs').onclick = async () => { try { await q(sb.auth.resetPasswordForEmail(u.email, { redirectTo: SITE })); toast('Reset email sent to ' + u.email); } catch (err) { toast(errMsg(err), 'error'); } };
    onSubmit('#f-act', async (d) => {
      if (!confirm('Activate this package for ' + u.name + '?')) return;
      await q(sb.rpc('admin_manual_activate', { p_user: id, p_package: Number(d.pkg), p_amount: Number(d.amount) || 0, p_credit: !!d.credit }));
      toast('Package activated.'); go('#/admin/user/' + id);
    });
  });
}

// ---------------- Orders / commissions ----------------
export async function orders(_, query) {
  const st = query.get('status') || 'paid';
  const [{ m }, rows] = await Promise.all([people(), q(sb.from('orders').select('*').eq('status', st).order('id', { ascending: false }).limit(500))]);
  return A(`<h1>Payments</h1><div class="tabs">${['paid', 'created', 'failed'].map((s) => `<a class="${s === st ? 'on' : ''}" href="#/admin/orders?status=${s}">${s === 'created' ? 'Started' : s}</a>`).join('')}</div>
  ${!rows.length ? empty('credit-card', 'No orders.') : `<div class="tbl"><table><tr><th>#</th><th>Date</th><th>User</th><th>Package</th><th>Type</th><th>Amount</th><th>Referrer</th><th>Payment ID</th>${st !== 'paid' ? '<th></th>' : ''}</tr>
  ${rows.map((o) => `<tr><td>${o.id}</td><td class="small">${dt(o.paid_at || o.created_at)}</td><td><a href="#/admin/user/${o.user_id}">${who(m, o.user_id)}</a></td><td>${e(pkgName(o.package_id))}</td>
  <td>${o.type}</td><td><b>${inr(o.amount)}</b></td><td class="small">${who(m, o.ref_user_id)}</td><td class="small">${e(o.gateway_payment_id || o.gateway_order_id || '')}</td>
  ${st !== 'paid' ? `<td>${o.gateway_order_id ? `<button class="btn sm sync" data-id="${o.id}">Check Razorpay</button>` : '<span class="small muted">not sent to Razorpay</span>'}</td>` : ''}</tr>`).join('')}</table></div>`}
  ${st !== 'paid' ? '<p class="small muted">If a member says money was deducted but the package is not active, click <b>Check Razorpay</b>. If Razorpay shows the payment as captured, the package is activated and commission is credited automatically.</p>' : ''}`, () => {
    document.querySelectorAll('.sync').forEach((b) => (b.onclick = async () => {
      b.disabled = true; b.textContent = 'Checking…';
      try {
        const ok = await q(sb.rpc('sync_payment', { p_order: Number(b.dataset.id) }));
        if (ok) { toast('Payment found — package activated.'); go('#/admin/orders?status=paid'); }
        else { toast('No captured payment on Razorpay for this order.', 'error'); b.disabled = false; b.textContent = 'Check Razorpay'; }
      } catch (err) { toast(errMsg(err), 'error'); b.disabled = false; b.textContent = 'Check Razorpay'; }
    }));
  });
}
export async function commissions() {
  const [{ m }, rows] = await Promise.all([people(), q(sb.from('commissions').select('*').order('id', { ascending: false }).limit(500))]);
  const sl = (l) => rows.filter((c) => (l === 'passive') === (c.level === 'passive')).reduce((a, c) => a + c.amount, 0);
  return A(`<h1>Commissions</h1><p class="muted">Total credited: <b>${inr(rows.reduce((a, c) => a + c.amount, 0))}</b> · Active ${inr(sl('active'))} · Passive ${inr(sl('passive'))}</p>
  ${!rows.length ? empty('percent', 'No commissions yet.') : `<div class="tbl"><table><tr><th>Date</th><th>Earner</th><th>Kind</th><th>Buyer</th><th>Order</th><th class="right">Amount</th></tr>
  ${rows.map((c) => `<tr><td class="small">${dt(c.created_at)}</td><td><a href="#/admin/user/${c.user_id}">${who(m, c.user_id)}</a></td><td>${lvl(c.level)}</td><td>${who(m, c.buyer_id)}</td><td>#${c.order_id}</td><td class="right"><b>${inr(c.amount)}</b></td></tr>`).join('')}</table></div>`}`);
}

// ---------------- Withdrawals ----------------
export async function withdrawals(_, query) {
  const st = query.get('status') || 'pending';
  const [{ m }, rows] = await Promise.all([people(), q(sb.from('withdrawals').select('*').eq('status', st).order('id', { ascending: st !== 'pending' ? false : true }).limit(500))]);
  return A(`<h1>Withdrawals</h1><div class="tabs">${['pending', 'paid', 'rejected'].map((s) => `<a class="${s === st ? 'on' : ''}" href="#/admin/withdrawals?status=${s}">${s}</a>`).join('')}</div>
  ${!rows.length ? empty('banknote', 'Nothing here.') : `<div class="tbl"><table><tr><th>Requested</th><th>User</th><th>Amount</th><th>Pay to</th>${st === 'pending' ? '<th>Action</th>' : '<th>Processed</th><th>Note</th><th>Email</th>'}</tr>
  ${rows.map((w) => `<tr><td class="small">${dt(w.created_at)}</td><td><a href="#/admin/user/${w.user_id}">${who(m, w.user_id)}</a></td><td><b>${inr(w.amount)}</b></td><td class="small">${e(w.method)}</td>
  ${st === 'pending' ? `<td><form class="row f-wd" data-id="${w.id}"><input name="note" placeholder="UTR / note" style="max-width:160px"><button class="btn sm green" name="s" value="paid">Mark paid</button><button class="btn sm red" name="s" value="rejected">Reject</button></form></td>`
    : `<td class="small">${dt(w.processed_at)}</td><td class="small">${e(w.note)}</td><td class="small">${e(w.email_status || '—')}</td>`}</tr>`).join('')}</table></div>`}
  <p class="small muted">Pay the member yourself (UPI / bank), then mark it paid with the UTR. Rejected amounts go back to the member's balance.</p>`,
  () => onSubmit('.f-wd', async (d, form, btn) => {
    const s = btn?.value; if (!s) return;
    if (!confirm(s === 'paid' ? 'Confirm you have already sent this money?' : 'Reject this request?')) return;
    await q(sb.from('withdrawals').update({ status: s, note: d.note.trim(), processed_at: new Date().toISOString() }).eq('id', form.dataset.id).eq('status', 'pending'));
    toast('Updated.'); go('#/admin/withdrawals?status=' + st);
  }));
}

// ---------------- Packages ----------------
export async function packages() {
  await reloadPkgs();
  const row = (p) => `<form class="card f-pk" data-id="${p?.id || ''}">
    <div class="grid" style="grid-template-columns:minmax(200px,260px) 1fr;gap:20px;align-items:start">
      <div>${p ? banner(p) : '<div class="banner b1" style="border-radius:14px"><span class="tag">NEW</span></div>'}
        <label>Package photo <span class="hint">(JPG/PNG/WebP, max 5 MB, wide 16:10 looks best)</span></label><input name="file" type="file" accept="image/jpeg,image/png,image/webp">
        ${p?.image_url ? '<label style="display:flex;gap:6px;align-items:center;margin-top:8px"><input type="checkbox" name="rmimg" style="width:auto">Remove photo (show the colour design)</label>' : ''}</div>
      <div><div class="ed-grid"><div><label>Name</label><input name="name" required value="${e(p?.name)}"></div><div><label>Tagline</label><input name="tagline" value="${e(p?.tagline)}"></div></div>
        <div class="grid" style="grid-template-columns:repeat(4,minmax(0,1fr));gap:12px">
          <div><label>Price ₹</label><input name="price" type="number" min="1" required value="${p?.price ?? ''}"></div>
          <div><label>Active commission ₹</label><input name="commission" type="number" min="0" required value="${p?.commission ?? ''}"></div>
          <div><label>Passive commission ₹</label><input name="passive_commission" type="number" min="0" required value="${p?.passive_commission ?? 0}"></div>
          <div><label>Company keeps</label><input class="keep" disabled value=""></div></div>
        <div class="split"><span class="sa" style="background:#22c55e"></span><span class="sp" style="background:#6366f1"></span><span class="sc" style="background:var(--line2)"></span></div>
        <div class="hint"><span style="color:#16a34a">■</span> Active (seller) · <span style="color:#6366f1">■</span> Passive (seller's sponsor) · ■ Company</div>
        <div class="row" style="margin-top:12px"><div style="width:110px"><label>Order</label><input name="sort" type="number" value="${p?.sort ?? S.packages.length + 1}"></div>
          <label style="display:flex;gap:6px;align-items:center;margin-top:26px"><input type="checkbox" name="active" style="width:auto" ${!p || p.active ? 'checked' : ''}>Visible on website</label>
          <button class="btn" style="margin:22px 0 0 auto">${p ? 'Save' : 'Add package'}</button></div></div></div></form>`;
  return A(`<h1>Packages</h1>
  <div class="card" style="margin-bottom:18px"><b>How commission works</b><p class="small muted" style="margin:6px 0 0">Example: package ₹1,200 → the member who sold it (<b>active</b>) gets ₹900, the member who brought that seller (<b>passive</b>) gets ₹60, the company keeps ₹240.
  Passive is paid only if the seller has an active sponsor; otherwise the company keeps it. <b>Nobody earns more than the commission of their own package:</b> if a Starter member sells Gold, they get the Starter commission and the company keeps the rest. Upgrades pay the difference between the two packages.</p></div>
  <div style="display:grid;gap:14px">${S.packages.map(row).join('')}</div><h3>Add package</h3>${row(null)}`,
  () => {
    document.querySelectorAll('.f-pk').forEach((f) => {
      const upd = () => {
        const pr = +f.price.value || 0, a = +f.commission.value || 0, ps = +f.passive_commission.value || 0, keep = pr - a - ps;
        f.querySelector('.keep').value = pr ? inr(keep) + (keep < 0 ? ' ✗' : '') : '';
        const pc = (x) => (pr ? Math.max(0, (x / pr) * 100) : 0) + '%';
        f.querySelector('.sa').style.width = pc(a); f.querySelector('.sp').style.width = pc(ps); f.querySelector('.sc').style.width = pc(Math.max(0, keep));
      };
      ['price', 'commission', 'passive_commission'].forEach((n) => f[n].addEventListener('input', upd)); upd();
    });
    onSubmit('.f-pk', async (d, form) => {
      const v = { name: d.name.trim(), tagline: d.tagline.trim(), price: Number(d.price), commission: Number(d.commission), passive_commission: Number(d.passive_commission) || 0, sort: Number(d.sort) || 0, active: !!d.active };
      if (v.commission + v.passive_commission > v.price) throw new Error('Active + passive commission cannot be more than the price.');
      const old = S.packages.find((x) => String(x.id) === form.dataset.id);
      if (d.rmimg) v.image_url = '';
      const url = await uploadImage('site', 'packages', form.file.files[0], 5);
      if (url) v.image_url = url;
      await q(form.dataset.id ? sb.from('packages').update(v).eq('id', form.dataset.id) : sb.from('packages').insert(v));
      toast(old ? 'Package saved.' : 'Package added.'); go('#/admin/packages');
    });
  });
}

// ---------------- Courses & lessons ----------------
export async function courses() {
  await reloadPkgs();
  const [list, lessons] = await Promise.all([q(sb.from('courses').select('*').order('id')), q(sb.from('lessons').select('course_id'))]);
  const opts = (sel) => S.packages.map((p) => `<option value="${p.id}" ${p.id === sel ? 'selected' : ''}>${e(p.name)}</option>`).join('');
  return A(`<h1>Courses</h1><p class="muted">Members get every course in their package and all lower packages.</p>
  ${!list.length ? empty('book-open', 'No courses yet.') : `<div class="tbl"><table><tr><th>Course</th><th>Package</th><th>Lessons</th><th></th></tr>
  ${list.map((c) => `<tr><td><b>${e(c.title)}</b><div class="small muted">${e(c.description)}</div></td><td>${e(pkgName(c.package_id))}</td><td>${lessons.filter((l) => l.course_id === c.id).length}</td>
  <td class="right"><a class="btn sm ghost" href="#/admin/course/${c.id}">Edit</a></td></tr>`).join('')}</table></div>`}
  <form class="card" id="f-c" style="margin-top:20px"><h3 style="margin-top:0">Add course</h3><label>Title</label><input name="title" required><label>Description</label><input name="description">
  <label>Package</label><select name="package_id">${opts()}</select><button class="btn" style="margin-top:14px">Add course</button></form>`,
  () => onSubmit('#f-c', async (d) => { const c = await q(sb.from('courses').insert({ title: d.title.trim(), description: d.description.trim(), package_id: Number(d.package_id) }).select().single()); go('#/admin/course/' + c.id); }));
}
export async function course({ id }) {
  await reloadPkgs();
  const c = await q(sb.from('courses').select('*').eq('id', id).maybeSingle()); if (!c) { go('#/admin/courses'); return null; }
  const lessons = await q(sb.from('lessons').select('*').eq('course_id', id).order('sort').order('id'));
  const lrow = (l) => `<form class="card f-l" data-id="${l?.id || ''}" style="display:grid;grid-template-columns:2fr 3fr 70px auto auto;gap:10px;align-items:end">
    <div><label>Lesson title</label><input name="title" required value="${e(l?.title)}"></div><div><label>Video URL (YouTube / Vimeo / https)</label><input name="video_url" value="${e(l?.video_url)}"></div>
    <div><label>Order</label><input name="sort" type="number" value="${l?.sort ?? lessons.length + 1}"></div><button class="btn sm" name="a" value="save">${l ? 'Save' : 'Add'}</button>
    ${l ? '<button class="btn sm red" name="a" value="del">Delete</button>' : '<span></span>'}</form>`;
  return A(`<a class="small" href="#/admin/courses">← Courses</a><h1>${e(c.title)}</h1>
  <form class="card" id="f-ce"><label>Title</label><input name="title" required value="${e(c.title)}"><label>Description</label><input name="description" value="${e(c.description)}">
  <label>Package</label><select name="package_id">${S.packages.map((p) => `<option value="${p.id}" ${p.id === c.package_id ? 'selected' : ''}>${e(p.name)}</option>`).join('')}</select>
  <div class="row" style="margin-top:14px"><button class="btn" name="a" value="save">Save course</button><button class="btn red" name="a" value="del">Delete course</button></div></form>
  <h2>Lessons</h2><div style="display:grid;gap:12px">${lessons.map(lrow).join('')}${lrow(null)}</div>`, () => {
    onSubmit('#f-ce', async (d, _f, btn) => {
      if (btn?.value === 'del') { if (!confirm('Delete this course and all its lessons?')) return; await q(sb.from('courses').delete().eq('id', id)); toast('Deleted.'); return go('#/admin/courses'); }
      await q(sb.from('courses').update({ title: d.title.trim(), description: d.description.trim(), package_id: Number(d.package_id) }).eq('id', id)); toast('Saved.');
    });
    onSubmit('.f-l', async (d, form, btn) => {
      if (btn?.value === 'del') { if (!confirm('Delete this lesson?')) return; await q(sb.from('lessons').delete().eq('id', form.dataset.id)); }
      else { const v = { course_id: Number(id), title: d.title.trim(), video_url: d.video_url.trim(), sort: Number(d.sort) || 0 }; await q(form.dataset.id ? sb.from('lessons').update(v).eq('id', form.dataset.id) : sb.from('lessons').insert(v)); }
      toast('Saved.'); go('#/admin/course/' + id);
    });
  });
}

// ---------------- Member content ----------------
const SECTIONS = { freelancing: 'Freelancing', training: 'Training', webinar: 'Webinars', offer: 'Offers', target: 'Earning Target', help: 'Quick Help', community: 'Community Links' };
const URL_LABEL = { freelancing: 'Video URL', training: 'Video URL', help: 'Video URL (optional)', webinar: 'Join link (Zoom / Meet / YouTube)', offer: 'Link (optional)', community: 'Link', target: '' };
const bannerFld = (it, label, where) => `<div style="grid-column:1/-1;display:grid;grid-template-columns:minmax(160px,260px) 1fr;gap:14px;align-items:center">
        <div style="aspect-ratio:16/7;border-radius:12px;overflow:hidden;background:var(--soft);display:grid;place-items:center">${it?.image_url ? `<img src="${e(it.image_url)}" alt="" style="width:100%;height:100%;object-fit:cover">` : '<span class="small muted">No banner</span>'}</div>
        <div><label>${label} <span class="hint">(JPG/PNG/WebP, max 5 MB, wide 16:7 looks best — ${where})</span></label><input name="file" type="file" accept="image/jpeg,image/png,image/webp">
        ${it?.image_url ? '<label style="display:flex;gap:6px;align-items:center;margin-top:8px"><input type="checkbox" name="rmimg" style="width:auto">Remove banner</label>' : ''}</div></div>`;
export async function content(_, query) {
  const sec = SECTIONS[query.get('s')] ? query.get('s') : 'freelancing';
  const rows = await q(sb.from('content').select('*').eq('section', sec).order('sort').order('id'));
  const f = (it) => {
    const fld = (n, l, extra = '') => `<div><label>${l}</label><input name="${n}" value="${e(it?.[n])}" ${extra}></div>`;
    const dtf = (n, l) => `<div><label>${l}</label><input type="datetime-local" name="${n}" value="${toLocalInput(it?.[n])}"></div>`;
    return `<form class="card f-ct" data-id="${it?.id || ''}" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;align-items:end">
      ${fld('title', 'Title', 'required')}${URL_LABEL[sec] ? fld('url', URL_LABEL[sec]) : ''}
      ${sec === 'training' ? fld('lang', 'Language tab (e.g. Hindi)') : ''}${sec === 'community' ? fld('icon', 'Icon (lucide name: send, instagram, youtube…)') : ''}
      ${sec === 'webinar' ? dtf('starts_at', 'Date & time') : ''}${sec === 'offer' ? dtf('ends_at', 'Ends at') : ''}
      ${sec === 'offer' ? bannerFld(it, 'Offer banner', 'shown on the Offers page and the member dashboard') : ''}
      ${sec === 'target' ? `${dtf('starts_at', 'Starts')}${dtf('ends_at', 'Ends')}<div><label>Sales target</label><input type="number" min="1" name="target" value="${it?.target ?? 5}"></div>${fld('reward', 'Reward')}${bannerFld(it, 'Target banner', 'shown to members on Earning Target and the dashboard')}` : ''}
      <div style="grid-column:1/-1"><label>Description</label><textarea name="body" rows="2">${e(it?.body)}</textarea></div>
      <div><label>Order</label><input type="number" name="sort" value="${it?.sort ?? rows.length + 1}"></div>
      <label style="display:flex;gap:6px;align-items:center"><input type="checkbox" name="active" style="width:auto" ${!it || it.active ? 'checked' : ''}>Visible</label>
      <div class="row"><button class="btn sm" name="a" value="save">${it ? 'Save' : 'Add'}</button>${it ? '<button class="btn sm red" name="a" value="del">Delete</button>' : ''}</div></form>`;
  };
  return A(`<h1>Member Content</h1><p class="muted">Everything shown in the member sidebar sections. Only paid (active) members can see it.</p>
  <div class="tabs">${Object.entries(SECTIONS).map(([k, l]) => `<a class="${k === sec ? 'on' : ''}" href="#/admin/content?s=${k}">${l}</a>`).join('')}</div>
  <div style="display:grid;gap:12px">${rows.map(f).join('')}</div><h3>Add to ${SECTIONS[sec]}</h3>${f(null)}`,
  () => onSubmit('.f-ct', async (d, form, btn) => {
    if (btn?.value === 'del') { if (!confirm('Delete this item?')) return; await q(sb.from('content').delete().eq('id', form.dataset.id)); toast('Deleted.'); return go('#/admin/content?s=' + sec); }
    const v = { section: sec, title: d.title.trim(), body: (d.body || '').trim(), url: (d.url || '').trim(), lang: (d.lang || '').trim(), icon: (d.icon || '').trim(), reward: (d.reward || '').trim(),
      target: Number(d.target) || 0, sort: Number(d.sort) || 0, active: !!d.active, starts_at: fromLocalInput(d.starts_at), ends_at: fromLocalInput(d.ends_at) };
    if (v.url && !/^https:\/\//.test(v.url)) throw new Error('Links must start with https://');
    if (sec === 'target' || sec === 'offer') {
      if (d.rmimg) v.image_url = '';
      const up = await uploadImage('site', sec + 's', form.file?.files[0], 5);
      if (up) v.image_url = up;
    }
    await q(form.dataset.id ? sb.from('content').update(v).eq('id', form.dataset.id) : sb.from('content').insert(v));
    toast('Saved.'); go('#/admin/content?s=' + sec);
  }));
}

// ---------------- Reviews ----------------
export async function reviews() {
  const rows = await q(sb.from('reviews').select('*').order('id', { ascending: false }));
  return A(`<h1>Reviews</h1><p class="muted">Shown on the home page. Only add real reviews from your students.</p>
  ${!rows.length ? empty('star', 'No reviews yet.') : `<div class="tbl"><table><tr><th>Name</th><th>Review</th><th>Rating</th><th></th></tr>
  ${rows.map((r) => `<tr><td><b>${e(r.name)}</b><div class="small muted">${e(r.role)}</div></td><td class="small">${e(r.text)}</td><td>${'★'.repeat(r.rating)}</td><td><button class="btn sm red" data-del="${r.id}">Delete</button></td></tr>`).join('')}</table></div>`}
  <form class="card" id="f-rv" style="margin-top:20px"><h3 style="margin-top:0">Add review</h3><label>Name</label><input name="name" required><label>Role</label><input name="role" value="Student">
  <label>Review</label><textarea name="text" rows="3" required></textarea><label>Rating</label><select name="rating">${[5, 4, 3, 2, 1].map((n) => `<option>${n}</option>`).join('')}</select>
  <button class="btn" style="margin-top:14px">Add</button></form>`, () => {
    confirmRun('[data-del]', 'Delete this review?', async (d) => { await q(sb.from('reviews').delete().eq('id', d.del)); go('#/admin/reviews'); });
    onSubmit('#f-rv', async (d) => { await q(sb.from('reviews').insert({ name: d.name.trim(), role: d.role.trim(), text: d.text.trim(), rating: Number(d.rating) })); toast('Added.'); go('#/admin/reviews'); });
  });
}

// ---------------- Settings ----------------
export async function settings() {
  await loadBase();
  const st = S.settings, pay = await q(sb.rpc('admin_payment_status'));
  const fld = (k, l) => `<label>${l}</label><input name="${k}" value="${e(st[k])}">`;
  return A(`<h1>Settings</h1><div class="grid g2">
  <form class="card" id="f-st"><h3 style="margin-top:0">Site</h3>${fld('site_name', 'Site name')}${fld('support_email', 'Support email')}${fld('support_phone', 'Support phone')}
    ${fld('whatsapp', 'WhatsApp number (with 91, digits only)')}${fld('address', 'Address')}${fld('instagram', 'Instagram URL')}${fld('youtube', 'YouTube URL')}${fld('min_withdrawal', 'Minimum withdrawal (₹)')}
    <button class="btn" style="margin-top:14px">Save</button></form>
  <div style="display:grid;gap:20px;align-content:start">
  <form class="card" id="f-rz"><h3 style="margin-top:0">Razorpay</h3><p class="small muted">From Razorpay Dashboard → Account & Settings → API Keys. The secret is stored in a private table and never sent to browsers.</p>
    <label>Key ID</label><input name="kid" value="${e(pay.key_id)}" placeholder="rzp_live_…">
    <label>Key secret ${pay.has_secret ? '<span class="badge active">saved</span>' : '<span class="badge failed">not set</span>'}</label><input name="ksec" type="password" placeholder="${pay.has_secret ? 'Leave blank to keep the saved secret' : 'Paste key secret'}" autocomplete="off">
    <button class="btn" style="margin-top:14px">Save keys</button></form>
  <form class="card" id="f-gtm"><h3 style="margin-top:0">Google Tag Manager ${/^GTM-/.test(st.gtm_id || '') ? '<span class="badge active">on</span>' : '<span class="badge failed">off</span>'}</h3>
    <p class="small muted">Create a Web container at tagmanager.google.com and paste its ID. Events sent: <b>spa_page_view, view_item, sign_up, begin_checkout, purchase</b>. Only public pages are measured, with no names, emails or phone numbers. For security, "Custom HTML" tags and "Custom JavaScript" variables do not run: use the built-in Google tags or gallery templates.</p>
    <label>Container ID</label><input name="gtm_id" value="${e(st.gtm_id)}" placeholder="GTM-XXXXXXX">
    <button class="btn" style="margin-top:14px">Save</button></form>
  <div class="card"><h3 style="margin-top:0">Moved</h3><p class="small muted" style="margin:0">Home page photo and all website text → <a href="#/admin/website">Website Editor</a>. Email setup → <a href="#/admin/emails">Emails</a>.</p></div>
  <div class="card"><h3 style="margin-top:0">Payment mode</h3>
    <p>Currently: ${st.demo_mode === 'true' ? '<span class="badge pending">DEMO — no real money</span>' : '<span class="badge active">LIVE — Razorpay</span>'}</p>
    <p class="small muted">Demo mode lets anyone activate a package with a test button. Turn it off before you launch.</p>
    <button class="btn ${st.demo_mode === 'true' ? 'green' : 'red'}" id="dm">${st.demo_mode === 'true' ? 'Switch to LIVE payments' : 'Switch back to DEMO'}</button></div></div></div>`, () => {
    onSubmit('#f-st', async (d) => {
      if (d.min_withdrawal && !(Number(d.min_withdrawal) >= 0)) throw new Error('Minimum withdrawal must be a number.');
      await q(sb.from('settings').upsert(Object.entries(d).map(([key, value]) => ({ key, value: value.trim() }))));
      await loadBase(); toast('Settings saved.');
    });
    onSubmit('#f-gtm', async (d) => {
      const id = d.gtm_id.trim().toUpperCase();
      if (id && !/^GTM-[A-Z0-9]{4,12}$/.test(id)) throw new Error('The ID should look like GTM-XXXXXXX. (IDs starting with G- or AW- are added inside Tag Manager.)');
      await q(sb.from('settings').upsert({ key: 'gtm_id', value: id }));
      await loadBase(); toast(id ? 'Tag Manager is on.' : 'Tag Manager is off.'); go('#/admin/settings');
    });
    onSubmit('#f-rz', async (d) => {
      if (d.kid.trim() && !/^rzp_(test|live)_/.test(d.kid.trim())) throw new Error('Key ID should start with rzp_test_ or rzp_live_');
      await q(sb.rpc('admin_set_secret', { p_key: 'razorpay_key_id', p_value: d.kid.trim() }));
      if (d.ksec.trim()) await q(sb.rpc('admin_set_secret', { p_key: 'razorpay_key_secret', p_value: d.ksec.trim() }));
      toast('Razorpay keys saved.'); go('#/admin/settings');
    });
    document.getElementById('dm').onclick = async () => {
      const toLive = st.demo_mode === 'true';
      if (toLive && !(pay.key_id && pay.has_secret)) return toast('Save your Razorpay Key ID and secret first.', 'error');
      if (!confirm(toLive ? 'Turn on LIVE payments? Demo activation will stop working.' : 'Switch back to DEMO? Anyone could activate packages without paying.')) return;
      try { await q(sb.from('settings').upsert({ key: 'demo_mode', value: toLive ? 'false' : 'true' })); await loadBase(); toast('Payment mode updated.'); go('#/admin/settings'); } catch (err) { toast(errMsg(err), 'error'); }
    };
  });
}

// ---------------- Website editor ----------------
const PREVIEW = { hero: '#/', why: '#/', pk: '#/', steps: '#/', faq: '#/', footer: '#/', about: '#/about', contact: '#/contact', legal: '#/terms' };
export async function website(_, query) {
  await loadBase();
  const st = S.settings;
  const sec = EDITOR.find((x) => x.id === query.get('s')) || EDITOR[0];
  const L = ['hi', 'mr'].includes(query.get('l')) ? query.get('l') : 'en', pre = L === 'en' ? 'txt_' : `txt_${L}_`;
  const base = L === 'en' ? TEXT : { ...TEXT, ...(await import('./lang.js?v=8')).SITE_TEXT[L] };
  const cur = (k) => (st[pre + k] != null && String(st[pre + k]).trim() !== '' ? st[pre + k] : base[k]);
  const field = ([k, label, kind]) => {
    const isEdited = st[pre + k] != null && String(st[pre + k]).trim() !== '';
    const tag = isEdited ? ' <span class="badge active">edited</span>' : '';
    if (kind === 'rich') return `<label>${e(label)}${tag}</label><textarea name="${k}" rows="${k === 'faq' || ['terms', 'privacy', 'refund'].includes(k) ? 14 : 6}">${e(cur(k))}</textarea>`;
    if (kind === 'text') return `<label>${e(label)}${tag}</label><textarea name="${k}" rows="3">${e(cur(k))}</textarea>`;
    return `<label>${e(label)}${tag}</label><input name="${k}" value="${e(cur(k))}">`;
  };
  const photo = sec.id !== 'hero' ? '' : `<form class="card ed-sec" id="f-hero"><h3>Home page picture</h3><p class="hint">Shown as a full-size rectangle (not cut into a circle). Upload a tall photo (4:5) for the side layout, or a wide photo (21:9) for the full-width layout. Max 5 MB.</p>
    <div class="grid" style="grid-template-columns:minmax(180px,240px) 1fr;gap:20px;align-items:start;margin-top:12px">
      <div style="aspect-ratio:4/5;border-radius:18px;overflow:hidden;background:var(--soft);display:grid;place-items:center">${st.hero_image ? `<img id="hp" src="${e(st.hero_image)}" alt="" style="width:100%;height:100%;object-fit:contain">` : '<span class="muted small" id="hp">No picture</span>'}</div>
      <div><label>Upload picture</label><input name="file" id="hf" type="file" accept="image/jpeg,image/png,image/webp">
        <label>Layout</label><select name="hero_layout"><option value="side" ${st.hero_layout !== 'full' ? 'selected' : ''}>Picture on the right side (tall rectangle)</option><option value="full" ${st.hero_layout === 'full' ? 'selected' : ''}>Full-width picture below the heading (wide rectangle)</option></select>
        <div class="ed-grid"><div><label>Name on the picture (optional)</label><input name="teacher_name" value="${e(st.teacher_name)}" placeholder="e.g. Rahul Sharma"></div><div><label>Title</label><input name="teacher_role" value="${e(st.teacher_role || 'Lead Mentor')}"></div></div>
        <div class="row" style="margin-top:14px"><button class="btn" name="a" value="save">Save picture</button>${st.hero_image ? '<button class="btn red" name="a" value="remove">Remove picture</button>' : ''}</div></div></div></form>`;
  const offer = sec.id !== 'hero' ? '' : `<form class="card ed-sec" id="f-offer"><h3>Offer banner on the home page</h3><p class="hint">A wide picture shown below the top section. For offers only members should see, use <a href="#/admin/content?s=offer">Member Content → Offers</a>.</p>
    ${bannerFld({ image_url: st.offer_image }, 'Banner picture', 'shown to every visitor')}
    <label>Link when clicked (optional, opens Sign Up if empty)</label><input name="offer_link" value="${e(st.offer_link)}" placeholder="https://… or #/package/3">
    <label class="switch"><span>Show on the website</span><input type="checkbox" name="offer_on" ${st.offer_on !== 'false' ? 'checked' : ''}></label>
    <button class="btn" style="margin-top:14px">Save banner</button></form>`;
  const stats = sec.id === 'pk' ? await q(sb.rpc('public_stats')) : null;
  const learners = !stats ? '' : `<form class="card ed-sec" id="f-learn"><h3>Learners Enrolled number</h3><p class="hint">The website shows: members on this site + the number you add here. Use it for learners you taught before or outside this website, and keep it true.</p>
    <div class="ed-grid"><div><label>Members on this site (automatic)</label><input id="ln-auto" value="${stats.students}" disabled></div><div><label>Add other learners</label><input name="learners_extra" type="number" min="0" step="1" value="${parseInt(st.learners_extra, 10) || 0}"></div></div>
    <p>Shown on the website: <b class="acc" id="ln-total"></b></p><button class="btn">Save number</button></form>`;
  return A(`<div class="row between"><div><h1 style="margin-bottom:0">Website Editor</h1><p class="muted" style="margin-top:4px">Change any text on the website. Leave a box empty to go back to the original text.</p></div>
    <a class="btn sm ghost" href="${PREVIEW[sec.id]}" target="_blank" rel="noopener"><i data-lucide="external-link"></i>Preview page</a></div>
  <div class="tabs">${EDITOR.map((x) => `<a class="${x.id === sec.id ? 'on' : ''}" href="#/admin/website?s=${x.id}&l=${L}">${e(x.title)}</a>`).join('')}</div>
  <div class="card small" style="margin-bottom:18px"><b>Tips:</b> <code>{site}</code> = site name, <code>{email}</code> / <code>{phone}</code> = support contact (from Settings).
  In headings, put a word in <code>[brackets]</code> to show it in the purple accent colour. In long texts: blank line = new paragraph, <code>## </code> at the start of a line = heading, <code>- </code> = bullet point.</div>
  ${photo}
  ${offer}${learners}<form class="card ed-sec" id="f-txt"><h3>${e(sec.title)}</h3>
    <div class="tabs" style="margin:8px 0 0">${[['en', 'English'], ['mr', 'मराठी'], ['hi', 'हिंदी']].map(([k, l]) => `<a class="${k === L ? 'on' : ''}" href="#/admin/website?s=${sec.id}&l=${k}">${l}</a>`).join('')}</div>
    <p class="hint">Visitors pick a language with the button at the top of the website. If you change the English text, change the Marathi and Hindi text here too, otherwise those visitors see your English text.</p>${sec.fields.map(field).join('')}
    <div class="row" style="margin-top:16px"><button class="btn" name="a" value="save">Save changes</button><button class="btn ghost" name="a" value="reset">Reset this section to original</button></div></form>`, () => {
    const hf = document.getElementById('hf');
    if (hf) hf.onchange = () => { const f = hf.files[0]; if (f) document.getElementById('hp').outerHTML = `<img id="hp" src="${URL.createObjectURL(f)}" alt="" style="width:100%;height:100%;object-fit:contain">`; };
    onSubmit('#f-hero', async (d, form, btn) => {
      let url = st.hero_image || '';
      if (btn?.value === 'remove') { if (!confirm('Remove the home page picture?')) return; url = ''; }
      else { const up = await uploadImage('site', 'hero', form.file.files[0], 5); if (up) url = up; }
      await q(sb.from('settings').upsert([{ key: 'hero_image', value: url }, { key: 'hero_layout', value: d.hero_layout }, { key: 'teacher_name', value: d.teacher_name.trim() }, { key: 'teacher_role', value: d.teacher_role.trim() }]));
      await loadBase(); toast('Home page picture saved.'); go('#/admin/website?s=hero');
    });
    onSubmit('#f-offer', async (d, form) => {
      const link = d.offer_link.trim();
      if (link && !/^(https:\/\/|#\/)/.test(link)) throw new Error('Link must start with https:// or #/');
      let url = d.rmimg ? '' : st.offer_image || '';
      const up = await uploadImage('site', 'offers', form.file.files[0], 5); if (up) url = up;
      await q(sb.from('settings').upsert([{ key: 'offer_image', value: url }, { key: 'offer_link', value: link }, { key: 'offer_on', value: d.offer_on ? 'true' : 'false' }]));
      toast('Offer banner saved.'); go('#/admin/website?s=hero');
    });
    const lf = document.getElementById('f-learn');
    if (lf) { const show = () => { document.getElementById('ln-total').textContent = (stats.students + (parseInt(lf.learners_extra.value, 10) || 0)).toLocaleString('en-IN') + '+'; }; lf.learners_extra.oninput = show; show(); }
    onSubmit('#f-learn', async (d) => {
      const n = Number(d.learners_extra || 0); if (!Number.isInteger(n) || n < 0) throw new Error('Enter a whole number, 0 or more.');
      await q(sb.from('settings').upsert({ key: 'learners_extra', value: String(n) })); toast('Learners number saved.'); go('#/admin/website?s=pk');
    });
    onSubmit('#f-txt', async (d, form, btn) => {
      const reset = btn?.value === 'reset';
      if (reset && !confirm('Put every text in this section back to the original?')) return;
      // Text identical to the original is stored as empty, so future improvements to the defaults still show.
      const rows = sec.fields.map(([k]) => { const v = reset ? '' : String(d[k] ?? '').replace(/\r\n/g, '\n').trim(); return { key: pre + k, value: v === base[k].trim() ? '' : v }; });
      await q(sb.from('settings').upsert(rows));
      await loadBase(); toast(reset ? 'Section reset to the original text.' : 'Website updated.'); go(`#/admin/website?s=${sec.id}&l=${L}`);
    });
  });
}

// ---------------- Emails ----------------
const MAIL_KINDS = [['welcome', 'Welcome email after joining'], ['referral', 'To the sponsor when someone joins with their link'], ['payment', 'Payment received / package activated'],
  ['commission', 'Commission earned (active and passive)'], ['password', 'Password changed'], ['withdrawal', 'Withdrawal request received'], ['payout', 'Payout paid or rejected']];
export async function emails() {
  await loadBase();
  const st = S.settings;
  const [pay, log] = await Promise.all([q(sb.rpc('admin_payment_status')), q(sb.rpc('admin_email_log', { p_limit: 150 })).catch(() => [])]);
  const badge = (s) => `<span class="badge ${s === 'sent' ? 'active' : s === 'queued' ? 'pending' : 'failed'}">${e(s)}</span>`;
  return A(`<h1>Emails</h1><p class="muted">Members get these emails automatically. A security alert is also always sent when a member changes their UPI or bank details. Password-reset links are sent by Supabase (see step 4).</p>
  ${pay.has_resend ? '' : `<div class="flash error"><b>Emails are off</b> until you add a Resend API key below. Nothing is sent yet.</div>`}
  <div class="grid g2">
  <form class="card" id="f-mail"><h3 style="margin-top:0">Sending setup ${pay.has_resend ? '<span class="badge active">on</span>' : '<span class="badge failed">off</span>'}</h3>
    <p class="small muted">Uses <b>Resend</b> (free plan: 100 emails a day, 3,000 a month). 1) Sign up at resend.com. 2) Domains → add <b>affinexa.courses</b> and add the DNS records it shows at your domain provider. 3) API Keys → create a key with <b>Sending access</b> for this domain only and paste it here. 4) So that password-reset links also arrive reliably: Supabase → Authentication → Emails → SMTP Settings → host smtp.resend.com, port 465, username resend, password = the key. The key is stored privately and never sent to browsers.</p>
    <label>Resend API key</label><input name="key" type="password" autocomplete="off" placeholder="${pay.has_resend ? 'Saved — leave blank to keep' : 're_…'}">
    <label>From address</label><input name="mail_from" value="${e(st.mail_from)}" placeholder="${e(st.site_name || 'Affinexa')} <no-reply@affinexa.courses>">
    <p class="hint">Must use the domain you verified in Resend. Replies go to your support email (${e(st.support_email)}).</p>
    <div class="row" style="margin-top:14px"><button class="btn" name="a" value="save">Save</button>${pay.has_resend ? '<button class="btn ghost" name="a" value="test"><i data-lucide="send"></i>Send test email to me</button>' : ''}</div></form>
  <form class="card" id="f-kinds"><h3 style="margin-top:0">Which emails to send</h3>
    ${MAIL_KINDS.map(([k, l]) => `<label class="switch"><span>${l}</span><input type="checkbox" name="${k}" ${st['email_' + k] !== 'false' ? 'checked' : ''}></label>`).join('')}
    <button class="btn" style="margin-top:14px">Save</button></form></div>
  <h2>Recent emails</h2>
  ${!log.length ? empty('mail', 'No emails yet.') : `<div class="tbl"><table><tr><th>Time</th><th>To</th><th>Type</th><th>Subject</th><th>Status</th></tr>
  ${log.map((r) => `<tr><td class="small">${dt(r.created_at)}</td><td class="small">${e(r.to_email)}</td><td><span class="badge">${e(r.kind)}</span></td><td class="small">${e(r.subject)}</td><td>${badge(r.status)}</td></tr>`).join('')}</table></div>
  <p class="small muted">"sent" = accepted by Resend. If one failed, the reason from Resend is shown here. Welcome and alert emails are limited per hour to stop spam sign-ups.</p>`}`, () => {
    onSubmit('#f-mail', async (d, form, btn) => {
      if (btn?.value === 'test') { await q(sb.rpc('admin_test_email')); toast('Test email sent to ' + S.me.email + '. Check the list below in a few seconds.'); setTimeout(() => go('#/admin/emails'), 4000); return; }
      if (d.key.trim()) { if (!/^re_/.test(d.key.trim())) throw new Error('Resend API keys start with re_'); await q(sb.rpc('admin_set_secret', { p_key: 'resend_api_key', p_value: d.key.trim() })); }
      await q(sb.from('settings').upsert({ key: 'mail_from', value: d.mail_from.trim() }));
      await loadBase(); toast('Email settings saved.'); go('#/admin/emails');
    });
    onSubmit('#f-kinds', async (d) => {
      await q(sb.from('settings').upsert(MAIL_KINDS.map(([k]) => ({ key: 'email_' + k, value: d[k] ? 'true' : 'false' }))));
      await loadBase(); toast('Saved.'); go('#/admin/emails');
    });
  });
}
