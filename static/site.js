/* 2026-12-30: somebody on http:// sees "Not open yet" for ever, because the store answers only the https:// site. Send him there. Only on the real domain, never on a file or a test address. */
if (location.protocol === 'http:' && /(^|\.)mothershipmmo\.com$/.test(location.hostname)) { location.replace('https://' + location.host + location.pathname + location.search + location.hash); }
/* Mothership site. The page reads and sells without this file; it adds the live seat count and the selectors. */
(function () {
  'use strict';
  var doc = document, body = doc.body, root = doc.documentElement;
  root.classList.add('js');
  var $ = function (s, el) { return (el || doc).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || doc).querySelectorAll(s)); };
  var STORE = body.getAttribute('data-store') || '';      /* the store's address when this page is hosted somewhere else; empty on the store itself */

  /* ---- 2026-12-31: count the visit, on our own server only. No cookie, nothing kept in the browser. ?count=off once leaves this device out. ?from=name on a link says where it stood */
  var tell = function () {};
  (function () {
    if (!STORE || location.protocol !== 'https:' || navigator.webdriver) return;
    var q = function (k) { try { return new URLSearchParams(location.search).get(k) || ''; } catch (e) { return ''; } };
    try { if (/^(on|off)$/.test(q('count'))) localStorage.setItem('mm-count', q('count')); if (localStorage.getItem('mm-count') === 'off') return; } catch (e) {}
    var send = function (o) {
      var s = Object.keys(o).map(function (k) { return k + '=' + encodeURIComponent(o[k]); }).join('&');
      try { fetch(STORE + '/api/hit', { method: 'POST', mode: 'no-cors', credentials: 'omit', keepalive: true, headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: s }).catch(function () {}); } catch (e) {}
    };
    var ref = ''; try { ref = doc.referrer ? new URL(doc.referrer).hostname : ''; } catch (e) {}
    if (ref === location.hostname) ref = '';
    send({ p: location.pathname.replace(/\.html$/, ''), r: ref, s: q('from') || q('utm_source'), g: /[?&](gclid|gbraid|wbraid|gad_source)=/.test(location.search) ? 1 : 0 });
    tell = function (what) { send({ e: what }); };
    doc.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href]'); if (!a) return;
      if (/discord\.(gg|com)/.test(a.href)) tell('discord'); else if (/LauncherSetup|\/download\/launcher/.test(a.href)) tell('launcher');
    });
    doc.addEventListener('submit', function (e) { if (/\/checkout$/.test(e.target.action || '')) tell('buy'); });
  })();

  /* ---- navigation: plate on scroll, dropdowns by click and keyboard, the phone menu */
  var nav = $('.nav');
  if (nav) {
    var onScroll = function () { nav.classList.toggle('scrolled', window.scrollY > 40); };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    var shut = function (but) { $$('.has-drop.open', nav).forEach(function (li) { if (li !== but) { li.classList.remove('open'); $('button', li).setAttribute('aria-expanded', 'false'); } }); };
    $$('.has-drop > button', nav).forEach(function (b) {
      b.addEventListener('click', function () { var li = b.parentNode, on = !li.classList.contains('open'); shut(li); li.classList.toggle('open', on); b.setAttribute('aria-expanded', on ? 'true' : 'false'); });
    });
    doc.addEventListener('click', function (e) { if (!e.target.closest('.has-drop')) shut(); });
    var burger = $('.burger', nav);
    var menu = function (on) { nav.classList.toggle('open', on); burger.setAttribute('aria-expanded', on ? 'true' : 'false'); body.style.overflow = on ? 'hidden' : ''; };
    burger.addEventListener('click', function () { menu(!nav.classList.contains('open')); });
    nav.addEventListener('click', function (e) { if (e.target.closest('a')) { menu(false); shut(); } });
    doc.addEventListener('keydown', function (e) { if (e.key === 'Escape') { shut(); menu(false); } });
  }

  /* ---- 2026-12-28: the beta clock. It counts to one real moment. At zero it does not claim the doors are open: it says where the news is */
  $$('[data-opens]').forEach(function (box) {
    var at = Date.parse(box.getAttribute('data-opens')), clock = $('.opens-clock', box), tick;
    if (!at || !clock) return;
    var two = function (n) { return (n < 10 ? '0' : '') + n; };
    var draw = function () {
      var s = Math.ceil((at - Date.now()) / 1000);
      if (s <= 0) { clearInterval(tick); clock.hidden = true; $('.opens-when', box).textContent = 'Beta day is here. Our Discord has the latest.'; return; }
      $('[data-u=d]', clock).textContent = Math.floor(s / 86400); $('[data-u=h]', clock).textContent = two(Math.floor(s / 3600) % 24);
      $('[data-u=m]', clock).textContent = two(Math.floor(s / 60) % 60); $('[data-u=s]', clock).textContent = two(s % 60); clock.hidden = false;
    };
    tick = setInterval(draw, 1000); draw();
  });

  /* ---- seats, live */
  function show(st) {
    body.setAttribute('data-state', st.state);
    if (st.release) body.setAttribute('data-rel', st.release);      // the three editions: on sale or not
    body.setAttribute('data-van', st.vanguard_state);
    $$('[data-n]').forEach(function (el) {
      var v = st[el.getAttribute('data-n')];
      if (v === undefined) return;
      var pad = +el.getAttribute('data-pad') || 0;
      v = String(v);
      while (v.length < pad) v = '0' + v;
      el.textContent = v;
    });
    var m = $('[data-meter]');
    if (m) { m.style.width = (st.seats ? Math.round(100 * st.left / st.seats) : 0) + '%'; m.parentNode.setAttribute('aria-label', st.left + ' of ' + st.seats + ' seats left'); }
    if (st.test && STORE && !$('.testmode')) { var tb = doc.createElement('p'); tb.className = 'testmode'; tb.textContent = 'Test mode. No real money moves and nothing here is for sale yet.'; body.insertBefore(tb, body.firstChild); }
  }
  if ($('.wave, .cta [data-show]')) {      /* 2026-12-31: only the home page asked, so every other page said 'not open yet' while the wave was on sale */
    var miss = 0;
    var poll = function () {
      if (doc.hidden || location.protocol === 'file:' || body.classList.contains('nostore')) return;
      fetch(STORE + '/api/wave', { cache: 'no-store' }).then(function (r) { if (!r.ok) throw 0; return r.json(); })
        .then(function (st) { miss = 0; show(st); })
        .catch(function () { if (++miss >= 3 && /^(open|limited|busy|queue)$/.test(body.getAttribute('data-state') || '')) body.setAttribute('data-state', 'paused'); });   // the store cannot be reached while a wave is on sale: say so, do not show stale seats. Before a wave opens there is nothing stale to hide (2026-12-29: a store restart showed 'Checkout is paused' to visitors who could not buy anyway)
    };
    setInterval(poll, 20000);
    doc.addEventListener('visibilitychange', poll);
    if (STORE) poll();      /* a hosted copy is written as "not open yet"; ask the store how it really is, at once */
  }

  /* ---- a hosted copy: the store sends people back with ?n=reason, and the reason is said here in words */
  var note = $('[data-notices]');
  if (note) {
    try { var why = JSON.parse(note.getAttribute('data-notices'))[(location.search.match(/[?&]n=([\w-]+)/) || [])[1]]; if (why) { note.textContent = why; note.hidden = false; } } catch (e) {}
  }

  /* ---- one-of-many selectors (classes, worlds, bosses): links keep working without this */
  function selector(panels, triggers, key, onClass, hashPrefix) {
    if (!panels.length) return function () {};
    var pick = function (id, focus) {
      var found = false;
      panels.forEach(function (p) { var on = p.id === id; p.hidden = !on; found = found || on; });
      if (!found) return false;
      triggers.forEach(function (t) {
        var on = key(t) === id;
        if (onClass) t.classList.toggle(onClass, on);
        if (t.hasAttribute('aria-selected')) { t.setAttribute('aria-selected', on ? 'true' : 'false'); t.tabIndex = on ? 0 : -1; if (on && focus) t.focus(); }
        if (on && t.tagName === 'A') t.setAttribute('aria-current', 'true'); else t.removeAttribute('aria-current');
      });
      return true;
    };
    triggers.forEach(function (t) {
      t.addEventListener('click', function (e) {
        if (t.tagName === 'A') { e.preventDefault(); if (history.replaceState) history.replaceState(null, '', '#' + key(t)); }
        pick(key(t));
      });
    });
    pick(panels[0].id);
    return pick;
  }
  var tabs = $$('.class-tabs [role=tab]');
  var pickClass = selector($$('.class-panel'), tabs, function (t) { return t.getAttribute('aria-controls'); });
  tabs.forEach(function (t, i) {
    t.addEventListener('keydown', function (e) {
      var d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
      if (!d) return;
      e.preventDefault();
      pickClass(tabs[(i + d + tabs.length) % tabs.length].getAttribute('aria-controls'), true);
    });
  });
  var pickWorld = selector($$('.world'), $$('.orb'), function (t) { return 'world-' + t.getAttribute('data-world'); }, 'on');
  var pickBoss = selector($$('.boss'), $$('.boss-pick a'), function (t) { return 'boss-' + t.getAttribute('data-boss'); }, 'on');
  var fromHash = function () {
    var h = location.hash.slice(1);
    if (!h) return;
    var sec = h.indexOf('world-') === 0 && pickWorld(h) ? '#worlds' : h.indexOf('boss-') === 0 && pickBoss(h) ? '#bosses' : null;
    if (sec) $(sec).scrollIntoView();
  };
  window.addEventListener('hashchange', fromHash);
  fromHash();

  /* ---- equipment: one detail panel beside the grid */
  var grid = $('.gear-grid');
  if (grid) {
    var wrap = doc.createElement('div'); wrap.className = 'gear-wrap';
    var detail = doc.createElement('div'); detail.className = 'gear-detail'; detail.setAttribute('aria-live', 'polite');
    grid.parentNode.insertBefore(wrap, grid); wrap.appendChild(grid); wrap.appendChild(detail);
    var btns = $$('.gear button', grid);
    var open = function (b) {
      btns.forEach(function (x) { x.setAttribute('aria-expanded', x === b ? 'true' : 'false'); });
      detail.innerHTML = doc.getElementById(b.getAttribute('aria-controls')).innerHTML;
    };
    btns.forEach(function (b) { b.addEventListener('click', function () { open(b); }); b.addEventListener('mouseenter', function () { open(b); }); b.addEventListener('focus', function () { open(b); }); });
    open(btns[0]);
  }

  /* ---- gallery: filter, then a viewer with keys and swipe */
  var shots = $$('.shots li');
  $$('.filters button').forEach(function (b) {
    b.addEventListener('click', function () {
      $$('.filters button').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      var cat = b.getAttribute('data-cat');
      shots.forEach(function (li) { li.hidden = !!cat && li.getAttribute('data-cat') !== cat; });
    });
  });
  var lb = $('.lightbox');
  if (lb && lb.showModal) {
    var at = 0, list = [];
    var put = function (i) {
      at = (i + list.length) % list.length;
      var a = list[at], im = $('img', lb);
      im.src = a.href; im.alt = a.getAttribute('data-cap');
      $('figcaption b', lb).textContent = a.getAttribute('data-kind');
      $('figcaption span', lb).textContent = a.getAttribute('data-cap');
    };
    $$('.shots a').forEach(function (a) {
      a.addEventListener('click', function (e) {
        e.preventDefault();
        list = $$('.shots li:not([hidden]) a');
        put(list.indexOf(a));
        lb.showModal();
      });
    });
    $('.lb-close', lb).addEventListener('click', function () { lb.close(); });
    $('.lb-prev', lb).addEventListener('click', function () { put(at - 1); });
    $('.lb-next', lb).addEventListener('click', function () { put(at + 1); });
    lb.addEventListener('keydown', function (e) { if (e.key === 'ArrowLeft') put(at - 1); if (e.key === 'ArrowRight') put(at + 1); });
    lb.addEventListener('click', function (e) { if (e.target === lb) lb.close(); });
    var x0 = null;
    lb.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    lb.addEventListener('touchend', function (e) { if (x0 === null) return; var dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 50) put(at + (dx < 0 ? 1 : -1)); });
  }

  /* ---- the list: answer in place, with every state said in words */
  var form = $('.listform');
  if (form && location.protocol !== 'file:') {
    var say = $('.say', form), input = $('input', form);
    var words = { joined: 'You are on the list. We will email you when the next wave opens, and nothing else.', already: 'You were already on the list. You will hear the moment it opens.',
      'bad-email': 'That does not look like an email address. Check it and try again.', slow: 'That is a lot of sign-ups from one place. Try again in a few minutes.' };
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(input.value.trim())) { say.className = 'say bad'; say.textContent = words['bad-email']; input.focus(); return; }
      form.classList.add('busy'); say.className = 'say'; say.textContent = 'Adding you to the list...';
      fetch(STORE + '/waitlist', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' }, body: 'email=' + encodeURIComponent(input.value.trim()) })
        .then(function (r) { return r.json(); })
        .then(function (o) { var ok = o.status === 'joined' || o.status === 'already'; say.className = ok ? 'say' : 'say bad'; say.textContent = words[o.status] || words.slow; if (ok) { input.value = ''; tell('list'); } })
        .catch(function () { say.className = 'say bad'; say.textContent = 'We could not reach the list just now. Nothing was saved. Try again in a minute.'; })
        .then(function () { form.classList.remove('busy'); });
    });
  }

  /* ---- the refund form: answer in place. It files a request; a person does the refund */
  var rf = $('.refundform');
  if (rf) {
    var rsay = $('.say', rf), rem = $('input[name=email]', rf);
    var rwords = { asked: 'We have your request. A person checks it against the policy, and you get an email when the money is on its way back to your card.',
      'bad-email': 'That does not look like an email address. Use the one you bought with.', slow: 'That is a lot of requests from one place. Try again in a few minutes.' };
    rf.addEventListener('submit', function (e) {
      e.preventDefault();
      if (location.protocol === 'file:') { rsay.className = 'say'; rsay.textContent = 'This is the preview. The form sends on the live site.'; return; }
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(rem.value.trim())) { rsay.className = 'say bad'; rsay.textContent = rwords['bad-email']; rem.focus(); return; }
      var body = ['email', 'order', 'reason', 'website'].map(function (k) { return k + '=' + encodeURIComponent((rf.elements[k].value || '').trim()); }).join('&');
      rf.classList.add('busy'); rsay.className = 'say'; rsay.textContent = 'Sending your request...';
      fetch(STORE + '/refund-request', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' }, body: body })
        .then(function (r) { return r.json(); })
        .then(function (o) { var ok = o.status === 'asked'; rsay.className = ok ? 'say' : 'say bad'; rsay.textContent = rwords[o.status] || rwords.slow; if (ok) rf.classList.add('sent'); })
        .catch(function () { rsay.className = 'say bad'; rsay.textContent = 'We could not send it just now. Nothing was saved. Try again in a minute.'; })
        .then(function () { rf.classList.remove('busy'); });
    });
  }

  /* ---- trailer: only loaded when asked for */
  var film = $('dialog.film'), play = $('[data-film]');
  if (film && play && film.showModal) {
    play.addEventListener('click', function () {
      var f = doc.createElement('iframe');
      f.src = play.getAttribute('data-film') + '?autoplay=1&rel=0'; f.allow = 'autoplay; fullscreen'; f.title = 'Trailer';
      $('.film-frame', film).replaceChildren(f); film.showModal();
    });
    film.addEventListener('close', function () { $('.film-frame', film).replaceChildren(); });
    $('[data-close]', film).addEventListener('click', function () { film.close(); });
  }

  /* ---- after paying: wait for Stripe's word, then show the claim code */
  var wait = $('[data-wait]');
  if (wait) {
    var tries = 0;
    var ask = function () {
      fetch('/api/order?session_id=' + encodeURIComponent(wait.getAttribute('data-wait')), { cache: 'no-store' }).then(function (r) { return r.json(); })
        .then(function (o) {
          if (o.status !== 'held') { location.reload(); return; }
          if (++tries < 60) setTimeout(ask, 2000);
          else wait.textContent = 'This is taking longer than usual. Your payment is safe: your receipt email has your code, and this page will show it when you reload.';
        }).catch(function () { setTimeout(ask, 4000); });
    };
    setTimeout(ask, 1500);
  }
  /* ---- claim form: "password again" only matters for a new player */
  var again = $('.newonly');
  if (again) {
    var sync = function () { var isNew = $('input[name=mode]:checked').value === 'new'; again.hidden = !isNew; $('input', again).required = isNew; };
    $$('input[name=mode]').forEach(function (r) { r.addEventListener('change', sync); });
    sync();
  }
})();


/* 2026-12-28, owner: "render 5 bosses to rotate on reload to replace him". The home page's big figure is one of five bosses, the next one on every load. The hunter in the Founder armor is in the Founder tier now. */
(function () {
  var im = document.querySelector('.hero-figure img[data-rot]'); if (!im) { return; }
  var list = im.getAttribute('data-rot').split(';'), last = NaN, i;
  try { last = parseInt(window.localStorage.getItem('mship-hero'), 10); } catch (x) {}
  i = isNaN(last) ? Math.floor(Math.random() * list.length) : (last + 1) % list.length;
  try { window.localStorage.setItem('mship-hero', String(i)); } catch (x) {}
  var bar = list[i].indexOf('|'), name = list[i].slice(0, bar), base = '/static/images/hero/' + name;
  im.alt = list[i].slice(bar + 1); im.srcset = base + '-560.webp 560w, ' + base + '.webp 1600w'; im.src = base + '.webp';
  /* 2026-12-29, owner: "not a huge fan of portal on homepage hero.. we need a custom background based on each boss that appears on refresh". The backdrop follows the boss of this visit. */
  var g = document.querySelector('.hero .gate'), key = name.replace(/^(boss|fig)-/, '').replace(/-open$/, '').replace(/\d+$/, '');
  if (g) { g.style.setProperty('--hero-bg', 'url(/static/images/hero/bg-' + key + '.webp)'); g.style.setProperty('--hero-scene', 'url(/static/images/hero/scene-' + key + '.webp)'); g.style.setProperty('--hero-bg-m', 'url(/static/images/hero/bg-' + key + '-900.webp)'); }
})();

/* 2026-12-30, owner: "make it so you can sort by type rarity etc". The equipment page: search, filter and sort one list. */
(function () {
  var f = document.querySelector('.g-bar'), ul = document.querySelector('.g-items'); if (!f || !ul) { return; }
  var all = [].slice.call(ul.children), count = f.querySelector('.g-count'), none = document.querySelector('.g-none'), tiers = [].slice.call(document.querySelectorAll('.t-ladder a'));
  var el = f.elements, weapons = {};
  [].forEach.call(el.type.querySelectorAll('optgroup[label="Weapons"] option'), function (o) { weapons[o.value] = 1; });
  all.forEach(function (li, i) { li._i = i; li._s = li.textContent.toLowerCase(); });
  function d(li, k) { return li.getAttribute('data-' + k); }
  function num(li, k) { var v = d(li, k); return v === '' ? 1e9 : parseFloat(v); }
  function run() {
    var q = el.q.value.trim().toLowerCase(), ty = el.type.value, ti = el.tier.value, how = el.how.value, so = el.sort.value, n = 0;
    all.slice().sort(function (a, b) {
      var r = 0;
      if (so === 't') { r = num(a, 't') - num(b, 't'); }
      if (so === '-t') { r = (num(b, 't') % 7 + (d(b, 'tier') === 'none' ? -1 : 0)) - (num(a, 't') % 7 + (d(a, 'tier') === 'none' ? -1 : 0)); }
      if (so === 'g') { r = num(a, 'g') - num(b, 'g') || num(a, 't') - num(b, 't'); }
      if (so === 'n') { r = d(a, 'name').localeCompare(d(b, 'name')); }
      if (so === 'l') { r = num(a, 'level') - num(b, 'level'); }
      if (so === 'p') { r = num(a, 'price') - num(b, 'price'); }
      return r || a._i - b._i;
    }).forEach(function (li) { ul.appendChild(li); });
    all.forEach(function (li) {
      var t = d(li, 'type'), ok = (!ty || t === ty || (ty === '*w' && weapons[t])) && (!ti || d(li, 'tier') === ti) && (!how || d(li, 'how') === how) && (!q || li._s.indexOf(q) >= 0);
      li.hidden = !ok; if (ok) { n++; }
    });
    count.textContent = n === all.length ? 'All ' + n + ' items' : n + ' of ' + all.length + ' items';
    none.hidden = n > 0;
    tiers.forEach(function (a) { a.setAttribute('aria-current', a.getAttribute('data-tier') === ti ? 'true' : 'false'); });
  }
  function clear() { el.q.value = ''; el.type.value = ''; el.tier.value = ''; el.how.value = ''; }
  f.hidden = false;
  f.addEventListener('input', run); f.addEventListener('change', run);
  f.addEventListener('submit', function (e) { e.preventDefault(); });
  f.addEventListener('reset', function () { setTimeout(run, 0); });
  tiers.forEach(function (a) { a.addEventListener('click', function () { clear(); el.tier.value = a.getAttribute('data-tier'); run(); }); });
  [].forEach.call(document.querySelectorAll('a[data-how]'), function (a) { a.addEventListener('click', function () { clear(); el.how.value = a.getAttribute('data-how'); run(); }); });
  run();
})();
