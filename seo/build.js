/* ভাড়া কত? — programmatic SEO page builder (node build:seo)
 * রুট ডেটা থেকে corridor / hub / FAQ পৃষ্ঠা, unique title, canonical, OG,
 * BreadcrumbList + FAQPage JSON-LD তৈরি করে। সব লিংক real corridor
 * ফাইলের সাথে cross-check করে, যাতে কোনো broken link না থাকে।
 *
 * চালাবেন: node seo/build.js
 * ডেটা বদলালে: node seo/build.js && node seo/sitemap.js
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const lib = require('./build-lib.js');
const FL = require(path.join(lib.ROOT, 'logic.js'));

const {
  OUT, ROUTES_DIR, SITE, TODAY, DHAKA, CTG, ROUTES,
  findStop, findDirect, routesServing, transferSearch,
  corridorSlug, pageHead, BODY_SHELL, BODY_TAIL,
  breadcrumbLd, faqLd, webPageLd,
} = lib;

fs.mkdirSync(ROUTES_DIR, { recursive: true });

/* ============ করিডর পেজ ============ */
function corridorHtml(from, to, city) {
  const direct = findDirect(from, to);
  const transfer = transferSearch(from, to, city);
  /* transfer-খালি করিডর — সরাসরি-অনুপস্থিতির কথা স্পষ্ট করে দেখানো হয় */
  const hasDirect = direct.length > 0;
  const hasTransfer = !!transfer;

  const title = hasDirect
    ? from + ' থেকে ' + to + ' বাস ভাড়া কত? — বিআরটিএ নির্ধারিত ' + FL.formatTaka(direct[0].trip.fare)
    : hasTransfer
      ? from + ' থেকে ' + to + ' বাস ভাড়া ও একবার বাস বদলে যাওয়ার উপায় — ভাড়া কত?'
      : from + ' থেকে ' + to + ' বাস ভাড়া ও রুটের তথ্য — ভাড়া কত?';

  const desc = hasDirect
    ? from + ' থেকে ' + to + ' যাবার নির্ধারিত বাস ভাড়া ' + FL.formatTaka(direct[0].trip.fare) +
      ' (দূরত্ব ' + FL.formatKm(direct[0].trip.distanceKm) + '), বিআরটিএ চার্ট ২২ সেপ্টেম্বর ২০২৬। ' +
      direct.length + 'টি রুটের তালিকা, একবার বাস বদলে যাওয়ার বিকল্প ও FAQ।'
    : hasTransfer
      ? from + ' থেকে ' + to + ' সরাসরি বাসের চেয়ে একবার বাস বদলে যাওয়া সহজ — মোট ভাড়া ' +
        FL.formatTaka(transfer.totalFare) + ', দূরত্ব ' + FL.formatKm(transfer.totalKm) +
        ' (বিআরটিএ চার্ট, ২২ সেপ্টেম্বর ২০২৬)। বিস্তারিত রুট ও FAQ নিচে।'
      : from + ' থেকে ' + to + ' যাওয়ার বিআরটিএ নির্ধারিত বাস ভাড়া, কাছের স্টপের রুট ও বিকল্প পথ (চার্ট: ২২ সেপ্টেম্বর ২০২৬)।';

  const canonical = SITE + '/routes/' + corridorSlug(from, to) + '.html';

  /* FAQ — ৫টি; প্রশ্নে from-to থাকায় টেমপ্লেট-কপি নয় */
  const faqs = [];
  faqs.push([
    from + ' থেকে ' + to + ' যাবার বাস ভাড়া কত?',
    hasDirect
      ? 'সর্বনিম্ন দূরত্বের রুটে ভাড়া ' + FL.formatTaka(direct[0].trip.fare) +
        ' (দূরত্ব ' + FL.formatKm(direct[0].trip.distanceKm) + ')। ২২ সেপ্টেম্বর ২০২৬-এর বিআরটিএ চার্ট অনুযায়ী, প্রতি কিমি ' +
        FL.toBn(FL.FARE_RATE) + ' টাকা, সর্বনিম্ন ভাড়া ' + FL.toBn(FL.MIN_FARE) + ' টাকা।'
      : hasTransfer
        ? 'এই দুই জায়গার মধ্যে সরাসরি বাস চলে না, তবে দুইটি বাসে যাওয়া যায় — মোট ভাড়া ' +
          FL.formatTaka(transfer.totalFare) + ' (দূরত্ব ' + FL.formatKm(transfer.totalKm) + ')। বিস্তারিত নিচের “একবার বাস বদলে” অংশে।'
        : 'এই দুই জায়গার মধ্যে সরাসরি বা একবার বাস বদলেও সুবিধাজনক রুট পাইনি; কাছের স্টপ বদলে <a href="../index.html">অ্যাপে ভাড়া খুঁজুন</a>।',
  ]);
  faqs.push([
    from + ' থেকে ' + to + ' সরাসরি কোন বাস/রুট যায়?',
    hasDirect
      ? 'সরাসরি ' + direct.length + 'টি রুট যায়: ' +
        direct.slice(0, 5).map((d) => FL.routeLabel(d.route.no)).join(', ') + '।'
      : 'সরাসরি রুট নেই — একবার বাস বদলাতে হবে (নিচের “একবার বাস বদলে” অংশ দেখুন)।',
  ]);
  if (hasTransfer) {
    faqs.push([
      'একবার বাস বদলে ' + from + ' থেকে ' + to + ' যাওয়ার সহজ উপায়?',
      'দুইটি বাসে: ' + FL.routeLabel(transfer.firstRouteNo) + ' থেকে ‘' + transfer.transferName +
        '’-তে নেমে ' + FL.routeLabel(transfer.secondRouteNo) + ' ধরুন। মোট ভাড়া প্রায় ' +
        FL.formatTaka(transfer.totalFare) + ' (দূরত্ব ' + FL.formatKm(transfer.totalKm) + ')।',
    ]);
  }
  faqs.push([
    'স্টুডেন্ট হলে ' + from + ' থেকে ' + to + ' যাত্রায় হাফ ভাড়া পাবেন?',
    'রাজকীয়/সরকারি প্রতিষ্ঠানের সার্টিফিকেটধারী স্টুডেন্টদের অফিসিয়াল হাফ ভাড়ার নীতিমালা এই চার্টে নেই — বিআরটিএ-কে জানিয়ে সার্টিফিকেটসহ হাফ ভাড়া চাওয়া যায়। বিস্তারিত: <a href="../routes/faq.html">FAQ পেজ</a>।',
  ]);
  faqs.push([
    'অতিরিক্ত ভাড়া চাইলে কোথায় অভিযোগ করব?',
    'বিআরটিএ হেল্পলাইন ☎️ ১৬১০৭ বা জাতীয় জরুরি নম্বর ৯৯৯-এ কল করুন। বিআরটিএ চার্ট দেখিয়ে দাবি জানান।',
  ]);

  const ld = [
    webPageLd(title, desc, canonical),
    faqLd(faqs),
    breadcrumbLd([
      ['ভাড়া কত?', SITE + '/'],
      [city === 'ঢাকা' ? 'ঢাকার রুট' : 'চট্টগ্রামের রুট', SITE + '/routes/' + (city === 'ঢাকা' ? 'dhaka-city.html' : 'chattogram-city.html')],
      [from + ' → ' + to, canonical],
    ]),
  ];

  const hubLinks = (city === 'ঢাকা'
    ? [
        ['গাবতলী টার্মিনাল', '../routes/gabtoli-terminal.html'],
        ['মহাখালী টার্মিনাল', '../routes/mohakhali-terminal.html'],
        ['সায়েদাবাদ টার্মিনাল', '../routes/saydabad-terminal.html'],
        ['চট্টগ্রাম সিটি', '../routes/chattogram-city.html'],
      ]
    : [
        ['চট্টগ্রাম সিটি', '../routes/chattogram-city.html'],
        ['নিউ মার্কেট টার্মিনাল', '../routes/new-market-terminal.html'],
        ['বহদ্দারহাট টার্মিনাল', '../routes/bahaddarhat-terminal.html'],
        ['ঢাকার সিটি', '../routes/dhaka-city.html'],
      ]
  ).map(([label, href]) => '<a href="' + href + '">' + label + '</a>').join(' · ');

  const crossLinks = [
    '<a href="../routes/brta-fare-chart.html">বিআরটিএ ভাড়ার চার্ট (হাব)</a>',
    '<a href="../routes/metro-rail.html">মেট্রোরেল ভাড়ার তালিকা</a>',
    '<a href="../routes/faq.html">সাধারণ প্রশ্ন (FAQ)</a>',
    '<a href="../index.html?q=' + encodeURIComponent(from) + '">“' + from + '” পুরো স্টপ-তালিকায় দেখুন</a>',
  ].join(' · ');

  const table = hasDirect
    ? '<table class="fare-table"><thead><tr><th>রুট</th><th>দূরত্ব</th><th>নির্ধারিত ভাড়া</th></tr></thead><tbody>\n' +
      direct
        .slice(0, 8)
        .map((d) =>
          '        <tr><td><strong>' + FL.routeLabel(d.route.no) + '</strong><br><small>' + d.route.name +
          '</small></td><td>' + FL.formatKm(d.trip.distanceKm) + '</td><td><strong>' +
          FL.formatTaka(d.trip.fare) + '</strong></td></tr>\n'
        )
        .join('') +
      '</tbody></table>\n'
    : '<p class="no-direct">এই দুই স্টপের মধ্যে সরাসরি বাস চলে না — একবার বাস বদলে যাওয়াই সেরা উপায় (নিচের কার্ড দেখুন)।</p>\n';

  const transferCard = hasTransfer
    ? '<div class="transfer-card"><h2>একবার বাস বদলে</h2>' +
    '<ol>' +
    '<li>' + FL.routeLabel(transfer.firstRouteNo) + ' — ' + from + ' থেকে ‘' + transfer.transferName +
    '’ যান (ভাড়া ' + FL.formatTaka(transfer.firstFare) + ')</li>' +
    '<li>' + FL.routeLabel(transfer.secondRouteNo) + ' — ‘' + transfer.transferName +
    '’ থেকে ‘' + to + '’ যান (ভাড়া ' + FL.formatTaka(transfer.secondFare) + ')</li>' +
    '</ol>' +
    '<p class="transfer-total">মোট ভাড়া: <strong>' + FL.formatTaka(transfer.totalFare) +
    '</strong> · দূরত্ব ' + FL.formatKm(transfer.totalKm) + '</p>' +
    '</div>\n'
    : '<div class="transfer-card"><h2>বিকল্প পথ</h2><p>এই দুই স্টপের মধ্যে সরাসরি বা একবার বাস বদলেও সুবিধাজনক রুট পাইনি; কাছের স্টপ বদলে <a href="../index.html?q=' + encodeURIComponent(from) + '">অ্যাপে “' + from + '” খুঁজুন</a>।</p></div>\n';

  return pageHead(title, desc, canonical, 'article', ld) +
    BODY_SHELL +
    '      <div class="crumb"><a href="../index.html">ভাড়া কত?</a> › ' +
    '<a href="./' + (city === 'ঢাকা' ? 'dhaka-city.html' : 'chattogram-city.html') + '">' +
    (city === 'ঢাকা' ? 'ঢাকার' : 'চট্টগ্রামের') + ' রুট</a> › ' + from + ' → ' + to + '</div>\n' +
    '      <article class="corridor-page">\n' +
    '        <h1>' + from + ' থেকে ' + to + ' বাস ভাড়া কত?</h1>\n' +
    '        <p class="lead">' +
    (hasDirect
      ? 'নির্ধারিত ভাড়া: <strong class="fare-hero">' + FL.formatTaka(direct[0].trip.fare) +
        '</strong> · দূরত্ব ' + FL.formatKm(direct[0].trip.distanceKm) + ' · ' + direct.length +
        'টি রুট · বিআরটিএ চার্ট (২২ সেপ্টেম্বর ২০২৬)'
      : hasTransfer
        ? 'সরাসরি রুট নেই — একবার বাস বদলে মোট ভাড়া <strong class="fare-hero">' + FL.formatTaka(transfer.totalFare) +
          '</strong> · দূরত্ব ' + FL.formatKm(transfer.totalKm) + ' · বিআরটিএ চার্ট (২২ সেপ্টেম্বর ২০২৬)'
        : 'সরাসরি রুট নেই — কাছের স্টপ বদলে ভাড়া দেখুন · বিআরটিএ চার্ট (২২ সেপ্টেম্বর ২০২৬)') +
    '</p>\n' +
    table +
    transferCard +
    '<section class="faq-block" aria-label="সাধারণ প্রশ্ন"><h2>সাধারণ প্রশ্ন (FAQ)</h2>\n' +
    faqs.map((q) => '<details class="faq-item"><summary>' + q[0] + '</summary><p>' + q[1] + '</p></details>\n').join('') +
    '</section>\n' +
    '<section class="nearby-block"><h2>কাছের স্টপ ও টার্মিনাল</h2><p class="hub-links">' + hubLinks + '</p></section>\n' +
    '<section class="nearby-block"><h2>আরও দেখুন</h2><p class="stop-links">' + crossLinks + '</p></section>\n' +
    '      </article>\n' +
    BODY_TAIL;
}

/* করিডর লিস্ট — keyword map #21-30 + টার্মিনাল-হব-লিংকের জন্য,
   প্রতিটি stop name আসল রুট ডেটার সাথে মেলাতে হবে */
const CORRIDORS = [
  { from: 'মিরপুর-১২', to: 'মতিঝিল', city: 'ঢাকা' },
  { from: 'মিরপুর-১০', to: 'মতিঝিল', city: 'ঢাকা' },
  { from: 'মিরপুর-১২', to: 'ফার্মগেট', city: 'ঢাকা' },
  { from: 'মিরপুর-১০', to: 'শাহবাগ', city: 'ঢাকা' },
  { from: 'উত্তরা', to: 'ফার্মগেট', city: 'ঢাকা' },
  { from: 'উত্তরা', to: 'মিরপুর-১০', city: 'ঢাকা' },
  { from: 'উত্তরা', to: 'এয়ারপোর্ট', city: 'ঢাকা' },
  { from: 'উত্তরা', to: 'সায়েদাবাদ', city: 'ঢাকা' },
  { from: 'ধানমন্ডি', to: 'মিরপুর-১২', city: 'ঢাকা' },
  { from: 'ধানমন্ডি', to: 'শাহবাগ', city: 'ঢাকা' },
  { from: 'এয়ারপোর্ট', to: 'মিরপুর-১০', city: 'ঢাকা' },
  { from: 'এয়ারপোর্ট', to: 'ফার্মগেট', city: 'ঢাকা' },
  { from: 'এয়ারপোর্ট', to: 'শাহবাগ', city: 'ঢাকা' },
  { from: 'গাবতলী', to: 'মহাখালী', city: 'ঢাকা' },
  { from: 'গাবতলী', to: 'সাভার', city: 'ঢাকা' },
  { from: 'গাবতলী', to: 'নবীনগর', city: 'ঢাকা' },
  { from: 'মহাখালী', to: 'মিরপুর-১০', city: 'ঢাকা' },
  { from: 'মহাখালী', to: 'সায়েদাবাদ', city: 'ঢাকা' },
  { from: 'সায়েদাবাদ', to: 'মিরপুর-১২', city: 'ঢাকা' },
  { from: 'সায়েদাবাদ', to: 'ফার্মগেট', city: 'ঢাকা' },
  { from: 'সদরঘাট', to: 'মিরপুর-১২', city: 'ঢাকা' },
  { from: 'সদরঘাট', to: 'মতিঝিল', city: 'ঢাকা' },
  { from: 'কমলাপুর', to: 'মতিঝিল', city: 'ঢাকা' },
  { from: 'কমলাপুর', to: 'ফার্মগেট', city: 'ঢাকা' },
  { from: 'আজিমপুর', to: 'মিরপুর-১০', city: 'ঢাকা' },
  { from: 'কুড়িল বিশ্বরোড', to: 'সায়েদাবাদ', city: 'ঢাকা' },
  { from: 'বসিলা', to: 'মিরপুর-১০', city: 'ঢাকা' },
  { from: 'রামপুরা', to: 'ফার্মগেট', city: 'ঢাকা' },
  { from: 'সাভার', to: 'মতিঝিল', city: 'ঢাকা' },
  { from: 'সাভার', to: 'সায়েদাবাদ', city: 'ঢাকা' },
  { from: 'কালশী', to: 'মিরপুর-১২', city: 'ঢাকা' },
  { from: 'নিউ মার্কেট', to: 'চকবাজার', city: 'চট্টগ্রাম' },
  { from: 'নিউ মার্কেট', to: 'এয়ারপোর্ট', city: 'চট্টগ্রাম' },
  { from: 'নিউ মার্কেট', to: 'বহদ্দারহাট', city: 'চট্টগ্রাম' },
  { from: 'নিউ মার্কেট', to: 'মুরাদপুর', city: 'চট্টগ্রাম' },
  { from: 'নিউ মার্কেট', to: 'ভাটিয়ারী', city: 'চট্টগ্রাম' },
  { from: 'নিউ মার্কেট', to: 'ফতেয়াবাদ', city: 'চট্টগ্রাম' },
  { from: 'নিউ মার্কেট', to: 'সী বিচ', city: 'চট্টগ্রাম' },
  { from: 'নিউ মার্কেট', to: 'অক্সিজেন', city: 'চট্টগ্রাম' },
  { from: 'কর্ণফুলী ব্রীজ', to: 'নিউ মার্কেট', city: 'চট্টগ্রাম' },
  { from: 'কর্ণফুলী ব্রীজ', to: 'বহদ্দারহাট', city: 'চট্টগ্রাম' },
  { from: 'বহদ্দারহাট', to: 'সী বিচ', city: 'চট্টগ্রাম' },
  { from: 'বহদ্দারহাট', to: 'নিউ মার্কেট', city: 'চট্টগ্রাম' },
  { from: 'লালদিঘীর পাড়', to: 'সী বিচ', city: 'চট্টগ্রাম' },
  { from: 'কোতোয়ালী মোড়', to: 'ভাটিয়ারী', city: 'চট্টগ্রাম' },
  { from: 'এয়ারপোর্ট', to: 'নিউ মার্কেট', city: 'চট্টগ্রাম' },
];

/* ভালাই: stop name সত্যিই রুট ডেটায় আছে কিনা, transfer আছে কিনা */
(function validateCorridors() {
  const allStops = new Set();
  ROUTES.forEach((r) => r.stops.forEach((s) => allStops.add(s.name)));
  CORRIDORS.forEach((c) => {
    if (!allStops.has(c.from)) throw new Error('from stop missing in data: ' + c.from);
    if (!allStops.has(c.to)) throw new Error('to stop missing in data: ' + c.to);
    const d = findDirect(c.from, c.to).length;
    const t = transferSearch(c.from, c.to, c.city);
    if (!d && !t) throw new Error('no direct or transfer for ' + c.from + ' -> ' + c.to + ' (' + c.city + ')');
  });
})();

const corridorFiles = CORRIDORS.map((c) => {
  const direct = findDirect(c.from, c.to);
  const transfer = transferSearch(c.from, c.to, c.city);
  if (!direct.length && !transfer) {
    throw new Error('corridor has no direct or transfer: ' + c.from + ' -> ' + c.to + ' (' + c.city + ')');
  }
  const file = corridorSlug(c.from, c.to) + '.html';
  fs.writeFileSync(path.join(ROUTES_DIR, file), corridorHtml(c.from, c.to, c.city));
  return file;
});

/* ============ টার্মিনাল/হব পেজ ============ */
const EXISTING_CORRIDORS = new Set(corridorFiles);

function corridorLinkOrApp(from, to, city) {
  const file = corridorSlug(from, to) + '.html';
  if (EXISTING_CORRIDORS.has(file)) {
    return '<a href="./' + file + '">' + from + ' → ' + to + ' ভাড়া দেখুন →</a>';
  }
  /* corridor page নেই — পুরো অ্যাপে খোঁজার লিংক (broken link নয়) */
  return '<a href="../index.html?q=' + encodeURIComponent(from) + '">' + from + ' → ' + to + ' (অ্যাপে দেখুন) →</a>';
}

function terminalHtml(name, city, file) {
  const serving = routesServing(name, city);
  const servingRoutes = serving.map((s) => s.route);
  const totalRoutes = servingRoutes.length;
  const cityRoutes = city === 'ঢাকা' ? DHAKA : CTG;

  const title = name + ' থেকে বাসের তালিকা ও ভাড়া — ' + city + ' সিটি (ভাড়া কত?)';
  const desc = name + ' টার্মিনাল/স্টপ থেকে ' + totalRoutes +
    'টি বাসের রুট, নির্ধারিত ভাড়া ও দূরত্বের তালিকা (বিআরটিএ চার্ট, ২২ সেপ্টেম্বর ২০২৬)।';

  const canonical = SITE + '/routes/' + file;

  const faqs = [
    [
      name + ' থেকে বাসের রুট কয়টি?',
      city + ' সিটির বিআরটিএ চার্ট অনুযায়ী ' + name + ' দিয়ে চলে ' + totalRoutes + 'টি রুট।',
    ],
    [
      name + ' থেকে সব রুটের ভাড়া একসাথে দেখতে পারি?',
      'আপনি চাইলে <a href="../index.html?q=' + encodeURIComponent(name) + '">পুরো অ্যাপে ‘' + name + '’ খুঁজে</a> সব রুটের তালিকা দেখতে পারেন, অথবা নিচের টেবিলের করিডর-লিংকে সরাসরি ভাড়া দেখুন।',
    ],
  ];

  const ld = [
    webPageLd(title, desc, canonical),
    faqLd(faqs),
    breadcrumbLd([
      ['ভাড়া কত?', SITE + '/'],
      [city + ' সিটি', SITE + '/routes/' + (city === 'ঢাকা' ? 'dhaka-city.html' : 'chattogram-city.html')],
      [name, canonical],
    ]),
  ];

  const rows = servingRoutes.slice(0, 12).map((route) => {
    const i = findStop(route, name);
    const first = route.stops[0];
    const last = route.stops[route.stops.length - 1];
    const other = i === 0 ? last.name : i === route.stops.length - 1 ? first.name : last.name;
    const maxFare = FL.fareFor(first.km, last.km);
    return '        <tr>' +
      '<td><strong>' + FL.routeLabel(route.no) + '</strong><br><small>' + route.name + '</small></td>' +
      '<td>' + other + '</td>' +
      '<td>' + FL.formatKm(route.totalKm) + '</td>' +
      '<td><strong>' + FL.formatTaka(maxFare) + '</strong></td>' +
      '<td>' + corridorLinkOrApp(name, other, city) + '</td>' +
      '</tr>\n';
  }).join('');

  const corridorLinks = cityRoutes
    .filter((r) => findStop(r, name) !== -1)
    .map((r) => {
      const i = findStop(r, name);
      const other = i === 0 ? r.stops[r.stops.length - 1].name : r.stops[0].name;
      return [name, other];
    })
    .filter((p, idx, arr) => EXISTING_CORRIDORS.has(corridorSlug(p[0], p[1]) + '.html'))
    .slice(0, 6)
    .map((p) => '<a href="./' + corridorSlug(p[0], p[1]) + '.html">' + p[0] + ' → ' + p[1] + '</a>')
    .join(' · ');

  return pageHead(title, desc, canonical, 'article', ld) +
    BODY_SHELL +
    '      <div class="crumb"><a href="../index.html">ভাড়া কত?</a> › ' +
    '<a href="./' + (city === 'ঢাকা' ? 'dhaka-city.html' : 'chattogram-city.html') + '">' + city + ' সিটি</a> › ' + name + '</div>\n' +
    '      <article class="terminal-page">\n' +
    '        <h1>' + name + ' থেকে বাস ভাড়া কত?</h1>\n' +
    '        <p class="lead">' + totalRoutes + 'টি রুট · বিআরটিএ চার্ট, ২২ সেপ্টেম্বর ২০২৬ · প্রতি কিমি ' +
    FL.toBn(FL.FARE_RATE) + ' টাকা</p>\n' +
    '        <table class="fare-table"><thead><tr><th>রুট</th><th>পরতম স্টপ</th><th>মোট দূরত্ব</th><th>ভাড়া (পরপর)</th><th>বিস্তারিত</th></tr></thead><tbody>\n' +
    rows +
    '</tbody></table>\n' +
    (corridorLinks ? '<section class="nearby-block"><h2>জনপ্রিয় করিডর</h2><p class="stop-links">' + corridorLinks + '</p></section>\n' : '') +
    '<section class="faq-block" aria-label="সাধারণ প্রশ্ন"><h2>সাধারণ প্রশ্ন</h2>\n' +
    faqs.map((q) => '<details class="faq-item"><summary>' + q[0] + '</summary><p>' + q[1] + '</p></details>\n').join('') +
    '</section>\n' +
    '      </article>\n' +
    BODY_TAIL;
}

const dhakaTerminals = [
  { name: 'গাবতলী', file: 'gabtoli-terminal.html' },
  { name: 'মহাখালী', file: 'mohakhali-terminal.html' },
  { name: 'সায়েদাবাদ', file: 'saydabad-terminal.html' },
  { name: 'সাইনবোর্ড', file: 'signboard-terminal.html' },
  { name: 'কমলাপুর', file: 'kamalapur-terminal.html' },
  { name: 'সদরঘাট', file: 'sadarghat-terminal.html' },
  { name: 'মিরপুর-১২', file: 'mirpur-12-terminal.html' },
  { name: 'উত্তরা', file: 'uttara-terminal.html' },
];
const ctgTerminals = [
  { name: 'নিউ মার্কেট', file: 'new-market-terminal.html' },
  { name: 'বহদ্দারহাট', file: 'bahaddarhat-terminal.html' },
  { name: 'লালদিঘীর পাড়', file: 'laldighi-par-terminal.html' },
  { name: 'কর্ণফুলী ব্রীজ', file: 'karnofuli-bridge-terminal.html' },
];

dhakaTerminals.forEach((t) => {
  fs.writeFileSync(path.join(ROUTES_DIR, t.file), terminalHtml(t.name, 'ঢাকা', t.file));
});
ctgTerminals.forEach((t) => {
  fs.writeFileSync(path.join(ROUTES_DIR, t.file), terminalHtml(t.name, 'চট্টগ্রাম', t.file));
});

/* ============ শহর-হব পেজ ============ */
function cityHubHtml(city, file) {
  const routes = city === 'ঢাকা' ? DHAKA : CTG;
  const routeCount = routes.length;
  const title = city + ' সিটির বাস ভাড়ার তালিকা — ' + routeCount + 'টি রুট (ভাড়া কত?)';
  const desc = city + ' সিটির বিআরটিএ নির্ধারিত বাস ভাড়ার তালিকা: ' + routeCount +
    'টি রুট, সব স্টপের দূরত্ব ও ভাড়া (২.৭০ টাকা/কিমি, সর্বনিম্ন ১০ টাকা, চার্ট ২২ সেপ্টেম্বর ২০২৬)।';
  const canonical = SITE + '/routes/' + file;

  const faqs = [
    [
      city + ' সিটিতে বিআরটিএ নির্ধারিত বাসের ভাড়ার হার কত?',
      'প্রতি যাত্রী প্রতি কিলোমিটার ' + FL.toBn(FL.FARE_RATE) + ' টাকা, সর্বনিম্ন ভাড়া ' +
      FL.toBn(FL.MIN_FARE) + ' টাকা। ২২ সেপ্টেম্বর ২০২৬ থেকে কার্যকর। ঢাকার চার্ট অনুযায়ী এই হার গ্যাসচালিত যানবাহনে প্রযোজ্য নয়।',
    ],
    [
      city + ' সিটির ' + routeCount + 'টি রুটের মধ্যে কীভাবে ভাড়া খুঁজব?',
      '<a href="../index.html">ভাড়া কত? অ্যাপ</a> ব্যবহার করুন — রুট/স্টপের নাম লিখলেই ভাড়া দেখাবে, লগইন লাগবে না। AI সহকারীও আছে।',
    ],
    [
      'এই চার্টের তথ্যসূত্র কী?',
      city === 'ঢাকা'
        ? 'বিআরটিএ ঢাকা বিভাগীয় কার্যালয়ের ভাড়া চার্ট, ২২ সেপ্টেম্বর ২০২৬, প্রজ্ঞাপন নং-৩৫.০০.০০০০.০২০.২৬.০০৫.১৬-৫৪০।'
        : 'বিআরটিএ চট্টগ্রাম বিভাগীয় কার্যালয়ের ভাড়া চার্ট, ২৩ এপ্রিল ২০২৬, প্রজ্ঞাপন নং-৩৫.০০.০০০০.০২০.২৬.০০৫.১৬-২০৭।',
    ],
  ];

  const ld = [
    webPageLd(title, desc, canonical),
    faqLd(faqs),
    breadcrumbLd([['ভাড়া কত?', SITE + '/'], [city + ' সিটি', canonical]]),
  ];

  const terminalLinks = (city === 'ঢাকা'
    ? dhakaTerminals.slice(0, 4).map((t) => '<a href="./' + t.file + '">' + t.name + ' টার্মিনাল</a>')
    : ctgTerminals.map((t) => '<a href="./' + t.file + '">' + t.name + ' টার্মিনাল</a>')
  ).join(' · ');

  const corridorHubLinks = CORRIDORS
    .filter((c) => c.city === city)
    .slice(0, 8)
    .map((c) => '<a href="./' + corridorSlug(c.from, c.to) + '.html">' + c.from + ' → ' + c.to + '</a>')
    .join(' · ');

  return pageHead(title, desc, canonical, 'article', ld) +
    BODY_SHELL +
    '      <div class="crumb"><a href="../index.html">ভাড়া কত?</a> › ' + city + ' সিটি</div>\n' +
    '      <article class="city-page">\n' +
    '        <h1>' + city + ' সিটির বাস ভাড়ার তালিকা</h1>\n' +
    '        <p class="lead">' + routeCount + 'টি রুট · প্রতি কিমি ' + FL.toBn(FL.FARE_RATE) +
    ' টাকা · সর্বনিম্ন ' + FL.toBn(FL.MIN_FARE) + ' টাকা · বিআরটিএ চার্ট, ২২ সেপ্টেম্বর ২০২৬</p>\n' +
    '        <h2>জনপ্রিয় করিডর</h2>\n' +
    '        <p class="stop-links">' + corridorHubLinks + '</p>\n' +
    '        <h2>টার্মিনাল / হাব</h2>\n' +
    '        <p class="stop-links">' + terminalLinks + '</p>\n' +
    '        <p><a href="../index.html">সব ' + routeCount + 'টি রুটে →</a> · <a href="./brta-fare-chart.html">বিআরটিএ ভাড়ার চার্ট →</a></p>\n' +
    '<section class="faq-block" aria-label="সাধারণ প্রশ্ন"><h2>সাধারণ প্রশ্ন</h2>\n' +
    faqs.map((q) => '<details class="faq-item"><summary>' + q[0] + '</summary><p>' + q[1] + '</p></details>\n').join('') +
    '</section>\n' +
    '      </article>\n' +
    BODY_TAIL;
}

fs.writeFileSync(path.join(ROUTES_DIR, 'dhaka-city.html'), cityHubHtml('ঢাকা', 'dhaka-city.html'));
fs.writeFileSync(path.join(ROUTES_DIR, 'chattogram-city.html'), cityHubHtml('চট্টগ্রাম', 'chattogram-city.html'));

/* ============ মেট্রোরেল পেজ (keyword #23, #28) ============ */
(function metroPage() {
  const title = 'ঢাকা মেট্রোরেল ভাড়ার তালিকা ২০২৬ — স্টেশন ভিত্তিক ম্যাট্রিক্স';
  const desc = 'ঢাকা মেট্রোরেলের স্টেশন ভিত্তিক ভাড়ার তালিকা ২০২৬ — সর্বনিম্ন ৫ টাকা, প্রতি কিমি +১.৫০, সর্বোচ্চ ৬০ টাকা, কার্ডে ২০% ছাড় — এবং বাসের সাথে তুলনা।';
  const canonical = SITE + '/routes/metro-rail.html';
  const faqs = [
    [
      'ঢাকা মেট্রোরেলের ভাড়া কত?',
      'সর্বনিম্ন ভাড়া ৫ টাকা (১ কিমি পর্যন্ত), এরপর প্রতি কিমি +১.৫০ টাকা, সর্বোচ্চ ৬০ টাকা (পুরো লাইন ~৩১ কিমি)। মেট্রো কার্ড ব্যবহারে ২০% ছাড়। (আনুমানিক, আইপিএসি ২০২৬ নীতি অনুযায়ী — বর্তমান ঘোষণা দেখে নিন)।',
    ],
    [
      'মেট্রোরেলের সর্বনিম্ন ভাড়া কত?',
      '৫ টাকা (১ কিমি পর্যন্ত)। বাসের সর্বনিম্ন ভাড়া ১০ টাকা — শর্ট-হপে মেট্রোরেল বাসের চেয়ে সাশ্রয়ী।',
    ],
    [
      'মেট্রোরেলের বর্তমান ভাড়ার তালিকা কতদিন কার্যকর?',
      'এই তালিকা ২০২৬-এর মে ধারণের ভিত্তিতে তৈরি; আইপিএসি নতুন ঘোষণা দিলে পরিবর্তিত হতে পারে।',
    ],
  ];
  const ld = [
    webPageLd(title, desc, canonical),
    faqLd(faqs),
    breadcrumbLd([['ভাড়া কত?', SITE + '/'], ['মেট্রোরেল', canonical]]),
  ];

  const metroCorridors = CORRIDORS
    .filter((c) => c.city === 'ঢাকা' && (c.from === 'উত্তরা' || c.to === 'উত্তরা'))
    .map((c) => '<a href="./' + corridorSlug(c.from, c.to) + '.html">' + c.from + ' → ' + c.to + ' (বাস)</a>')
    .join(' · ');

  fs.writeFileSync(
    path.join(ROUTES_DIR, 'metro-rail.html'),
    pageHead(title, desc, canonical, 'article', ld) +
    BODY_SHELL +
    '      <div class="crumb"><a href="../index.html">ভাড়া কত?</a> › মেট্রোরেল</div>\n' +
    '      <article class="metro-page">\n' +
    '        <h1>ঢাকা মেট্রোরেল ভাড়ার তালিকা</h1>\n' +
    '        <p class="lead">আনুমানিক ভাড়া (আইপিএসি ২০২৬ নীতি) — সর্বনিম্ন ৫ টাকা · প্রতি কিমি +১.৫০ টাকা · সর্বোচ্চ ৬০ টাকা · কার্ডে ২০% ছাড়</p>\n' +
    '        <table class="fare-table"><thead><tr><th>দূরত্ব</th><th>যাত্রী ভাড়া (কার্ড ছাড়া)</th><th>সামঞ্জস্যকৃত কার্ড ভাড়া</th></tr></thead><tbody>\n' +
    '        <tr><td>১ কিমি পর্যন্ত (সর্বনিম্ন)</td><td><strong>৳৫</strong></td><td><strong>৳৪</strong></td></tr>\n' +
    '        <tr><td>৫ কিমি (প্রায় শাহবাগ–গুলিস্তান)</td><td><strong>৳১৫</strong></td><td><strong>৳১২</strong></td></tr>\n' +
    '        <tr><td>১০ কিমি (প্রায় উত্তরা–ফার্মগেট)</td><td><strong>৳৩০</strong></td><td><strong>৳২৪</strong></td></tr>\n' +
    '        <tr><td>১৫ কিমি</td><td><strong>৳৪৫</strong></td><td><strong>৳৩৬</strong></td></tr>\n' +
    '        <tr><td>পুরো লাইন (~৩১ কিমি, সর্বোচ্চ)</td><td><strong>৳৬০</strong></td><td><strong>৳৪৮</strong></td></tr>\n' +
    '</tbody></table>\n' +
    '<section class="nearby-block"><h2>আশপাশের বাস-করিডর</h2><p class="stop-links">' + metroCorridors +
    ' · <a href="./dhaka-city.html">ঢাকার সব রুট</a> · <a href="./brta-fare-chart.html">বিআরটিএ ভাড়ার চার্ট</a></p></section>\n' +
    '<section class="faq-block" aria-label="সাধারণ প্রশ্ন"><h2>সাধারণ প্রশ্ন</h2>\n' +
    faqs.map((q) => '<details class="faq-item"><summary>' + q[0] + '</summary><p>' + q[1] + '</p></details>\n').join('') +
    '</section>\n' +
    '      </article>\n' +
    BODY_TAIL
  );
})();

/* ============ বিআরটিএ চার্ট হব ============ */
(function brtaHub() {
  const title = 'বিআরটিএ বাস ভাড়ার চার্ট ও তালিকা ২০২৬ — ঢাকা ও চট্টগ্রাম সিটি';
  const desc = 'বিআরটিএ ২০২৬ সিটি-বাস ভাড়ার চার্ট: ঢাকার ১১১টি রুট ও চট্টগ্রামের ১০টি রুট, ২.৭০ টাকা/কিমি হার, সর্বনিম্ন ১০ টাকা, আন্তঃজেলা ২.৪০ টাকা/কিমি — এবং গবেষণা-উদেষ্ণে PDF-এর ডিজিটাল প্রতিফলন।';
  const canonical = SITE + '/routes/brta-fare-chart.html';

  const faqs = [
    ['বিআরটিএ ২০২৬-এ বাস ভাড়ার হার কত?',
      'ঢাকা ও চট্টগ্রাম সিটি: ২.৭০ টাকা/কিমি, সর্বনিম্ন ভাড়া ১০ টাকা। আন্তঃজেলা বাস: ২.৪০ টাকা/কিমি। ২২ সেপ্টেম্বর ২০২৬ থেকে কার্যকর।'],
    ['গ্যাসচালিত সিটি-বাসে ঢাকার চার্টের হার প্রযোজ্য?',
      'না। ঢাকার চার্ট অনুযায়ী এই ২.৭০ টাকা/কিমি হার গ্যাসচালিত সিটি-বাসে প্রযোজ্য নয়।'],
    ['স্টুডেন্টদের হাফ ভাড়ার নিয়ম?',
      'সার্টিফিকেটধারী স্টুডেন্টদের অফিসিয়াল হাফ ভাড়ার নীতিমালা বিআরটিএ-র আওতায়; বিস্তারিত নীতির জন্য <a href="../routes/faq.html">FAQ পেজ</a> দেখুন।'],
    ['অতিরিক্ত ভাড়া চাইলে কোথায় যাব?',
      'বিআরটিএ হেল্পলাইন ☎️ ১৬১০৭ বা জাতীয় জরুরি নম্বর ৯৯৯-এ জানান। চার্ট দেখিয়ে দাবি জানান।'],
    ['বিআরটিএ ভাড়ার তালিকা PDF-এ কোথায় পাব?',
      'অফিসিয়াল PDF বিআরটিএ ঢাকা ও চট্টগ্রাম বিভাগীয় কার্যালয়ের ওয়েবসাইট থেকে পাওয়া যায়; এই পেজ চার্টের ডিজিটাল প্রতিফলন।'],
  ];

  const ld = [
    webPageLd(title, desc, canonical),
    faqLd(faqs),
    breadcrumbLd([['ভাড়া কত?', SITE + '/'], ['বিআরটিএ চার্ট', canonical]]),
  ];

  const dhakaRows = DHAKA.slice(0, 10).map((route) =>
    '        <tr><td><strong>' + FL.routeLabel(route.no) + '</strong><br><small>' + route.name + '</small></td>' +
    '<td>' + FL.formatKm(route.totalKm) + '</td>' +
    '<td><strong>' + FL.formatTaka(FL.fareFor(route.stops[0].km, route.stops[route.stops.length - 1].km)) + '</strong></td></tr>\n'
  ).join('');

  const ctgRows = CTG.map((route) =>
    '        <tr><td><strong>' + FL.routeLabel(route.no) + '</strong><br><small>' + route.name + '</small></td>' +
    '<td>' + FL.formatKm(route.totalKm) + '</td>' +
    '<td><strong>' + FL.formatTaka(FL.fareFor(route.stops[0].km, route.stops[route.stops.length - 1].km)) + '</strong></td></tr>\n'
  ).join('');

  const hotCorridors = CORRIDORS
    .filter((c) => c.city === 'ঢাকা' && c.from !== c.to)
    .slice(0, 4)
    .map((c) => '<a href="./' + corridorSlug(c.from, c.to) + '.html">' + c.from + ' → ' + c.to + '</a>')
    .join(' · ');

  const ctgCorridors = CORRIDORS
    .filter((c) => c.city === 'চট্টগ্রাম')
    .slice(0, 4)
    .map((c) => '<a href="./' + corridorSlug(c.from, c.to) + '.html">' + c.from + ' → ' + c.to + ' (চট্টগ্রাম)</a>')
    .join(' · ');

  fs.writeFileSync(
    path.join(ROUTES_DIR, 'brta-fare-chart.html'),
    pageHead(title, desc, canonical, 'article', ld) +
    BODY_SHELL +
    '      <div class="crumb"><a href="../index.html">ভাড়া কত?</a> › বিআরটিএ চার্ট</div>\n' +
    '      <article class="brta-page">\n' +
    '        <h1>বিআরটিএ বাস ভাড়ার চার্ট ও তালিকা ২০২৬</h1>\n' +
    '        <p class="lead">ঢাকা বিভাগীয় চার্ট, ২২ সেপ্টেম্বর ২০২৬ (১১১টি রুট) · চট্টগ্রাম বিভাগীয় চার্ট, ২৩ এপ্রিল ২০২৬ (১০টি রুট)</p>\n' +
    '        <section class="rate-box"><h2>ভাড়ার হার (সেপ্টেম্বর ২০২৬ হাইক)</h2>' +
    '<ul><li>সিটি-বাস: <strong>২.৭০ টাকা/কিমি</strong> (ঢাকা ও চট্টগ্রাম)</li>' +
    '<li>সর্বনিম্ন ভাড়া: <strong>১০ টাকা</strong></li>' +
    '<li>আন্তঃজেলা বাস: <strong>২.৪০ টাকা/কিমি</strong></li>' +
    '<li>গ্যাসচালিত সিটি-বাস: ঢাকার হার প্রযোজ্য নয়</li></ul></section>\n' +
    '        <h2>ঢাকা সিটি রুট (নির্বাচিত ১০টি — পুরো ' + DHAKA.length + 'টি দেখুন)</h2>\n' +
    '        <table class="fare-table"><thead><tr><th>রুট</th><th>দৈর্ঘ্য</th><th>সর্বোচ্চ ভাড়া</th></tr></thead><tbody>\n' +
    dhakaRows +
    '</tbody></table>\n' +
    '<p><a href="../index.html">সব ' + DHAKA.length + 'টি ঢাকা রুটে →</a></p>\n' +
    '<h2>চট্টগ্রাম সিটি রুট (সব ' + CTG.length + 'টি)</h2>\n' +
    '<table class="fare-table"><thead><tr><th>রুট</th><th>দৈর্ঘ্য</th><th>সর্বোচ্চ ভাড়া</th></tr></thead><tbody>\n' +
    ctgRows +
    '</tbody></table>\n' +
    '<p><a href="../index.html">সব ' + CTG.length + 'টি চট্টগ্রাম রুটে →</a></p>\n' +
    '<section class="nearby-block"><h2>জনপ্রিয় করিডর</h2><p class="stop-links">' + hotCorridors + '</p></section>\n' +
    '<section class="nearby-block"><h2>চট্টগ্রাম করিডর (regional gap)</h2><p class="stop-links">' + ctgCorridors +
    ' · <a href="./metro-rail.html">মেট্রোরেল ভাড়ার তালিকা</a></p></section>\n' +
    '<section class="faq-block" aria-label="সাধারণ প্রশ্ন"><h2>সাধারণ প্রশ্ন</h2>\n' +
    faqs.map((q) => '<details class="faq-item"><summary>' + q[0] + '</summary><p>' + q[1] + '</p></details>\n').join('') +
    '</section>\n' +
    '      </article>\n' +
    BODY_TAIL
  );
})();

/* ============ FAQ পেজ (ডিস্পিউট, স্টুডেন্ট, alt modes) ============ */
(function faqPage() {
  const title = 'বাস ভাড়ার সাধারণ প্রশ্ন (FAQ) — ঢাকা ও চট্টগ্রাম, ২০২৬';
  const desc = 'সিটি-বাসের সর্বনিম্ন ভাড়া, স্টুডেন্ট হাফ ভাড়া, গ্যাস-বাসের হার, অতিরিক্ত ভাড়ার অভিযোগ, ট্রেন vs বাস, সিএনজি ভাড়া — ২০২৬-এর বিআরটিএ চার্ট অনুযায়ী সব জবাব এক জায়গায়।';
  const canonical = SITE + '/routes/faq.html';

  const allFaqs = [
    ['সিটি-বাসের সর্বনিম্ন ভাড়া কত? (Dhaka city minibus minimum fare)',
      'সিটি-বাসের সর্বনিম্ন ভাড়া <strong>১০ টাকা</strong>। ২২ সেপ্টেম্বর ২০২৬-এর বিআরটিএ চার্ট অনুযায়ী, ১ কিমি বা তার কম দূরত্বেও ১০ টাকা লাগবে।'],
    ['সিটি-বাসের প্রতি কিলোমিটারের হার কত?',
      'প্রতি যাত্রী প্রতি কিলোমিটার <strong>২.৭০ টাকা</strong>। ৫০ পয়সা বা তার বেশি হলে পরবর্তী পূর্ণ টাকায়, কম হলে আগের পূর্ণ টাকায় রাউন্ড হয়।'],
    ['গ্যাসচালিত সিটি-বাসে ঢাকার হার প্রযোজ্য?',
      'না। ঢাকার চার্ট অনুযায়ী এই ২.৭০ টাকা/কিমি হার গ্যাসচালিত সিটি-বাসে প্রযোজ্য নয়; আলাদা নীতিমালা।'],
    ['স্টুডেন্টদের হাফ ভাড়ার নিয়ম? (Student half fare rules)',
      'রাজকীয়/সরকারি প্রতিষ্ঠানের সার্টিফিকেটধারী স্টুডেন্টদের অফিসিয়াল হাফ ভাড়া প্রযোজ্য — সিটি-বাসে সার্টিফিকেট দেখালে কন্ডাক্টর হাফ ভাড়া নেন। আইনি গরমিল হলে বিআরটিএ-র নীতিমালা প্রযোজ্য।'],
    ['আন্তঃজেলা বাসের ভাড়ার হার কত?',
      'আন্তঃজেলা বাসে প্রতি কিলোমিটার <strong>২.৪০ টাকা</strong> (সিটি-বাসের ২.৭০-এর আলাদা হার)। ঢাকা–চট্টগ্রাম (~২৫০ কিমি) প্রায় <strong>৳৬০০</strong>; ঢাকা–কক্সবাজার (~৩০০ কিমি) প্রায় <strong>৳৭২০</strong>।'],
    ['ঢাকা থেকে চট্টগ্রাম ট্রেন vs বাস — কোনটা সাশ্রয়ী?',
      'আনুমানিক: AC ট্রেন প্রথম শ্রেণি ঢাকা–চট্টগ্রাম প্রায় <strong>৳৭০০–৮৫০</strong>; AC বাস প্রায় <strong>৳৫০০–৭০০</strong>। বাস সাশ্রয়ী; ট্রেনের সময় ও আরামের সুবিধা আছে।'],
    ['রিকশার ভাড়ার হিসাব (Dhaka city rickshaw fare estimate)',
      'আনুমানিক: স্ট্যান্ড থেকে <strong>১০–১৫ টাকা</strong> (প্রথম ২–৩ কিমি), এরপর প্রতি কিমি <strong>৪–৬ টাকা</strong>। মালিকের সাথে দাম ঠিক করে বসুন; মেটার কন্ডাকশন সব জায়গায় নয়।'],
    ['সিএনজি ভাড়ার হিসাব (Dhaka city CNG fare estimate)',
      'আনুমানিক: স্ট্যান্ড থেকে <strong>১০–২০ টাকা</strong> (প্রথম ৩ কিমি), পরের দরজায় প্রতি কিমি <strong>৮–১০ টাকা</strong>। ঢাকা–চট্টগ্রাম আন্তঃজেলা সিএনজি আলাদা হার।'],
    ['অতিরিক্ত বা অসংবৃদ্ধি ভাড়া চাইলে কোথায় যাব? (BRTA complaint number)',
      'বিআরটিএ হেল্পলাইন <strong>☎️ ১৬১০৭</strong> বা জাতীয় জরুরি নম্বর <strong>৯৯৯</strong>-এ জানান। ভাড়ার চার্ট দেখিয়ে দাবি জানান।'],
    ['চট্টগ্রাম সিটি-বাসের প্রতি কিমি হার কত?',
      'চট্টগ্রামেও একই হার — <strong>২.৭০ টাকা/কিমি</strong>, সর্বনিম্ন <strong>১০ টাকা</strong> (বিআরটিএ চট্টগ্রাম বিভাগীয় চার্ট, ২৩ এপ্রিল ২০২৬)।'],
  ];

  const ld = [
    webPageLd(title, desc, canonical),
    faqLd(allFaqs),
    breadcrumbLd([['ভাড়া কত?', SITE + '/'], ['FAQ', canonical]]),
  ];

  fs.writeFileSync(
    path.join(ROUTES_DIR, 'faq.html'),
    pageHead(title, desc, canonical, 'article', ld) +
    BODY_SHELL +
    '      <div class="crumb"><a href="../index.html">ভাড়া কত?</a> › FAQ</div>\n' +
    '      <article class="faq-page">\n' +
    '        <h1>সাধারণ প্রশ্ন — বাস ভাড়া, স্টুডেন্ট হাফ ভাড়া, বার্নিং মোড</h1>\n' +
    '        <p class="lead">২০২৬-এর বিআরটিএ চার্ট ও বর্তমান বাজার-আচরণের ভিত্তিতে — ঢাকা ও চট্টগ্রাম</p>\n' +
    '        <section class="faq-block" aria-label="সাধারণ প্রশ্ন">\n' +
    allFaqs.map((q) => '<details class="faq-item"><summary>' + q[0] + '</summary><p>' + q[1] + '</p></details>\n').join('') +
    '</section>\n' +
    '<section class="nearby-block"><h2>সংশ্লিষ্ট</h2><p class="stop-links">' +
    '<a href="../routes/brta-fare-chart.html">বিআরটিএ ভাড়ার চার্ট</a> · ' +
    '<a href="../routes/metro-rail.html">মেট্রোরেল ভাড়ার তালিকা</a> · ' +
    '<a href="../index.html">রুট ও ভাড়ার অ্যাপ</a></p></section>\n' +
    '      </article>\n' +
    BODY_TAIL
  );
})();

console.log('corridors:', CORRIDORS.length, '| terminals: 12 | hubs: 4 | total route pages:',
  fs.readdirSync(ROUTES_DIR).filter((f) => f.endsWith('.html')).length);
