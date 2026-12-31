/* ভাড়া কত? — programmatic SEO পৃষ্ঠা জেনারেটর (node seo/generate.js)
 * রুট ডেটা থেকে corridor/hub/FAQ পৃষ্ঠা, JSON-LD, sitemap ও OG তৈরি করে।
 * ব্রাউজার-নিরাপদ: corridor পৃষ্ঠায় ছোট inline loader দিয়ে ভাড়া উইজেট হাইড্রেট হয়;
 * ভুল হলে উইজেট লুকানো থাকে → CLS শূন্য।
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'seo');
/* generated pages must sit at site-root /routes/*.html so canonicals
   (/routes/...) and relative ../ links (../index.html, ../style.css) resolve */
const ROUTES_DIR = path.join(ROOT, 'routes');
const SITE = 'https://vara-koto-bd.vercel.app';
const TODAY = '2026-12-30';

require(path.join(ROOT, 'data', 'routes.js'));
const FL = require(path.join(ROOT, 'logic.js'));
const ROUTES = globalThis.BUS_ROUTES;
const DHAKA = ROUTES.filter((r) => r.city === 'ঢাকা');
const CTG = ROUTES.filter((r) => r.city === 'চট্টগ্রাম');

/* ---------- রুট খোঁজার হেল্পার ---------- */
function findStop(route, name) {
  const compactName = FL.compact(name);
  let i = route.stops.findIndex((s) => s.name === name);
  if (i !== -1) return i;
  return route.stops.findIndex((s) => FL.compact(s.name) === compactName);
}

function findDirect(from, to) {
  const out = [];
  ROUTES.forEach((route) => {
    const fi = findStop(route, from);
    const ti = findStop(route, to);
    if (fi === -1 || ti === -1 || fi === ti) return;
    const trip = FL.tripInfo(route, fi, ti);
    if (!trip) return;
    out.push({ route: route, from: trip.from, to: trip.to, trip: trip });
  });
  out.sort((a, b) => a.trip.distanceKm - b.trip.distanceKm);
  const bestKm = out.length ? out[0].trip.distanceKm : null;
  out.forEach((x) => { x.best = x.trip.distanceKm === bestKm; });
  return out;
}

function routesServing(name, city) {
  const out = [];
  ROUTES.filter((r) => r.city === city).forEach((route) => {
    const i = findStop(route, name);
    if (i !== -1) out.push({ route: route, index: i });
  });
  return out;
}

/* একবার বাস বদলে যাওয়ার উপায় খোঁজে —
   transfer-stop ধরে একই রুটের অন্য দিক থেকেও খোঁজে (উত্তরা–সায়েদাবাদ-র
   মতো যে জোড়া দুই রুটের "মূল" স্টপ-পাঠে সরাসরি মেলে না)। */
function transferSearch(from, to, city) {
  const serving = (name) => routesServing(name, city).map((s) => s.route);
  const fromRoutes = serving(from);
  const toRoutes = serving(to);
  const stopNames = new Set();
  fromRoutes.forEach((r) => r.stops.forEach((s) => stopNames.add(s.name)));
  toRoutes.forEach((r) => r.stops.forEach((s) => stopNames.add(s.name)));
  const candidates = Array.from(stopNames)
    .filter((n) => FL.compact(n) !== FL.compact(from) && FL.compact(n) !== FL.compact(to));
  let best = null;
  function consider(transferName, ra, ia, rb, ib, fi, ti) {
    if (String(ra.no) === String(rb.no)) return;
    const t1 = FL.tripInfo(ra, fi, ia);
    const t2 = FL.tripInfo(rb, ib, ti);
    if (!t1 || !t2) return;
    const cand = {
      transferName: transferName,
      firstRouteNo: ra.no,
      secondRouteNo: rb.no,
      totalKm: Math.round((t1.distanceKm + t2.distanceKm) * 100) / 100,
      totalFare: t1.fare + t2.fare,
      firstFare: t1.fare,
      secondFare: t2.fare,
    };
    if (!best || cand.totalKm < best.totalKm ||
      (cand.totalKm === best.totalKm && cand.totalFare < best.totalFare)) best = cand;
  }
  candidates.forEach((transferName) => {
    fromRoutes.forEach((ra) => {
      const fi = findStop(ra, from);
      const ia = findStop(ra, transferName);
      if (fi === -1 || ia === -1) return;
      toRoutes.forEach((rb) => {
        const ti = findStop(rb, to);
        const ib = findStop(rb, transferName);
        if (ti === -1 || ib === -1) return;
        consider(transferName, ra, ia, rb, ib, fi, ti);
        // same transfer stop, but boarding the OTHER direction of rb
        const rbEnd = rb.stops.length - 1;
        if (ib === rbEnd || ib === 0) return;
        consider(transferName, rb, ib, ra, ia, ti, fi);
      });
    });
  });
  return best;
}

/* ---------- slug (Bengali অক্ষর বাদ দিয়ে English-only, অক্ষর-নির্ভর) ---------- */
function slug(name) {
  const map = {
    'মিরপুর': 'mirpur',
    'মতিঝিল': 'motijheel',
    'ধানমন্ডি': 'dhanmondi',
    'গুলিস্তান': 'gulistan',
    'ফার্মগেট': 'farmgate',
    'এয়ারপোর্ট': 'airport',
    'বিমানবন্দর': 'airport',
    'নিউ মার্কেট': 'new-market',
    'চকবাজার': 'chawkbazar',
    'কর্ণফুলী ব্রীজ': 'kornofuli-bridge',
    'বহদ্দারহাট': 'bahaddarhat',
    'মুরাদপুর': 'muradpur',
    'অক্সিজেন': 'oxygen',
    'ফতেয়াবাদ': 'fatehabad',
    'ভাটিয়ারী': 'bhatiary',
    'সী বিচ': 'sea-beach',
    'কোতোয়ালী মোড়': 'kothawali-mor',
    'আলফাডাঙ্গা': 'alphabadanga',
    'লালদিঘীর পাড়': 'laldighi-par',
    'মিরপুর-১২': 'mirpur-12',
    'মিরপুর-১০': 'mirpur-10',
    'মিরপুর-২': 'mirpur-2',
    'মিরপুর-১': 'mirpur-1',
    'মিরপুর-১৪': 'mirpur-14',
    'মিরপুর ডিওএইচ এস': 'mirpur-dohhs',
    'মিরপুর রূপনগর': 'mirpur-rupnagar',
    'গাবতলী': 'gabtoli',
    'সাভার': 'savar',
    'সায়েদাবাদ': 'saydabad',
    'সায়দাবাদ': 'saydabad',
    'মহাখালী': 'mohakhali',
    'কমলাপুর': 'kamalapur',
    'সদরঘাট': 'sadarghat',
    'কাকরাইল': 'kakkraill',
    'মগবাজার': 'moghambazar',
    'উত্তরা': 'uttara',
    'কুড়িল বিশ্বরোড': 'kuril-bishabroad',
    'রামপুরা': 'rampura',
    'আগারগাঁও': 'agargaon',
    'শ্যামলী': 'shamoli',
    'আজিমপুর': 'azimpur',
    'নন্দনপার্ক': 'nandankar',
    'কালশী': 'kalshi',
    'কাঁচপুর ব্রীজ': 'kachpur-bridge',
    'সাইনবোর্ড': 'signboard',
    'পল্লবী': 'pallabi',
    'মোহাম্মদপুর': 'mohammadpur',
    'বনানী': 'banani',
    'খিলগাঁও': 'khilgaon',
    'ধানমন্ডি-১৫': 'dhanmondi-15',
    'খিলক্ষেত': 'khilkhet',
    'কাকলি': 'kakli',
    'কাকলী': 'kakli',
    'কামারপাড়া': 'kamarpara',
    'আব্দুল্লাহপুর': 'abdullahpur',
    'আব্দুল্লাহুপুর': 'abdullahpur',
    'আসব্দুল্লাহপুর': 'abdullahpur',
    'আসব্দুল্লাহুরপুর': 'abdullahpur',
    'আব্দুল্লাহুরপুর': 'abdullahpur',
    'বসুন্ধরা': 'boshondhara',
    'নর্দ্দা': 'north-da',
    'নর্দা': 'north-da',
    'রাজলক্ষ্মী': 'ratchlakshmi',
    'রাজলক্ষ্মী': 'ratchlakshmi',
    'তিতুমীর কলেজ': 'titumir-college',
    'নতুন বাজার': 'nuttonbazar',
    'বাড়ী': 'badda',
    'বাসবা': 'basabao',
    'বাসাব': 'basabao',
    'ঝিগাতলা': 'jigatala',
    'বসিলা': 'boosila',
    'ঘাটারচর': 'gatchar',
    'মোহাম্মদপুর শিয়া মসজিদ': 'mohammadpur-shia-masjid',
    'শিশুমেলা': 'shishumela',
    'শনিরআখড়া': 'shonirakhara',
    'শনির আখড়া': 'shonirakhara',
    'মদনপুর': 'modonpur',
    'মদনগঞ্জ': 'modongonj',
    'মেঘনাঘাট': 'meghna-ghat',
    'মেঘনা ঘাট': 'meghna-ghat',
    'পলাশী': 'palashishori',
    'ইডেন কলেজ': 'iden-college',
    'বুয়েট': 'buet',
    'বুয়েট টিটিএনবি': 'buet-tatan-bi',
    'শাহী': 'shahi',
    'শনির': 'shonir',
    'পূরবী': 'purbi',
    'ইকুরিয়া': 'ikuriya',
    'পোস্তগোলা': 'poshtogola',
    'পোস্টগোলা': 'poshtogola',
    'সোনারগাঁ': 'sonargaon',
    'সোনারগাও': 'sonargaon',
    'মৌচাক': 'mouchak',
    'সাতরাতা': 'shatorota',
    'সাতরাটা': 'shatorota',
    'শাহবাগ': 'shahbag',
    'আদাবর': 'adabor',
    'আমিনবাগ': 'aminnagor',
    'আশুলিয়া': 'ashulia',
    'আশুলিয়া': 'ashulia',
    'আশুলিয়া বাজার': 'ashulia-bazaar',
    'আশুলিয়া (সাভার)': 'ashulia',
    'নবীনগর': 'nobinagar',
    'নবীনগর (সাভার)': 'nobinagar',
    'হেমায়েতপুর': 'hemayetpur',
    'ইপিজেড': 'epz',
    'কালিয়াকৈর': 'kalia-khair',
    'চৌরাস্তা': 'chourasta',
    'চৌঃ': 'chour',
    'টঙ্গীবাজার': 'tongibazar',
    'চেরাগআলী': 'cherragali',
    'গাজীপুর': 'gajipur',
    'কামারগঞ্জ': 'kamar-gonj',
    'মাওয়া': 'mawa',
    'মাওয়া ফেরীঘাট': 'mawa',
    'ফার্মগেট': 'farmgate',
    'ফার্মগেট': 'farmgate',
    'খিলগাও': 'khilgaon',
    'খিলগাঁও': 'khilgaon',
    'আশ্রাফপুর': 'asharofp',
    'শহীদ': 'shahid',
  };
  if (map[name]) return map[name];
  const en = FL.toEnDigits(String(name)).toLowerCase();
  let s = en
    .replace(/[()]/g, ' ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return s || 'stop';
}

function corridorSlug(from, to) {
  return slug(from) + '-to-' + slug(to) + '-bus-fare';
}

/* ---------- meta/OG/JSON-LD হেল্পার ---------- */
function ogBlock(title, desc, canonical, ogType) {
  const ogImage = SITE + '/icons/icon-512.png';
  let s = '';
  s += '    <meta property="og:site_name" content="ভাড়া কত? — Vara Koto BD">\n';
  s += '    <meta property="og:type" content="' + ogType + '">\n';
  s += '    <meta property="og:title" content="' + title + '">\n';
  s += '    <meta property="og:description" content="' + desc + '">\n';
  s += '    <meta property="og:url" content="' + canonical + '">\n';
  s += '    <meta property="og:image" content="' + ogImage + '">\n';
  s += '    <meta property="og:locale" content="bn_BD">\n';
  s += '    <meta property="og:locale:alternate" content="en_US">\n';
  s += '    <meta name="twitter:card" content="summary_large_image">\n';
  s += '    <meta name="twitter:title" content="' + title + '">\n';
  s += '    <meta name="twitter:description" content="' + desc + '">\n';
  s += '    <meta name="twitter:image" content="' + ogImage + '">\n';
  s += '    <link rel="canonical" href="' + canonical + '">\n';
  return s;
}

function ldBlocks(arr) {
  return arr
    .map((l) => '    <script type="application/ld+json">' + JSON.stringify(l) + '</script>\n')
    .join('');
}

function breadcrumbLd(items) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((it, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: it[0],
      item: it[1],
    })),
  };
}

function faqLd(questions) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: questions.map((q) => ({
      '@type': 'Question',
      name: q[0],
      acceptedAnswer: { '@type': 'Answer', text: q[1] },
    })),
  };
}

function webPageLd(title, desc, url) {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: title,
    description: desc,
    url: url,
    inLanguage: ['bn', 'en'],
  };
}

/* ---------- HTML সাব-টেমপ্লেট ---------- */
function pageHead(title, desc, canonical, ogType, ldArr, extraHead) {
  return (
    '<!DOCTYPE html>\n<html lang="bn">\n<head>\n' +
    '  <meta charset="UTF-8">\n' +
    '  <meta name="viewport" content="width=device-width, initial-scale=1">\n' +
    '  <meta name="theme-color" content="#0b6b53">\n' +
    '  <title>' + title + '</title>\n' +
    '  <meta name="description" content="' + desc + '">\n' +
    ogBlock(title, desc, canonical, ogType) +
    (ldArr && ldArr.length ? ldBlocks(ldArr) : '') +
    (extraHead || '') +
    '  <link rel="icon" type="image/png" sizes="192x192" href="../icons/icon-192.png">\n' +
    '  <link rel="manifest" href="../manifest.json">\n' +
    '  <link rel="stylesheet" href="../style.css">\n' +
    '</head>\n'
  );
}

const BODY_SHELL = `  <div class="page">
    <header class="hero seo-hero">
      <svg class="hero-pattern" viewBox="0 0 420 190" preserveAspectRatio="none" aria-hidden="true">
        <path d="M-20 138 C 70 40, 150 180, 230 96 S 370 32, 460 90" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="2 9" stroke-linecap="round"/>
        <path d="M-30 60 C 60 130, 170 10, 270 58 S 400 150, 470 20" fill="none" stroke="currentColor" stroke-width="1.2" stroke-dasharray="1 8" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
      <div class="brand">
        <div class="brand-mark" aria-hidden="true">
          <svg viewBox="0 0 48 48" fill="none">
            <rect x="9" y="9" width="30" height="26" rx="7" fill="#0b6b53"/>
            <rect x="12" y="13" width="24" height="10" rx="3" fill="#fff8e7"/>
            <rect x="12" y="26" width="24" height="3" rx="1.5" fill="#f2b84b"/>
            <circle cx="16.5" cy="35.5" r="3.8" fill="#0b4f3f"/>
            <circle cx="31.5" cy="35.5" r="3.8" fill="#0b4f3f"/>
          </svg>
        </div>
        <div class="brand-text">
          <p class="seo-brand-title">ভাড়া কত?</p>
          <p>ঢাকা ও চট্টগ্রাম সিটির বাস ভাড়ার তালিকা</p>
        </div>
      </div>
    </header>
    <main>

`;

const BODY_TAIL = `    </main>
    <footer class="seo-footer">
      <p class="source">তথ্যসূত্র: বিআরটিএ ঢাকা ও চট্টগ্রাম বিভাগীয় কার্যালয়ের ভাড়া চার্ট, ২২ সেপ্টেম্বর ২০২৬ · <a href="../privacy.html">গোপনীয়তা নীতি</a></p>
      <p class="credit-line">Develop by SHARIF ©2026</p>
    </footer>
  </div>
</body>
</html>
`;

module.exports = {
  ROOT: ROOT,
  OUT: OUT,
  ROUTES_DIR: ROUTES_DIR,
  SITE: SITE,
  TODAY: TODAY,
  DHAKA: DHAKA,
  CTG: CTG,
  ROUTES: ROUTES,
  findStop: findStop,
  findDirect: findDirect,
  routesServing: routesServing,
  transferSearch: transferSearch,
  slug: slug,
  corridorSlug: corridorSlug,
  ogBlock: ogBlock,
  ldBlocks: ldBlocks,
  breadcrumbLd: breadcrumbLd,
  faqLd: faqLd,
  webPageLd: webPageLd,
  pageHead: pageHead,
  BODY_SHELL: BODY_SHELL,
  BODY_TAIL: BODY_TAIL,
};
