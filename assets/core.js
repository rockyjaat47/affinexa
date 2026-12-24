// Shared state, Supabase client, helpers and layouts
import { TEXT } from './site-text.js?v=9';
const cfg = window.AFX_CONFIG || {};
export const configured = !!(cfg.SUPABASE_URL && !cfg.SUPABASE_URL.includes('YOUR-PROJECT') && cfg.SUPABASE_ANON_KEY && !cfg.SUPABASE_ANON_KEY.includes('YOUR-'));
export const sb = configured ? window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY) : null;

export const S = { session: null, me: null, settings: {}, packages: [], myPkg: null };
export const SITE = location.origin + location.pathname.replace(/index\.html$/, '');

// ---------- language (English / Marathi / Hindi) ----------
export const LANGS = { en: 'English', mr: 'मराठी', hi: 'हिंदी' };
let pack = null; // lang.js, loaded only when it is needed
export const isAdminArea = () => /^#\/admin/.test(location.hash);
export const lang = () => { const l = document.documentElement.lang; return LANGS[l] ? l : 'en'; };
const loc = () => (lang() === 'en' || isAdminArea() ? 'en-IN' : lang() + '-IN');
export async function loadLang() { if (lang() !== 'en' && !pack) pack = await import('./lang.js?v=9').catch(() => null); }
async function setLang(l) {
  document.documentElement.lang = l;
  try { localStorage.setItem('afx_lang', l); } catch (_) {}
  await loadLang(); window.dispatchEvent(new HashChangeEvent('hashchange'));
}
export const tr = (s) => (pack && lang() !== 'en' ? pack.translate(s, lang()) : s);
// Translate text, placeholders and tooltips on the page. The admin panel stays in English.
const ATTRS = ['placeholder', 'title', 'aria-label'];
export function translateDom(root) {
  if (!pack || lang() === 'en' || isAdminArea()) return;
  const skip = (el) => el && el.closest('[translate=no],script,style,textarea');
  if (root.nodeType === 3) { if (!skip(root.parentElement)) { const n = tr(root.data); if (n !== root.data) root.data = n; } return; }
  if (root.nodeType !== 1 || skip(root)) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) { const t = w.currentNode; if (!t.data.trim() || skip(t.parentElement)) continue; const n = tr(t.data); if (n !== t.data) t.data = n; }
  [root, ...root.querySelectorAll('[placeholder],[title],[aria-label]')].forEach((el) => ATTRS.forEach((a) => { const v = el.getAttribute(a); if (v && !skip(el)) { const n = tr(v); if (n !== v) el.setAttribute(a, n); } }));
}
export const langBtn = () => `<label class="lang-btn" translate="no" title="Language / भाषा"><i data-lucide="languages"></i><span>${{ en: 'EN', mr: 'मरा', hi: 'हिं' }[lang()]}</span><select data-lang aria-label="Language / भाषा">${Object.entries(LANGS).map(([k, l]) => `<option value="${k}" ${k === lang() ? 'selected' : ''}>${l}</option>`).join('')}</select></label>`;

// ---------- helpers ----------
export const e = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const inr = (n) => '₹' + Number(n || 0).toLocaleString('en-IN');
export const dt = (s, withTime = true) => (s ? new Date(s).toLocaleString(loc(), { timeZone: 'Asia/Kolkata', numberingSystem: 'latn', day: 'numeric', month: 'short', year: 'numeric', ...(withTime ? { hour: 'numeric', minute: '2-digit' } : {}) }) : '—');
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

// Website text that admins can edit (Admin → Website). Empty setting = built-in default text.
const fill = (t) => String(t).replace(/\{site\}/g, S.settings.site_name || 'Affinexa').replace(/\{email\}/g, S.settings.support_email || '').replace(/\{phone\}/g, S.settings.support_phone || '');
export const edited = (key) => { const v = S.settings['txt_' + key]; return v != null && String(v).trim() !== ''; };
export const T = (key, def) => {
  const l = isAdminArea() ? 'en' : lang(), own = l !== 'en' && S.settings[`txt_${l}_${key}`];
  if (own && String(own).trim()) return fill(own);
  if (edited(key)) return fill(S.settings['txt_' + key]);
  return fill((l !== 'en' && pack && pack.SITE_TEXT[l][key]) || (def ?? TEXT[key] ?? ''));
};
// Translated heading where [word] is shown in the accent colour.
export const TH = (s) => e(tr(s)).replace(/\[([^\]]+)\]/g, '<span class="acc">$1</span>');
// Escaped text where [word] is shown in the accent colour.
export const H = (key) => e(T(key)).replace(/\[([^\]]+)\]/g, '<span class="acc">$1</span>');
// Plain text → safe HTML: blank line = new paragraph, "## Heading" = heading, "- item" = bullet.
export function rich(text) {
  return String(text || '').trim().split(/\n\s*\n/).map((blk) => {
    const lines = blk.split('\n');
    if (lines.every((l) => /^\s*-\s+/.test(l))) return '<ul>' + lines.map((l) => `<li>${e(l.replace(/^\s*-\s+/, ''))}</li>`).join('') + '</ul>';
    if (/^##\s+/.test(lines[0])) return `<h2>${e(lines[0].replace(/^##\s+/, ''))}</h2>` + (lines.length > 1 ? `<p>${lines.slice(1).map(e).join('<br>')}</p>` : '');
    return `<p>${lines.map(e).join('<br>')}</p>`;
  }).join('');
}

// Profile photo or first letter. cls = CSS class of the round box (av, pav, pav-sm, mini-av).
export const avatar = (p, cls = 'av') => (p && p.avatar_url
  ? `<div class="${cls} img"><img src="${e(p.avatar_url)}" alt="" loading="lazy"></div>`
  : `<div class="${cls}">${e(((p && p.name) || '?')[0].toUpperCase())}</div>`);

// Upload an image file to Supabase Storage and return its public URL.
export async function uploadImage(bucket, folder, file, maxMB) {
  if (!file) return null;
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error('Please choose a JPG, PNG or WebP image.');
  if (file.size > maxMB * 1024 * 1024) throw new Error(`Image is larger than ${maxMB} MB.`);
  const path = `${folder}/${Date.now()}.${file.type.split('/')[1].replace('jpeg', 'jpg')}`;
  await q(sb.storage.from(bucket).upload(path, file, { contentType: file.type, upsert: true }));
  return sb.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}

// ---------- light / dark theme ----------
export const theme = () => document.documentElement.getAttribute('data-theme') || 'light';
export const themeBtn = () => `<button class="theme-btn" data-theme-toggle type="button" aria-label="Switch light / dark mode" title="Light / dark mode"><i data-lucide="moon" class="moon"></i><i data-lucide="sun" class="sun"></i></button>`;
function wireTheme() {
  document.querySelectorAll('[data-lang]').forEach((s) => (s.onchange = () => setLang(s.value)));
  document.querySelectorAll('[data-theme-toggle]').forEach((b) => (b.onclick = () => {
    const next = theme() === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    try { localStorage.setItem('afx_theme', next); } catch (_) {}
    window.dispatchEvent(new Event('afx-theme'));
  }));
}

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
  // Names like "Premium Package" are shown as "Premium", because the site adds the word Package itself.
  S.packages = pk.map((p) => ({ ...p, name: p.name.replace(/\s+package$/i, '') || p.name }));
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
export const banner = (p) => p.image_url
  ? `<div class="banner photo ${bclass(p)}"><img src="${e(p.image_url)}" alt="${e(p.name)} Package" loading="lazy"><span class="tag">PACKAGE</span></div>`
  : `<div class="banner ${bclass(p)}"><span class="tag">PACKAGE</span><div class="bname">${e(p.name)}<small>Package</small></div><div class="box"><i data-lucide="${picon(p)}"></i></div></div>`;

export function publicPage(body) {
  const st = S.settings, me = S.me;
  return `<header class="nav"><div class="wrap">${brand()}
    <nav class="menu" id="menu"><a href="#/">Home</a><a href="#/about">About</a>
      <div class="dd"><span>Courses <i data-lucide="chevron-down" style="width:15px;height:15px"></i></span>
        <div class="drop"><div>${activePackages().map((p) => `<a href="#/package/${p.id}">${e(p.name)} Package</a>`).join('')}</div></div></div>
      <a href="#/contact">Contact</a></nav>
    <div class="nav-cta">${langBtn()}${themeBtn()}${me ? `<a class="btn sm" href="${me.role === 'admin' ? '#/admin' : '#/user/dashboard'}"><i data-lucide="layout-dashboard"></i> Dashboard</a>`
      : `<a href="#/login">Login</a><a class="btn sm" href="#/checkout">Sign Up</a>`}
      <button class="burger" id="burger" aria-label="Menu"><i data-lucide="menu"></i></button></div>
  </div></header>
  ${body}
  <footer><div class="wrap"><div class="cols">
    <div>${brand()}<p style="max-width:300px;margin-top:14px">${e(T('footer_about'))}</p>
      <div class="social">${st.instagram ? `<a href="${e(st.instagram)}" target="_blank" rel="noopener" aria-label="Instagram"><i data-lucide="instagram"></i></a>` : ''}
      ${st.youtube ? `<a href="${e(st.youtube)}" target="_blank" rel="noopener" aria-label="YouTube"><i data-lucide="youtube"></i></a>` : ''}
      <a href="https://wa.me/${e(st.whatsapp)}" target="_blank" rel="noopener" aria-label="WhatsApp"><i data-lucide="message-circle"></i></a></div></div>
    <div><h4>QUICK LINKS</h4><a href="#/about">About Us</a><a href="#/contact">Contact Us</a><a href="#/terms">Terms &amp; Conditions</a><a href="#/privacy">Privacy Policy</a><a href="#/refund">Refund Policy</a></div>
    <div><h4>PACKAGES</h4>${activePackages().map((p) => `<a href="#/package/${p.id}">${e(p.name)} Package</a>`).join('')}</div>
    <div><h4>CONTACT</h4><div class="contact-line"><i data-lucide="map-pin"></i><span>${e(st.address)}</span></div>
      <div class="contact-line"><i data-lucide="phone"></i><span>${e(st.support_phone)}</span></div>
      <div class="contact-line"><i data-lucide="mail"></i><a href="mailto:${e(st.support_email)}" style="padding:0">${e(st.support_email)}</a></div></div>
  </div><div class="bottom"><span>© ${new Date().getFullYear()} ${e(st.site_name)}. All rights reserved.</span><span>${e(T('footer_note'))}</span></div></div></footer>
  <a class="wa-float" href="https://wa.me/${e(st.whatsapp)}" target="_blank" rel="noopener" aria-label="WhatsApp"><i data-lucide="message-circle"></i></a>
  <a class="to-top" href="#top" data-scroll="top" aria-label="Back to top"><i data-lucide="arrow-up"></i></a>`;
}
export function afterPublic() {
  wireTheme();
  document.querySelectorAll('[data-scroll]').forEach((a) => (a.onclick = (ev) => {
    ev.preventDefault();
    if (a.dataset.scroll === 'top') window.scrollTo({ top: 0, behavior: 'smooth' }); else document.getElementById(a.dataset.scroll)?.scrollIntoView({ behavior: 'smooth' });
  }));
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
  ['#/admin/website', 'pencil-ruler', 'Website Editor'], ['#/admin/emails', 'mail', 'Emails'], ['#/admin/settings', 'settings', 'Settings'], ['#/user/dashboard', 'user', 'My User Panel']];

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
    <div class="me">${area === 'admin' ? '' : langBtn()}${themeBtn()}<a href="#/" class="muted small hide-m" style="margin:0 8px">View site</a><span class="hide-m" translate="no">${e(me.name)}</span><a href="#/user/profile" title="My profile">${avatar(me, 'av')}</a></div></div>
  <main class="main">${body}</main></div></div>`;
}
export function afterPanel() {
  wireTheme();
  if (!beat) { heartbeat(); beat = setInterval(heartbeat, 60e3); }
  const lo = document.getElementById('logout');
  if (lo) lo.onclick = async () => { await sb.auth.signOut(); S.me = null; S.session = null; go('#/'); };
  const sbtn = document.getElementById('sidebtn');
  const side = document.getElementById('side');
  if (sbtn) sbtn.onclick = (ev) => { ev.stopPropagation(); side.classList.toggle('open'); };
  const content = document.querySelector('.panel .content');
  if (content) content.onclick = () => side.classList.remove('open'); // tap outside closes the menu
  document.querySelectorAll('[data-copy]').forEach((b) => b.addEventListener('click', () => {
    const i = document.getElementById(b.dataset.copy);
    navigator.clipboard.writeText(i.value); const t = b.innerHTML; b.textContent = 'Copied!'; setTimeout(() => { b.innerHTML = t; icons(); }, 1200);
  }));
}
// Online = seen in the last 5 minutes (the member panel pings every minute).
export const seen = (ts) => (ts && Date.now() - new Date(ts).getTime() < 5 * 60e3
  ? '<span class="online">Online</span>'
  : `<span class="offline">${ts ? 'Last seen ' + dt(ts) : 'Offline'}</span>`);
// ---------- Google Tag Manager ----------
// Container ID comes from Admin → Settings. Only public pages (home, packages, sign-up, payment) are measured:
// never the member or admin panel, and never names, emails, phones or addresses with private data in them.
const gtmId = () => (/^GTM-[A-Z0-9]{4,12}$/.test(S.settings.gtm_id || '') ? S.settings.gtm_id : '');
export function track(event, data = {}) {
  if (!gtmId()) return;
  window.dataLayer = window.dataLayer || [];
  if (data.ecommerce) window.dataLayer.push({ ecommerce: null });
  window.dataLayer.push({ event, ...data });
}
export const gtmItem = (p) => [{ item_id: String(p.id), item_name: p.name + ' Package', price: p.price, quantity: 1 }];
let lastPage = '';
export function trackPage(path) {
  const off = !gtmId() || (S.me && S.me.role === 'admin');
  // index.html loads the container early; this flag tells it to stay off for admins or when the ID is removed.
  try { if (off) localStorage.setItem('afx_nogtm', '1'); else localStorage.removeItem('afx_nogtm'); } catch { /* storage blocked */ }
  if (off || /^(admin|user|reset)(\/|$)/.test(path)) { lastPage = ''; return; }
  if (!document.querySelector(`script[src*="gtm.js?id=${gtmId()}"]`)) {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
    const s = document.createElement('script'); s.async = true;
    s.src = 'https://www.googletagmanager.com/gtm.js?id=' + gtmId(); document.head.appendChild(s);
  }
  const page = '/' + path.replace(/^pay\/.*/, 'pay');
  if (page === lastPage) return;
  lastPage = page; track('spa_page_view', { page_path: page, page_language: lang() });
}

let beat = null;
function heartbeat() { if (!S.me) return; sb.rpc('touch_seen').then(() => {}, () => {}); }
export const empty = (icon, msg) => `<div class="empty"><div class="ico"><i data-lucide="${icon}"></i></div>${msg}</div>`;
export const loadScript = (src, integrity) => new Promise((res, rej) => { if (document.querySelector(`script[src="${src}"]`)) return res(); const s = document.createElement('script'); s.src = src; if (integrity) { s.integrity = integrity; s.crossOrigin = 'anonymous'; } s.onload = res; s.onerror = rej; document.head.appendChild(s); });
