import { sb, S, SITE, e, inr, dt, onSubmit, q, toast, go, loadBase, empty, toLocalInput, fromLocalInput, errMsg } from './core.js';

const A = (html, after) => ({ layout: 'admin', html, after });
const stat = (cls, val, label) => `<div class="stat ${cls}"><div><b>${val}</b><span>${label}</span></div></div>`;
const pkgName = (id) => S.packages.find((p) => p.id === id)?.name || '—';
const people = async () => { const rows = await q(sb.from('profiles').select('id,name,email,phone,ref_code,referred_by,package_id,status,role,created_at').order('created_at', { ascending: false }).limit(5000)); const m = new Map(rows.map((r) => [r.id, r])); return { rows, m }; };
const who = (m, id) => (id && m.get(id) ? e(m.get(id).name || m.get(id).email) : '—');
const reloadPkgs = async () => { await loadBase(); S.packages = await q(sb.from('packages').select('*').order('sort')); };
const confirmRun = (sel, msg, fn) => document.querySelectorAll(sel).forEach((b) => (b.onclick = async () => {
  if (msg && !confirm(msg)) return; b.disabled = true;
  try { await fn(b.dataset); } catch (err) { toast(errMsg(err), 'error'); b.disabled = false; }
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
  <div class="grid g3" style="margin-top:18px">${stat('s2', inr(com.reduce((a, c) => a + c.amount, 0)), 'Commissions credited')}
  ${stat('s1', `${pendW.length} · ${inr(pendW.reduce((a, w) => a + w.amount, 0))}`, 'Pending withdrawals')}${stat('s4', orders.length, 'Paid orders')}</div>
  ${S.settings.demo_mode === 'true' ? `<div class="flash error" style="margin-top:20px"><b>Demo payments are ON.</b> Anyone can activate a package without paying. Add Razorpay keys and turn demo mode off in <a href="#/admin/settings">Settings</a> before going live.</div>` : ''}
  <div class="card" style="margin-top:20px"><h3 style="margin-top:0">Packages</h3><div class="tbl"><table><tr><th>Package</th><th>Price</th><th>Commission</th><th>Members</th></tr>
  ${S.packages.map((p) => `<tr><td>${e(p.name)}${p.active ? '' : ' <span class="badge failed">hidden</span>'}</td><td>${inr(p.price)}</td><td>${inr(p.commission)}</td><td>${rows.filter((r) => r.package_id === p.id && r.status === 'active').length}</td></tr>`).join('')}</table></div></div>`);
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
  ${list.slice(0, 300).map((r) => `<tr><td><b>${e(r.name)}</b>${r.role === 'admin' ? ' <span class="badge">admin</span>' : ''}</td><td class="small">${e(r.email)}<br>${e(r.phone)}</td><td class="small">${e(r.ref_code)}</td>
  <td>${r.status === 'pending' ? '—' : e(pkgName(r.package_id))}</td><td class="small">${who(m, r.referred_by)}</td><td><span class="badge ${r.status}">${r.status}</span></td>
  <td class="small">${dt(r.created_at, false)}</td><td><a class="btn sm ghost" href="#/admin/user/${r.id}">Open</a></td></tr>`).join('')}</table></div>`}`,
  () => onSubmit('#f-us', async (d) => go(`#/admin/users?q=${encodeURIComponent(d.q)}&status=${d.status}`)));
}
export async function user({ id }) {
  const [{ m }, orders, com, wd] = await Promise.all([people(), q(sb.from('orders').select('*').eq('user_id', id).order('id', { ascending: false })),
    q(sb.from('commissions').select('*').eq('user_id', id).order('id', { ascending: false })), q(sb.from('withdrawals').select('*').eq('user_id', id).order('id', { ascending: false }))]);
  const u = m.get(id); if (!u) { go('#/admin/users'); return null; }
  const full = await q(sb.from('profiles').select('*').eq('id', id).single());
  const team = [...m.values()].filter((r) => r.referred_by === id);
  const earned = com.reduce((a, c) => a + c.amount, 0);
  return A(`<a class="small" href="#/admin/users">← Users</a><h1>${e(u.name)} <span class="badge ${u.status}">${u.status}</span></h1>
  <div class="grid g4" style="margin-bottom:18px">${stat('s4', inr(earned), 'Earned')}${stat('s1', inr(wd.filter((w) => w.status === 'paid').reduce((a, w) => a + w.amount, 0)), 'Paid out')}
  ${stat('s2', team.length, 'Direct referrals')}${stat('s3', u.status === 'pending' ? '—' : e(pkgName(u.package_id)), 'Package')}</div>
  <div class="grid g2"><div class="card"><h3 style="margin-top:0">Details</h3><div class="small" style="display:grid;gap:6px">
    <div>Email: <b>${e(u.email)}</b></div><div>Phone: <b>${e(u.phone)}</b></div><div>ID: <b>${e(u.ref_code)}</b></div><div>Referred by: <b>${who(m, u.referred_by)}</b></div>
    <div>Joined: ${dt(u.created_at)}</div><div>UPI: ${e(full.upi_id) || '—'}</div><div>Bank: ${e(full.bank_name)} ${e(full.account_no)} ${e(full.ifsc)}</div></div>
    <div class="row" style="margin-top:16px">${u.status === 'blocked' ? '<button class="btn sm" data-st="active">Unblock</button>' : '<button class="btn sm red" data-st="blocked">Block</button>'}
    <button class="btn sm ghost" id="rs">Send password reset email</button></div></div>
  <form class="card" id="f-act"><h3 style="margin-top:0">Activate / change package manually</h3><p class="small muted">Use this for cash or bank-transfer payments. It creates a paid order.</p>
    <label>Package</label><select name="pkg">${S.packages.map((p) => `<option value="${p.id}">${e(p.name)} — ${inr(p.price)}</option>`).join('')}</select>
    <label>Amount received (₹)</label><input name="amount" type="number" min="0" value="0">
    <label style="display:flex;gap:8px;align-items:center;margin-top:12px"><input type="checkbox" name="credit" style="width:auto"> Credit commission to the referrer</label>
    <button class="btn" style="margin-top:14px">Activate</button></form></div>
  <h2>Orders</h2>${!orders.length ? empty('credit-card', 'No orders.') : `<div class="tbl"><table><tr><th>#</th><th>Date</th><th>Package</th><th>Type</th><th>Amount</th><th>Status</th></tr>
  ${orders.map((o) => `<tr><td>${o.id}</td><td class="small">${dt(o.created_at)}</td><td>${e(pkgName(o.package_id))}</td><td>${o.type}</td><td>${inr(o.amount)}</td><td><span class="badge ${o.status === 'paid' ? 'active' : o.status}">${o.status}</span></td></tr>`).join('')}</table></div>`}
  <h2>Direct team</h2>${!team.length ? empty('users', 'No referrals.') : `<div class="tbl"><table><tr><th>Name</th><th>Email</th><th>Status</th><th>Joined</th></tr>
  ${team.map((t) => `<tr><td><a href="#/admin/user/${t.id}">${e(t.name)}</a></td><td class="small">${e(t.email)}</td><td><span class="badge ${t.status}">${t.status}</span></td><td class="small">${dt(t.created_at, false)}</td></tr>`).join('')}</table></div>`}`, () => {
    confirmRun('[data-st]', null, async (d) => { await q(sb.from('profiles').update({ status: d.st }).eq('id', id)); toast('Saved.'); go('#/admin/user/' + id); });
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
  return A(`<h1>Commissions</h1><p class="muted">Total credited: <b>${inr(rows.reduce((a, c) => a + c.amount, 0))}</b></p>
  ${!rows.length ? empty('percent', 'No commissions yet.') : `<div class="tbl"><table><tr><th>Date</th><th>Earner</th><th>Buyer</th><th>Order</th><th class="right">Amount</th></tr>
  ${rows.map((c) => `<tr><td class="small">${dt(c.created_at)}</td><td><a href="#/admin/user/${c.user_id}">${who(m, c.user_id)}</a></td><td>${who(m, c.buyer_id)}</td><td>#${c.order_id}</td><td class="right"><b>${inr(c.amount)}</b></td></tr>`).join('')}</table></div>`}`);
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
  const row = (p) => `<form class="card f-pk" data-id="${p?.id || ''}" style="display:grid;grid-template-columns:2fr 2fr 1fr 1fr 70px auto auto;gap:10px;align-items:end">
    <div><label>Name</label><input name="name" required value="${e(p?.name)}"></div><div><label>Tagline</label><input name="tagline" value="${e(p?.tagline)}"></div>
    <div><label>Price ₹</label><input name="price" type="number" min="1" required value="${p?.price ?? ''}"></div><div><label>Commission ₹</label><input name="commission" type="number" min="0" required value="${p?.commission ?? ''}"></div>
    <div><label>Order</label><input name="sort" type="number" value="${p?.sort ?? S.packages.length + 1}"></div>
    <label style="display:flex;gap:6px;align-items:center"><input type="checkbox" name="active" style="width:auto" ${!p || p.active ? 'checked' : ''}>Visible</label>
    <button class="btn sm">${p ? 'Save' : 'Add'}</button></form>`;
  return A(`<h1>Packages</h1><p class="muted">Commission is the fixed amount the direct referrer earns on each sale of this package. Upgrades pay the difference.</p>
  <div style="display:grid;gap:12px">${S.packages.map(row).join('')}</div><h3>Add package</h3>${row(null)}`,
  () => onSubmit('.f-pk', async (d, form) => {
    const v = { name: d.name.trim(), tagline: d.tagline.trim(), price: Number(d.price), commission: Number(d.commission), sort: Number(d.sort) || 0, active: !!d.active };
    if (v.commission >= v.price) throw new Error('Commission must be less than the price.');
    await q(form.dataset.id ? sb.from('packages').update(v).eq('id', form.dataset.id) : sb.from('packages').insert(v));
    toast('Saved.'); go('#/admin/packages');
  }));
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
      ${sec === 'target' ? `${dtf('starts_at', 'Starts')}${dtf('ends_at', 'Ends')}<div><label>Sales target</label><input type="number" min="1" name="target" value="${it?.target ?? 5}"></div>${fld('reward', 'Reward')}` : ''}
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
  <form class="card" id="f-hero"><h3 style="margin-top:0">Home page teacher photo</h3>
    ${st.hero_image ? `<img src="${e(st.hero_image)}" alt="" style="width:120px;height:120px;border-radius:50%;object-fit:cover;display:block;margin-bottom:10px;border:4px solid #ede9fe">` : '<p class="small muted">No photo yet — the home page shows an icon.</p>'}
    <label>Upload photo (JPG / PNG / WebP, square looks best, max 3 MB)</label><input name="file" type="file" accept="image/jpeg,image/png,image/webp">
    <label>Teacher name</label><input name="teacher_name" value="${e(st.teacher_name)}" placeholder="e.g. Rahul Sharma">
    <label>Title</label><input name="teacher_role" value="${e(st.teacher_role || 'Lead Mentor')}">
    <div class="row" style="margin-top:14px"><button class="btn" name="a" value="save">Save</button>${st.hero_image ? '<button class="btn red" name="a" value="remove">Remove photo</button>' : ''}</div></form>
  <form class="card" id="f-mail"><h3 style="margin-top:0">Payout emails ${pay.has_resend ? '<span class="badge active">on</span>' : '<span class="badge failed">off</span>'}</h3>
    <p class="small muted">When you mark a withdrawal paid or rejected, the member gets an email instantly. Uses Resend (free 3,000 emails/month): create an account at resend.com, verify your domain, and paste the API key here. The key is stored privately.</p>
    <label>Resend API key</label><input name="key" type="password" autocomplete="off" placeholder="${pay.has_resend ? 'Saved — leave blank to keep' : 're_…'}">
    <label>From address</label><input name="mail_from" value="${e(st.mail_from)}" placeholder="Affinexa <payouts@affinexa.courses>">
    <button class="btn" style="margin-top:14px">Save</button></form>
  <div class="card"><h3 style="margin-top:0">Payment mode</h3>
    <p>Currently: ${st.demo_mode === 'true' ? '<span class="badge pending">DEMO — no real money</span>' : '<span class="badge active">LIVE — Razorpay</span>'}</p>
    <p class="small muted">Demo mode lets anyone activate a package with a test button. Turn it off before you launch.</p>
    <button class="btn ${st.demo_mode === 'true' ? 'green' : 'red'}" id="dm">${st.demo_mode === 'true' ? 'Switch to LIVE payments' : 'Switch back to DEMO'}</button></div></div></div>`, () => {
    onSubmit('#f-st', async (d) => {
      if (d.min_withdrawal && !(Number(d.min_withdrawal) >= 0)) throw new Error('Minimum withdrawal must be a number.');
      await q(sb.from('settings').upsert(Object.entries(d).map(([key, value]) => ({ key, value: value.trim() }))));
      await loadBase(); toast('Settings saved.');
    });
    onSubmit('#f-rz', async (d) => {
      if (d.kid.trim() && !/^rzp_(test|live)_/.test(d.kid.trim())) throw new Error('Key ID should start with rzp_test_ or rzp_live_');
      await q(sb.rpc('admin_set_secret', { p_key: 'razorpay_key_id', p_value: d.kid.trim() }));
      if (d.ksec.trim()) await q(sb.rpc('admin_set_secret', { p_key: 'razorpay_key_secret', p_value: d.ksec.trim() }));
      toast('Razorpay keys saved.'); go('#/admin/settings');
    });
    onSubmit('#f-hero', async (d, form, btn) => {
      let url = st.hero_image || '';
      if (btn?.value === 'remove') url = '';
      const file = form.file.files[0];
      if (file && btn?.value !== 'remove') {
        if (file.size > 3 * 1024 * 1024) throw new Error('Photo is larger than 3 MB.');
        const path = 'teacher-' + Date.now() + '.' + (file.name.split('.').pop() || 'jpg').toLowerCase();
        await q(sb.storage.from('site').upload(path, file, { contentType: file.type, upsert: true }));
        url = sb.storage.from('site').getPublicUrl(path).data.publicUrl;
      }
      await q(sb.from('settings').upsert([{ key: 'hero_image', value: url }, { key: 'teacher_name', value: d.teacher_name.trim() }, { key: 'teacher_role', value: d.teacher_role.trim() }]));
      await loadBase(); toast('Home page photo saved.'); go('#/admin/settings');
    });
    onSubmit('#f-mail', async (d) => {
      if (d.key.trim()) { if (!/^re_/.test(d.key.trim())) throw new Error('Resend API keys start with re_'); await q(sb.rpc('admin_set_secret', { p_key: 'resend_api_key', p_value: d.key.trim() })); }
      await q(sb.from('settings').upsert({ key: 'mail_from', value: d.mail_from.trim() }));
      await loadBase(); toast('Email settings saved.'); go('#/admin/settings');
    });
    document.getElementById('dm').onclick = async () => {
      const toLive = st.demo_mode === 'true';
      if (toLive && !(pay.key_id && pay.has_secret)) return toast('Save your Razorpay Key ID and secret first.', 'error');
      if (!confirm(toLive ? 'Turn on LIVE payments? Demo activation will stop working.' : 'Switch back to DEMO? Anyone could activate packages without paying.')) return;
      try { await q(sb.from('settings').upsert({ key: 'demo_mode', value: toLive ? 'false' : 'true' })); await loadBase(); toast('Payment mode updated.'); go('#/admin/settings'); } catch (err) { toast(errMsg(err), 'error'); }
    };
  });
}
