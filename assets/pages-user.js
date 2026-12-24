import { sb, S, SITE, e, inr, dt, banner, bclass, picon, activePackages, onSubmit, q, toast, go, loadMe, loadScript, empty, ytId, toEmbed, errMsg, seen, avatar, uploadImage, theme, lang } from './core.js?v=9';
const lvl = (l) => `<span class="badge lv-${l === 'passive' ? 'passive' : 'active'}">${l === 'passive' ? 'Passive' : 'Active'}</span>`;

const U = (html, after) => ({ layout: 'user', html, after });
const wallet = async () => { const w = await q(sb.rpc('wallet')); return { ...w, available: w.earned - w.withdrawn - w.pending }; };
const stat = (cls, val, label, link) => `<div class="stat ${cls}"><div><b>${val}</b><span>${label}</span></div>${link ? `<a class="lnk" href="${link}">View details <span>›</span></a>` : ''}</div>`;
// Nobody earns more than the commission of their own package (same rule as the database).
const myCut = (p, k) => (S.me.role === 'admin' ? p[k] || 0 : Math.min(p[k] || 0, S.myPkg?.[k] || 0));
const refLink = (pkg) => `${SITE}#/checkout?${pkg ? 'pkg=' + pkg + '&' : ''}ref=${S.me.ref_code}`;

// ---------------- Dashboard ----------------
export async function dashboard(_, query) {
  const days = query.get('days') === '30' ? 30 : 7;
  const [com, w, team, tg, of] = await Promise.all([q(sb.rpc('my_commissions')), wallet(), q(sb.rpc('my_referrals')), contentOf('target').catch(() => []), contentOf('offer').catch(() => [])]);
  const liveO = of.filter((o) => o.image_url && (!o.ends_at || new Date(o.ends_at) >= new Date()));
  const liveT = tg.find((t) => t.image_url && (!t.starts_at || new Date(t.starts_at) <= new Date()) && (!t.ends_at || new Date(t.ends_at) >= new Date()));
  const since = (d) => { const t = new Date(); t.setHours(0, 0, 0, 0); return t.getTime() - (d - 1) * 864e5; };
  const sum = (d) => com.filter((c) => new Date(c.created_at).getTime() >= since(d)).reduce((a, c) => a + c.amount, 0);
  const chart = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(Date.now() - i * 864e5); const key = d.toDateString();
    chart.push({ l: d.toLocaleDateString(lang() + '-IN', { numberingSystem: 'latn', day: 'numeric', month: 'short' }), s: com.filter((c) => new Date(c.created_at).toDateString() === key).reduce((a, c) => a + c.amount, 0) });
  }
  const me = S.me;
  return U(`<div class="profile-card"><span class="ribbon">${e(S.myPkg?.name)} Package</span><a href="#/user/profile" title="Change photo">${avatar(me, 'pav')}</a>
    <div><h2>${e(me.name)}</h2><div class="id">ID: ${e(me.ref_code)} <input type="hidden" id="myid" value="${e(me.ref_code)}"><button class="copy-mini" data-copy="myid" title="Copy"><i data-lucide="copy"></i></button></div></div></div>
  ${liveO.map((o) => `<a href="#/user/offers" class="offer-strip" title="${e(o.title)}"><img src="${e(o.image_url)}" alt="${e(o.title)}"></a>`).join('')}
  ${liveT ? `<a href="#/user/earning-target" class="card" style="display:block;padding:0;overflow:hidden;margin-bottom:20px" title="${e(liveT.title)}"><img src="${e(liveT.image_url)}" alt="${e(liveT.title)}" style="display:block;width:100%;aspect-ratio:16/5;object-fit:cover"></a>` : ''}
  <div class="grid g4">${stat('s1', inr(sum(1)) + ' /-', "Today's revenue", '#/user/earnings')}${stat('s2', inr(sum(7)) + ' /-', '7 days revenue', '#/user/earnings')}
    ${stat('s3', inr(sum(30)) + ' /-', '30 days revenue', '#/user/earnings')}${stat('s4', inr(w.earned) + ' /-', 'All time revenue', '#/user/earnings')}</div>
  <div class="grid" style="grid-template-columns:minmax(0,2fr) minmax(260px,1fr);margin-top:22px">
    <div class="card"><div class="row between"><div><h3 style="margin:0">Revenue Chart</h3><span class="small muted">Showing your earnings over time</span></div>
      <div class="tabs" style="margin:0"><a class="${days === 7 ? 'on' : ''}" href="#/user/dashboard?days=7">Last 7 Days</a><a class="${days === 30 ? 'on' : ''}" href="#/user/dashboard?days=30">Last 30 Days</a></div></div>
      <div style="height:260px;margin-top:16px"><canvas id="ch"></canvas></div></div>
    <div class="card"><h3 style="margin:0 0 4px">Wallet</h3><span class="small muted">Available to withdraw</span>
      <div style="font-size:34px;font-weight:800;margin:10px 0" class="acc">${inr(w.available)}</div>
      <div class="small" style="display:grid;gap:8px;margin-bottom:18px"><div class="row between"><span class="muted">Pending withdrawal</span><b>${inr(w.pending)}</b></div>
        <div class="row between"><span class="muted">Paid out</span><b>${inr(w.withdrawn)}</b></div><div class="row between"><span class="muted">Direct team</span><b>${team.filter((t) => t.status === 'active').length}</b></div>
        <div class="row between"><span class="muted">Active commission</span><b>${inr(com.filter((c) => c.level !== 'passive').reduce((a, c) => a + c.amount, 0))}</b></div>
        <div class="row between"><span class="muted">Passive commission</span><b>${inr(com.filter((c) => c.level === 'passive').reduce((a, c) => a + c.amount, 0))}</b></div></div>
      <div class="row"><a class="btn sm" href="#/user/withdrawals"><i data-lucide="wallet"></i>Withdraw</a><a class="btn sm ghost" href="#/user/affiliate-links"><i data-lucide="link"></i>Get links</a></div></div></div>
  <div class="card" style="margin-top:22px"><h3 style="margin-top:0">Recent commissions</h3>
    ${!com.length ? '<p class="muted" style="margin:0">No sales yet. Share your <a href="#/user/affiliate-links">affiliate links</a> to start earning.</p>'
      : `<div class="tbl"><table><tr><th>Date</th><th>Buyer</th><th>Package</th><th>Kind</th><th class="right">Commission</th></tr>${com.slice(0, 5).map((r) => `<tr><td>${dt(r.created_at, false)}</td><td>${e(r.buyer)}</td><td>${e(r.pkg)}</td><td>${lvl(r.level)}</td><td class="right acc"><b>${inr(r.amount)}</b></td></tr>`).join('')}</table></div>`}</div>`,
  async () => {
    await loadScript('https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js', 'sha384-9nhczxUqK87bcKHh20fSQcTGD4qq5GhayNYSYWqwBkINBhOfQLg/P5HG5lF1urn4');
    const ctx = document.getElementById('ch'); if (!ctx) return;
    const g = ctx.getContext('2d').createLinearGradient(0, 0, 0, 260); g.addColorStop(0, 'rgba(109,40,217,.28)'); g.addColorStop(1, 'rgba(109,40,217,0)');
    new window.Chart(ctx, { type: 'line', data: { labels: chart.map((x) => x.l), datasets: [{ data: chart.map((x) => x.s), borderColor: '#6d28d9', backgroundColor: g, fill: true, tension: 0.35, pointBackgroundColor: '#6d28d9' }] },
      options: { maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { grid: { color: theme() === 'dark' ? '#2b2740' : '#f1f0f7' }, ticks: { color: '#7a7790' } }, y: { beginAtZero: true, grid: { color: theme() === 'dark' ? '#2b2740' : '#f1f0f7' }, ticks: { color: '#7a7790', callback: (v) => '₹' + v } } } } });
  });
}

// ---------------- Affiliate links ----------------
export function links() {
  const me = S.me;
  const shareRow = (url, label) => {
    const txt = `${S.settings.site_name || 'Affinexa'} — ${label}. Join using my link: ${url}`;
    const t = encodeURIComponent(txt), u = encodeURIComponent(url);
    return `<div class="share">
      <a class="wa" target="_blank" rel="noopener" href="https://wa.me/?text=${t}"><i data-lucide="message-circle"></i>WhatsApp</a>
      <a class="tg" target="_blank" rel="noopener" href="https://t.me/share/url?url=${u}&text=${encodeURIComponent(label)}"><i data-lucide="send"></i>Telegram</a>
      <a class="fb" target="_blank" rel="noopener" href="https://www.facebook.com/sharer/sharer.php?u=${u}"><i data-lucide="facebook"></i>Facebook</a>
      <a class="xx" target="_blank" rel="noopener" href="https://twitter.com/intent/tweet?text=${t}"><i data-lucide="twitter"></i>X</a>
      <a href="mailto:?subject=${encodeURIComponent(label)}&body=${t}"><i data-lucide="mail"></i>Email</a>
      <a href="sms:?&body=${t}"><i data-lucide="message-square"></i>SMS</a>
      <button type="button" data-share="${e(url)}" data-title="${e(label)}"><i data-lucide="share-2"></i>More apps</button></div>`;
  };
  return U(`<h1>Affiliate Link</h1><p class="muted">Share your code or links and earn commission on every successful referral.</p>
  <div class="code-box"><div><span class="small" style="letter-spacing:.14em;font-weight:600">YOUR REFERRAL CODE</span><div class="code">${e(me.ref_code)}</div></div>
    <div class="row"><input type="hidden" id="code" value="${e(me.ref_code)}"><button class="btn sm" data-copy="code"><i data-lucide="copy"></i>Copy Code</button>
    <button class="btn sm" type="button" data-share="${e(refLink())}" data-title="Join ${e(S.settings.site_name)}"><i data-lucide="share-2"></i>Share</button></div></div>
  <h3 style="margin:28px 0 12px">Common Link</h3>
  <div class="link-card"><div class="l"><div class="sw" style="background:var(--grad);display:grid;place-items:center;color:#fff"><i data-lucide="globe"></i></div><div><b>Universal Referral Link</b><div class="small muted">Works for any package the customer chooses</div></div></div>
    <div class="copy"><input id="uni" readonly value="${e(refLink())}"><button class="btn sm" data-copy="uni"><i data-lucide="copy"></i>Copy Link</button></div>
    ${shareRow(refLink(), 'Learn practical skills online')}</div>
  <h3 style="margin:28px 0 12px">Package Links <span class="badge">${activePackages().length}</span></h3>
  <div style="display:grid;gap:12px">${activePackages().map((p) => `<div class="link-card"><div class="l"><div class="sw banner ${bclass(p)}" style="aspect-ratio:1;padding:0;display:grid;place-items:center"><i data-lucide="${picon(p)}" style="position:relative;z-index:1"></i></div>
    <div><b>${e(p.name)} Package</b><div class="small muted"><span>You earn: active</span> <b class="acc">${inr(myCut(p, 'commission'))}</b>${p.passive_commission ? ` · <span>passive</span> <b class="acc">${inr(myCut(p, 'passive_commission'))}</b>` : ''}</div>
      ${myCut(p, 'commission') < p.commission ? `<a class="small" href="#/user/upgrade"><span>Upgrade to earn</span> ${inr(p.commission)}</a>` : ''}</div></div>
    <div class="copy"><input id="l${p.id}" readonly value="${e(refLink(p.id))}"><button class="btn sm" data-copy="l${p.id}"><i data-lucide="copy"></i>Copy Link</button></div>
    ${shareRow(refLink(p.id), `${p.name} Package — ${inr(p.price)}`)}</div>`).join('')}</div>
  <div class="card" style="margin-top:20px"><h3 style="margin-top:0">How you earn</h3>
    <p class="small" style="margin:0 0 6px"><span class="badge lv-active">Active</span> When someone buys through <b>your</b> link, you get the active commission.</p>
    <p class="small" style="margin:0"><span class="badge lv-passive">Passive</span> When a member <b>you referred</b> sells a package with their link, you also get the passive commission.</p>
    <p class="small" style="margin:6px 0 0">You can earn up to the commission of your own package. If you sell a higher package, you get the commission of the package you own. Upgrade to earn more.</p></div>`, () => {
    document.querySelectorAll('[data-share]').forEach((b) => (b.onclick = async () => {
      const url = b.dataset.share, title = b.dataset.title;
      if (navigator.share) { try { await navigator.share({ title, text: title, url }); } catch { /* closed */ } return; }
      await navigator.clipboard.writeText(url); toast('Link copied — paste it in any app (Instagram, etc.).');
    }));
  });
}

// ---------------- Courses ----------------
async function myCourses() {
  const all = await q(sb.from('courses').select('*').order('id'));
  const mySort = S.myPkg?.sort ?? -1;
  return all.map((c) => ({ ...c, p: S.packages.find((p) => p.id === c.package_id) })).filter((c) => c.p && c.p.sort <= mySort).sort((a, b) => a.p.sort - b.p.sort || a.id - b.id);
}
export async function courses() {
  const list = await myCourses();
  const counts = await q(sb.from('lessons').select('course_id'));
  return U(`<h1>My Courses</h1><p class="muted">Everything unlocked in your <b>${e(S.myPkg?.name)}</b> package.</p>
  <div class="grid g3">${list.map((c) => `<a class="course-card" href="#/user/course/${c.id}"><div class="banner ${bclass(c.p)}"><span class="tag">${e(c.p.name.toUpperCase())}</span><div class="bname">${e(c.title)}</div></div>
    <div class="cb"><p class="muted small" style="margin:0 0 10px">${e(c.description)}</p><span class="small acc"><i data-lucide="play-circle" style="width:14px;height:14px;vertical-align:-2px"></i> ${counts.filter((x) => x.course_id === c.id).length} lessons · Start learning →</span></div></a>`).join('')}</div>
  <div class="card row between" style="margin-top:22px"><div><b>Want more courses?</b><div class="small muted">Upgrade your package and pay only the difference.</div></div><a class="btn sm" href="#/user/upgrade"><i data-lucide="rocket"></i>Upgrade</a></div>`);
}
export async function course({ id }, query) {
  const c = (await myCourses()).find((x) => String(x.id) === id);
  if (!c) { go('#/user/upgrade'); return null; }
  const lessons = await q(sb.from('lessons').select('*').eq('course_id', c.id).order('sort').order('id'));
  const cur = lessons.find((l) => String(l.id) === query.get('l')) || lessons[0];
  const emb = cur && toEmbed(cur.video_url);
  return U(`<a href="#/user/courses" class="small">← All courses</a><h1>${e(c.title)}</h1>
  <div class="grid" style="grid-template-columns:minmax(0,2.2fr) minmax(240px,1fr);align-items:start"><div>
    ${!cur ? empty('clapperboard', 'Lessons coming soon.') : emb ? `<div class="video"><iframe src="${e(emb)}" allowfullscreen allow="encrypted-media; picture-in-picture"></iframe></div>` : empty('clapperboard', 'Video coming soon.')}
    ${cur ? `<h3>${e(cur.title)}</h3>` : ''}<p class="muted">${e(c.description)}</p></div>
    <div class="card lesson-list"><b>Lessons</b>${lessons.map((l, i) => `<a class="${cur && l.id === cur.id ? 'on' : ''}" href="#/user/course/${c.id}?l=${l.id}">${i + 1}. ${e(l.title)}</a>`).join('')}</div></div>`);
}

// ---------------- Upgrade ----------------
export async function upgrade() {
  const cur = S.myPkg;
  const allCourses = await q(sb.from('courses').select('id,title,package_id'));
  const higher = activePackages().filter((p) => p.sort > cur.sort);
  return U(`<h1>Upgrade</h1><p class="muted">You are on <b>${e(cur.name)}</b>. Pay only the difference to move up.</p>
  ${!higher.length ? '<div class="card">You already have the top package. 🎉</div>' : ''}
  <div class="pkgs">${higher.map((p) => `<div class="pkg">${banner(p)}<div class="body"><h3>${e(cur.name)} Package To ${e(p.name)} Package</h3><div class="inc">NEW COURSES</div>
    <ul>${allCourses.filter((c) => c.package_id === p.id).map((c) => `<li>${e(c.title)}</li>`).join('')}</ul>
    <div class="foot"><div><div class="price">${inr(p.price - cur.price)}</div><s class="small muted">${inr(p.price)}</s></div>
    <button class="btn sm" data-up="${p.id}">UPGRADE <i data-lucide="arrow-right"></i></button></div></div></div>`).join('')}</div>`, () => {
    document.querySelectorAll('[data-up]').forEach((b) => (b.onclick = async () => {
      b.disabled = true;
      try { const id = await q(sb.rpc('create_order', { p_package: Number(b.dataset.up) })); go('#/pay/' + id); } catch (err) { toast(errMsg(err), 'error'); b.disabled = false; }
    }));
  });
}

// ---------------- Team / referrals / leaderboard ----------------
const waLink = (ph) => (ph ? `<a class="btn sm green" target="_blank" rel="noopener" href="https://wa.me/91${e(String(ph).replace(/\D/g, '').slice(-10))}"><i data-lucide="message-circle"></i>WhatsApp</a>` : '');
const callLink = (ph) => (ph ? `<a class="btn sm ghost" href="tel:+91${e(String(ph).replace(/\D/g, '').slice(-10))}"><i data-lucide="phone"></i>Call</a>` : '');
const isOnline = (ts) => ts && Date.now() - new Date(ts).getTime() < 5 * 60e3;
export async function team(_, query) {
  const qs = (query.get('q') || '').toLowerCase(), f = ['active', 'pending', 'online'].includes(query.get('f')) ? query.get('f') : 'all';
  const all = await q(sb.rpc('my_referrals'));
  const rows = all.filter((r) => (f === 'all' || (f === 'online' ? isOnline(r.last_seen) : r.status === f))
    && (!qs || [r.name, r.email, r.phone, r.ref_code].join(' ').toLowerCase().includes(qs)));
  const tab = (k, l, n) => `<a class="${f === k ? 'on' : ''}" href="#/user/my-team?f=${k}${qs ? '&q=' + encodeURIComponent(qs) : ''}">${l} (${n})</a>`;
  return U(`<h1>My Team <span class="badge">${all.length}</span></h1><p class="muted">Everyone who joined using your referral link or code.</p>
  <div class="grid g4" style="margin-bottom:18px">${stat('s2', all.length, 'Total members')}${stat('s4', all.filter((r) => r.status === 'active').length, 'Active (paid)')}
    ${stat('s3', all.filter((r) => r.status === 'pending').length, 'Not paid yet')}${stat('s1', all.filter((r) => isOnline(r.last_seen)).length, 'Online now')}</div>
  <div class="row between" style="flex-wrap:wrap;gap:10px;margin-bottom:14px"><div class="tabs" style="margin:0">${tab('all', 'All', all.length)}${tab('active', 'Active', all.filter((r) => r.status === 'active').length)}
    ${tab('pending', 'Not paid', all.filter((r) => r.status === 'pending').length)}${tab('online', 'Online', all.filter((r) => isOnline(r.last_seen)).length)}</div>
  <form class="row" id="f-s"><input name="q" value="${e(qs)}" placeholder="Search name, ID, phone or email" style="max-width:280px"><button class="btn sm">Search</button></form></div>
  ${!rows.length ? empty('users', all.length ? 'No members match this filter.' : 'Nobody yet. Share your <a href="#/user/affiliate-links">affiliate links</a>!') : `<div class="tbl"><table>
  <tr><th>Member</th><th>Contact</th><th>Package</th><th>Joined</th><th>Activated</th><th>Status</th><th>Online</th><th class="right">You earned</th><th></th></tr>
  ${rows.map((t) => `<tr><td><div class="row" style="gap:10px;flex-wrap:nowrap">${avatar(t, 'mini-av')}<div><b>${e(t.name || '—')}</b><div class="small muted">ID: ${e(t.ref_code)}</div></div></div></td>
    <td class="small">${e(t.phone || '—')}<br>${e(t.email)}</td><td>${t.status === 'pending' ? '<span class="muted">—</span>' : e(t.pkg)}</td>
    <td class="small">${dt(t.created_at, false)}</td><td class="small">${t.activated_at ? dt(t.activated_at, false) : '—'}</td>
    <td><span class="badge ${t.status}">${t.status === 'pending' ? 'Not paid' : t.status}</span></td><td>${seen(t.last_seen)}</td>
    <td class="right acc"><b>${inr(t.earned)}</b></td><td><div class="tm-actions">${waLink(t.phone)}${callLink(t.phone)}</div></td></tr>`).join('')}</table></div>`}`,
  () => onSubmit('#f-s', async (d) => go(`#/user/my-team?f=${f}&q=` + encodeURIComponent(d.q))));
}
export async function referrals() {
  const rows = await q(sb.rpc('my_referrals'));
  const n = (s) => rows.filter((r) => r.status === s).length;
  return U(`<h1>My Referrals</h1><p class="muted">Everyone who signed up with your code — including those who haven't paid yet.</p>
  <div class="grid g3" style="margin-bottom:20px">${stat('s2', rows.length, 'Total referrals')}${stat('s4', n('active'), 'Active (paid)')}${stat('s3', n('pending'), 'Pending payment')}</div>
  ${!rows.length ? empty('users', 'No referrals yet. Share your <a href="#/user/affiliate-links">affiliate link</a>.') : `<div class="tbl"><table><tr><th>Name</th><th>Email</th><th>Package</th><th>Joined</th><th>Status</th><th class="right">You earned</th></tr>
  ${rows.map((r) => `<tr><td><b>${e(r.name)}</b></td><td class="small">${e(r.email)}</td><td>${r.status === 'pending' ? '—' : e(r.pkg)}</td><td class="small">${dt(r.created_at, false)}</td>
  <td><span class="badge ${r.status}">${r.status === 'pending' ? 'Not paid' : r.status}</span></td><td class="right acc"><b>${inr(r.earned)}</b></td></tr>`).join('')}</table></div>`}`);
}
const tick = (t) => (t.verified ? '<svg class="tick" viewBox="0 0 24 24" role="img" aria-label="Verified"><path fill="#2f9bf0" d="M12 1.6l2.6 2 3.3-.3 1.1 3.1 2.9 1.6-.6 3.2 1.4 3-2.4 2.3-.3 3.3-3.3.6L14.5 23 12 21.4 9.5 23l-2.200-2.600-3.300-.6-.3-3.300-2.400-2.300 1.400-3-.6-3.200L5 6.400l1.100-3.100 3.300.3z"/><path fill="none" stroke="#fff" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round" d="M8 12.300l2.800 2.800L16.200 9.500"/></svg>' : '');
const board = (title, top) => {
  const pod = (i) => {
    const t = top[i]; if (!t) return '<div class="pod"></div>';
    return `<div class="pod p${i + 1}">${i === 0 ? '<div class="crown" aria-hidden="true">👑</div>' : ''}<div class="ring">${avatar(t, 'lb-av')}<span class="pos">${['1st', '2nd', '3rd'][i]}</span></div>
      <div class="who2"><span class="nm" title="${e(t.name)}" translate="no">${e((t.name || '—').trim().split(/\s+/)[0])}</span>${tick(t)}</div><b class="amt">${inr(t.total)}</b>${t.me ? '<span class="you">You</span>' : ''}</div>`;
  };
  return `<section class="lb"><h2><i data-lucide="trophy"></i><span>${title}</span></h2>
    ${!top.length ? '<p class="muted center lb-none">No sales in this period yet.</p>' : `<div class="podium">${pod(1)}${pod(0)}${pod(2)}</div>
    ${top.length > 3 ? `<ol class="lb-list" start="4">${top.slice(3).map((t, i) => `<li class="${t.me ? 'me' : ''}"><span class="n">${i + 4}</span>${avatar(t, 'lb-av sm')}<span class="nm" translate="no">${e(t.name)}</span>${tick(t)}${t.me ? '<span class="you">You</span>' : ''}<b class="amt">${inr(t.total)}</b></li>`).join('')}</ol>` : ''}`}</section>`;
};
export async function leaderboard() {
  const [d1, d7, d30, all] = await Promise.all([1, 7, 30, 36500].map((d) => q(sb.rpc('leaderboard', { p_days: d }))));
  return U(`<h1>Leaderboard</h1><div class="lb-wrap">${board("Today's leaderboard", d1)}${board('Last 7 days leaderboard', d7)}${board('Last 30 days leaderboard', d30)}${board('All time leaderboard', all)}</div>`);
}

// ---------------- Money ----------------
export async function earnings() {
  const [rows, w] = await Promise.all([q(sb.rpc('my_commissions')), wallet()]);
  const sumL = (l) => rows.filter((r) => (l === 'passive') === (r.level === 'passive')).reduce((a, r) => a + r.amount, 0);
  return U(`<h1>Earnings</h1><div class="grid g4" style="margin-bottom:20px">${stat('s4', inr(w.earned), 'Total earned')}${stat('s3', inr(sumL('active')), 'Active commission')}${stat('s1', inr(sumL('passive')), 'Passive commission')}${stat('s2', inr(w.available), 'Available')}</div>
  ${!rows.length ? empty('bar-chart-3', 'No commissions yet.') : `<div class="tbl"><table><tr><th>Date</th><th>Buyer</th><th>Package</th><th>Order</th><th>Kind</th><th class="right">Commission</th></tr>
  ${rows.map((r) => `<tr><td>${dt(r.created_at)}</td><td>${e(r.buyer)}</td><td>${e(r.pkg)}</td><td>${e(r.type)}</td><td>${lvl(r.level)}</td><td class="right">${inr(r.amount)}</td></tr>`).join('')}</table></div>`}`);
}
export async function withdrawals() {
  const [rows, w] = await Promise.all([q(sb.from('withdrawals').select('*').order('id', { ascending: false })), wallet()]);
  const me = S.me, min = S.settings.min_withdrawal || 0;
  return U(`<h1>Withdraw</h1><div class="grid g2"><div class="card"><p class="muted" style="margin:0">Available balance</p><div style="font-size:32px;font-weight:800" class="acc">${inr(w.available)}</div>
    <form class="row" id="f-wd" style="margin-top:12px"><input name="amount" type="number" min="${e(min)}" max="${w.available}" placeholder="Amount" required style="max-width:180px"><button class="btn">Request</button></form>
    <p class="small muted">Minimum ${inr(min)}. Paid to: ${me.upi_id ? 'UPI ' + e(me.upi_id) : me.account_no ? 'Bank A/C ' + e(me.account_no) : 'not set'} · <a href="#/user/profile">change</a></p></div></div>
  <h2>Recent requests</h2>${!rows.length ? empty('banknote', 'No requests yet.') : payoutTable(rows.slice(0, 10))}`,
  () => onSubmit('#f-wd', async (d) => { await q(sb.rpc('request_withdrawal', { p_amount: Math.floor(Number(d.amount)) })); toast('Withdrawal request sent.'); go('#/user/withdrawals'); }));
}
const payoutTable = (rows) => `<div class="tbl"><table><tr><th>Requested</th><th>Amount</th><th>Paid to</th><th>Status</th><th>Processed</th><th>Note / UTR</th></tr>
  ${rows.map((r) => `<tr><td class="small">${dt(r.created_at)}</td><td><b>${inr(r.amount)}</b></td><td class="small">${e(r.method)}</td><td><span class="badge ${r.status}">${r.status}</span></td><td class="small">${r.processed_at ? dt(r.processed_at) : '—'}</td><td class="small">${e(r.note)}</td></tr>`).join('')}</table></div>`;
export async function payouts() {
  const [rows, w] = await Promise.all([q(sb.from('withdrawals').select('*').order('id', { ascending: false })), wallet()]);
  return U(`<div class="row between"><div><h1>Payout History</h1><p class="muted" style="margin-top:0">All your withdrawal requests and their status.</p></div><a class="btn sm" href="#/user/withdrawals"><i data-lucide="wallet"></i>Request payout</a></div>
  <div class="grid g3" style="margin-bottom:20px">${stat('s4', inr(w.withdrawn), 'Total paid out')}${stat('s1', inr(w.pending), 'Pending')}${stat('s2', inr(w.available), 'Available')}</div>
  ${!rows.length ? empty('banknote', 'No payouts yet.') : payoutTable(rows)}`);
}
export async function walletHistory() {
  const [com, wd, w] = await Promise.all([q(sb.rpc('my_commissions')), q(sb.from('withdrawals').select('*').eq('status', 'paid')), wallet()]);
  let bal = 0;
  const rows = com.map((c) => ({ at: c.created_at, amount: c.amount, kind: 'credit', info: `${c.level === 'passive' ? 'Passive' : 'Active'} commission — ${c.buyer} (${c.pkg})` }))
    .concat(wd.map((x) => ({ at: x.processed_at || x.created_at, amount: x.amount, kind: 'debit', info: 'Withdrawal to ' + x.method })))
    .sort((a, b) => new Date(a.at) - new Date(b.at)).map((r) => ({ ...r, balance: (bal += r.kind === 'credit' ? r.amount : -r.amount) })).reverse();
  return U(`<div class="row between"><div><h1>Wallet History</h1><p class="muted" style="margin-top:0">Every credit and debit in your wallet.</p></div><a class="btn sm" href="#/user/withdrawals"><i data-lucide="wallet"></i>Withdraw</a></div>
  <div class="grid g3" style="margin-bottom:20px">${stat('s4', inr(w.earned), 'Total credited')}${stat('s3', inr(w.withdrawn), 'Total debited')}${stat('s2', inr(w.available), 'Available')}</div>
  ${!rows.length ? empty('wallet', 'No transactions yet.') : `<div class="tbl"><table><tr><th>Date</th><th>Details</th><th>Type</th><th class="right">Amount</th><th class="right">Balance</th></tr>
  ${rows.map((r) => `<tr><td class="small">${dt(r.at)}</td><td class="small">${e(r.info)}</td><td><span class="badge ${r.kind === 'credit' ? 'active' : 'failed'}">${r.kind}</span></td>
  <td class="right" style="color:${r.kind === 'credit' ? '#15803d' : '#b91c1c'}"><b>${r.kind === 'credit' ? '+' : '−'}${inr(r.amount)}</b></td><td class="right">${inr(r.balance)}</td></tr>`).join('')}</table></div>
  <p class="small muted">Pending withdrawal requests (${inr(w.pending)}) are held and shown in Payout History.</p>`}`);
}

// ---------------- Profile ----------------
export async function profile() {
  const me = S.me;
  const sp = (await q(sb.rpc('my_sponsor')))[0];
  const f = (n, l, ph = '') => `<label>${l}</label><input name="${n}" value="${e(me[n])}" placeholder="${ph}">`;
  const ph10 = (p) => String(p || '').replace(/\D/g, '').slice(-10);
  const payTo = me.upi_id ? 'UPI ' + e(me.upi_id) : me.account_no ? `${e(me.bank_name)} A/C ${e(me.account_no)}` : '<span class="muted">Not set</span>';
  return U(`<h1>My Profile</h1>
  <div class="grid g2" style="margin-bottom:20px">
  <div class="card"><div class="row" style="gap:14px;margin-bottom:18px">${avatar(me, 'pav-sm')}
    <div><h3 style="margin:0">${e(me.name)}</h3><span class="online">Online</span></div></div>
    <dl class="kv"><dt>Member ID</dt><dd>${e(me.ref_code)}</dd><dt>Package</dt><dd>${e(S.myPkg?.name || '—')}</dd>
      <dt>Status</dt><dd><span class="badge ${me.status}">${me.status}</span></dd><dt>Email</dt><dd>${e(me.email)}</dd>
      <dt>Mobile</dt><dd>${e(me.phone || '—')}</dd><dt>Joined on</dt><dd>${dt(me.created_at, false)}</dd><dt>Payout to</dt><dd>${payTo}</dd></dl></div>
  <div class="card"><h3 style="margin-top:0">My Sponsor</h3>
    ${sp ? `<div class="row" style="gap:14px;margin-bottom:18px">${avatar(sp, 'pav-sm')}
      <div><b style="font-size:17px">${e(sp.name)}</b><div>${seen(sp.last_seen)}</div></div></div>
      <dl class="kv"><dt>Sponsor ID</dt><dd>${e(sp.ref_code)}</dd><dt>Package</dt><dd>${e(sp.pkg || '—')}</dd>
        <dt>Mobile</dt><dd>${e(sp.phone || '—')}</dd><dt>Email</dt><dd>${e(sp.email)}</dd></dl>
      ${sp.phone ? `<div class="row" style="margin-top:16px"><a class="btn sm green" target="_blank" rel="noopener" href="https://wa.me/91${ph10(sp.phone)}"><i data-lucide="message-circle"></i>WhatsApp</a>
        <a class="btn sm ghost" href="tel:+91${ph10(sp.phone)}"><i data-lucide="phone"></i>Call</a></div>` : ''}`
    : '<p class="muted" style="margin:0">You joined directly, without a sponsor.</p>'}</div></div>
  <form class="card" id="f-photo" style="margin-bottom:20px"><h3 style="margin-top:0">Profile photo</h3>
    <div class="avatar-edit"><div class="big" id="av-prev">${me.avatar_url ? `<img src="${e(me.avatar_url)}" alt="">` : e((me.name || '?')[0].toUpperCase())}</div>
      <div style="flex:1;min-width:220px"><input name="file" id="av-file" type="file" accept="image/jpeg,image/png,image/webp">
        <p class="hint">JPG, PNG or WebP, up to 2 MB. A square photo of your face looks best. Your sponsor, team and members viewing the leaderboard can see it.</p>
        <div class="row" style="margin-top:10px"><button class="btn sm" name="a" value="save"><i data-lucide="upload"></i>Upload photo</button>${me.avatar_url ? '<button class="btn sm ghost" name="a" value="remove">Remove</button>' : ''}</div></div></div></form>
  <div class="grid g2">
  <form class="card" id="f-prof"><h3 style="margin-top:0">Edit details</h3>${f('name', 'Name')}<label>Email</label><input value="${e(me.email)}" disabled>${f('phone', 'Mobile')}
    <h3>Payout details</h3><p class="small muted">Withdrawals go to UPI if set, otherwise bank.</p>${f('upi_id', 'UPI ID', 'name@upi')}${f('bank_name', 'Bank name')}${f('account_no', 'Account number')}${f('ifsc', 'IFSC')}
    <button class="btn" style="margin-top:16px">Save</button></form>
  <form class="card" id="f-pw" style="align-self:start"><h3 style="margin-top:0">Change password</h3><label>New password</label><input name="next" type="password" minlength="8" required autocomplete="new-password">
    <button class="btn" style="margin-top:16px">Change</button></form></div>`, () => {
    onSubmit('#f-prof', async (d) => {
      await q(sb.from('profiles').update({ name: d.name.trim() || me.name, phone: d.phone.trim(), upi_id: d.upi_id.trim(), bank_name: d.bank_name.trim(), account_no: d.account_no.trim(), ifsc: d.ifsc.trim().toUpperCase() }).eq('id', me.id));
      await loadMe(); toast('Profile saved.'); go('#/user/profile');
    });
    const fi = document.getElementById('av-file');
    fi.onchange = () => { const f = fi.files[0]; if (f) document.getElementById('av-prev').innerHTML = `<img src="${URL.createObjectURL(f)}" alt="">`; };
    onSubmit('#f-photo', async (d, form, btn) => {
      let url = '';
      if (btn?.value !== 'remove') {
        url = await uploadImage('avatars', me.id, form.file.files[0], 2);
        if (!url) throw new Error('Choose a photo first.');
      }
      await q(sb.from('profiles').update({ avatar_url: url }).eq('id', me.id));
      await loadMe(); toast(url ? 'Photo updated.' : 'Photo removed.'); go('#/user/profile');
    });
    onSubmit('#f-pw', async (d, form) => { await q(sb.auth.updateUser({ password: d.next })); form.reset(); toast('Password changed.'); });
  });
}

// ---------------- Member content ----------------
const contentOf = (section) => q(sb.from('content').select('*').eq('section', section).eq('active', true).order('sort').order('id'));
const thumb = (it) => { const y = ytId(it.url); return `<div class="vthumb" style="${y ? `background-image:url(https://img.youtube.com/vi/${y}/hqdefault.jpg)` : 'background:linear-gradient(135deg,#ede9fe,#e0e7ff)'}"><span class="play"><i data-lucide="play"></i></span></div>`; };

export async function freelancing() {
  const items = await contentOf('freelancing');
  return U(`<h1>Freelancing</h1><p class="muted">Freelancing Trainings</p>
  ${!items.length ? empty('video-off', 'No videos yet. Check back soon!') : `<div class="grid g3">${items.map((it) => `<a class="vcard" href="#/user/content/${it.id}">${thumb(it)}<div class="vb"><h3>${e(it.title)}</h3>
    ${it.body ? `<p class="small muted" style="margin:0">${e(it.body)}</p>` : ''}<span class="btn sm" style="align-self:flex-start;margin-top:auto">WATCH NOW <i data-lucide="play"></i></span></div></a>`).join('')}</div>`}`);
}
export async function trainings(_, query) {
  const all = await contentOf('training');
  const langs = [...new Set(all.map((i) => i.lang || 'General'))];
  const lang = langs.includes(query.get('lang')) ? query.get('lang') : langs[0];
  const items = all.filter((i) => (i.lang || 'General') === lang);
  return U(`<h1>Trainings</h1><p class="muted">Step-by-step trainings for new members. Watch them in order.</p>
  ${langs.length > 1 ? `<div class="tabs">${langs.map((l) => `<a class="${l === lang ? 'on' : ''}" href="#/user/trainings?lang=${encodeURIComponent(l)}">${e(l)}</a>`).join('')}</div>` : ''}
  ${!items.length ? empty('graduation-cap', 'No trainings yet.') : `<div style="display:grid;gap:10px">${items.map((it, i) => `<a class="listrow" href="#/user/content/${it.id}"><span class="num">${String(i + 1).padStart(2, '0')}</span><span class="t">${e(it.title)}</span><span class="go">WATCH <i data-lucide="play-circle"></i></span></a>`).join('')}</div>`}`);
}
export async function webinars() {
  const all = await contentOf('webinar');
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const up = all.filter((w) => !w.starts_at || new Date(w.starts_at) >= today).sort((a, b) => new Date(a.starts_at || 0) - new Date(b.starts_at || 0));
  const past = all.filter((w) => w.starts_at && new Date(w.starts_at) < today);
  return U(`<h1>Webinars</h1><p class="muted">Live sessions with mentors. Join on time!</p>
  ${!all.length ? empty('monitor-play', 'No webinar found!') : ''}
  ${up.length ? `<div class="grid g3">${up.map((w) => `<div class="card feat"><div class="row between"><span class="badge active">Upcoming</span>${w.starts_at ? `<span class="date-chip"><i data-lucide="calendar"></i>${dt(w.starts_at)}</span>` : ''}</div>
    <h3 style="margin:14px 0 6px">${e(w.title)}</h3><p>${e(w.body)}</p>${w.url ? `<a class="btn sm" style="margin-top:14px" href="${e(w.url)}" target="_blank" rel="noopener">Join Webinar <i data-lucide="external-link"></i></a>` : ''}</div>`).join('')}</div>` : ''}
  ${past.length ? `<h3 style="margin-top:28px">Past webinars</h3><div class="tbl"><table><tr><th>Webinar</th><th>Date</th></tr>${past.map((w) => `<tr><td>${e(w.title)}</td><td class="small muted">${dt(w.starts_at)}</td></tr>`).join('')}</table></div>` : ''}`);
}
export async function offers() {
  const items = (await contentOf('offer')).filter((o) => !o.ends_at || new Date(o.ends_at) >= new Date());
  return U(`<h1>Live Offers</h1><p class="muted">Limited-time offers for members.</p>
  ${!items.length ? empty('tag', 'No offer found!') : `<div class="grid g2">${items.map((o) => `<div class="card" style="background:radial-gradient(400px 160px at 100% 0,rgba(109,40,217,.10),transparent 70%),var(--card)${o.image_url ? ';padding-top:0;overflow:hidden' : ''}">
    ${o.image_url ? `<img class="card-banner" src="${e(o.image_url)}" alt="${e(o.title)}">` : ''}<div class="row between"><span class="badge">Live offer</span>${o.ends_at ? `<span class="date-chip"><i data-lucide="clock"></i>Ends ${dt(o.ends_at)}</span>` : ''}</div>
    <h3 style="margin:14px 0 6px;font-size:20px">${e(o.title)}</h3><p class="muted" style="white-space:pre-line">${e(o.body)}</p>
    ${o.url ? `<a class="btn sm" href="${e(o.url)}" target="_blank" rel="noopener">View details <i data-lucide="arrow-right"></i></a>` : ''}</div>`).join('')}</div>`}`);
}
export async function targets() {
  const [items, com] = await Promise.all([contentOf('target'), q(sb.rpc('my_commissions'))]);
  const sales = com.filter((c) => c.type === 'new' && c.level !== 'passive').map((c) => new Date(c.created_at).getTime());
  const now = Date.now();
  const rows = items.map((t) => {
    const from = t.starts_at ? new Date(t.starts_at).getTime() : 0, to = t.ends_at ? new Date(t.ends_at).getTime() : Infinity;
    const done = sales.filter((x) => x >= from && x <= to).length;
    return { ...t, done, pct: t.target ? Math.min(100, Math.round((done / t.target) * 100)) : 0, state: to < now ? 'ended' : from > now ? 'soon' : 'live' };
  });
  return U(`<h1>Earning Target</h1><p class="muted">Hit the target with your direct sales in the given period and win the reward.</p>
  ${!rows.length ? empty('target', 'No target running right now.') : `<div class="grid g2">${rows.map((t) => `<div class="card"${t.image_url ? ' style="padding-top:0;overflow:hidden"' : ''}>
    ${t.image_url ? `<img class="card-banner" src="${e(t.image_url)}" alt="${e(t.title)}">` : ''}
    <div class="row between"><span class="badge ${t.state === 'live' ? 'active' : t.state === 'ended' ? 'failed' : 'pending'}">${t.state === 'live' ? 'Live' : t.state === 'ended' ? 'Ended' : 'Starts soon'}</span>
      ${t.target && t.done >= t.target ? '<span class="badge active">🎉 Target achieved</span>' : ''}</div>
    <h3 style="margin:14px 0 4px;font-size:20px">${e(t.title)}</h3><p class="muted" style="margin:0 0 14px">${e(t.body)}</p>
    <div class="row between small" style="margin-bottom:8px"><span><b style="font-size:22px" class="acc">${t.done}</b> / ${t.target} sales</span><span class="muted">${t.pct}%</span></div>
    <div class="bar"><i style="width:${t.pct}%"></i></div>
    <div class="row between" style="margin-top:16px"><div><span class="small muted">Reward</span><div style="font-weight:700"><i data-lucide="gift" style="width:16px;height:16px;color:var(--acc);vertical-align:-3px"></i> ${e(t.reward || '—')}</div></div>
    <div class="small muted right">${t.starts_at ? dt(t.starts_at) : ''}<br>to ${t.ends_at ? dt(t.ends_at) : 'no end date'}</div></div></div>`).join('')}</div>`}`);
}
export async function help() {
  const items = await contentOf('help');
  return U(`<h1>Quick Help</h1><p class="muted">Answers to the most common questions. Still stuck? <a href="https://wa.me/${e(S.settings.whatsapp)}" target="_blank" rel="noopener">WhatsApp support</a>.</p>
  ${!items.length ? empty('life-buoy', 'No help articles yet.') : `<div style="display:grid;gap:10px">${items.map((it) => `<a class="listrow" href="#/user/content/${it.id}"><span class="num"><i data-lucide="${it.url ? 'play' : 'file-text'}"></i></span><span class="t">${e(it.title)}</span><span class="go">VIEW CONTENT <i data-lucide="arrow-right"></i></span></a>`).join('')}</div>`}`);
}
export async function community() {
  const items = await contentOf('community');
  return U(`<h1>Community</h1><p class="muted">Join our official channels for updates, material and live announcements.</p>
  ${!items.length ? empty('globe', 'No links yet.') : `<div class="grid g3">${items.map((it) => `<a class="comm" href="${e(it.url)}" target="_blank" rel="noopener"><div class="ico"><i data-lucide="${e(it.icon || 'link')}"></i></div>
    <div style="flex:1"><b>${e(it.title)}</b><div class="small muted">Open link</div></div><i data-lucide="external-link" style="color:var(--muted)"></i></a>`).join('')}</div>`}`);
}
export async function contentItem({ id }) {
  const item = await q(sb.from('content').select('*').eq('id', id).in('section', ['freelancing', 'training', 'help']).maybeSingle());
  if (!item) { go('#/user/dashboard'); return null; }
  const back = { freelancing: ['#/user/freelancing', 'Freelancing'], training: ['#/user/trainings?lang=' + encodeURIComponent(item.lang || 'General'), 'Trainings'], help: ['#/user/quick-help', 'Quick Help'] }[item.section];
  const sib = item.section === 'help' ? [] : (await contentOf(item.section)).filter((i) => (i.lang || '') === (item.lang || ''));
  const emb = toEmbed(item.url);
  return U(`<a class="small" href="${back[0]}">← ${back[1]}</a><h1 style="margin-top:6px">${e(item.title)}</h1>
  <div class="grid" style="grid-template-columns:${sib.length > 1 ? 'minmax(0,2.2fr) minmax(240px,1fr)' : '1fr'};align-items:start"><div>
    ${emb ? `<div class="video"><iframe src="${e(emb)}" allowfullscreen allow="encrypted-media; picture-in-picture"></iframe></div>` : item.section !== 'help' ? empty('clapperboard', 'Video coming soon.') : ''}
    ${item.body ? `<div class="card" style="margin-top:16px;white-space:pre-line">${e(item.body)}</div>` : ''}</div>
    ${sib.length > 1 ? `<div class="card lesson-list"><b style="display:block;margin-bottom:8px">More in ${back[1]}</b>${sib.map((s) => `<a class="${s.id === item.id ? 'on' : ''}" href="#/user/content/${s.id}"><i data-lucide="play-circle"></i>${e(s.title)}</a>`).join('')}</div>` : ''}</div>`);
}
