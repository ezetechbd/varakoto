/* ভাড়া কত? — UI ও ইন্টারঅ্যাকশন */
(function () {
  'use strict';

  const FL = window.FareLogic;
  const allRoutes = window.BUS_ROUTES || [];
  let cityRoutes = allRoutes.filter(function (r) { return r.city === 'চট্টগ্রাম'; });
  let index = FL.buildIndex(cityRoutes);

  const $ = function (id) {
    return document.getElementById(id);
  };

  const el = {
    cityButtons: document.querySelectorAll('.city-btn'),
    searchInput: $('searchInput'),
    clearSearch: $('clearSearch'),
    searchSuggestions: $('searchSuggestions'),
    searchHint: $('searchHint'),
    routeSelect: $('routeSelect'),
    tripSection: $('tripSection'),
    activeRoutePill: $('activeRoutePill'),
    activeRouteName: $('activeRouteName'),
    routeTotalKm: $('routeTotalKm'),
    fromSelect: $('fromSelect'),
    toSelect: $('toSelect'),
    swapBtn: $('swapBtn'),
    emptyState: $('emptyState'),
    sameStopNotice: $('sameStopNotice'),
    resultCard: $('resultCard'),
    resultRouteBadge: $('resultRouteBadge'),
    resultKmPill: $('resultKmPill'),
    resultFrom: $('resultFrom'),
    resultTo: $('resultTo'),
    resultFare: $('resultFare'),
    resultDistance: $('resultDistance'),
    resultRouteName: $('resultRouteName'),
  };

  const state = {
    city: 'চট্টগ্রাম',
    selectedRoute: null,
    matches: [],
    activeSuggestion: -1,
  };

  /* ---------- রুট ড্রপডাউন populate ---------- */
  function populateRouteSelect() {
    el.routeSelect.innerHTML = '';
    const placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = 'রুট নির্বাচন করুন...';
    el.routeSelect.appendChild(placeholder);
    cityRoutes.forEach(function (route) {
      const option = document.createElement('option');
      option.value = String(route.no);
      option.textContent = FL.routeOptionsLabel(route);
      el.routeSelect.appendChild(option);
    });
  }
  populateRouteSelect();

  /* ---------- সার্চ সাজেশন ---------- */
  function setSuggestionsOpen(open) {
    el.searchSuggestions.hidden = !open;
    el.searchInput.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (!open) {
      state.activeSuggestion = -1;
      el.searchSuggestions.querySelectorAll('.suggestion-item').forEach(function (node) {
        node.classList.remove('is-active');
        node.setAttribute('aria-selected', 'false');
      });
    }
  }

  function highlightSuggestion(index) {
    const items = Array.from(el.searchSuggestions.querySelectorAll('.suggestion-item'));
    if (!items.length) return;
    const bounded = ((index % items.length) + items.length) % items.length;
    state.activeSuggestion = bounded;
    items.forEach(function (item, i) {
      const active = i === bounded;
      item.classList.toggle('is-active', active);
      item.setAttribute('aria-selected', active ? 'true' : 'false');
      if (active && item.scrollIntoView) {
        item.scrollIntoView({ block: 'nearest' });
      }
    });
  }

  function chooseSuggestion(match) {
    if (!match) return;
    const route = match.route;
    const stopIndex = match.matchedStop
      ? route.stops.findIndex(function (stop) {
          return stop.name === match.matchedStop.name && stop.km === match.matchedStop.km;
        })
      : -1;

    const fromIndex = 0;
    const toIndex = stopIndex > 0 ? stopIndex : route.stops.length - 1;

    el.searchInput.value = FL.routeLabel(route.no) + ' · ' + route.name;
    el.clearSearch.hidden = false;
    setSuggestionsOpen(false);
    selectRoute(route, { from: fromIndex, to: toIndex });
    el.searchInput.blur();
  }

  function renderSuggestions(query) {
    const matches = FL.searchRoutes(index, query);
    state.matches = matches;
    state.activeSuggestion = -1;
    el.searchSuggestions.innerHTML = '';

    if (!query || !query.trim()) {
      setSuggestionsOpen(false);
      el.searchHint.textContent = 'রুটের নাম, নম্বর বা যেকোনো স্টপ লিখে খুঁজুন';
      return;
    }

    if (!matches.length) {
      const empty = document.createElement('li');
      empty.className = 'suggestion-empty';
      empty.textContent = '“' + query.trim() + '” নামে কোনো রুট বা স্টপ পাওয়া যায়নি। বানান বদলে খুঁজে দেখুন।';
      el.searchSuggestions.appendChild(empty);
      el.searchHint.textContent = state.city === 'ঢাকা'
        ? 'উদাহরণ: “ফার্মগেট”, “এয়ারপোর্ট”, “এ-১০১”'
        : 'উদাহরণ: “নিউ মার্কেট”, “কর্ণফুলী”, “রুট ৫”';
      setSuggestionsOpen(true);
      return;
    }

    matches.forEach(function (match) {
      const route = match.route;
      const li = document.createElement('li');
      li.setAttribute('role', 'presentation');

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'suggestion-item';
      btn.setAttribute('role', 'option');
      btn.setAttribute('aria-selected', 'false');
      btn.dataset.routeNo = String(route.no);

      const badge = document.createElement('span');
      badge.className = 'suggestion-badge';
      badge.textContent = FL.routeLabel(route.no).replace('রুট নং-', 'রুট ');

      const main = document.createElement('span');
      main.className = 'suggestion-main';

      const title = document.createElement('span');
      title.className = 'suggestion-title';
      title.textContent = route.name;

      const sub = document.createElement('span');
      sub.className = 'suggestion-sub';
      sub.textContent = 'মোট ' + FL.formatKm(route.totalKm) + ' · ' + FL.toBn(route.stops.length) + 'টি স্টপ';

      main.appendChild(title);
      main.appendChild(sub);
      btn.appendChild(badge);
      btn.appendChild(main);

      if (match.matchedStop) {
        const stopPill = document.createElement('span');
        stopPill.className = 'suggestion-stop';
        stopPill.textContent = 'স্টপ: ' + match.matchedStop.name;
        stopPill.title = match.matchedStop.name;
        btn.appendChild(stopPill);
      }

      btn.addEventListener('click', function () {
        chooseSuggestion(match);
      });

      li.appendChild(btn);
      el.searchSuggestions.appendChild(li);
    });

    el.searchHint.textContent =
      matches.length + 'টি রুট পাওয়া গেছে — যেকোনোটি বেছে নিন';
    setSuggestionsOpen(true);
  }

  /* ---------- রুট ও স্টপ নির্বাচন ---------- */
  function populateStopSelects(route) {
    el.fromSelect.innerHTML = '';
    el.toSelect.innerHTML = '';

    route.stops.forEach(function (stop, i) {
      const label = FL.stopOptionLabel(stop);

      const fromOpt = document.createElement('option');
      fromOpt.value = String(i);
      fromOpt.textContent = label;
      el.fromSelect.appendChild(fromOpt);

      const toOpt = document.createElement('option');
      toOpt.value = String(i);
      toOpt.textContent = label;
      el.toSelect.appendChild(toOpt);
    });
  }

  function selectRoute(route, opts) {
    const options = opts || {};
    state.selectedRoute = route;

    el.routeSelect.value = String(route.no);
    el.activeRoutePill.textContent = FL.routeLabel(route.no);
    el.activeRouteName.textContent = route.name;
    el.routeTotalKm.textContent = 'মোট ' + FL.formatKm(route.totalKm);

    populateStopSelects(route);

    const lastIndex = route.stops.length - 1;
    const fromIndex = typeof options.from === 'number' ? options.from : 0;
    const toIndex = typeof options.to === 'number' ? options.to : lastIndex;

    el.fromSelect.value = String(fromIndex);
    el.toSelect.value = String(toIndex);

    el.tripSection.hidden = false;
    updateResult();
  }

  function clearRoute() {
    state.selectedRoute = null;
    el.routeSelect.value = '';
    el.tripSection.hidden = true;
    el.resultCard.hidden = true;
    el.sameStopNotice.hidden = true;
    el.emptyState.hidden = false;
  }

  function updateResult() {
    const route = state.selectedRoute;

    if (!route) {
      clearRoute();
      return;
    }

    const fromIndex = Number(el.fromSelect.value);
    const toIndex = Number(el.toSelect.value);
    const trip = FL.tripInfo(route, fromIndex, toIndex);

    if (!trip) {
      el.resultCard.hidden = true;
      el.emptyState.hidden = true;
      el.sameStopNotice.hidden = false;
      return;
    }

    el.sameStopNotice.hidden = true;
    el.emptyState.hidden = true;
    el.resultCard.hidden = false;

    el.resultRouteBadge.textContent = FL.routeLabel(route.no);
    el.resultKmPill.textContent = FL.formatKm(trip.distanceKm);
    el.resultFrom.textContent = trip.from.name;
    el.resultTo.textContent = trip.to.name;
    el.resultFare.textContent = FL.toBn(trip.fare);
    el.resultDistance.textContent = FL.formatKm(trip.distanceKm);
    el.resultRouteName.textContent = route.name;
    el.resultRouteName.title = FL.routeLabel(route.no) + ' · ' + route.name;

    // ফলাফল বদলালে ছোট্ট pop অ্যানিমেশন আবার চালু হয়
    el.resultCard.style.animation = 'none';
    void el.resultCard.offsetWidth;
    el.resultCard.style.animation = '';
  }

  /* ---------- ইভেন্ট ---------- */
  el.searchInput.addEventListener('input', function (event) {
    const value = event.target.value;
    el.clearSearch.hidden = value.length === 0;
    renderSuggestions(value);
  });

  el.searchInput.addEventListener('focus', function () {
    // আগের নির্বাচিত রুটের লেখা থাকলে সেটি সিলেক্ট হয়ে যায়, যাতে নতুন করে টাইপ করা সহজ হয়
    if (el.searchInput.value.trim()) {
      el.searchInput.select();
    }
  });

  el.searchInput.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') {
      setSuggestionsOpen(false);
      return;
    }

    if (el.searchSuggestions.hidden || !state.matches.length) {
      if (event.key === 'Enter') {
        const direct = FL.searchRoutes(index, el.searchInput.value)[0];
        if (direct) {
          event.preventDefault();
          chooseSuggestion(direct);
        }
      }
      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      highlightSuggestion(state.activeSuggestion + 1);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      highlightSuggestion(state.activeSuggestion - 1);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const choice = state.matches[state.activeSuggestion >= 0 ? state.activeSuggestion : 0];
      chooseSuggestion(choice);
    }
  });

  el.clearSearch.addEventListener('click', function () {
    el.searchInput.value = '';
    el.clearSearch.hidden = true;
    setSuggestionsOpen(false);
    el.searchHint.textContent = 'রুটের নাম, নম্বর বা যেকোনো স্টপ লিখে খুঁজুন';
    el.searchInput.focus();
  });

  document.addEventListener('click', function (event) {
    if (!el.searchSuggestions.hidden && !event.target.closest('.search-block')) {
      setSuggestionsOpen(false);
    }
  });

  el.routeSelect.addEventListener('change', function (event) {
    const value = event.target.value;
    if (!value) {
      el.searchInput.value = '';
      el.clearSearch.hidden = true;
      clearRoute();
      return;
    }

    const route = cityRoutes.find(function (r) {
      return String(r.no) === value;
    });
    if (!route) return;

    el.searchInput.value = '';
    el.clearSearch.hidden = true;
    el.searchHint.textContent = 'রুটের নাম, নম্বর বা যেকোনো স্টপ লিখে খুঁজুন';
    setSuggestionsOpen(false);
    selectRoute(route);
  });

  el.fromSelect.addEventListener('change', updateResult);
  el.toSelect.addEventListener('change', updateResult);

  el.swapBtn.addEventListener('click', function () {
    const from = el.fromSelect.value;
    el.fromSelect.value = el.toSelect.value;
    el.toSelect.value = from;
    updateResult();
  });

  /* ---------- শহর বদলানো ---------- */
  function setCity(city) {
    if (state.city === city && state.selectedRoute) return;
    state.city = city;
    cityRoutes = allRoutes.filter(function (r) { return r.city === city; });
    index = FL.buildIndex(cityRoutes);
    el.cityButtons.forEach(function (btn) {
      const active = btn.dataset.city === city;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    populateRouteSelect();
    el.searchInput.value = '';
    el.clearSearch.hidden = true;
    el.searchHint.textContent = 'রুটের নাম, নম্বর বা যেকোনো স্টপ লিখে খুঁজুন';
    setSuggestionsOpen(false);
    clearRoute();
  }

  el.cityButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      setCity(btn.dataset.city);
    });
  });

  /* ---------- সোশ্যাল শেয়ার ---------- */
  (function initShare() {
    const pageUrl = window.location.href.split('#')[0];
    const shareText = 'ভাড়া কত? — ঢাকা ও চট্টগ্রাম সিটির বাস ভাড়া দেখুন';
    const encodedUrl = encodeURIComponent(pageUrl);
    const encodedText = encodeURIComponent(shareText);

    document.querySelectorAll('[data-share]').forEach(function (node) {
      const kind = node.dataset.share;
      if (kind === 'facebook') {
        node.setAttribute('href', 'https://www.facebook.com/sharer/sharer.php?u=' + encodedUrl);
      } else if (kind === 'whatsapp') {
        node.setAttribute('href', 'https://wa.me/?text=' + encodeURIComponent(shareText + ' ' + pageUrl));
      } else if (kind === 'x') {
        node.setAttribute('href', 'https://twitter.com/intent/tweet?text=' + encodedText + '&url=' + encodedUrl);
      }
    });

    const statusEl = $('shareStatus');
    function setStatus(message) {
      if (statusEl) statusEl.textContent = message;
    }

    const copyBtn = document.querySelector('[data-share="copy"]');
    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        function fallbackCopy() {
          const area = document.createElement('textarea');
          area.value = pageUrl;
          area.setAttribute('readonly', '');
          area.style.position = 'fixed';
          area.style.opacity = '0';
          document.body.appendChild(area);
          area.select();
          let ok = false;
          try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
          document.body.removeChild(area);
          setStatus(ok ? 'লিংক কপি হয়েছে ✓' : 'লিংকটি ম্যানুয়ালি কপি করুন: ' + pageUrl);
        }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(pageUrl).then(
            function () { setStatus('লিংক কপি হয়েছে ✓'); },
            fallbackCopy
          );
        } else {
          fallbackCopy();
        }
      });
    }

    const nativeBtn = document.querySelector('[data-share="native"]');
    if (nativeBtn && navigator.share) {
      nativeBtn.hidden = false;
      nativeBtn.addEventListener('click', function () {
        navigator.share({ title: 'ভাড়া কত?', text: shareText, url: pageUrl }).catch(function () {
          /* ব্যবহারকারী শেয়ার বাতিল করলে কিছু করার নেই */
        });
      });
    }
  })();

  /* ---------- সহকারীর জন্য উন্মুক্ত API (assistant.js ব্যবহার করে) ---------- */
  window.BharaKotoApp = {
    getCity: function () {
      return state.city;
    },
    setCity: function (city) {
      setCity(city);
    },
    applyRoute: function (city, routeNo) {
      if (city && city !== state.city) setCity(city);
      const route = cityRoutes.find(function (r) {
        return String(r.no) === String(routeNo);
      });
      if (!route) return false;
      el.searchInput.value = FL.routeLabel(route.no) + ' · ' + route.name;
      el.clearSearch.hidden = false;
      selectRoute(route);
      return true;
    },
    applyTrip: function (city, routeNo, fromName, toName) {
      if (city && city !== state.city) setCity(city);
      const route = cityRoutes.find(function (r) {
        return String(r.no) === String(routeNo);
      });
      if (!route) return false;
      function findStop(name) {
        const byCompact = route.stops.findIndex(function (s) {
          return FL.compact(s.name) === FL.compact(name);
        });
        if (byCompact !== -1) return byCompact;
        return route.stops.findIndex(function (s) { return s.name === name; });
      }
      const fromIndex = findStop(fromName);
      const toIndex = findStop(toName);
      el.searchInput.value = FL.routeLabel(route.no) + ' · ' + route.name;
      el.clearSearch.hidden = false;
      if (fromIndex !== -1 && toIndex !== -1) {
        selectRoute(route, { from: fromIndex, to: toIndex });
      } else {
        selectRoute(route);
      }
      return true;
    },
  };

  /* ---------- PWA: ইনস্টলযোগ্য, কিন্তু অনলাইন-মাত্র ---------- */
  /* সার্ভিস ওয়ার্কারটি নেটওয়ার্ক-মাত্র: কোনো ক্যাশ রাখা হয় না, অফলাইনে চলে না।
     তবুও প্রতিবার পুরোনো Cache Storage মুছে ফেলা হয়, যাতে কোনো ক্যাশ জমে না থাকে। */
  if ('caches' in window) {
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.map(function (key) { return caches.delete(key); }));
      })
      .catch(function () { /* পরিষ্কার না হলেও অ্যাপ স্বাভাবিকভাবে চলবে */ });
  }
  if ('serviceWorker' in navigator && /^https?:$/.test(window.location.protocol)) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./service-worker.js').catch(function () {
        /* সার্ভিস ওয়ার্কার না হলেও বাকি অ্যাপ স্বাভাবিকভাবে চলবে (ইনস্টল প্রম্পট না-ও আসতে পারে) */
      });
    });
  }
})();
