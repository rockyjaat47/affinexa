// Shared state, Supabase client, helpers and layouts
const cfg = window.AFX_CONFIG || {};
export const configured = !!(cfg.SUPABASE_URL && !cfg.SUPABASE_URL.includes('YOUR-PROJECT') && cfg.SUPABASE_ANON_KEY && !cfg.SUPABASE_ANON_KEY.includes('YOUR-'));
export const sb = configured ? window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY) : null;

export const S = { session: null, me: null, settings: {}, packages: [], myPkg: null };
export const SITE = location.origin + location.pathname.replace(/index\.html$/, '');

// ---------- helpers ----------
export const e = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const inr = (n) => '₹' + Number(n || 0).toLocaleString('en-IN');
export const dt = (s, withTime = true) => (s ? new Date(s).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric', ...(withTime ? { hour: 'numeric', minute: '2-digit' } : {}) }) : '—');
export const toLocalInput = (iso) => { if (!iso) return ''; const d = new Date(iso); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };
export const fromLocalInput = (v) => (v ? new Date(v).toISOString() : null);
export const PKG_ICONS = ['palette', 'trending-up', 'mic', 'megaphone', 'sparkles', 'wallet', 'cpu'];
const slot = (p) => ((((p.sort || 1) - 1) % 7) + 7) % 7;
export const bclass = (p) => 'b' + (slot(p) + 1);
export const picon = (p) => PKG_ICONS[slot(p)];
export const ytId = (u) => ((u || '').match(/(?:embed\/|v=|youtu\.be\/|shorts\/)([\w-]{11})/) || [])[1];
export const toEmbed = (u) => { const id = ytId(u); if (id) return `https://www.youtube.com/embed/${id}`; const v = (u || '').match(/vimeo\.com\/(\d+)/); if (v) return `https://player.vimeo.com/video/${v[1]}`; return /^https:\/\//.test(u || '') ? u : ''; };
export const go = (hash) => { if (location.hash === hash) window.dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = hash; };
export const icons = () => window.lucide && window.lucide.createIcons();
export const errMsg = (err) => (err && (err.message || err.error_description)) || String(err);

export function toast(msg, type = 'success') {
  const t = document.createElement('div');
  t.className = `flash ${type} toast`; t.textContent = msg;
  document.body.appendChild(t); setTimeout(() => t.remove(), 3800);
}
export function formData(form) { return Object.fromEntries(new FormData(form).entries()); }
// Wire a form: disables the button while the async handler runs and shows errors as toasts.
export function onSubmit(sel, handler) {
  document.querySelectorAll(sel).forEach((form) => form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const btns = form.querySelectorAll('button'); btns.forEach((b) => (b.disabled = true));
    try { await handler(formData(form), form, ev.submitter); } catch (err) { toast(errMsg(err), 'error'); }
    finally { btns.forEach((b) => (b.disabled = false)); }
  }));
}
export async function q(promise) { const { data, error } = await promise; if (error) throw error; return data; }

// ---------- session / data ----------
export async function loadBase() {
  const [st, pk] = await Promise.all([q(sb.from('settings').select('key,value')), q(sb.from('packages').select('*').order('sort'))]);
  S.settings = Object.fromEntries(st.map((r) => [r.key, r.value]));
  S.packages = pk;
}
export async function loadMe() {
  const { data } = await sb.auth.getSession();
  S.session = data.session;
  S.me = S.session ? await q(sb.from('profiles').select('*').eq('id', S.session.user.id).maybeSingle()) : null;
  S.myPkg = S.me && S.me.package_id ? S.packages.find((p) => p.id === S.me.package_id) || (await q(sb.from('packages').select('*').eq('id', S.me.package_id).maybeSingle())) : null;
}
export const activePackages = () => S.packages.filter((p) => p.active);

// ---------- layout pieces ----------
const brand = () => {
  const n = S.settings.site_name || 'Affinexa';
  const m = n.match(/^(.*?)([A-Z][a-z]+)$/);
  return `<a class="logo" href="#/"><span class="mark"><i data-lucide="graduation-cap"></i></span><span>${m && m[1] ? e(m[1]) + '<b>' + e(m[2]) + '</b>' : e(n.slice(0, 3)) + '<b>' + e(n.slice(3)) + '</b>'}</span></a>`;
};
export const banner = (p) => `<div class="banner ${bclass(p)}"><span class="tag">PACKAGE</span><div class="bname">${e(p.name)}<small>Package</small></div><div class="box"><i data-lucide="${picon(p)}"></i></div></div>`;

export function publicPage(body) {
  const st = S.settings, me = S.me;
  return `<header class="nav"><div class="wrap">${brand()}
    <nav class="menu" id="menu"><a href="#/">Home</a><a href="#/about">About</a>
      <div class="dd"><span>Courses <i data-lucide="chevron-down" style="width:15px;height:15px"></i></span>
        <div class="drop"><div>${activePackages().map((p) => `<a href="#/package/${p.id}">${e(p.name)} Package</a>`).join('')}</div></div></div>
      <a href="#/contact">Contact</a></nav>
    <div class="nav-cta">${me ? `<a class="btn sm" href="${me.role === 'admin' ? '#/admin' : '#/user/dashboard'}"><i data-lucide="layout-dashboard"></i> Dashboard</a>`
      : `<a href="#/login">Login</a><a class="btn sm" href="#/checkout">Sign Up</a>`}
      <button class="burger" id="burger" aria-label="Menu"><i data-lucide="menu"></i></button></div>
  </div></header>
  ${body}
  <footer><div class="wrap"><div class="cols">
    <div>${brand()}<p style="max-width:300px;margin-top:14px">${e(st.site_name)} is an online learning platform that helps you master practical digital skills and grow your income.</p>
      <div class="social">${st.instagram ? `<a href="${e(st.instagram)}" target="_blank" rel="noopener" aria-label="Instagram"><i data-lucide="instagram"></i></a>` : ''}
      ${st.youtube ? `<a href="${e(st.youtube)}" target="_blank" rel="noopener" aria-label="YouTube"><i data-lucide="youtube"></i></a>` : ''}
      <a href="https://wa.me/${e(st.whatsapp)}" target="_blank" rel="noopener" aria-label="WhatsApp"><i data-lucide="message-circle"></i></a></div></div>
    <div><h4>QUICK LINKS</h4><a href="#/about">About Us</a><a href="#/contact">Contact Us</a><a href="#/terms">Terms &amp; Conditions</a><a href="#/privacy">Privacy Policy</a><a href="#/refund">Refund Policy</a></div>
    <div><h4>PACKAGES</h4>${activePackages().map((p) => `<a href="#/package/${p.id}">${e(p.name)} Package</a>`).join('')}</div>
    <div><h4>CONTACT</h4><div class="contact-line"><i data-lucide="map-pin"></i><span>${e(st.address)}</span></div>
      <div class="contact-line"><i data-lucide="phone"></i><span>${e(st.support_phone)}</span></div>
      <div class="contact-line"><i data-lucide="mail"></i><a href="mailto:${e(st.support_email)}" style="padding:0">${e(st.support_email)}</a></div></div>
  </div><div class="bottom"><span>© ${new Date().getFullYear()} ${e(st.site_name)}. All rights reserved.</span><span>Results depend on individual effort. No income is guaranteed.</span></div></div></footer>
  <a class="wa-float" href="https://wa.me/${e(st.whatsapp)}" target="_blank" rel="noopener" aria-label="WhatsApp"><i data-lucide="message-circle"></i></a>
  <a class="to-top" href="javascript:scrollTo(0,0)" aria-label="Back to top"><i data-lucide="arrow-up"></i></a>`;
}
export function afterPublic() {
  const b = document.getElementById('burger');
  if (b) b.onclick = () => document.getElementById('menu').classList.toggle('open');
  document.querySelectorAll('[data-count]').forEach((el) => {
    const n = +el.dataset.count;
    const io = new IntersectionObserver((en) => {
      if (!en[0].isIntersecting) return; io.disconnect();
      const st = performance.now();
      const f = (t) => { const k = Math.min(1, (t - st) / 1200); el.textContent = Math.round(n * k).toLocaleString('en-IN') + '+'; if (k < 1) requestAnimationFrame(f); };
      requestAnimationFrame(f);
    }); io.observe(el);
  });
}

const USER_LINKS = [['#/user/dashboard', 'layout-dashboard', 'Dashboard'], ['#/user/profile', 'circle-user-round', 'My Profile'], ['#/user/affiliate-links', 'link', 'Affiliate Link'],
  ['#/user/courses', 'book-open', 'My Courses'], ['#/user/upgrade', 'rocket', 'Upgrade'], ['#/user/leaderboard', 'trophy', 'Leaderboard'], ['#/user/my-team', 'users', 'My Team']];
const USER_LINKS2 = [['#/user/withdrawals', 'wallet', 'Withdraw'], ['#/user/freelancing', 'briefcase', 'Freelancing'], ['#/user/trainings', 'graduation-cap', 'Training'],
  ['#/user/webinars', 'monitor-play', 'Webinars'], ['#/user/offers', 'tag', 'Offers'], ['#/user/earning-target', 'circle-dollar-sign', 'Earning Target'],
  ['#/user/quick-help', 'life-buoy', 'Quick Help'], ['#/user/community', 'globe', 'Community Links']];
const REPORTS = [['#/user/reports/referrals', 'My Referrals'], ['#/user/reports/payouts', 'Payout History'], ['#/user/reports/wallet', 'Wallet History'], ['#/user/earnings', 'Earnings']];
const ADMIN_LINKS = [['#/admin', 'layout-dashboard', 'Dashboard'], ['#/admin/users', 'users', 'Users'], ['#/admin/orders', 'credit-card', 'Payments'],
  ['#/admin/commissions', 'percent', 'Commissions'], ['#/admin/withdrawals', 'banknote', 'Withdrawals'], ['#/admin/packages', 'package', 'Packages'],
  ['#/admin/courses', 'book-open', 'Courses'], ['#/admin/content', 'layout-list', 'Member Content'], ['#/admin/reviews', 'star', 'Reviews'],
  ['#/admin/settings', 'settings', 'Settings'], ['#/user/dashboard', 'user', 'My User Panel']];

export function panelPage(area, body) {
  const path = location.hash.split('?')[0] || '#/';
  const on = (h) => path === h || (h !== '#/admin' && path.startsWith(h + '/'));
  const item = ([h, i, l]) => `<a class="${on(h) ? 'on' : ''}" href="${h}"><i data-lucide="${i}"></i>${l}</a>`;
  const me = S.me;
  let nav;
  if (area === 'admin') nav = ADMIN_LINKS.map(item).join('');
  else {
    const repOpen = path.startsWith('#/user/reports') || path === '#/user/earnings';
    nav = USER_LINKS.map(item).join('') +
      `<details class="sub" ${repOpen ? 'open' : ''}><summary><i data-lucide="file-bar-chart"></i>Reports<i data-lucide="chevron-down" class="chev"></i></summary>
       <div>${REPORTS.map(([h, l]) => `<a class="${on(h) ? 'on' : ''}" href="${h}">${l}</a>`).join('')}</div></details>` +
      USER_LINKS2.concat(me.role === 'admin' ? [['#/admin', 'shield', 'Admin Panel']] : []).map(item).join('');
  }
  return `<div class="panel"><aside class="side" id="side">${brand()}<nav>${nav}</nav>
    <button class="logout" id="logout" style="display:flex;align-items:center;gap:12px;width:100%;background:none;border:0;color:#dc2626;padding:10px 14px;font:500 14px Poppins,sans-serif;cursor:pointer;margin-top:10px"><i data-lucide="log-out"></i>Log out</button></aside>
  <div class="content"><div class="topbar"><button class="side-toggle" id="sidebtn" aria-label="Menu"><i data-lucide="menu"></i></button>
    <span class="muted small">${area === 'admin' ? 'Admin panel' : 'Member area'}</span>
    <div class="me"><a href="#/" class="muted small" style="margin-right:8px">View site</a><span class="hide-m">${e(me.name)}</span><div class="av">${e((me.name || '?')[0].toUpperCase())}</div></div></div>
  <main class="main">${body}</main></div></div>`;
}
export function afterPanel() {
  if (!beat) { heartbeat(); beat = setInterval(heartbeat, 60e3); }
  const lo = document.getElementById('logout');
  if (lo) lo.onclick = async () => { await sb.auth.signOut(); S.me = null; S.session = null; go('#/'); };
  const sbtn = document.getElementById('sidebtn');
  if (sbtn) sbtn.onclick = () => document.getElementById('side').classList.toggle('open');
  document.querySelectorAll('[data-copy]').forEach((b) => b.addEventListener('click', () => {
    const i = document.getElementById(b.dataset.copy);
    navigator.clipboard.writeText(i.value); const t = b.innerHTML; b.textContent = 'Copied!'; setTimeout(() => { b.innerHTML = t; icons(); }, 1200);
  }));
}
// Online = seen in the last 5 minutes (the member panel pings every minute).
export const seen = (ts) => (ts && Date.now() - new Date(ts).getTime() < 5 * 60e3
  ? '<span class="online">Online</span>'
  : `<span class="offline">${ts ? 'Last seen ' + dt(ts) : 'Offline'}</span>`);
let beat = null;
function heartbeat() { if (!S.me) return; sb.rpc('touch_seen').then(() => {}, () => {}); }
export const empty = (icon, msg) => `<div class="empty"><div class="ico"><i data-lucide="${icon}"></i></div>${msg}</div>`;
export const loadScript = (src) => new Promise((res, rej) => { if (document.querySelector(`script[src="${src}"]`)) return res(); const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
