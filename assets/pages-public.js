import { sb, S, SITE, e, inr, banner, activePackages, onSubmit, q, toast, go, loadMe, loadScript, errMsg, T, H, TH, rich, edited, track, gtmItem } from './core.js?v=9';

const P = (html, after) => ({ layout: 'public', html, after });

// ---------------- Home ----------------
const STRIP_ICONS = ['play-circle', 'clipboard-check', 'link', 'smartphone', 'infinity', 'award', 'arrow-up-circle', 'shield-check', 'star', 'zap', 'users', 'target'];
function heroArt(st, stats) {
  const tiles = `<div class="tile t1"><i data-lucide="palette"></i></div><div class="tile t2"><i data-lucide="instagram"></i></div><div class="tile t3"><i data-lucide="youtube"></i></div>
    <div class="tile t4"><i data-lucide="bar-chart-3"></i></div><div class="tile t5"><i data-lucide="code-2"></i></div><div class="tile t6"><i data-lucide="bot"></i></div>`;
  const minis = `<div class="mini m1"><span class="muted">Courses</span><b class="acc">${stats.courses}+</b></div><div class="mini m2"><span class="muted">Access</span><b>Lifetime</b></div>`;
  if (!st.hero_image) return `<div class="hero-art"><div class="panel-o"></div><div class="big"><div class="disc"><i data-lucide="graduation-cap"></i></div></div>${tiles}${minis}</div>`;
  // Full-size rectangular picture (not cropped into a circle)
  return `<div class="hero-art rect"><div class="frame"><img src="${e(st.hero_image)}" alt="${e(st.teacher_name || st.site_name)}" loading="eager"></div>
    ${st.teacher_name ? `<div class="teacher-tag"><b>${e(st.teacher_name)}</b>${e(st.teacher_role || 'Lead Mentor')}</div>` : ''}</div>`;
}
const faqList = () => T('faq').trim().split(/\n\s*\n/).map((b) => { const [qq, ...a] = b.trim().split('\n'); return { q: qq.trim(), a: a.join('\n').trim() }; }).filter((x) => x.q);

export async function home() {
  const st = S.settings;
  const [courses, stats, reviews] = await Promise.all([
    q(sb.from('courses').select('id,title,package_id').order('id')),
    q(sb.rpc('public_stats')),
    q(sb.from('reviews').select('*').order('id', { ascending: false }).limit(6)),
  ]);
  const pk = activePackages().map((p) => ({ ...p, courses: courses.filter((c) => c.package_id === p.id) }));
  const strip = T('strip').split(',').map((x) => x.trim()).filter(Boolean);
  const full = st.hero_image && st.hero_layout === 'full';
  const feat = (n, icon) => `<div class="card feat"><div class="ico"><i data-lucide="${icon}"></i></div><h3>${e(T(`f${n}_title`))}</h3><p>${e(T(`f${n}_text`))}</p></div>`;
  const step = (n, icon) => `<div class="step"><span class="n">0${n}</span><div class="ico"><i data-lucide="${icon}"></i></div><h3>${e(T(`s${n}_title`))}</h3><p>${e(T(`s${n}_text`))}</p></div>`;
  return P(`
<div class="hero${full ? ' full' : ''}"><div class="wrap">
  <div><span class="chip"><i class="dot"></i> ${e(T('hero_chip'))}</span>
    <h1>${H('hero_title')}</h1>
    <p class="lead">${e(T('hero_lead'))}</p>
    <div class="ctas"><a class="btn" href="#/checkout">${e(T('hero_btn1'))} <i data-lucide="arrow-right"></i></a><a class="btn alt" href="#packages" data-scroll="packages">${e(T('hero_btn2'))}</a></div></div>
  ${heroArt(st, stats)}
</div>
<div class="marquee"><div class="track">${[0, 1].map(() => strip.map((t, i) => `<span><i data-lucide="${STRIP_ICONS[i % STRIP_ICONS.length]}"></i>${e(t.toUpperCase())}</span>`).join('')).join('')}</div></div></div>

${st.offer_image && st.offer_on !== 'false' ? `<div class="wrap offer-home">${/^https:\/\//.test(st.offer_link || '') || /^#\//.test(st.offer_link || '') ? `<a href="${e(st.offer_link)}">` : '<a href="#/checkout">'}<img src="${e(st.offer_image)}" alt="Offer"></a></div>` : ''}

<section><div class="wrap">
  <div class="sec-title"><span class="eyebrow">${e(T('why_eyebrow'))}</span><h2>${H('why_title')}</h2><p>${e(T('why_sub'))}</p></div>
  <div class="grid g3">${feat(1, 'presentation')}${feat(2, 'layers')}${feat(3, 'award')}</div></div></section>

<section id="packages" style="background:var(--card);border-top:1px solid var(--line);border-bottom:1px solid var(--line)"><div class="wrap">
  <div class="sec-head"><div><span class="eyebrow">${e(T('pk_eyebrow'))}</span><h2>${H('pk_title')}</h2></div><p>${e(T('pk_sub'))}</p></div>
  <div class="pkgs">${pk.map((p) => `<div class="pkg"><a href="#/package/${p.id}" style="color:inherit">${banner(p)}</a><div class="body"><h3>${e(p.name)} Package</h3><div class="inc">INCLUDED COURSES</div>
    <ul>${p.courses.map((c) => `<li>${e(c.title)}</li>`).join('')}</ul>
    <div class="meta"><span><i data-lucide="book-open"></i>${p.courses.length} courses</span><span><i data-lucide="infinity"></i>Lifetime access</span></div>
    <div class="foot"><div class="price">${inr(p.price)}</div><a class="btn sm" href="#/checkout?pkg=${p.id}">Enroll Now <i data-lucide="arrow-right"></i></a></div></div></div>`).join('')}</div>
</div></section>

<section><div class="wrap">
  <div class="sec-title"><span class="eyebrow">Our impact</span><h2>${H('impact_title')}</h2></div>
  <div class="impact">
    <div><div class="ico"><i data-lucide="users"></i></div><b data-count="${stats.students + (parseInt(st.learners_extra, 10) || 0)}">0+</b><div class="lbl">Learners Enrolled</div><div class="sub">and growing every week</div></div>
    <div><div class="ico"><i data-lucide="book-open"></i></div><b data-count="${stats.courses}">0+</b><div class="lbl">Courses</div><div class="sub">updated regularly</div></div>
    <div><div class="ico"><i data-lucide="play-circle"></i></div><b data-count="${stats.lessons}">0+</b><div class="lbl">Video Lessons</div><div class="sub">watch any time</div></div>
    <div><div class="ico"><i data-lucide="package"></i></div><b data-count="${stats.packages}">0+</b><div class="lbl">Packages</div><div class="sub">for every budget</div></div>
  </div></div></section>

<div class="band"><div class="wrap"><div><h2>${e(T('band_title'))}</h2><p>${e(T('band_text'))}</p></div>
  <div class="row"><a class="btn" href="#/checkout">Enroll Now <i data-lucide="arrow-right"></i></a><a class="btn alt" href="#packages" data-scroll="packages">${e(T('hero_btn2'))}</a></div></div></div>

<section><div class="wrap">
  <div class="sec-title"><span class="eyebrow">How it works</span><h2>${H('steps_title')}</h2><p>${e(T('steps_sub'))}</p></div>
  <div class="grid g4">${step(1, 'user-plus')}${step(2, 'search')}${step(3, 'play')}${step(4, 'trophy')}</div></div></section>

${reviews.length ? `<section style="padding-top:0"><div class="wrap"><div class="sec-title"><span class="eyebrow">Reviews</span><h2>${H('reviews_title')}</h2></div>
  <div class="grid g3">${reviews.map((r) => `<div class="review"><div class="stars">${'★'.repeat(r.rating)}<span style="color:var(--line)">${'★'.repeat(5 - r.rating)}</span></div><p>“${e(r.text)}”</p>
  <div class="who"><div class="av">${e(r.name[0].toUpperCase())}</div><div><b style="font-size:14px">${e(r.name)}</b><div class="small muted">${e(r.role)}</div></div></div></div>`).join('')}</div></div></section>` : ''}

<section style="padding-top:${reviews.length ? 20 : 0}px"><div class="wrap faq">
  <div><span class="eyebrow">FAQ</span><h2 style="font-size:clamp(28px,3.4vw,42px);margin:0 0 12px;font-weight:800">${H('faq_title')}</h2>
    <p class="muted">${e(T('faq_sub'))}</p><a class="btn alt" href="#/contact" style="margin-top:12px"><i data-lucide="headphones"></i> Contact support</a></div>
  <div>${faqList().map((f, i) => `<details ${i === 0 ? 'open' : ''}><summary>${e(f.q)}</summary>${rich(f.a)}</details>`).join('')}</div></div></section>

<div class="wrap" style="margin-bottom:80px"><div class="card center" style="padding:56px 24px;background:radial-gradient(500px 220px at 50% 0,rgba(109,40,217,.12),transparent 70%),var(--card)">
  <h2 style="font-size:clamp(26px,3vw,36px);margin:0 0 18px;font-weight:800">${e(T('cta_title'))}</h2><a class="btn" href="#/checkout">${e(T('cta_btn'))} <i data-lucide="arrow-right"></i></a></div></div>`);
}

// ---------------- Package ----------------
export async function pkg({ id }) {
  const p = activePackages().find((x) => String(x.id) === id);
  if (!p) return message('Not found', 'Package not found.');
  setTimeout(() => track('view_item', { ecommerce: { currency: 'INR', value: p.price, items: gtmItem(p) } }), 0);
  const courses = await q(sb.from('courses').select('*').order('id'));
  const own = courses.filter((c) => c.package_id === p.id);
  const lower = activePackages().filter((x) => x.sort < p.sort).map((l) => ({ ...l, courses: courses.filter((c) => c.package_id === l.id) }));
  return P(`<section style="padding-top:50px"><div class="wrap"><div class="grid" style="grid-template-columns:minmax(0,1.3fr) minmax(280px,1fr);align-items:start">
    <div><span class="eyebrow">Package</span><h1 style="font-size:clamp(32px,4vw,48px);margin:0 0 6px;font-weight:800">${e(p.name)} <span class="acc">Package</span></h1><p class="muted">${e(p.tagline)}</p>
      <h2 style="margin-top:34px">Included courses</h2>
      <div class="grid g2">${own.map((c) => `<div class="card feat"><div class="ico"><i data-lucide="book-open"></i></div><h3>${e(c.title)}</h3><p>${e(c.description)}</p></div>`).join('')}</div>
      ${lower.length ? `<h2 style="margin-top:34px">Also included</h2><div class="grid g2">${lower.map((l) => `<div class="card"><b>${e(l.name)} Package</b><ul class="muted small" style="margin-bottom:0">${l.courses.map((c) => `<li>${e(c.title)}</li>`).join('')}</ul></div>`).join('')}</div>` : ''}</div>
    <div class="pkg" style="position:sticky;top:96px">${banner(p)}<div class="body"><div class="price" style="font-size:34px">${inr(p.price)}</div>
      <ul style="margin-top:12px"><li>Lifetime access</li><li>${own.length} new courses</li>${lower.length ? '<li>All lower package courses</li>' : ''}<li>Affiliate links included</li></ul>
      <a class="btn block" href="#/checkout?pkg=${p.id}">Enroll Now <i data-lucide="arrow-right"></i></a></div></div>
  </div></div></section>`);
}

export const message = (title, msg) => P(`<div class="page-hero" style="padding:120px 0"><div class="wrap"><h1>${e(title)}</h1><p>${e(msg)}</p><a class="btn" href="#/" style="margin-top:20px">Go home</a></div></div>`);

export function about() {
  const box = (n, icon) => `<div class="card feat"><div class="ico"><i data-lucide="${icon}"></i></div><h3>${e(T(`a${n}_title`))}</h3><p>${e(T(`a${n}_text`))}</p></div>`;
  return P(`<div class="page-hero"><div class="wrap"><span class="eyebrow">About us</span><h1>${H('about_title')}</h1><p>${e(T('about_lead'))}</p></div></div>
  <section style="padding-top:30px"><div class="wrap"><div class="grid g3">${box(1, 'target')}${box(2, 'eye')}${box(3, 'heart-handshake')}</div>
  ${T('about_body').trim() ? `<div class="prose" style="margin-top:40px">${rich(T('about_body'))}</div>` : ''}</div></section>`);
}
export function contact() {
  const st = S.settings;
  return P(`<div class="page-hero"><div class="wrap"><span class="eyebrow">Contact</span><h1>${H('contact_title')}</h1><p>${e(T('contact_lead'))}</p></div></div>
  <section style="padding-top:30px"><div class="wrap"><div class="grid g3">
    <div class="card feat"><div class="ico"><i data-lucide="mail"></i></div><h3>Email</h3><p><a href="mailto:${e(st.support_email)}">${e(st.support_email)}</a></p></div>
    <div class="card feat"><div class="ico"><i data-lucide="phone"></i></div><h3>Phone</h3><p>${e(st.support_phone)}</p></div>
    <div class="card feat"><div class="ico"><i data-lucide="message-circle"></i></div><h3>WhatsApp</h3><p>Fastest way to reach us.</p><a class="btn sm green" style="margin-top:12px" target="_blank" rel="noopener" href="https://wa.me/${e(st.whatsapp)}">Chat on WhatsApp</a></div>
  </div>${st.address ? `<div class="card" style="margin-top:20px"><div class="contact-line"><i data-lucide="map-pin"></i><span>${e(st.address)}</span></div></div>` : ''}</div></section>`);
}
export function legal({ slug }) {
  const title = { terms: 'Terms & Conditions', privacy: 'Privacy Policy', refund: 'Refund Policy' }[slug];
  const own = edited(slug);
  return P(`<div class="page-hero"><div class="wrap"><span class="eyebrow">Legal</span><h1>${title}</h1></div></div>
  <section style="padding-top:20px"><div class="wrap prose">${own ? '' : (S.me && S.me.role === 'admin' ? '<p class="flash error">Admin note: this is template text. Edit it in Admin → Website Editor → Legal pages.</p>' : '')}${rich(T(slug))}</div></section>`);
}

// ---------------- Auth ----------------
const authLeft = (eyebrow, heading, sub) => `<div class="left"><span class="eyebrow">${eyebrow}</span><h1>${heading}</h1><p class="muted" style="max-width:440px">${sub}</p>
  <div class="pts"><div class="pt"><div class="ico"><i data-lucide="play-circle"></i></div><div><b>Recorded video lessons</b><span>Learn at your own pace, on any device</span></div></div>
  <div class="pt"><div class="ico"><i data-lucide="clipboard-check"></i></div><div><b>Practical tasks</b><span>Apply every skill right away</span></div></div>
  <div class="pt"><div class="ico"><i data-lucide="link"></i></div><div><b>Built-in affiliate program</b><span>Earn on every direct referral</span></div></div></div></div>`;

export async function afterLogin() {
  await loadMe();
  if (!S.me) return go('#/');
  if (S.me.status === 'blocked') { await sb.auth.signOut(); toast('Account blocked. Contact support.', 'error'); return go('#/login'); }
  const next = sessionStorage.getItem('afx_next'); sessionStorage.removeItem('afx_next');
  if (S.me.role === 'admin') return go(next || '#/admin');
  if (S.me.status !== 'active') return go('#/checkout');
  go(next || '#/user/dashboard');
}

export function login() {
  return P(`<div class="auth">${authLeft('Sign in', TH('Welcome back to your [learning journey]'), 'Continue your courses, check your earnings and share your links.')}
  <div class="formside"><form class="form" id="f-login"><span class="eyebrow">Account</span><h2>Sign in</h2><p class="muted small" style="margin:0">Welcome back! Please enter your details.</p>
    <label for="em">Email address</label><div class="inp"><i data-lucide="mail"></i><input id="em" name="email" type="email" required autocomplete="email" placeholder="you@example.com"></div>
    <label for="pw">Password</label><div class="inp"><i data-lucide="lock"></i><input id="pw" name="password" type="password" required autocomplete="current-password" placeholder="Enter your password"></div>
    <div class="row between small" style="margin-top:12px"><a href="#/forgot">Forgot password?</a><a href="#/contact">Contact support</a></div>
    <button class="btn block" style="margin-top:20px">Sign in <i data-lucide="arrow-right"></i></button>
    <p class="small muted center" style="margin-bottom:0">Don't have an account? <a href="#/checkout">Sign Up</a></p></form></div></div>`, () => {
    onSubmit('#f-login', async (d) => {
      const { error } = await sb.auth.signInWithPassword({ email: d.email.trim(), password: d.password });
      if (error) throw new Error(/confirm/i.test(error.message) ? 'Please confirm your email first (check your inbox).' : 'Wrong email or password.');
      await afterLogin();
    });
  });
}
export function forgot() {
  return P(`<div class="auth">${authLeft('Reset', TH('Forgot your [password?]'), "Enter your email and we'll send you a link to set a new password.")}
  <div class="formside"><form class="form" id="f-forgot"><span class="eyebrow">Account</span><h2>Reset password</h2>
    <label for="em">Email address</label><div class="inp"><i data-lucide="mail"></i><input id="em" name="email" type="email" required placeholder="you@example.com"></div>
    <button class="btn block" style="margin-top:20px">Send reset link</button><p class="small muted center"><a href="#/login">Back to sign in</a></p></form></div></div>`, () => {
    onSubmit('#f-forgot', async (d) => {
      await q(sb.auth.resetPasswordForEmail(d.email.trim(), { redirectTo: SITE }));
      toast('If that email has an account, a reset link is on its way.');
    });
  });
}
export function reset() {
  return P(`<div class="auth">${authLeft('Reset', TH('Set a new [password]'), 'Choose a strong password you have not used before.')}
  <div class="formside"><form class="form" id="f-reset"><h2>New password</h2>
    <label for="pw">New password</label><div class="inp"><i data-lucide="lock"></i><input id="pw" name="password" type="password" minlength="8" required autocomplete="new-password"></div>
    <button class="btn block" style="margin-top:20px">Save password</button></form></div></div>`, () => {
    onSubmit('#f-reset', async (d) => {
      await q(sb.auth.updateUser({ password: d.password }));
      toast('Password updated.'); await afterLogin();
    });
  });
}

// ---------------- Checkout ----------------
export async function checkout(_, query) {
  await loadMe();
  if (S.me && S.me.status === 'active') { go('#/user/upgrade'); return null; }
  const pk = activePackages();
  const sel = pk.find((p) => String(p.id) === query.get('pkg')) || pk[0];
  const ref = localStorage.getItem('afx_ref') || '';
  const refName = ref ? await q(sb.rpc('referrer_name', { p_code: ref })).catch(() => null) : null;
  const opts = pk.map((p) => `<option value="${p.id}" data-price="${p.price}" ${sel && p.id === sel.id ? 'selected' : ''}>${e(p.name)} Package — ${inr(p.price)}</option>`).join('');
  const pending = S.me && S.me.status === 'pending';
  return P(`<div class="auth">${authLeft('Sign up', TH('Start your [learning journey] today'), 'Create your account, pick a package and get instant access after payment.')}
  <div class="formside"><form class="form" id="f-checkout"><span class="eyebrow">Checkout</span>
    <h2>${pending ? 'Complete your enrollment' : 'Create your account'}</h2><p class="muted small" style="margin:0">${pending ? `Signed in as ${e(S.me.email)}. Pick your package and pay.` : 'Fill your details and continue to secure payment.'}</p>
    <label for="pkg">Package</label><div class="inp"><i data-lucide="package"></i><select name="package_id" id="pkg">${opts}</select></div>
    ${pending ? '' : `
    <label for="nm">Full name</label><div class="inp"><i data-lucide="user"></i><input id="nm" name="name" required autocomplete="name" placeholder="Your full name"></div>
    <label for="em">Email address</label><div class="inp"><i data-lucide="mail"></i><input id="em" name="email" type="email" required autocomplete="email" placeholder="you@example.com"></div>
    <label for="ph">Mobile number</label><div class="inp"><i data-lucide="phone"></i><input id="ph" name="phone" inputmode="numeric" required placeholder="10-digit mobile" autocomplete="tel"></div>
    <label for="pw">Create password</label><div class="inp"><i data-lucide="lock"></i><input id="pw" name="password" type="password" minlength="8" required autocomplete="new-password" placeholder="At least 8 characters"></div>
    <label for="rc">Referral code <span class="muted small">(optional)</span></label><div class="inp"><i data-lucide="ticket"></i><input id="rc" name="ref_code" value="${e(ref)}" placeholder="e.g. AF-12345"></div>
    ${refName ? `<p class="small" style="margin:8px 0 0"><i data-lucide="badge-check" style="width:14px;height:14px;color:#16a34a;vertical-align:-2px"></i> Referred by <b>${e(refName)}</b></p>` : ''}`}
    <div class="summary row between"><span class="muted">Total payable</span><b id="total" style="font-size:22px" class="acc">${sel ? inr(sel.price) : ''}</b></div>
    <button class="btn block" style="margin-top:18px">Continue to payment <i data-lucide="arrow-right"></i></button>
    ${pending ? '<p class="small muted center"><a href="#/checkout" id="lo2">Use a different account</a></p>' : '<p class="small muted center" style="margin-bottom:0">Already have an account? <a href="#/login">Sign in</a> · By continuing you agree to our <a href="#/terms">Terms</a></p>'}
  </form></div></div>`, () => {
    const s = document.getElementById('pkg'), t = document.getElementById('total');
    s.onchange = () => (t.textContent = inr(s.selectedOptions[0].dataset.price));
    const lo2 = document.getElementById('lo2');
    if (lo2) lo2.onclick = async (ev) => { ev.preventDefault(); await sb.auth.signOut(); S.me = null; go('#/checkout'); };
    onSubmit('#f-checkout', async (d) => {
      if (!S.me) {
        const phone = String(d.phone || '').replace(/\D/g, '').slice(-10);
        if (!/^[6-9]\d{9}$/.test(phone)) throw new Error('Enter a valid 10-digit mobile number.');
        const refCode = String(d.ref_code || '').trim().toUpperCase();
        if (refCode && !(await q(sb.rpc('referrer_name', { p_code: refCode })))) throw new Error('Referral code not found. Leave it empty or check it.');
        const { data, error } = await sb.auth.signUp({ email: d.email.trim(), password: d.password,
          options: { emailRedirectTo: SITE, data: { name: d.name.trim(), phone, ref_code: refCode } } });
        if (error) throw new Error(/registered|exists/i.test(error.message) ? 'This email already has an account. Please sign in.' : error.message);
        track('sign_up', { method: 'email' });
        if (!data.session) {
          sessionStorage.setItem('afx_next', '#/checkout?pkg=' + d.package_id);
          document.querySelector('.formside').innerHTML = `<div class="form center"><div class="ico" style="margin:0 auto 14px"><i data-lucide="mail-check"></i></div><h2>Check your email</h2>
            <p class="muted">We sent a confirmation link to <b>${e(d.email)}</b>. Click it, then sign in to finish your payment.</p><a class="btn" href="#/login">Go to sign in</a></div>`;
          window.lucide.createIcons(); return;
        }
        await loadMe();
      }
      const orderId = await q(sb.rpc('create_order', { p_package: Number(d.package_id) }));
      go('#/pay/' + orderId);
    });
  });
}

// ---------------- Payment ----------------
// Tell Google Tag Manager about a payment the server has confirmed (once per order).
function bought(order, pk) {
  try { if (localStorage.getItem('afx_gtm_' + order.id)) return; localStorage.setItem('afx_gtm_' + order.id, '1'); } catch (_) {}
  track('purchase', { ecommerce: { transaction_id: String(order.id), currency: 'INR', value: order.amount, items: gtmItem(pk) } });
}
export async function pay({ id }) {
  await loadMe();
  if (!S.me) { sessionStorage.setItem('afx_next', '#/pay/' + id); go('#/login'); return null; }
  const order = await q(sb.from('orders').select('*').eq('id', id).maybeSingle());
  if (!order) return message('Not found', 'Order not found.');
  if (order.status === 'paid') { go('#/user/dashboard'); return null; }
  const pk = S.packages.find((p) => p.id === order.package_id) || {};
  // Came back after paying (browser closed / verification missed)? Ask Razorpay first.
  if (order.gateway_order_id && await q(sb.rpc('sync_payment', { p_order: order.id })).catch(() => false)) {
    bought(order, pk); await loadMe(); toast('Payment received! Your package is active.'); go('#/user/dashboard'); return null;
  }
  let info;
  try { info = await q(sb.rpc('start_payment', { p_order: order.id })); } catch (err) { return message('Payment unavailable', errMsg(err)); }
  return P(`<div class="wrap" style="padding:70px 22px"><div class="card center" style="max-width:520px;margin:0 auto;padding:36px;border-radius:22px">
    <div class="ico" style="margin:0 auto 14px"><i data-lucide="shield-check"></i></div><h1 style="margin:0">Complete payment</h1>
    <p class="muted">${order.type === 'upgrade' ? 'Upgrade to' : 'Package:'} <b>${e(pk.name)}</b></p>
    <div style="font-size:40px;font-weight:800;margin:10px 0 20px">${inr(order.amount)}</div>
    ${info.mode === 'demo' ? `<p class="flash error small">DEMO MODE — no real money is taken. Turn off demo mode in Admin → Settings before launch.</p><button class="btn block" id="paybtn">Simulate successful payment</button>`
      : `<button class="btn block" id="paybtn">Pay ${inr(order.amount)} securely</button><p class="small muted" id="msg">UPI · Cards · Netbanking · Wallets — powered by Razorpay</p>`}
  </div></div>`, () => {
    const btn = document.getElementById('paybtn');
    const done = async () => { if (info.mode !== 'demo') bought(order, pk); await loadMe(); toast('Payment successful! Your package is active.'); go('#/user/dashboard'); };
    if (info.mode === 'demo') {
      btn.onclick = async () => { btn.disabled = true; try { await q(sb.rpc('demo_pay', { p_order: order.id })); await done(); } catch (err) { toast(errMsg(err), 'error'); btn.disabled = false; } };
      return;
    }
    btn.onclick = async () => {
      track('begin_checkout', { ecommerce: { currency: 'INR', value: order.amount, items: gtmItem(pk) } });
      await loadScript('https://checkout.razorpay.com/v1/checkout.js');
      new window.Razorpay({
        key: info.key, amount: info.amount, currency: 'INR', order_id: info.gateway_order_id,
        name: S.settings.site_name, description: pk.name + ' Package',
        prefill: { name: S.me.name, email: S.me.email, contact: S.me.phone }, theme: { color: '#6d28d9' },
        handler: async (r) => {
          document.getElementById('msg').textContent = 'Verifying payment…';
          const ok = await q(sb.rpc('verify_payment', { p_order: order.id, p_payment_id: r.razorpay_payment_id, p_signature: r.razorpay_signature })).catch(() => false)
            || await q(sb.rpc('sync_payment', { p_order: order.id })).catch(() => false);
          if (ok) await done(); else document.getElementById('msg').textContent = 'Payment could not be verified. If money was deducted, contact support with payment ID ' + r.razorpay_payment_id;
        },
      }).open();
    };
  });
}
