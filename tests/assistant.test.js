/* ভাড়া কত? — AI সহকারীর কথোপকথন যাচাই (চালান: node tests/assistant.test.js) */
'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');

require(path.join(__dirname, '..', 'data', 'routes.js'));
const FL = require(path.join(__dirname, '..', 'logic.js'));
const AL = require(path.join(__dirname, '..', 'assistant-logic.js'));

const routes = globalThis.BUS_ROUTES;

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

function fresh(city) {
  return AL.createSession(routes, FL, { city: city || 'চট্টগ্রাম' });
}

function routeByNo(no) {
  return routes.find((r) => String(r.no) === String(no));
}

test('অভিবাদনে সহকারী জায়গা জানতে চায়', () => {
  const s = fresh();
  const r = s.greeting();
  assert.equal(r.stage, 'need_from');
  assert.match(r.text, /আসসালামু ওয়ালাইকুম! আমি আপনার ভাড়া খুঁজে দেওয়ার সহকারী/);
  assert.match(r.text, /জায়গার নাম বলুন, আমি আপনাকে রুট আর ভাড়া বলে দেব/);
  assert.ok(r.options.length >= 1);
});

test('ধাপে ধাপে: জায়গা বললে গন্তব্য জিজ্ঞেস করে', () => {
  const s = fresh();
  let r = s.respond('নিউ মার্কেট');
  assert.equal(r.stage, 'need_to');
  assert.equal(r.from, 'নিউ মার্কেট');
  assert.match(r.text, /কোথায় যেতে চান/);

  r = s.respond('চকবাজার');
  assert.equal(r.stage, 'done');
  assert.equal(r.to, 'চকবাজার');
  assert.equal(r.action.type, 'applyTrip');
  assert.equal(r.city, 'চট্টগ্রাম');
  const trip = r.action;
  const route = routeByNo(trip.routeNo);
  const fi = route.stops.findIndex((x) => x.name === trip.fromName);
  const ti = route.stops.findIndex((x) => x.name === trip.toName);
  const expected = FL.tripInfo(route, fi, ti);
  assert.ok(expected, 'সাজেস্ট করা রুটে দুই স্টপই থাকতে হবে');
  assert.match(r.text, new RegExp('৳' + FL.toBn(expected.fare)));
  assert.match(r.text, /সরাসরি বাস আছে/);
});

test('এক লাইনে দুই জায়গা বললেও সরাসরি রুট দেয়', () => {
  const s = fresh();
  const r = s.respond('আমি নিউ মার্কেট থেকে চকবাজার যেতে চাই');
  assert.equal(r.stage, 'done');
  assert.equal(r.action.type, 'applyTrip');
  assert.match(r.text, /নিউ মার্কেট থেকে চকবাজার/);
});

test('ইংরেজি ও বাংলিশেও কাজ করে', () => {
  let r = fresh().respond('from New Market to Chawkbazar');
  assert.equal(r.stage, 'done');
  assert.equal(r.from, 'নিউ মার্কেট');
  assert.equal(r.to, 'চকবাজার');

  r = fresh().respond('ami new market theke chawkbazar jabo');
  assert.equal(r.stage, 'done');
  assert.equal(r.action.type, 'applyTrip');
});

test('অন্য শহরের জায়গা বললে শহর বদলে সাজেস্ট করে', () => {
  const s = fresh('চট্টগ্রাম');
  const r = s.respond('ফার্মগেট থেকে এয়ারপোর্ট যাব');
  assert.equal(r.city, 'ঢাকা');
  assert.equal(r.stage, 'done');
  assert.equal(r.action.city, 'ঢাকা');
  const route = routeByNo(r.action.routeNo);
  assert.ok(route.stops.some((x) => x.name === 'ফার্মগেট'));
  assert.ok(route.stops.some((x) => x.name === 'এয়ারপোর্ট'));
});

test('অস্পষ্ট জায়গায় (মিরপুর) জিজ্ঞেস করে, নম্বরে বেছে নেওয়া যায়', () => {
  const s = fresh('ঢাকা');
  let r = s.respond('মিরপুর');
  assert.equal(r.stage, 'pick_from');
  assert.ok(r.options.length > 1);
  assert.match(r.text, /কয়েকটি স্টপ/);

  r = s.respond('১');
  assert.equal(r.stage, 'need_to');
  assert.ok(r.from && r.from.indexOf('মিরপুর') === 0);

  r = s.respond('এয়ারপোর্ট');
  assert.equal(r.stage, 'done');
});

test('রুট নম্বর বললে রুটের তথ্য দেয় ও ওই রুটে যাত্রা মেলায়', () => {
  const s = fresh();
  let r = s.respond('রুট ৫');
  assert.equal(r.stage, 'route_info');
  assert.equal(r.action.type, 'applyRoute');
  assert.equal(String(r.action.routeNo), '5');
  assert.match(r.text, /এয়ারপোর্ট/);

  s.respond('নিউ মার্কেট');
  r = s.respond('এয়ারপোর্ট');
  assert.equal(r.stage, 'done');
  assert.equal(String(r.action.routeNo), '5');
});

test('সরাসরি বাস না থাকলে একবার বাস বদলানোর উপায় বলে', () => {
  const s = fresh();
  const r = s.respond('কর্ণফুলী ব্রীজ থেকে ফতেয়াবাদ যাব');
  assert.equal(r.stage, 'done');
  assert.match(r.text, /বাস বদলাতে হবে/);
  assert.equal(r.action.type, 'applyTrip');
  assert.match(r.text, /মোট ভাড়া/);
});

test('একই জায়গা দুইবার বললে আলাদা গন্তব্য চায়', () => {
  const s = fresh();
  const r = s.respond('নিউ মার্কেট থেকে নিউ মার্কেট');
  assert.equal(r.stage, 'need_to');
  assert.equal(r.to, null);
  assert.match(r.text, /দুইবারই/);
});

test('অজানা জায়গা বললে ক্ষমা চেয়ে আবার লিখতে বলে', () => {
  const s = fresh();
  const r = s.respond('xyzqqplace');
  assert.equal(r.stage, 'need_from');
  assert.equal(r.action, null);
  assert.match(r.text, /বুঝতে পারলাম না/);
});

test('উল্টো দিক ও আবার ভাড়া জানতে চাইলে আগের যাত্রা সামলায়', () => {
  const s = fresh();
  s.respond('নিউ মার্কেট থেকে চকবাজার যাব');
  let r = s.respond('উল্টো দিকে দেখাও');
  assert.equal(r.from, 'চকবাজার');
  assert.equal(r.to, 'নিউ মার্কেট');
  assert.equal(r.stage, 'done');

  r = s.respond('ভাড়া কত?');
  assert.match(r.text, /ভাড়া পড়বে/);
});

test('সাহায্য, অভিবাদন ও শহর বদলানো সামলায়', () => {
  const s = fresh();
  assert.match(s.respond('hello').text, /আসসালামু ওয়ালাইকুম! আমি আপনার ভাড়া খুঁজে দেওয়ার সহকারী/);
  assert.match(s.respond('help').text, /সাহায্য করতে পারি/);
  const r = s.respond('ঢাকা');
  assert.equal(r.city, 'ঢাকা');
  assert.equal(r.stage, 'need_from');
  assert.match(r.text, /ফার্মগেট/);
});

test('নতুন করে শুরু করলে আগের যাত্রা মুছে যায়', () => {
  const s = fresh();
  s.respond('নিউ মার্কেট থেকে চকবাজার যাব');
  const r = s.respond('আবার শুরু করি');
  assert.equal(r.stage, 'need_from');
  assert.equal(r.from, null);
  assert.equal(r.to, null);
});

console.log('\n' + passed + 'টি টেস্ট পাস হয়েছে');
