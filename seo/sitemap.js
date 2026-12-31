'use strict';
const fs = require('fs');
const path = require('path');
const files = fs.readdirSync(path.join(__dirname, '..', 'routes')).filter((f) => f.endsWith('.html')).sort();
const SITE = 'https://vara-koto-bd.vercel.app';
const today = '2026-12-30';
const high = new Set(['dhaka-city.html', 'chattogram-city.html', 'brta-fare-chart.html']);
const mid = new Set(['metro-rail.html', 'faq.html']);
const hot = new Set(['gabtoli-terminal.html', 'mohakhali-terminal.html', 'saydabad-terminal.html', 'new-market-terminal.html']);

function prio(f) {
  if (high.has(f)) return '0.9';
  if (mid.has(f)) return '0.8';
  if (hot.has(f)) return '0.7';
  return f.endsWith('-terminal.html') ? '0.6' : '0.7';
}

let urls = [
  { loc: SITE + '/', chg: 'weekly', pri: '1.0' },
  { loc: SITE + '/privacy.html', chg: 'yearly', pri: '0.3' },
];
files.forEach((f) => urls.push({ loc: SITE + '/routes/' + f, chg: 'monthly', pri: prio(f) }));

let xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n';
urls.forEach((u) => {
  xml += '  <url><loc>' + u.loc + '</loc><lastmod>' + today + '</lastmod><changefreq>' + u.chg + '</changefreq><priority>' + u.pri + '</priority></url>\n';
});
xml += '</urlset>\n';
fs.writeFileSync(path.join(__dirname, '..', 'sitemap.xml'), xml);
console.log('sitemap entries:', urls.length, '| route files:', files.length);
console.log('leftover stop files:', files.filter((f) => f.includes('to-stop-bus-fare')));
