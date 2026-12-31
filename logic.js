/*
 * ভাড়া কত? — ভাড়া হিসাব ও সার্চের বিশুদ্ধ লজিক (DOM ছাড়া)
 * ব্রাউজারে window.FareLogic, Node-এ module.exports হিসেবে পাওয়া যায়।
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.FareLogic = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const FARE_RATE = 2.7;
  const MIN_FARE = 10;
  const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

  function toBn(value) {
    return String(value).replace(/[0-9]/g, function (d) {
      return BN_DIGITS[Number(d)];
    });
  }

  function toEnDigits(value) {
    return String(value).replace(/[০-৯]/g, function (d) {
      return String(BN_DIGITS.indexOf(d));
    });
  }

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function routeLabel(no) {
    if (typeof no === 'string') return toBn(no);
    return 'রুট নং-' + toBn(pad2(no));
  }

  function compact(value) {
    return toEnDigits(String(value || ''))
      .toLowerCase()
      .replace(/কোটোয়ালী|কোটোয়ালি/g, 'কোতোয়ালী')
      .replace(/\u0981/g, '')
      .replace(/ী/g, 'ি')
      .replace(/ূ/g, 'ু')
      .replace(/য়/g, 'য')
      .replace(/[\s\-–—_,.()\/:]+/g, '');
  }

  /** দুই স্টপের দূরত্ব (কি.মি.), আধা-শতাংশ পর্যন্ত। */
  function distanceFor(kmA, kmB) {
    return Math.round(Math.abs(Number(kmA) - Number(kmB)) * 100) / 100;
  }

  /**
   * অফিসিয়াল নিয়ম: প্রতি কিমি ২.৭০ টাকা, ৫০ পয়সা বা তার উর্ধ্বে পরবর্তী পূর্ণ টাকা,
   * এবং সর্বনিম্ন ভাড়া ১০ টাকা।
   */
  function fareForDistance(distanceKm) {
    const raw = Number(distanceKm) * FARE_RATE;
    return Math.max(MIN_FARE, Math.round(raw + 1e-9));
  }

  function fareFor(kmA, kmB) {
    return fareForDistance(distanceFor(kmA, kmB));
  }

  function formatKmValue(km) {
    const rounded = Math.round(Number(km) * 100) / 100;
    const text = Number.isInteger(rounded) ? rounded.toFixed(1) : String(rounded);
    return toBn(text);
  }

  function formatKm(km) {
    return formatKmValue(km) + ' কি.মি.';
  }

  function formatTaka(amount) {
    return '৳' + toBn(amount);
  }

  /** রুট, তার স্টপ ও কিওয়ার্ড দিয়ে সার্চ ইনডেক্স তৈরি করে (একবারই)। */
  function buildIndex(routes) {
    return routes.map(function (route) {
      const no = String(route.no);
      const displayLabel = routeLabel(no);
      const digits = toEnDigits(no).replace(/[^0-9]/g, '');
      const tokens = [
        'রুট' + no,
        'রুটনং' + no,
        'route' + no,
        'bus' + no,
        'r' + no,
        no,
        pad2(no),
        digits,
        digits ? 'a' + digits : '',
        digits ? 'এ' + digits : '',
      ].map(compact);

      const nameC = compact(route.name);
      const stops = route.stops.map(function (stop) {
        return { stop: stop, compact: compact(stop.name) };
      });
      const keywords = (route.keywords || []).map(compact);

      return {
        route: route,
        tokens: tokens,
        displayLabel: displayLabel,
        displayLabelCompact: compact(displayLabel),
        nameC: nameC,
        stops: stops,
        keywords: keywords,
      };
    });
  }

  function matchesExact(tokens, q) {
    return tokens.indexOf(q) !== -1;
  }

  /** রুটের স্টপগুলোর মধ্যে সার্চ শব্দের সাথে মেলে এমন স্টপ (আগে হুবহু, পরে অংশ)। */
  function findMatchingStop(entry, q) {
    for (let i = 0; i < entry.stops.length; i++) {
      if (entry.stops[i].compact === q) return entry.stops[i].stop;
    }
    for (let i = 0; i < entry.stops.length; i++) {
      if (entry.stops[i].compact.indexOf(q) !== -1) return entry.stops[i].stop;
    }
    return null;
  }

  /** সার্চ করা লিস্ট: স্কোর অনুযায়ী সাজানো, প্রতিটিতে মিলে যাওয়া স্টপ থাকলে তা দেখায়। */
  function searchRoutes(index, query) {
    const q = compact(query);
    if (!q) return [];

    const results = [];
    index.forEach(function (entry) {
      let score = Infinity;
      let matchedStop = null;
      let matchedBy = null;

      if (matchesExact(entry.tokens, q)) {
        score = 0;
        matchedBy = 'route';
      } else if (entry.displayLabelCompact === q || entry.nameC === q) {
        score = 5;
        matchedBy = 'route';
      } else if (entry.nameC.indexOf(q) !== -1) {
        score = 10;
        matchedBy = 'venue';
        matchedStop = findMatchingStop(entry, q);
      } else {
        matchedStop = findMatchingStop(entry, q);
        if (matchedStop) {
          const exact = entry.stops.some(function (s) {
            return s.stop === matchedStop && s.compact === q;
          });
          score = exact ? 20 : 25;
          matchedBy = 'stop';
        } else {
          for (let k = 0; k < entry.keywords.length; k++) {
            if (entry.keywords[k].indexOf(q) !== -1) {
              score = 30;
              matchedBy = 'keyword';
              break;
            }
          }
        }
      }

      if (score !== Infinity) {
        results.push({
          route: entry.route,
          score: score,
          matchedStop: matchedStop,
          matchedBy: matchedBy,
        });
      }
    });

    results.sort(function (a, b) {
      if (a.score !== b.score) return a.score - b.score;
      const na = a.route.no;
      const nb = b.route.no;
      if (typeof na === 'number' && typeof nb === 'number') return na - nb;
      return String(na).localeCompare(String(nb));
    });
    return results;
  }

  function routeOptionsLabel(route) {
    return routeLabel(route.no) + ' — ' + route.name;
  }

  function stopOptionLabel(stop) {
    return stop.name + ' (' + formatKmValue(stop.km) + ' কি.মি.)';
  }

  /** নির্বাচিত দুই স্টপের সম্পূর্ণ ট্রিপ তথ্য; একই স্টপ হলে null। */
  function tripInfo(route, fromIndex, toIndex) {
    if (!route) return null;
    const from = route.stops[fromIndex];
    const to = route.stops[toIndex];
    if (!from || !to || fromIndex === toIndex) return null;
    const distanceKm = distanceFor(from.km, to.km);
    return {
      route: route,
      from: from,
      to: to,
      distanceKm: distanceKm,
      fare: fareForDistance(distanceKm),
    };
  }

  return {
    FARE_RATE: FARE_RATE,
    MIN_FARE: MIN_FARE,
    toBn: toBn,
    toEnDigits: toEnDigits,
    pad2: pad2,
    routeLabel: routeLabel,
    compact: compact,
    distanceFor: distanceFor,
    fareForDistance: fareForDistance,
    fareFor: fareFor,
    formatKmValue: formatKmValue,
    formatKm: formatKm,
    formatTaka: formatTaka,
    buildIndex: buildIndex,
    searchRoutes: searchRoutes,
    routeOptionsLabel: routeOptionsLabel,
    stopOptionLabel: stopOptionLabel,
    tripInfo: tripInfo,
  };
});
