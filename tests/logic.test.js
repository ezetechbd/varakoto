/* ভাড়া কত? — ডেটা ও হিসাব যাচাই (চালান: node tests/logic.test.js) */
'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');

require(path.join(__dirname, '..', 'data', 'routes.js'));
const FL = require(path.join(__dirname, '..', 'logic.js'));

const routes = globalThis.BUS_ROUTES;
const ctgRoutes = routes.filter((r) => r.city === 'চট্টগ্রাম');
const dhkRoutes = routes.filter((r) => r.city === 'ঢাকা');
const index = FL.buildIndex(ctgRoutes);
const dhkIndex = FL.buildIndex(dhkRoutes);

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log('✓ ' + name);
  } catch (error) {
    console.error('✗ ' + name);
    console.error(error);
    process.exitCode = 1;
  }
}

function route(no) {
  return routes.find((r) => r.no === no);
}

function stopIndex(no, name) {
  const r = route(no);
  const i = r.stops.findIndex((s) => s.name === name);
  assert.notEqual(i, -1, `route ${no}-এ "${name}" স্টপ নেই`);
  return i;
}

function fareBetween(no, fromName, toName) {
  const r = route(no);
  const trip = FL.tripInfo(r, stopIndex(no, fromName), stopIndex(no, toName));
  assert.ok(trip, `${no}: ${fromName} → ${toName} ট্রিপ পাওয়া যায়নি`);
  return trip.fare;
}

test('চট্টগ্রামে ১০টি রুট: ১–৮, ১০, ১১ (পিডিএফে রুট ৯ নেই)', () => {
  assert.deepEqual(
    ctgRoutes.map((r) => r.no),
    [1, 2, 3, 4, 5, 6, 7, 8, 10, 11]
  );
});

test('ঢাকায় ১১১টি অনন্য রুট (পিডিএফের ৫টি ডুপ্লিকেট পৃষ্ঠা বাদে)', () => {
  assert.equal(dhkRoutes.length, 111);
  assert.equal(dhkRoutes[0].no, 'এ-১০১');
  assert.equal(dhkRoutes[dhkRoutes.length - 1].no, 'এ-৪৫৯');
  assert.equal(new Set(dhkRoutes.map((r) => r.no)).size, 111);
  assert.equal(routes.length, 121);
});

test('প্রতিটি রুট ০ কি.মি. থেকে শুরু হয়ে মোট দূরত্বে শেষ হয়', () => {
  routes.forEach((r) => {
    assert.equal(r.stops[0].km, 0, `রুট ${r.no} শুরু`);
    assert.equal(r.stops[r.stops.length - 1].km, r.totalKm, `রুট ${r.no} শেষ`);
    if (r.city === 'চট্টগ্রাম') {
      assert.ok(r.stops.length >= 8, `রুট ${r.no}-এ অনেক স্টপ থাকা উচিত`);
    } else {
      assert.ok(r.stops.length >= 4, `রুট ${r.no}-এ স্টপ থাকা উচিত`);
      for (let i = 1; i < r.stops.length; i++) {
        assert.ok(r.stops[i].km >= r.stops[i - 1].km, `রুট ${r.no} ক্রম ভুল @${i}`);
      }
    }
    r.stops.forEach((s) => {
      assert.ok(s.name.trim().length > 0, `রুট ${r.no}-এ ফাঁকা স্টপের নাম`);
      assert.ok(typeof s.km === 'number' && s.km >= 0, `রুট ${r.no}: ${s.name}-এর km ভুল`);
    });
  });
});

test('অফিসিয়াল নিয়ম: প্রতি কিমি ২.৭০ টাকা, সর্বনিম্ন ১০ টাকা, রাউন্ডিং', () => {
  assert.equal(FL.FARE_RATE, 2.7);
  assert.equal(FL.fareForDistance(0), 10);
  assert.equal(FL.fareForDistance(0.25), 10);
  assert.equal(FL.fareForDistance(3.5), 10); // ৯.৪৫ → ৯, কিন্তু সর্বনিম্ন ১০
  assert.equal(FL.fareForDistance(4.0), 11); // ১০.৮ → ১১
  assert.equal(FL.fareForDistance(5.0), 14); // ১৩.৫ → ১৪
  assert.equal(FL.fareForDistance(10.0), 27); // ২৭ → ২৭
  assert.equal(FL.fareForDistance(12.1), 33); // ৩২.৬৭ → ৩৩
  assert.equal(FL.fareForDistance(14.5), 39); // ৩৯.১৫ → ৩৯
  assert.equal(FL.fareForDistance(15.6), 42); // ৪২.১২ → ৪২
  assert.equal(FL.fareForDistance(18.6), 50); // ৫০.২২ → ৫০
  assert.equal(FL.fareForDistance(25.0), 68); // ৬৭.৫ → ৬৮
});

test('নতুন হারে নমুনা ভাড়া (রুট ১)', () => {
  assert.equal(fareBetween(1, 'কর্ণফুলী ব্রীজ', 'নিউ মার্কেট'), 27); // 10 × 2.7 = 27
  assert.equal(fareBetween(1, 'বহদ্দারহাট', 'নিউ মার্কেট'), 14); // 5 × 2.7 = 13.5 → 14
  assert.equal(fareBetween(1, 'কাপাসগোলা', 'নিউ মার্কেট'), 11); // 4 × 2.7 = 10.8 → 11
  assert.equal(fareBetween(1, 'চকবাজার', 'নিউ মার্কেট'), 10); // 3.5 × 2.7 = 9.45 → সর্বনিম্ন ১০
  assert.equal(fareBetween(1, 'বহদ্দারহাট', 'লালদিঘী'), 11); // 4 × 2.7 = 10.8 → 11
});

test('নতুন হারে নমুনা ভাড়া (রুট ২)', () => {
  assert.equal(fareBetween(2, 'কালুরঘাট ব্রীজ', 'নিউ মার্কেট'), 38); // 14 × 2.7 = 37.8 → 38
  assert.equal(fareBetween(2, 'লালদিঘী জেল গেইট', 'কালুরঘাট ব্রীজ'), 35); // 13 × 2.7 = 35.1 → 35
  assert.equal(fareBetween(2, 'বাস টার্মিনাল', 'নিউ মার্কেট'), 24); // 9 × 2.7 = 24.3 → 24
  assert.equal(fareBetween(2, 'ষোলশহর ২নং গেইট', 'নিউ মার্কেট'), 16); // 6 × 2.7 = 16.2 → 16
});

test('রুট ৩: কোতোয়ালী মোড়ের অফিসিয়াল ০.৫ কি.মি. মান অনুযায়ী ভাড়া', () => {
  assert.equal(fareBetween(3, 'নিউ মার্কেট', 'ফতেয়াবাদ'), 39); // 14.5 × 2.7 = 39.15 → 39
  assert.equal(fareBetween(3, 'নিউ মার্কেট', 'মুরাদপুর'), 12); // 4.5 × 2.7 = 12.15 → 12
  assert.equal(fareBetween(3, 'হামজারবাগ', 'নিউ মার্কেট'), 15); // 5.5 × 2.7 = 14.85 → 15
  assert.equal(fareBetween(3, 'হামজারবাগ', 'এনায়েত বাজার'), 13); // 4.75 × 2.7 = 12.825 → 13
  assert.equal(fareBetween(3, 'হামজারবাগ', 'কোতোয়ালী মোড়'), 14); // 5 × 2.7 = 13.5 → 14
  assert.equal(route(3).stops.some((s) => s.name === 'কাপাসগোলা'), false, 'রুট ৩-এ কাপাসগোলা নেই');
});

test('রুট ৪, ৫, ৬-এর নমুনা ভাড়া (নতুন হার)', () => {
  assert.equal(fareBetween(4, 'নিউ মার্কেট', 'ভাটিয়ারী'), 41); // 15 × 2.7 = 40.5 → 41
  assert.equal(fareBetween(5, 'নিউ মার্কেট', 'এয়ারপোর্ট'), 50); // 18.6 × 2.7 = 50.22 → 50
  assert.equal(fareBetween(5, 'নিউ মার্কেট', 'কমলার ডিপু'), 42); // 15.6 × 2.7 = 42.12 → 42
  assert.equal(fareBetween(5, 'এয়ারপোর্ট', 'কমলার ডিপু'), 10); // 3 কিমি → 8.1 → সর্বনিম্ন ১০
  assert.equal(fareBetween(6, 'লালদিঘীর পাড়', 'সী বিচ'), 45); // 16.6 × 2.7 = 44.82 → 45
  assert.equal(fareBetween(6, 'নিউ মার্কেট', 'সী বিচ'), 42); // 15.6 × 2.7 = 42.12 → 42
});

test('রুট ৭, ৮, ১০, ১১-এর নমুনা ভাড়া (নতুন হার)', () => {
  assert.equal(fareBetween(7, 'কোতোয়ালী মোড়', 'ভাটিয়ারী'), 43); // 16.1 × 2.7 = 43.47 → 43
  assert.equal(fareBetween(7, 'নিউ মার্কেট', 'ভাটিয়ারী'), 42); // 15.6 × 2.7 = 42.12 → 42
  assert.equal(fareBetween(8, 'নিউ মার্কেট', 'অক্সিজেন'), 22); // 8 × 2.7 = 21.6 → 22
  assert.equal(fareBetween(10, 'কালুরঘাট', 'সী বিচ'), 68); // 25 × 2.7 = 67.5 → 68
  assert.equal(fareBetween(10, 'বাস টার্মিনাল', 'কালুরঘাট'), 14); // 5 × 2.7 = 13.5 → 14
  assert.equal(fareBetween(11, 'ভাটিয়ারী', 'সী বিচ'), 62); // 23 × 2.7 = 62.1 → 62
  assert.equal(fareBetween(11, 'ভাটিয়ারী', 'সিটি মিল'), 51); // 19 × 2.7 = 51.3 → 51
  assert.equal(route(11).stops.some((s) => s.name === 'সিটি মিল বাজার'), false);
});

test('একই স্টপ হলে tripInfo null দেয়', () => {
  assert.equal(FL.tripInfo(route(1), 3, 3), null);
});

test('বাংলা সংখ্যা ও ফরম্যাটিং', () => {
  assert.equal(FL.toBn(2026), '২০২৬');
  assert.equal(FL.routeLabel(1), 'রুট নং-০১');
  assert.equal(FL.routeLabel(10), 'রুট নং-১০');
  assert.equal(FL.formatKm(8), '৮.০ কি.মি.');
  assert.equal(FL.formatKm(18.6), '১৮.৬ কি.মি.');
  assert.equal(FL.formatKm(0.75), '০.৭৫ কি.মি.');
  assert.equal(FL.formatTaka(25), '৳২৫');
});

test('সার্চ: নিউ মার্কেট / নিউমার্কেট সব প্রাসঙ্গিক রুট দেয়', () => {
  const expected = [1, 2, 3, 4, 5, 6, 7, 8];
  const a = FL.searchRoutes(index, 'নিউ মার্কেট');
  const b = FL.searchRoutes(index, 'নিউমার্কেট');
  assert.deepEqual(a.map((m) => m.route.no).sort((x, y) => x - y), expected);
  assert.deepEqual(b.map((m) => m.route.no).sort((x, y) => x - y), expected);
  assert.equal(a[0].route.no, 1);
  const r2 = a.find((m) => m.route.no === 2);
  assert.equal(r2.matchedStop.name, 'নিউ মার্কেট');
  const r3 = a.find((m) => m.route.no === 3);
  assert.equal(r3.matchedStop.name, 'নিউ মার্কেট');
});

test('সার্চ: রুট নম্বর দিয়ে আগে ফলাফল', () => {
  assert.equal(FL.searchRoutes(index, '১')[0].route.no, 1);
  assert.equal(FL.searchRoutes(index, 'রুট ১')[0].route.no, 1);
  assert.equal(FL.searchRoutes(index, 'রুট নং-১০')[0].route.no, 10);
  assert.equal(FL.searchRoutes(index, '10')[0].route.no, 10);
  assert.equal(FL.searchRoutes(index, 'রুট 11')[0].route.no, 11);
  assert.equal(FL.searchRoutes(index, '5')[0].route.no, 5);
});

test('সার্চ: স্টপের নাম (এয়ারপোর্ট), অক্ষর-বানান ও কীওয়ার্ড মেলে', () => {
  const airport = FL.searchRoutes(index, 'এয়ারপোর্ট');
  assert.equal(airport[0].route.no, 5);
  assert.equal(airport[0].matchedBy, 'venue');
  assert.equal(airport[0].matchedStop.name, 'এয়ারপোর্ট');

  const gec = FL.searchRoutes(index, 'জিইসি');
  assert.equal(gec[0].route.no, 10);
  assert.equal(gec[0].matchedStop.name, 'জিইসি');
  assert.equal(FL.searchRoutes(index, 'জিইসি মোড়')[0].route.no, 10);

  const kalurghat = FL.searchRoutes(index, 'কালুরঘাট').map((m) => m.route.no);
  assert.ok(kalurghat.includes(2));
  assert.ok(kalurghat.includes(10));

  const cepz = FL.searchRoutes(index, 'সিএপিজেড').map((m) => m.route.no);
  assert.ok(cepz.includes(10));
  assert.ok(cepz.includes(11));

  const english = FL.searchRoutes(index, 'airport')[0];
  assert.equal(english.route.no, 5);
  assert.equal(english.matchedBy, 'keyword');

  assert.equal(FL.searchRoutes(index, '').length, 0);
  assert.equal(FL.searchRoutes(index, 'কিছুইনেই').length, 0);
});

test('সার্চ: সাজেশনে ক্লিক করলে ভাড়া (এয়ারপোর্ট → রুট ৫, শুরু→শেষ)', () => {
  const match = FL.searchRoutes(index, 'এয়ারপোর্ট')[0];
  const r = match.route;
  const stopIdx = r.stops.findIndex((s) => s.name === match.matchedStop.name);
  const trip = FL.tripInfo(r, 0, stopIdx);
  assert.equal(trip.fare, 50);
  assert.equal(trip.distanceKm, 18.6);
});

test('সার্চ: "সী বিচ" / "সীবিচ" / "sea beach" সব রুট দেয়', () => {
  const a = FL.searchRoutes(index, 'সী বিচ').map((m) => m.route.no).sort((x, y) => x - y);
  const b = FL.searchRoutes(index, 'সীবিচ').map((m) => m.route.no).sort((x, y) => x - y);
  assert.deepEqual(a, [6, 10, 11]);
  assert.deepEqual(b, [6, 10, 11]);
  assert.ok(FL.searchRoutes(index, 'sea beach').some((m) => m.route.no === 11));
});

test('ঢাকার চার্টের সাথে মিল: এ-১০১ কালশী – কাঁচপুর ব্রীজ', () => {
  assert.equal(fareBetween('এ-১০১', 'কালশী', 'কাঁচপুর ব্রীজ'), 78); // 28.8 × 2.7 = 77.76 → 78 (চার্টে ৭৮.০০)
  assert.equal(fareBetween('এ-১০১', 'কালশী', 'মিরপুর-১০'), 13); // 4.7 × 2.7 = 12.69 → 13 (চার্টে ১৩.০০)
  assert.equal(fareBetween('এ-১০১', 'কালশী', 'ফার্মগেট'), 31); // 11.4 × 2.7 = 30.78 → 31 (চার্টে ৩১.০০)
  assert.equal(route('এ-১০১').totalKm, 28.8);
});

test('ঢাকার চার্টের সাথে মিল: এ-১১১ ও এ-২৭০', () => {
  assert.equal(fareBetween('এ-১১১', 'পল্লবী (সিরামিক)', 'নটরড্যাম কলেজ'), 46); // 17 × 2.7 = 45.9 → 46 (চার্টে ৪৬.০০)
  assert.equal(fareBetween('এ-২৭০', 'বসিলা', 'কামারপাড়া'), 79); // 29.2 × 2.7 = 78.84 → 79 (চার্টে ৭৯.০০)
  assert.equal(route('এ-২৭০').stops[0].name, 'বসিলা');
});

test('ঢাকা সার্চ: রুট নম্বর (এ-১০১ / 101 / এ101) ও স্টপের নাম', () => {
  assert.equal(FL.searchRoutes(dhkIndex, 'এ-১০১')[0].route.no, 'এ-১০১');
  assert.equal(FL.searchRoutes(dhkIndex, '101')[0].route.no, 'এ-১০১');
  assert.equal(FL.searchRoutes(dhkIndex, 'এ101')[0].route.no, 'এ-১০১');
  assert.equal(FL.searchRoutes(dhkIndex, 'এ-১০২')[0].route.no, 'এ-১০২');
  const farmgate = FL.searchRoutes(dhkIndex, 'ফার্মগেট');
  assert.ok(farmgate.some((m) => m.route.no === 'এ-১০১'));
  assert.equal(farmgate[0].matchedStop.name, 'ফার্মগেট');
  const airport = FL.searchRoutes(dhkIndex, 'airport');
  assert.ok(airport.length > 0);
  assert.equal(airport[0].matchedBy, 'keyword');
});

test('বানান: কোথাও "কোটোয়ালী" নেই, "কোতোয়ালী" আছে; ভুল বানানেও সার্চ মেলে', () => {
  assert.equal(routes.some((r) => r.name.includes('কোটোয়ালী')), false);
  assert.equal(routes.some((r) => r.stops.some((s) => s.name.includes('কোটোয়ালী'))), false);
  assert.equal(route(7).name, 'কোতোয়ালী মোড় – ভাটিয়ারী');
  assert.ok(FL.searchRoutes(index, 'কোটোয়ালি').some((m) => m.route.no === 7));
  assert.ok(FL.searchRoutes(index, 'কোতোয়ালী').some((m) => m.route.no === 3));
});

test('ঢাকার রুট লেবেল', () => {
  assert.equal(FL.routeLabel('এ-১০১'), 'এ-১০১');
  assert.equal(FL.routeLabel(1), 'রুট নং-০১');
});

console.log(`\n${passed} টি টেস্ট পাস হয়েছে`);
