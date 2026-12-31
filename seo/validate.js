'use strict';
const fs = require('fs');
const path = require('path');
const dir = path.join(__dirname, '..', 'routes');
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.html'));

let broken = 0;
files.forEach((f) => {
  const content = fs.readFileSync(path.join(dir, f), 'utf8');
  // all relative ./ links to html pages
  const localLinks = Array.from(content.matchAll(/href="\.\/([A-Za-z0-9\-]+\.html)"/g)).map((m) => m[1]);
  const parentLinks = Array.from(content.matchAll(/href="\.\.\/routes\/([A-Za-z0-9\-]+\.html)"/g)).map((m) => m[1]);
  localLinks.concat(parentLinks).forEach((l) => {
    if (!files.includes(l)) {
      broken++;
      console.log('BROKEN:', f, '->', l);
    }
  });
});
console.log('checked', files.length, 'pages, broken internal links:', broken);

// verify unique titles
const titles = files.map((f) => {
  const c = fs.readFileSync(path.join(dir, f), 'utf8');
  const m = c.match(/<title>(.*?)<\/title>/s);
  return m ? m[1] : '(none)';
});
const dupes = titles.filter((t, i) => t !== '(none)' && titles.indexOf(t) !== i);
console.log('duplicate titles:', dupes.length ? dupes.slice(0, 5) : 'NONE');

// verify every page has canonical + FAQPage + BreadcrumbList + OG
let missing = 0;
files.forEach((f) => {
  const c = fs.readFileSync(path.join(dir, f), 'utf8');
  const checks = {
    canonical: /rel="canonical"/.test(c),
    faq: /"FAQPage"/.test(c),
    breadcrumb: /"BreadcrumbList"/.test(c),
    og: /property="og:title"/.test(c),
    h1: /<h1>/.test(c),
    title: /<title>/.test(c),
  };
  Object.entries(checks).forEach(([k, v]) => {
    if (!v) { missing++; console.log('MISSING', k, 'in', f); }
  });
});
console.log('pages with missing SEO elements:', missing);

// transfer pages still have usable content?
const transferOnly = ['saydabad-to-mirpur-12-bus-fare.html', 'sadarghat-to-mirpur-12-bus-fare.html', 'sadarghat-to-motijheel-bus-fare.html'];
transferOnly.forEach((f) => {
  if (!files.includes(f)) return;
  const c = fs.readFileSync(path.join(dir, f), 'utf8');
  console.log(f, ': has transfer card:', c.includes('transfer-card'), '| has no-direct note:', c.includes('no-direct'));
});
