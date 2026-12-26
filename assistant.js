/* ভাড়া কত? — AI সহকারীর চ্যাট UI (assistant-logic.js-এর ব্রেইন ব্যবহার করে) */
(function () {
  'use strict';

  if (!window.FareAssistantLogic || !window.FareLogic) return;

  const FL = window.FareLogic;
  const app = window.BharaKotoApp;
  const initialCity = app && app.getCity ? app.getCity() : 'চট্টগ্রাম';
  const session = window.FareAssistantLogic.createSession(
    window.BUS_ROUTES || [], FL, { city: initialCity }
  );

  const $ = function (id) { return document.getElementById(id); };
  const fab = $('assistantFab');
  const panel = $('assistantPanel');
  const closeBtn = $('assistantClose');
  const messagesEl = $('assistantMessages');
  const optionsEl = $('assistantOptions');
  const formEl = $('assistantForm');
  const inputEl = $('assistantInput');
  if (!fab || !panel || !messagesEl || !optionsEl || !formEl || !inputEl) return;

  const reducedMotion = window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TYPING_MS = reducedMotion ? 120 : 450;

  let greeted = false;
  let typingEl = null;

  function syncCityWithApp() {
    if (app && app.getCity) session.syncCity(app.getCity());
  }

  function scrollMessagesToBottom() {
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  function addMessage(text, who) {
    const bubble = document.createElement('div');
    bubble.className = 'assistant-msg assistant-msg--' + who;
    bubble.textContent = text;
    messagesEl.appendChild(bubble);
    scrollMessagesToBottom();
    return bubble;
  }

  function placeholderFor(stage) {
    if (stage === 'need_to') return 'কোথায় যেতে চান? জায়গার নাম লিখুন';
    if (stage === 'pick_from' || stage === 'pick_to') return 'নম্বর লিখুন (১, ২, ৩) বা নাম বেছে নিন';
    if (stage === 'done') return 'আরেকটা যাত্রা? জায়গার নাম লিখুন';
    if (stage === 'route_info') return 'এই রুটে কোথা থেকে কোথায় যাবেন?';
    return 'যেমন: নিউ মার্কেট থেকে চকবাজার যাব';
  }

  function renderOptions(options) {
    optionsEl.innerHTML = '';
    (options || []).forEach(function (option) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'assistant-chip';
      btn.textContent = option.label;
      btn.addEventListener('click', function () {
        sendUser(option.send, option.send.indexOf('__route__:') !== 0);
      });
      optionsEl.appendChild(btn);
    });
  }

  function applyAction(action) {
    if (!action || !app) return;
    if (action.type === 'applyTrip') {
      app.applyTrip(action.city, action.routeNo, action.fromName, action.toName);
    } else if (action.type === 'applyRoute') {
      app.applyRoute(action.city, action.routeNo);
    } else if (action.type === 'setCity' && app.setCity) {
      app.setCity(action.city);
    }
  }

  function addShowFareButton() {
    const wrap = document.createElement('div');
    wrap.className = 'assistant-action';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'assistant-action-btn';
    btn.textContent = 'ভাড়ার কার্ড দেখুন';
    btn.addEventListener('click', function () {
      closePanel();
      const card = $('resultCard');
      const target = card && !card.hidden ? card : $('tripSection');
      if (target && target.scrollIntoView) {
        target.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
      }
    });
    wrap.appendChild(btn);
    messagesEl.appendChild(wrap);
    scrollMessagesToBottom();
  }

  function handleResponse(res) {
    applyAction(res.action);
    addMessage(res.text, 'assistant');
    renderOptions(res.options);
    inputEl.placeholder = placeholderFor(res.stage);
    if (res.action && res.action.type === 'applyTrip') {
      document.querySelectorAll('.assistant-action').forEach(function (node) {
        node.remove();
      });
      addShowFareButton();
    }
  }

  function showTyping() {
    hideTyping();
    typingEl = document.createElement('div');
    typingEl.className = 'assistant-msg assistant-msg--assistant assistant-typing';
    typingEl.setAttribute('aria-label', 'সহকারী লিখছে');
    for (let i = 0; i < 3; i++) {
      const dot = document.createElement('span');
      typingEl.appendChild(dot);
    }
    messagesEl.appendChild(typingEl);
    scrollMessagesToBottom();
  }

  function hideTyping() {
    if (typingEl) {
      typingEl.remove();
      typingEl = null;
    }
  }

  function sendUser(text, visible) {
    const value = String(text || '').trim();
    if (!value) return;
    if (visible !== false) addMessage(value, 'user');
    inputEl.value = '';
    renderOptions([]);
    showTyping();
    window.setTimeout(function () {
      hideTyping();
      syncCityWithApp();
      handleResponse(session.respond(value));
      inputEl.focus();
    }, TYPING_MS);
  }

  function openPanel() {
    panel.hidden = false;
    fab.setAttribute('aria-expanded', 'true');
    syncCityWithApp();
    if (!greeted) {
      greeted = true;
      handleResponse(session.greeting());
    }
    inputEl.focus();
  }

  function closePanel() {
    panel.hidden = true;
    fab.setAttribute('aria-expanded', 'false');
    fab.focus();
  }

  fab.addEventListener('click', function () {
    if (panel.hidden) openPanel();
    else closePanel();
  });

  if (closeBtn) closeBtn.addEventListener('click', closePanel);

  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && !panel.hidden) closePanel();
  });

  formEl.addEventListener('submit', function (event) {
    event.preventDefault();
    sendUser(inputEl.value, true);
  });
})();
