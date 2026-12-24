// Every piece of website text the admin can change in Admin → Website Editor.
// Stored in the settings table as txt_<key>. Empty = the default below.
// {site} is replaced with the site name. [word] is shown in the accent colour.

export const TEXT = {
  // Home — hero
  hero_chip: "India's practical skills platform",
  hero_title: 'Learn Skills Today, Build Your [Income] Tomorrow',
  hero_lead: 'Step-by-step digital skill programs in marketing, communication, finance and tech. Learn at your own pace, build real work, and grow from anywhere.',
  hero_btn1: 'Start Learning Now',
  hero_btn2: 'View Courses',
  strip: 'Recorded lessons, Practical tasks, Affiliate program, Learn on mobile, Lifetime access, Certificate of completion, Upgrade anytime, Secure payments',
  // Home — why us
  why_eyebrow: 'Why choose us',
  why_title: 'Reach Your Goals With [{site}]',
  why_sub: 'Everything you need to go from beginner to confident, in one place.',
  f1_title: 'Mentor-Made Lessons', f1_text: 'Lessons built by practitioners who do this work every day, explained in simple language.',
  f2_title: 'Structured Programs', f2_text: 'Every package is a clear path: watch, practise the task, move to the next skill.',
  f3_title: 'Completion Certificate', f3_text: 'Show what you learned with a certificate you can share on your profile and resume.',
  // Home — packages, impact, band
  pk_eyebrow: 'Packages',
  pk_title: 'Pick Your [Package]',
  pk_sub: 'Choose the package that fits your goals and budget. Upgrade later by paying only the difference.',
  impact_title: 'Growing Every Day, [Built on Results]',
  band_title: 'Ready to level up your skills?',
  band_text: 'Join {site} today and learn from people who do the work.',
  // Home — steps
  steps_title: 'Begin Your [Learning Journey] Today',
  steps_sub: 'Four simple steps from sign-up to new skills.',
  s1_title: 'Create Your Account', s1_text: 'Sign up in a minute with your name, email and mobile number.',
  s2_title: 'Pick a Package', s2_text: 'Compare packages and choose the skills you want to learn first.',
  s3_title: 'Learn Step by Step', s3_text: 'Watch recorded lessons and complete the practical tasks.',
  s4_title: 'Apply & Grow', s4_text: 'Use your skills for work, freelancing or your own business.',
  reviews_title: 'What Our [Learners Say]',
  // Home — FAQ + closing
  faq_title: 'Common [Questions]',
  faq_sub: "Can't find your answer? Our team is happy to help.",
  faq: `What is {site}?
{site} is an online learning platform with recorded courses on digital marketing, communication, personal finance and technology.

What do I get after paying?
Instant access to every course in your package and all packages below it, for life, from your dashboard.

Can I upgrade later?
Yes. Upgrade to any higher package from your dashboard by paying only the price difference.

How does the affiliate program work?
Every member gets a referral code and links. When someone buys through your link you earn the active commission for that package. When a member you referred makes a sale, you also earn a smaller passive commission. You can earn up to the commission of your own package.

How do I withdraw my earnings?
Add your UPI ID or bank details in your profile and send a withdrawal request. Our team processes it manually.`,
  cta_title: 'Ready to transform your career?',
  cta_btn: 'Get started today',
  // Footer
  footer_about: '{site} is an online learning platform that helps you master practical digital skills and grow your income.',
  footer_note: 'Results depend on individual effort. No income is guaranteed.',
  // About / contact
  about_title: 'About [{site}]',
  about_lead: 'An online learning platform focused on practical digital skills: marketing, communication, personal finance and technology.',
  a1_title: 'Our mission', a1_text: 'Make job-ready and business-ready skills affordable for every student and working person in India.',
  a2_title: 'Our vision', a2_text: 'A country where anyone with a phone and the will to learn can build a skill that pays.',
  a3_title: 'How we teach', a3_text: 'Short recorded lessons, clear practical tasks, and upgrades that build on what you already learned.',
  about_body: '',
  contact_title: 'Get in [touch]',
  contact_lead: "Questions about packages, payments or your account? We're here to help.",
  // Legal pages
  terms: `## 1. Using {site}
By creating an account you agree to these terms. You must give correct details and keep your password private. One account is for one person.

## 2. Courses and access
After successful payment you get access to the courses of your package and lower packages for as long as the platform runs. Content is for your personal learning; sharing, downloading or reselling it is not allowed.

## 3. Affiliate program
Members can share referral links. When a buyer pays through your link you earn the active commission for that package. When a member you referred makes a sale, you earn the passive commission for that package. Commission is limited to that of your own package: if you sell a higher package than yours, you get the commission of the package you own and the company keeps the rest. Commission is credited only after the buyer's payment is confirmed. Earnings depend entirely on your own effort; no income is promised or guaranteed. Spam, false claims or misleading promotion will lead to account suspension and loss of unpaid commission.

## 4. Payouts
Withdrawals are processed manually to the UPI or bank account in your profile, subject to the minimum amount and applicable taxes (TDS where required).

## 5. Contact
{email} · {phone}`,
  privacy: `## What we collect
Name, email, mobile number, profile photo (if you add one), payment references and, if you add them, payout details (UPI or bank).

## How we use it
To run your account, deliver courses, process payments and commissions, and email you about your account (welcome, payments, password changes, payouts). Payments are processed by Razorpay; we do not store card details.

## Sharing
Your name, photo, email, phone, package and join date are visible to the member who referred you. If you appear on the leaderboard, other members see your name, photo and commission total. We do not sell your data.

## Analytics
Public pages may use Google Tag Manager and Google or Meta measurement tags, which can set cookies, to count visits, sign-ups and purchases. We do not send them your name, email, phone or payout details.

## Contact
To update or delete your data, write to {email}.`,
  refund: `## Refunds
Because course access is digital and given instantly, purchases are generally non-refundable. If you were charged twice or paid but did not get access, contact us within 7 days and we will fix it or refund the extra amount to the original payment method within 7–10 working days.

## Contact
{email} · {phone}`,
};

// Layout of the Admin → Website Editor. [key, label, kind]  kind: line (default) | text | rich
export const EDITOR = [
  { id: 'hero', title: 'Home — top section', fields: [['hero_chip', 'Small label above the heading'], ['hero_title', 'Main heading', 'text'], ['hero_lead', 'Text under the heading', 'text'],
    ['hero_btn1', 'Main button'], ['hero_btn2', 'Second button'], ['strip', 'Scrolling strip (comma separated)', 'text']] },
  { id: 'why', title: 'Home — Why choose us', fields: [['why_eyebrow', 'Small label'], ['why_title', 'Heading'], ['why_sub', 'Sub text', 'text'],
    ['f1_title', 'Box 1 title'], ['f1_text', 'Box 1 text', 'text'], ['f2_title', 'Box 2 title'], ['f2_text', 'Box 2 text', 'text'], ['f3_title', 'Box 3 title'], ['f3_text', 'Box 3 text', 'text']] },
  { id: 'pk', title: 'Home — Packages, numbers & banner', fields: [['pk_eyebrow', 'Packages label'], ['pk_title', 'Packages heading'], ['pk_sub', 'Packages text', 'text'],
    ['impact_title', 'Numbers section heading'], ['band_title', 'Purple banner heading'], ['band_text', 'Purple banner text', 'text']] },
  { id: 'steps', title: 'Home — How it works', fields: [['steps_title', 'Heading'], ['steps_sub', 'Sub text'], ['s1_title', 'Step 1 title'], ['s1_text', 'Step 1 text', 'text'],
    ['s2_title', 'Step 2 title'], ['s2_text', 'Step 2 text', 'text'], ['s3_title', 'Step 3 title'], ['s3_text', 'Step 3 text', 'text'], ['s4_title', 'Step 4 title'], ['s4_text', 'Step 4 text', 'text'], ['reviews_title', 'Reviews heading']] },
  { id: 'faq', title: 'Home — FAQ & last section', fields: [['faq_title', 'FAQ heading'], ['faq_sub', 'FAQ text'], ['faq', 'Questions — first line is the question, next lines the answer, blank line between questions', 'rich'],
    ['cta_title', 'Last section heading'], ['cta_btn', 'Last section button']] },
  { id: 'footer', title: 'Footer', fields: [['footer_about', 'About text', 'text'], ['footer_note', 'Bottom note']] },
  { id: 'about', title: 'About page', fields: [['about_title', 'Heading'], ['about_lead', 'Intro', 'text'], ['a1_title', 'Box 1 title'], ['a1_text', 'Box 1 text', 'text'],
    ['a2_title', 'Box 2 title'], ['a2_text', 'Box 2 text', 'text'], ['a3_title', 'Box 3 title'], ['a3_text', 'Box 3 text', 'text'], ['about_body', 'Extra story text below the boxes (optional)', 'rich']] },
  { id: 'contact', title: 'Contact page', fields: [['contact_title', 'Heading'], ['contact_lead', 'Intro', 'text']] },
  { id: 'legal', title: 'Legal pages', fields: [['terms', 'Terms & Conditions', 'rich'], ['privacy', 'Privacy Policy', 'rich'], ['refund', 'Refund Policy', 'rich']] },
];
