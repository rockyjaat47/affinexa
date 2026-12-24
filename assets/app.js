import { configured, sb, S, e, go, icons, toast, errMsg, loadBase, loadMe, publicPage, afterPublic, panelPage, afterPanel, loadLang, translateDom, trackPage } from './core.js?v=8';
import * as pub from './pages-public.js?v=8';
import * as usr from './pages-user.js?v=8';
import * as adm from './pages-admin.js?v=8';

const app = document.getElementById('app');

// [pattern, page, guard]  guard: undefined = public, 'login' = signed in, 'member' = paid member, 'admin'
const ROUTES = [
  ['', pub.home], ['pkg/:id', pub.pkg], ['package/:id', pub.pkg], ['about', pub.about], ['contact', pub.contact],
  ['terms', () => pub.legal({ slug: 'terms' })], ['privacy', () => pub.legal({ slug: 'privacy' })], ['refund', () => pub.legal({ slug: 'refund' })],
  ['login', pub.login], ['forgot', pub.forgot], ['reset', pub.reset, 'login'], ['checkout', pub.checkout], ['pay/:id', pub.pay],

  ['user/dashboard', usr.dashboard, 'member'], ['user/profile', usr.profile, 'member'], ['user/affiliate-links', usr.links, 'member'],
  ['user/courses', usr.courses, 'member'], ['user/course/:id', usr.course, 'member'], ['user/upgrade', usr.upgrade, 'member'],
  ['user/leaderboard', usr.leaderboard, 'member'], ['user/my-team', usr.team, 'member'], ['user/earnings', usr.earnings, 'member'],
  ['user/reports/referrals', usr.referrals, 'member'], ['user/reports/payouts', usr.payouts, 'member'], ['user/reports/wallet', usr.walletHistory, 'member'],
  ['user/withdrawals', usr.withdrawals, 'member'], ['user/freelancing', usr.freelancing, 'member'], ['user/trainings', usr.trainings, 'member'],
  ['user/webinars', usr.webinars, 'member'], ['user/offers', usr.offers, 'member'], ['user/earning-target', usr.targets, 'member'],
  ['user/quick-help', usr.help, 'member'], ['user/community', usr.community, 'member'], ['user/content/:id', usr.contentItem, 'member'],

  ['admin', adm.dashboard, 'admin'], ['admin/users', adm.users, 'admin'], ['admin/user/:id', adm.user, 'admin'], ['admin/orders', adm.orders, 'admin'],
  ['admin/commissions', adm.commissions, 'admin'], ['admin/withdrawals', adm.withdrawals, 'admin'], ['admin/packages', adm.packages, 'admin'],
  ['admin/courses', adm.courses, 'admin'], ['admin/course/:id', adm.course, 'admin'], ['admin/content', adm.content, 'admin'],
  ['admin/reviews', adm.reviews, 'admin'], ['admin/settings', adm.settings, 'admin'],
  ['admin/website', adm.website, 'admin'], ['admin/emails', adm.emails, 'admin'],
];

function match(path) {
  const parts = path.split('/').filter(Boolean);
  for (const [pat, page, guard] of ROUTES) {
    const pp = pat.split('/').filter(Boolean);
    if (pp.length !== parts.length) continue;
    const params = {};
    if (pp.every((p, i) => (p[0] === ':' ? ((params[p.slice(1)] = decodeURIComponent(parts[i])), true) : p === parts[i]))) return { page, guard, params };
  }
  return null;
}

let seq = 0;
async function render() {
  const my = ++seq;
  const raw = location.hash.replace(/^#\/?/, '');
  const [path, qs = ''] = raw.split('?');
  const query = new URLSearchParams(qs);
  const ref = query.get('ref') || new URLSearchParams(location.search).get('ref');
  if (ref && /^[A-Za-z0-9-]{3,20}$/.test(ref)) localStorage.setItem('afx_ref', ref.toUpperCase());

  const r = match(path);
  if (!r) return show(pub.message('Page not found', 'This page does not exist.'));
  try {
    if (r.guard) {
      await loadMe();
      if (!S.me) { sessionStorage.setItem('afx_next', location.hash); return go('#/login'); }
      if (S.me.status === 'blocked') { await sb.auth.signOut(); toast('Account blocked. Contact support.', 'error'); return go('#/login'); }
      if (r.guard === 'admin' && S.me.role !== 'admin') return go('#/user/dashboard');
      if (r.guard === 'member' && (S.me.status !== 'active' || !S.myPkg)) return go(S.me.role === 'admin' ? '#/admin' : '#/checkout');
    }
    const out = await r.page(r.params, query);
    if (my !== seq || !out) return;
    show(out); trackPage(path);
  } catch (err) {
    if (my !== seq) return;
    console.error(err);
    show(pub.message('Something went wrong', errMsg(err)));
  }
}

function show(out) {
  if (!out) return;
  if (out.layout === 'public') app.innerHTML = publicPage(out.html);
  else app.innerHTML = panelPage(out.layout, out.html);
  window.scrollTo(0, 0);
  translateDom(app);
  icons();
  if (out.layout === 'public') afterPublic(); else afterPanel();
  if (out.after) Promise.resolve(out.after()).then(icons).catch((err) => toast(errMsg(err), 'error'));
}

async function start() {
  if (!configured) {
    app.innerHTML = `<div class="loading"><div class="card" style="max-width:520px;text-align:left"><h2 style="margin-top:0">Setup needed</h2>
      <p class="muted">Add your Supabase project URL and anon key to <code>config.js</code>, then reload. See README.md.</p></div></div>`;
    return;
  }
  // Links from emails (confirm / reset) land with tokens or an error in the URL hash.
  const h = location.hash;
  const fromEmail = /access_token=|type=recovery|type=signup/.test(h);
  const emailErr = /error_description=/.test(h) ? decodeURIComponent((h.match(/error_description=([^&]+)/) || [])[1] || '').replace(/\+/g, ' ') : '';

  let recovering = /type=recovery/.test(h);
  sb.auth.onAuthStateChange((ev) => {
    if (ev === 'PASSWORD_RECOVERY') { recovering = true; setTimeout(() => go('#/reset'), 0); }
  });
  await loadLang();
  // Text added later (toasts, button states, messages) is translated as it appears.
  new MutationObserver((ms) => ms.forEach((m) => (m.type === 'characterData' ? translateDom(m.target) : m.addedNodes.forEach(translateDom)))).observe(document.body, { childList: true, subtree: true, characterData: true });
  try { await loadBase(); } catch (err) { app.innerHTML = `<div class="loading"><div>Could not reach the server: ${e(errMsg(err))}</div></div>`; return; }
  await sb.auth.getSession(); // waits for the client to finish reading any token in the URL

  window.addEventListener('hashchange', render);
  if (emailErr) { history.replaceState(null, '', location.pathname); show(pub.message('Link problem', emailErr + '. Please request a new link.')); return; }
  if (recovering) { history.replaceState(null, '', location.pathname + '#/reset'); return render(); }
  if (fromEmail) { history.replaceState(null, '', location.pathname + '#/'); toast('Email confirmed. Welcome!'); return pub.afterLogin(); }
  render();
}
start();
