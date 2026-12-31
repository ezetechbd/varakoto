/*
 * ভাড়া কত? — এআই সহকারী (AI Assistant)-এর ব্রেইন (DOM ছাড়া)
 * কোনো API কী বা নেটওয়ার্ক লাগে না: সব রুট ডেটা (data/routes.js) দিয়েই
 * নিয়ম-ভিত্তিক কথোপকথন চলে — জায়গা শুনে প্রশ্ন করে, রুট ও ভাড়া সাজেস্ট করে।
 * ব্রাউজারে window.FareAssistantLogic, Node-এ module.exports হিসেবে পাওয়া যায়।
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.FareAssistantLogic = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const CITY_DHAKA = 'ঢাকা';
  const CITY_CTG = 'চট্টগ্রাম';
  const CITIES = [CITY_CTG, CITY_DHAKA];

  /* ইংরেজি / বাংলিশ নাম → স্টপের বাংলা নাম (সাধারণ জায়গাগুলো) */
  const ALIASES = {
    airport: 'এয়ারপোর্ট',
    farmgate: 'ফার্মগেট',
    'farm gate': 'ফার্মগেট',
    gulistan: 'গুলিস্তান',
    shahbag: 'শাহবাগ',
    mohakhali: 'মহাখালী',
    uttara: 'উত্তরা',
    jatrabari: 'যাত্রাবাড়ী',
    saydabad: 'সায়দাবাদ',
    syedabad: 'সায়দাবাদ',
    kamalapur: 'কমলাপুর',
    sadarghat: 'সদরঘাট',
    gabtoli: 'গাবতলী',
    savar: 'সাভার',
    tongi: 'টঙ্গী',
    tonggi: 'টঙ্গী',
    mirpur10: 'মিরপুর-১০',
    'mirpur 10': 'মিরপুর-১০',
    mirpur12: 'মিরপুর-১২',
    'mirpur 12': 'মিরপুর-১২',
    'new market': 'নিউ মার্কেট',
    newmarket: 'নিউ মার্কেট',
    chawkbazar: 'চকবাজার',
    chakbazar: 'চকবাজার',
    chokbazar: 'চকবাজার',
    bahaddarhat: 'বহদ্দারহাট',
    muradpur: 'মুরাদপুর',
    'sea beach': 'সী বিচ',
    seabeach: 'সী বিচ',
    oxygen: 'অক্সিজেন',
    kotowali: 'কোতোয়ালী',
    'tiger pass': 'টাইগার পাস',
    kalurghat: 'কালুরঘাট',
    kornofuli: 'কর্ণফুলী ব্রীজ',
    karnaphuli: 'কর্ণফুলী ব্রীজ',
    bhatiary: 'ভাটিয়ারী',
    fateabad: 'ফতেয়াবাদ',
    foteabad: 'ফতেয়াবাদ',
    epz: 'ইপিজেড',
    kalshi: 'কালশী',
    kuril: 'কুড়িল বিশ্বরোড',
    rampura: 'রামপুরা',
    azimpur: 'আজিমপুর',
    mohammadpur: 'মোহাম্মদপুর',
    dhanmondi: 'ধানমন্ডি',
    banani: 'বনানী',
    baridhara: 'বারিধারা',
    khilgaon: 'খিলগাঁও',
    demra: 'ডেমরা স্টাফ কোয়াটার',
    signboard: 'সাইনবোর্ড',
    kanchanpur: 'কাঁচপুর ব্রীজ',
    kachpur: 'কাঁচপুর',
    paltan: 'পল্টন',
    pressclub: 'প্রেসক্লাব',
    'press club': 'প্রেসক্লাব',
  };

  /* কথোপকথন থেকে বাদ দেওয়ার মতো filler শব্দ/বাক্যাংশ (লম্বাটা আগে) */
  const FILLERS = [
    'আমি এখন বর্তমানে', 'আমি বর্তমানে', 'আমি এখন', 'আমার অবস্থান', 'আমার লোকেশন',
    'আমি আছি', 'আমি থাকি', 'কোথায় আছি', 'কোথায় আছি', 'কীভাবে যাবো', 'কিভাবে যাবো',
    'কীভাবে যাব', 'কিভাবে যাব', 'কীভাবে পৌঁছাবো', 'কিভাবে পৌঁছাবো', 'যেতে চাই',
    'যেতে চাইবো', 'পৌঁছাতে চাই', 'পৌঁছাতে হবে', 'কত টাকা লাগবে', 'ভাড়া কত হবে',
    'ভাড়া কত', 'কত ভাড়া', 'কত টাকা', 'জানতে চাই', 'বলতে চাই', 'সাহায্য করুন',
    'সাহায্য করো', 'অনুগ্রহ করে', 'আমি', 'আমার', 'আছি', 'থাকি', 'যাবো', 'যাব',
    'যেতে', 'চাই', 'কীভাবে', 'কিভাবে', 'বলুন', 'বলো', 'প্লিজ', 'দয়া করে',
    'i am currently at', 'i am at', 'i am in', 'i want to go to', 'want to go to',
    'how do i go to', 'how can i go to', 'how to go to', 'tell me how to go',
    'i want to go', 'want to go', 'take me to', 'go to', 'how to go', 'tell me',
    'please help', 'please', 'i am', "i'm at", "i'm in", "i'm", 'help me',
    'where am i', 'location', 'address',
    'ami ekhon', 'ami', 'amar', 'ekhon', 'theke', 'jabo', 'jaben',
    'jete chai', 'jete', 'chai', 'achi', 'thaki',
  ];

  function escapeRegExp(s) {
    return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function createSession(routes, FL, options) {
    const opts = options || {};
    const routesByCity = {};
    CITIES.forEach(function (city) {
      routesByCity[city] = (routes || []).filter(function (r) { return r.city === city; });
    });

    const session = {
      city: opts.city === CITY_DHAKA ? CITY_DHAKA : CITY_CTG,
      stage: 'need_from', // need_from | need_to | pick_from | pick_to | route_info | done
      from: null,         // { name, compactName }
      to: null,
      focusRouteNo: null,
      pendingCandidates: [],
      pendingToRaw: null,
      lastSuggestion: null,
      askCount: 0,
    };

    function otherCity(city) {
      return city === CITY_DHAKA ? CITY_CTG : CITY_DHAKA;
    }

    function compact(value) {
      return FL.compact(value);
    }

    function cleanPart(raw) {
      let s = ' ' + String(raw || '')
        .toLowerCase()
        .replace(/[?.,!;:()"'‘’“”]/g, ' ')
        .replace(/\s+/g, ' ') + ' ';
      FILLERS.forEach(function (filler) {
        const re = new RegExp('(^|\\s)' + escapeRegExp(filler) + '(?=\\s|$)', 'g');
        s = s.replace(re, ' ');
      });
      s = s.replace(/^\s*(from|at|in)\s+/i, ' ').replace(/\s+(from|at|in)\s*$/i, ' ');
      s = s.replace(/\s+/g, ' ').trim();
      // শেষের postposition ঝরিয়ে বিকল্প রূপও তৈরি হয় queryVariants-এ
      return s;
    }

    function queryVariants(cleaned) {
      const variants = [cleaned];
      const stripped = cleaned
        .replace(/(থেকে|হতে)$/u, '')
        .replace(/(রে|তে|এ)$/u, '')
        .trim();
      if (stripped && stripped !== cleaned) variants.push(stripped);
      const stripped2 = cleaned.replace(/ে$/u, '').trim();
      if (stripped2 && variants.indexOf(stripped2) === -1) variants.push(stripped2);
      return variants;
    }

    function aliasCanonicals(variant) {
      const vc = compact(variant);
      if (!vc) return [];
      const out = [];
      Object.keys(ALIASES).forEach(function (key) {
        const kc = compact(key);
        if (kc === vc) {
          out.push(ALIASES[key]);
        } else if (vc.length >= 4 && kc.indexOf(vc) !== -1) {
          out.push(ALIASES[key]);
        } else if (kc.length >= 4 && vc.indexOf(kc) !== -1) {
          out.push(ALIASES[key]);
        }
      });
      return out;
    }

    function countRoutesWithStopName(city, compactName) {
      let n = 0;
      routesByCity[city].forEach(function (route) {
        if (route.stops.some(function (s) { return compact(s.name) === compactName; })) n += 1;
      });
      return n;
    }

    /* কোনো জায়গার লেখা থেকে ওই শহরের সম্ভাব্য স্টপসমূহ খোঁজা */
    function findPlaceCandidates(rawQuery, city) {
      const cleaned = cleanPart(rawQuery);
      if (!cleaned) return [];
      const variants = queryVariants(cleaned);
      const groups = new Map();

      routesByCity[city].forEach(function (route) {
        route.stops.forEach(function (stop) {
          const sc = compact(stop.name);
          let score = 0;
          variants.forEach(function (variant, vi) {
            const decay = vi * 3;
            const vc = compact(variant);
            if (!vc) return;
            const canonicals = aliasCanonicals(variant);
            if (canonicals.some(function (name) { return compact(name) === sc; })) {
              score = Math.max(score, 100 - decay);
            } else if (vc === sc) {
              score = Math.max(score, 95 - decay);
            } else if (vc.length >= 3 && vc.indexOf(sc) !== -1) {
              score = Math.max(score, 86 - decay);
            } else if (sc.indexOf(vc) !== -1) {
              score = Math.max(score, Math.max(70, 82 - (sc.length - vc.length)) - decay);
            }
          });
          if (score <= 0) return;
          const existing = groups.get(sc);
          if (!existing || score > existing.score) {
            groups.set(sc, {
              name: existing ? existing.name : stop.name,
              compactName: sc,
              score: score,
            });
          }
        });
      });

      const candidates = Array.from(groups.values());
      candidates.forEach(function (c) {
        c.routeCount = countRoutesWithStopName(city, c.compactName);
      });
      candidates.sort(function (a, b) {
        if (b.score !== a.score) return b.score - a.score;
        if (b.routeCount !== a.routeCount) return b.routeCount - a.routeCount;
        return a.name.length - b.name.length;
      });
      return candidates.filter(function (c) { return c.score >= 70; });
    }

    /* candidates থেকে সিদ্ধান্ত: ok (একটাই নিশ্চিত) / ambiguous (জিজ্ঞেস করতে হবে) / none */
    function resolvePlace(rawQuery, city) {
      const candidates = findPlaceCandidates(rawQuery, city);
      if (!candidates.length) return { status: 'none', candidates: [] };
      const top = candidates[0];
      const close = candidates.filter(function (c) { return top.score - c.score < 8; });
      if (close.length === 1) {
        return { status: 'ok', place: { name: top.name, compactName: top.compactName }, candidates: candidates };
      }
      return { status: 'ambiguous', candidates: close.slice(0, 5) };
    }

    function findStopIndexByCompact(route, compactName) {
      return route.stops.findIndex(function (s) { return compact(s.name) === compactName; });
    }

    function directRoutes(fromPlace, toPlace, city) {
      const out = [];
      routesByCity[city].forEach(function (route) {
        const fromIndex = findStopIndexByCompact(route, fromPlace.compactName);
        const toIndex = findStopIndexByCompact(route, toPlace.compactName);
        if (fromIndex === -1 || toIndex === -1 || fromIndex === toIndex) return;
        const trip = FL.tripInfo(route, fromIndex, toIndex);
        if (trip) out.push({ route: route, fromIndex: fromIndex, toIndex: toIndex, trip: trip, kind: 'direct' });
      });
      out.sort(function (a, b) {
        const af = String(a.route.no) === String(session.focusRouteNo) ? 0 : 1;
        const bf = String(b.route.no) === String(session.focusRouteNo) ? 0 : 1;
        if (af !== bf) return af - bf;
        if (a.trip.distanceKm !== b.trip.distanceKm) return a.trip.distanceKm - b.trip.distanceKm;
        return String(a.route.no).localeCompare(String(b.route.no));
      });
      return out;
    }

    function routesServing(place, city) {
      const out = [];
      routesByCity[city].forEach(function (route) {
        const idx = findStopIndexByCompact(route, place.compactName);
        if (idx !== -1) out.push({ route: route, stopIndex: idx });
      });
      return out;
    }

    /* একবার বাস বদলে (একটি ট্রান্সফার স্টপে নেমে) যাওয়ার উপায় */
    function findTransfer(fromPlace, toPlace, city) {
      const fromRoutes = routesServing(fromPlace, city);
      const toRoutes = routesServing(toPlace, city);
      let best = null;
      fromRoutes.forEach(function (a) {
        toRoutes.forEach(function (b) {
          if (String(a.route.no) === String(b.route.no)) return;
          a.route.stops.forEach(function (stopA, idxA) {
            const sc = compact(stopA.name);
            if (sc === fromPlace.compactName || sc === toPlace.compactName) return;
            const idxB = findStopIndexByCompact(b.route, sc);
            if (idxB === -1) return;
            const tripA = FL.tripInfo(a.route, a.stopIndex, idxA);
            const tripB = FL.tripInfo(b.route, idxB, b.stopIndex);
            if (!tripA || !tripB) return;
            const totalDistance = Math.round((tripA.distanceKm + tripB.distanceKm) * 100) / 100;
            const candidate = {
              kind: 'transfer',
              first: { route: a.route, fromIndex: a.stopIndex, toIndex: idxA, trip: tripA },
              second: { route: b.route, fromIndex: idxB, toIndex: b.stopIndex, trip: tripB },
              transferName: stopA.name,
              totalDistance: totalDistance,
              totalFare: tripA.fare + tripB.fare,
            };
            if (!best || candidate.totalDistance < best.totalDistance ||
                (candidate.totalDistance === best.totalDistance && candidate.totalFare < best.totalFare)) {
              best = candidate;
            }
          });
        });
      });
      return best;
    }

    /* গন্তব্য হিসেবে সাজেস্ট করার মতো টার্মিনালগুলো (যেখান থেকে বাস যায়) */
    function destinationChips(fromPlace, city) {
      const seen = new Map();
      routesServing(fromPlace, city).forEach(function (serving) {
        [serving.route.stops[0], serving.route.stops[serving.route.stops.length - 1]].forEach(function (stop) {
          const key = compact(stop.name);
          if (key !== fromPlace.compactName && !seen.has(key)) {
            seen.set(key, { label: stop.name, send: stop.name });
          }
        });
      });
      return Array.from(seen.values()).slice(0, 4);
    }

    function examplePair(city) {
      return city === CITY_DHAKA
        ? 'ফার্মগেট থেকে এয়ারপোর্ট যাব'
        : 'নিউ মার্কেট থেকে চকবাজার যাব';
    }

    function exampleChips(city) {
      return [{ label: examplePair(city), send: examplePair(city) }];
    }

    function out(text, options, action) {
      return {
        text: text,
        options: options || [],
        action: action || null,
        stage: session.stage,
        city: session.city,
        from: session.from ? session.from.name : null,
        to: session.to ? session.to.name : null,
      };
    }

    function pickOptions(candidates) {
      return candidates.map(function (c, i) {
        return {
          label: FL.toBn(i + 1) + '. ' + c.name + ' (' + FL.toBn(c.routeCount) + 'টি রুট)',
          send: c.name,
        };
      });
    }

    function interpretPick(text, candidates) {
      const cleaned = cleanPart(text);
      const enDigits = FL.toEnDigits(cleaned).trim();
      if (/^[0-9]+$/.test(enDigits)) {
        const idx = Number(enDigits) - 1;
        if (candidates[idx]) return candidates[idx];
      }
      const cc = compact(cleaned);
      for (let i = 0; i < candidates.length; i++) {
        if (cc === candidates[i].compactName || cc.indexOf(candidates[i].compactName) !== -1) {
          return candidates[i];
        }
      }
      return null;
    }

    function detectCity(text) {
      const lower = ' ' + String(text || '').toLowerCase() + ' ';
      if (/(^|\s)(dhaka|digo)\b/.test(lower) || lower.indexOf('ঢাকা') !== -1) return CITY_DHAKA;
      if (/(^|\s)(ctg|chittagong)\b/.test(lower) ||
          lower.indexOf('চট্টগ্রাম') !== -1 || lower.indexOf('চিটাগং') !== -1) return CITY_CTG;
      return null;
    }

    function extractPair(text) {
      const raw = String(text || '');
      let m = raw.match(/from\s+(.+?)\s+to\s+(.+)$/i);
      if (m) return { fromRaw: m[1], toRaw: m[2] };
      m = raw.match(/^(.+?)\s*(?:->|→|➔|=>)\s*(.+)$/);
      if (m) return { fromRaw: m[1], toRaw: m[2] };
      m = raw.match(/^(.+?)\s+থেকে\s+(.+)$/);
      if (m) return { fromRaw: m[1], toRaw: m[2] };
      m = raw.match(/^(.+?)\s+theke\s+(.+)$/i);
      if (m) return { fromRaw: m[1], toRaw: m[2] };
      m = raw.match(/^(.+?)\s+to\s+(.+)$/i);
      if (m && cleanPart(m[1]).length >= 2) return { fromRaw: m[1], toRaw: m[2] };
      return null;
    }

    /* "রুট ৫" / "route 5" / "এ-১০১" / শুধু "101" (ঢাকায়) — রুট খোঁজা */
    function findRouteByText(text) {
      const lower = String(text || '').toLowerCase();
      const hasRouteWord = /(রুট|route|bus)/i.test(lower);
      const en = FL.toEnDigits(lower);
      let digits = null;
      if (hasRouteWord) {
        const m = en.match(/(?:রুট|route|bus)\s*(?:নং-|নং|no\.?|#|-)?\s*(\d+)/);
        if (m) digits = m[1];
      }
      if (!digits) {
        const short = cleanPart(text);
        const m2 = FL.toEnDigits(short).match(/^(এ\s*-?\s*)?(\d{3})$/);
        if (m2) digits = m2[2];
      }
      if (!digits) return null;
      const wanted = [digits, 'এ-' + digits, 'এ' + digits, String(Number(digits))];
      const citiesToTry = [session.city, otherCity(session.city)];
      for (let i = 0; i < citiesToTry.length; i++) {
        const found = routesByCity[citiesToTry[i]].filter(function (r) {
          return wanted.indexOf(String(r.no)) !== -1 ||
            FL.toEnDigits(String(r.no)).replace(/[^0-9]/g, '') === String(Number(digits)) &&
            (typeof r.no !== 'number' || /^\d+$/.test(digits) && digits.length <= 2 || hasRouteWord);
        });
        // ঢাকার ৩-সংখ্যার রুট আর চট্টগ্রামের ছোট নম্বর আলাদা রাখতে:
        const strict = found.filter(function (r) {
          if (typeof r.no === 'number') return String(r.no) === String(Number(digits)) && digits.length <= 2;
          return FL.toEnDigits(String(r.no)).replace(/[^0-9]/g, '') === String(Number(digits));
        });
        const pick = strict[0] || found[0];
        if (pick) return { route: pick, city: citiesToTry[i] };
      }
      return null;
    }

    function resetJourney(keepCityNote) {
      session.from = null;
      session.to = null;
      session.focusRouteNo = null;
      session.pendingCandidates = [];
      session.pendingToRaw = null;
      session.lastSuggestion = null;
      session.stage = 'need_from';
      return keepCityNote || '';
    }

    function askWhereAreYou(prefixNote) {
      session.stage = 'need_from';
      const lead = prefixNote ? prefixNote + ' ' : '';
      const examplePlace = session.city === CITY_DHAKA ? 'ফার্মগেট' : 'নিউ মার্কেট';
      const variants = [
        lead + 'বলুন তো, আপনি এখন কোন এলাকায় আছেন? শুধু জায়গার নামটা লিখলেই হবে — যেমন ‘' + examplePlace + '’।',
        lead + 'প্রথমে আপনার বর্তমান জায়গাটা বলুন। আমি কাছের বাসগুলো দেখে নেব।',
      ];
      const text = variants[session.askCount % variants.length];
      session.askCount += 1;
      return out(text, exampleChips(session.city), null);
    }

    function askWhereTo(prefixNote) {
      session.stage = 'need_to';
      const lead = prefixNote ? prefixNote + ' ' : '';
      const text = lead + 'বুঝেছি, আপনি ' + session.from.name + ' থেকে যাবেন। এবার বলুন তো — কোথায় যেতে চান?';
      const opts = session.from ? destinationChips(session.from, session.city) : exampleChips(session.city);
      const options = opts.length ? opts : exampleChips(session.city);
      return out(text, options, null);
    }

    function notFoundReply(raw, role) {
      const cleaned = cleanPart(raw) || String(raw || '').trim();
      const fromPart = role === 'from'
        ? 'আপনার জায়গাটা ঠিক বুঝতে পারলাম না'
        : 'গন্তব্যটা ঠিক বুঝতে পারলাম না';
      const again = role === 'from'
        ? 'আপনি এখন কোন স্টপের কাছাকাছি আছেন, সেটা একটু ভালো করে লিখুন?'
        : 'কোন স্টপে নামবেন, সেটা আরেকবার লিখে দেখুন তো?';
      session.stage = role === 'from' ? 'need_from' : 'need_to';
      const options = role === 'to' && session.from
        ? destinationChips(session.from, session.city)
        : exampleChips(session.city);
      return out(
        'দুঃখিত, ‘' + cleaned + '’ — ' + fromPart + '। ' + again +
        ' উদাহরণ: ‘' + (session.city === CITY_DHAKA ? 'ফার্মগেট' : 'নিউ মার্কেট') + '’।',
        options.length ? options : exampleChips(session.city),
        null
      );
    }

    function ambiguousReply(candidates, role, raw) {
      session.stage = role === 'from' ? 'pick_from' : 'pick_to';
      session.pendingCandidates = candidates;
      const question = role === 'from'
        ? 'আপনি কোথা থেকে উঠবেন, সেটা নিশ্চিত করুন তো — কোন জায়গাটার কথা বলছেন?'
        : 'কোন জায়গাটায় নামতে চান — একটু নিশ্চিত করুন তো?';
      return out(
        '‘' + (cleanPart(raw) || raw) + '’ নামে কয়েকটি স্টপ পেয়েছি। ' + question +
        ' নম্বর (১, ২, ৩…) লিখুন, বা নিচে বেছে নিন।',
        pickOptions(candidates),
        null
      );
    }

    function samePlaceReply() {
      session.stage = 'need_to';
      const options = session.from ? destinationChips(session.from, session.city) : exampleChips(session.city);
      return out(
        'আপনি তো দুইবারই ' + session.from.name + ' বললেন — ওখান থেকেই তো শুরু! আরেকটা গন্তব্য বলুন, কোথায় যেতে চান?',
        options,
        null
      );
    }

    function suggestionOptions(extra) {
      const opts = [];
      if (extra) extra.forEach(function (o) { opts.push(o); });
      opts.push({ label: 'উল্টো দিকে দেখাও', send: 'উল্টো দিকে দেখাও' });
      opts.push({ label: 'আরেকটি যাত্রা খুঁজুন', send: 'আবার শুরু করি' });
      return opts;
    }

    function makeSuggestion(focusRouteNo) {
      const fromPlace = session.from;
      const toPlace = session.to;
      if (focusRouteNo) session.focusRouteNo = focusRouteNo;
      const direct = directRoutes(fromPlace, toPlace, session.city);

      if (direct.length) {
        const best = direct[0];
        const trip = best.trip;
        session.stage = 'done';
        session.focusRouteNo = best.route.no;
        session.lastSuggestion = best;
        let text =
          'পেয়ে গেছি! ' + fromPlace.name + ' থেকে ' + toPlace.name + ' যেতে সরাসরি বাস আছে — ' +
          FL.routeLabel(best.route.no) + ' (' + best.route.name + ')।\n' +
          'দূরত্ব প্রায় ' + FL.formatKm(trip.distanceKm) + ', ভাড়া পড়বে ' + FL.formatTaka(trip.fare) + '। ' +
          'বাসে উঠে কন্ডাক্টরকে ‘' + toPlace.name + '’ বললেই হবে।';
        const altOptions = [];
        if (direct.length > 1) {
          const alts = direct.slice(1, 3).map(function (d) {
            return FL.routeLabel(d.route.no) + ' — ' + FL.formatTaka(d.trip.fare);
          });
          text += '\nএছাড়াও এই পথে ' + alts.join(', ') + ' যায় — চাইলে নিচ থেকে বদলে নিতে পারেন।';
          direct.slice(1, 3).forEach(function (d) {
            altOptions.push({
              label: FL.routeLabel(d.route.no) + ' নিন (' + FL.formatTaka(d.trip.fare) + ')',
              send: '__route__:' + d.route.no,
            });
          });
        }
        text += '\nনিচে ভাড়ার কার্ডে এই হিসাবটা দেখিয়ে দিয়েছি।';
        return out(text, suggestionOptions(altOptions), {
          type: 'applyTrip',
          city: session.city,
          routeNo: best.route.no,
          fromName: trip.from.name,
          toName: trip.to.name,
        });
      }

      const transfer = findTransfer(fromPlace, toPlace, session.city);
      if (transfer) {
        session.stage = 'done';
        session.lastSuggestion = transfer;
        const text =
          'সরাসরি বাস নেই, তবে সহজ উপায় আছে — একবার বাস বদলাতে হবে।\n' +
          '১) ' + fromPlace.name + ' থেকে ' + FL.routeLabel(transfer.first.route.no) + ' (' +
          transfer.first.route.name + ') নিয়ে ‘' + transfer.transferName + '’ নেমে যান — ভাড়া ' +
          FL.formatTaka(transfer.first.trip.fare) + '।\n' +
          '২) ওখান থেকে ' + FL.routeLabel(transfer.second.route.no) + ' (' +
          transfer.second.route.name + ') নিয়ে ‘' + toPlace.name + '’ যান — ভাড়া ' +
          FL.formatTaka(transfer.second.trip.fare) + '।\n' +
          'মোট দূরত্ব প্রায় ' + FL.formatKm(transfer.totalDistance) +
          ', মোট ভাড়া প্রায় ' + FL.formatTaka(transfer.totalFare) + '।' +
          '\nনিচে ভাড়ার কার্ডে প্রথম বাসের হিসাবটা দেখিয়ে দিয়েছি।';
        return out(text, suggestionOptions(null), {
          type: 'applyTrip',
          city: session.city,
          routeNo: transfer.first.route.no,
          fromName: transfer.first.trip.from.name,
          toName: transfer.first.trip.to.name,
        });
      }

      // সরাসরিও নেই, বদলেও নেই — সৎভাবে জানানো + কাছের বিকল্প দেখানো
      session.stage = 'need_to';
      session.to = null;
      const fromRoutes = routesServing(fromPlace, session.city).slice(0, 3)
        .map(function (s) { return FL.routeLabel(s.route.no) + ' (' + s.route.name + ')'; }).join(', ');
      const toRoutes = routesServing(toPlace, session.city).slice(0, 3)
        .map(function (s) { return FL.routeLabel(s.route.no) + ' (' + s.route.name + ')'; }).join(', ');
      const text =
        'দুঃখিত, আমার তালিকায় ' + fromPlace.name + ' থেকে ' + toPlace.name +
        ' পর্যন্ত সরাসরি বা একবার বাস বদলেও কোনো উপায় পেলাম না।\n' +
        (fromRoutes ? fromPlace.name + ' থেকে যায়: ' + fromRoutes + '।\n' : '') +
        (toRoutes ? toPlace.name + ' পৌঁছায়: ' + toRoutes + '।\n' : '') +
        'আপনি চাইলে কাছের অন্য স্টপ বদলে আবার বলুন, আমি মিলিয়ে দেখছি।';
      const chips = destinationChips(fromPlace, session.city);
      return out(text, chips.length ? chips : [{ label: 'আরেকটি যাত্রা খুঁজুন', send: 'আবার শুরু করি' }], null);
    }

    /* একটা জায়গা সমাধান করে পরবর্তী ধাপে এগিয়ে নেওয়া (from/to দুটোই সামলায়) */
    function applyResolvedPlace(place, note) {
      const confirm = note ? note + ' ' : '';
      if (!session.from || session.stage === 'done' || session.stage === 'route_info') {
        const fresh = session.stage === 'done';
        session.from = place;
        session.to = null;
        session.lastSuggestion = null;
        return askWhereTo(confirm + (fresh ? 'নতুন যাত্রা ধরলাম।' : ''));
      }
      if (place.compactName === session.from.compactName) return samePlaceReply();
      session.to = place;
      return makeSuggestion(null);
    }

    /* raw জায়গা → resolve → প্রয়োজনে অন্য শহরে খোঁজা → ফলাফল প্রয়োগ */
    function handleSinglePlace(raw, roleHint) {
      let city = detectCity(raw) || session.city;
      let res = resolvePlace(raw, city);
      let switchedNote = '';
      if (res.status === 'none' && city === session.city) {
        const other = resolvePlace(raw, otherCity(city));
        if (other.status !== 'none') {
          session.city = otherCity(city);
          city = session.city;
          res = other;
          switchedNote = 'এটা ' + session.city + 'র তথ্য মনে হচ্ছে, ' + session.city + ' বেছে নিলাম।';
          resetJourney();
        }
      } else if (city !== session.city) {
        session.city = city;
        resetJourney();
      }
      const role = roleHint || (!session.from || session.stage === 'done' ? 'from' : 'to');
      if (res.status === 'none') return notFoundReply(raw, role);
      if (res.status === 'ambiguous') return ambiguousReply(res.candidates, role, raw);
      if (switchedNote) session.city = city;
      return applyResolvedPlace(res.place, switchedNote);
    }

    function handlePair(pair, rawText) {
      let city = detectCity(rawText) || session.city;
      let fromRes = resolvePlace(pair.fromRaw, city);
      let switchedNote = '';
      if (fromRes.status === 'none') {
        const other = resolvePlace(pair.fromRaw, otherCity(city));
        if (other.status !== 'none') {
          city = otherCity(city);
          fromRes = other;
          switchedNote = 'এটা ' + city + 'র তথ্য মনে হচ্ছে, ' + city + ' বেছে নিলাম।';
        }
      }
      if (fromRes.status === 'none') {
        session.city = city;
        resetJourney();
        return notFoundReply(pair.fromRaw, 'from');
      }
      session.city = city;
      if (fromRes.status === 'ambiguous') {
        session.pendingToRaw = pair.toRaw;
        const reply = ambiguousReply(fromRes.candidates, 'from', pair.fromRaw);
        if (switchedNote) reply.text = switchedNote + ' ' + reply.text;
        return reply;
      }
      session.from = fromRes.place;
      session.to = null;
      session.lastSuggestion = null;

      let toRes = resolvePlace(pair.toRaw, city);
      if (toRes.status === 'none') return notFoundReply(pair.toRaw, 'to');
      if (toRes.status === 'ambiguous') return ambiguousReply(toRes.candidates, 'to', pair.toRaw);
      if (toRes.place.compactName === session.from.compactName) return samePlaceReply();
      session.to = toRes.place;
      return makeSuggestion(null);
    }

    function continueAfterPick(place) {
      if (session.stage === 'pick_from') {
        session.from = place;
        session.to = null;
        session.lastSuggestion = null;
        const pendingToRaw = session.pendingToRaw;
        session.pendingToRaw = null;
        session.pendingCandidates = [];
        if (pendingToRaw) {
          const toRes = resolvePlace(pendingToRaw, session.city);
          if (toRes.status === 'none') return notFoundReply(pendingToRaw, 'to');
          if (toRes.status === 'ambiguous') return ambiguousReply(toRes.candidates, 'to', pendingToRaw);
          if (toRes.place.compactName === place.compactName) return samePlaceReply();
          session.to = toRes.place;
          return makeSuggestion(null);
        }
        return askWhereTo('ধন্যবাদ, ' + place.name + ' বেছে নিলাম।');
      }
      // pick_to
      session.pendingCandidates = [];
      if (place.compactName === session.from.compactName) return samePlaceReply();
      session.to = place;
      return makeSuggestion(null);
    }

    function routeInfoReply(found) {
      const route = found.route;
      if (found.city !== session.city) {
        session.city = found.city;
        resetJourney();
      }
      session.focusRouteNo = route.no;
      session.lastSuggestion = null;
      session.stage = 'route_info';
      const first = route.stops[0];
      const last = route.stops[route.stops.length - 1];
      const fares = [
        FL.fareFor(first.km, last.km),
      ];
      const text =
        FL.routeLabel(route.no) + ' হলো ‘' + route.name + '’ — প্রায় ' + FL.formatKm(route.totalKm) +
        ' লম্বা এই রুটে ' + FL.toBn(route.stops.length) + 'টি স্টপ আছে। পুরো রুট গেলে ভাড়া ' +
        FL.formatTaka(fares[0]) + '।\nএই রুটে আপনি কোথা থেকে উঠে কোথায় নামবেন? শুধু দুটি জায়গার নাম বলুন, যেমন ‘' +
        first.name + ' থেকে ' + last.name + '’।';
      const options = [
        { label: first.name, send: first.name },
        { label: last.name, send: last.name },
      ];
      return out(text, options, {
        type: 'applyRoute',
        city: session.city,
        routeNo: route.no,
      });
    }

    function respond(input) {
      const text = String(input || '').trim();
      if (!text) return askWhereAreYou('');

      // UI-এর অভ্যন্তরীণ রুট বদলের নির্দেশ
      const routePick = text.match(/^__route__:(.+)$/);
      if (routePick && session.from && session.to) {
        return makeSuggestion(routePick[1]);
      }

      // ধাপে ধাপে বেছে নেওয়ার উত্তর (নম্বর বা নাম)
      if (session.stage === 'pick_from' || session.stage === 'pick_to') {
        const picked = interpretPick(text, session.pendingCandidates);
        if (picked) {
          return continueAfterPick({ name: picked.name, compactName: picked.compactName });
        }
        // মেলেনি — নতুন করে জায়গা বলেছে ধরে নিচে এগিয়ে যাওয়া হবে
      }

      const compactText = compact(text);
      const lower = text.toLowerCase();

      if (/^(আবারশুরু|নতুনকরে|নতুনযাত্রা|reset|startover|শুরুথেকে)/.test(compactText) ||
          lower.indexOf('start over') !== -1 || lower.indexOf('আবার শুরু') !== -1) {
        resetJourney();
        return askWhereAreYou('ঠিক আছে, নতুন করে শুরু করছি।');
      }

      if (/(সালাম|আসসালাম|হ্যালো|hello|hi|hey|হাই)\b/.test(' ' + lower + ' ') ||
          compactText.indexOf('সালাম') !== -1 || compactText === 'হ্যালো' || compactText === 'হাই') {
        if (!session.from) {
          return out(
            'আসসালামু ওয়ালাইকুম! আমি আপনার ভাড়া খুঁজে দেওয়ার সহকারী।\n\nজায়গার নাম বলুন, আমি আপনাকে রুট আর ভাড়া বলে দেব।',
            exampleChips(session.city), null);
        }
        return askWhereTo('আসসালামু ওয়ালাইকুম!');
      }

      if (/(সাহায্য|help|কী করতে পারো|কি করতে পারো|কীভাবে ব্যবহার|ব্যবহার)/.test(lower)) {
        return out(
          'আমি আপনাকে এভাবে সাহায্য করতে পারি —\n' +
          '• শুধু আপনার জায়গাটা লিখুন, আমি জিজ্ঞেস করব কোথায় যেতে চান।\n' +
          '• অথবা একবারে লিখুন: ‘নিউ মার্কেট থেকে চকবাজার যাব’।\n' +
          '• ইংরেজিতেও লিখতে পারেন: “from New Market to Chawkbazar”।\n' +
          '• ‘রুট ৫’ লিখলে ওই রুটের তথ্য দেখাব।\nবলুন তো, এখন কোথায় আছেন?',
          exampleChips(session.city), null);
      }

      if (compactText.indexOf('ধন্যবাদ') !== -1 || lower.indexOf('thank') !== -1 || compactText.indexOf('শুকরিয়া') !== -1) {
        return out('স্বাগতম! আর কিছু জানতে চাইলে বলুন — কোথায় যেতে চান?', exampleChips(session.city), null);
      }

      if (/(বিদায়|bye|আল্লাহ হাফেজ)/.test(lower)) {
        return out('বিদায়! সাবধানে যাবেন। আবার দরকার হলে আমি এখানেই আছি।', [], null);
      }

      // শুধু শহরের নাম বলেছে
      const cityOnlyText = cleanPart(text);
      const cityOnly = detectCity(text);
      if (cityOnly && (compact(cityOnlyText) === compact(cityOnly) ||
          compact(cityOnlyText) === compact(cityOnly === CITY_DHAKA ? 'dhaka' : 'chittagong') ||
          compact(cityOnlyText) === 'ctg')) {
        const changed = session.city !== cityOnly;
        session.city = cityOnly;
        resetJourney();
        return askWhereAreYou(changed ? cityOnly + ' বেছে নিলাম।' : '');
      }

      // আগের যাত্রার পরের প্রশ্ন: উল্টো দিক / আবার ভাড়া জানতে চাওয়া
      if (session.stage === 'done' && session.from && session.to) {
        if (/(উল্টো|ফেরত|reverse|return|অপর)/.test(lower) || compactText.indexOf('উল্টো') !== -1) {
          const tmp = session.from;
          session.from = session.to;
          session.to = tmp;
          session.lastSuggestion = null;
          return makeSuggestion(null);
        }
        if (/(ভাড়া|fare|কত টাকা)/.test(lower) && session.lastSuggestion) {
          const s = session.lastSuggestion;
          if (s.kind === 'transfer') {
            return out(
              'এই যাত্রায় মোট ভাড়া প্রায় ' + FL.formatTaka(s.totalFare) + ' (' +
              FL.formatTaka(s.first.trip.fare) + ' + ' + FL.formatTaka(s.second.trip.fare) +
              '), দূরত্ব প্রায় ' + FL.formatKm(s.totalDistance) + '। আরও কিছু জানতে চান?',
              suggestionOptions(null), null);
          }
          return out(
            'ভাড়া পড়বে ' + FL.formatTaka(s.trip.fare) + ' — দূরত্ব ' + FL.formatKm(s.trip.distanceKm) +
            ', রুট ' + FL.routeLabel(s.route.no) + '। আরও কিছু জানতে চান?',
            suggestionOptions(null), null);
        }
      }

      // রুট নম্বর জিজ্ঞেস করেছে
      const routeFound = findRouteByText(text);
      const cleanedForRoute = cleanPart(text);
      const looksLikeRouteQuery = /(রুট|route|bus)/i.test(text) ||
        /^(এ-?\d{3}|\d{3})$/.test(FL.toEnDigits(cleanedForRoute).replace(/\s+/g, ''));
      if (routeFound && looksLikeRouteQuery) {
        return routeInfoReply(routeFound);
      }
      if (routeFound && /(রুট|route|bus)/i.test(text)) {
        return routeInfoReply(routeFound);
      }

      // একবারে দুই জায়গা বলেছে
      const pair = extractPair(text);
      if (pair && cleanPart(pair.fromRaw) && cleanPart(pair.toRaw)) {
        resetJourney();
        return handlePair(pair, text);
      }

      // একটা জায়গা বলেছে — ধাপ অনুযায়ী নাও
      const role = !session.from || session.stage === 'done' || session.stage === 'route_info' && !session.from
        ? 'from'
        : (!session.to ? 'to' : 'from');
      if (role === 'from' && session.stage === 'done') resetJourney();
      return handleSinglePlace(text, role);
    }

    function greeting() {
      session.stage = session.from ? session.stage : 'need_from';
      return out(
        'আসসালামু ওয়ালাইকুম! আমি আপনার ভাড়া খুঁজে দেওয়ার সহকারী।\n\nজায়গার নাম বলুন, আমি আপনাকে রুট আর ভাড়া বলে দেব।',
        exampleChips(session.city), null);
    }

    function setCity(city) {
      if (CITIES.indexOf(city) === -1 || city === session.city) return;
      session.city = city;
      resetJourney();
    }

    /* অ্যাপের শহর বদলালে শুধু খালি অবস্থায় সিঙ্ক করা (চলমান কথোপকথন না ভেঙে) */
    function syncCity(city) {
      if (CITIES.indexOf(city) === -1 || city === session.city) return;
      if (!session.from && !session.to) {
        session.city = city;
        session.stage = 'need_from';
      }
    }

    function getState() {
      return {
        city: session.city,
        stage: session.stage,
        from: session.from ? session.from.name : null,
        to: session.to ? session.to.name : null,
        focusRouteNo: session.focusRouteNo,
      };
    }

    return {
      respond: respond,
      greeting: greeting,
      setCity: setCity,
      syncCity: syncCity,
      getState: getState,
    };
  }

  return {
    createSession: createSession,
    CITIES: CITIES,
  };
});
