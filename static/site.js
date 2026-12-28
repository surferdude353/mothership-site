/* Mothership site. The page reads and sells without this file; it adds the live seat count and the selectors. */
(function () {
  'use strict';
  var doc = document, body = doc.body, root = doc.documentElement;
  root.classList.add('js');
  var $ = function (s, el) { return (el || doc).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || doc).querySelectorAll(s)); };
  var STORE = body.getAttribute('data-store') || '';      /* the store's address when this page is hosted somewhere else; empty on the store itself */
  var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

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
  if ($('.wave')) {
    var miss = 0;
    var poll = function () {
      if (doc.hidden || location.protocol === 'file:' || body.classList.contains('nostore')) return;
      fetch(STORE + '/api/wave', { cache: 'no-store' }).then(function (r) { if (!r.ok) throw 0; return r.json(); })
        .then(function (st) { miss = 0; show(st); })
        .catch(function () { if (++miss >= 3) body.setAttribute('data-state', 'paused'); });   // the store cannot be reached: say so, do not show stale seats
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
        .then(function (o) { var ok = o.status === 'joined' || o.status === 'already'; say.className = ok ? 'say' : 'say bad'; say.textContent = words[o.status] || words.slow; if (ok) input.value = ''; })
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

  /* ---- motion: entrances and a slow parallax on the hero. None of it when the visitor asks for less motion */
  if (!calm && 'IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) { es.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } }); }, { rootMargin: '0px 0px -8% 0px' });
    $$('main h2, .feat-art, .tier, .tile, .road li').forEach(function (el) { el.classList.add('reveal'); io.observe(el); });
    var layers = $$('.hero [data-depth]'), hero = $('.hero'), tick = false;
    if (layers.length && window.innerWidth > 980) {
      window.addEventListener('scroll', function () {
        if (tick) return; tick = true;
        requestAnimationFrame(function () {
          tick = false;
          var y = window.scrollY;
          if (y > hero.offsetHeight) return;
          layers.forEach(function (l) { l.style.transform = 'translate3d(0,' + (y * +l.getAttribute('data-depth')).toFixed(1) + 'px,0)'; });
        });
      }, { passive: true });
    }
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


/* ==========================================================================================================
   FX LAYER (2026-12-27). Decoration only: stars and aurora behind the headlines, energy rising through the
   hero, a light that follows the pointer, cards that lean, entrances, and a warp between pages.
   Rules it keeps: nothing runs for visitors who ask for less motion; canvases stop when off screen or when the
   tab is hidden; phones get fewer particles; no link is ever held for longer than a third of a second.
   To remove the whole layer: delete from this banner to the end of the file, and the FX block in site.css.
   ========================================================================================================== */
(function () {
  'use strict';
  var doc = document, root = doc.documentElement, win = window;
  if (win.matchMedia && win.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (!win.requestAnimationFrame || !('IntersectionObserver' in win)) return;
  var $ = function (s, el) { return (el || doc).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || doc).querySelectorAll(s)); };
  var small = win.innerWidth < 981, fine = win.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var DPR = Math.min(win.devicePixelRatio || 1, 1.5), TAU = 6.2832;
  var rnd = function (a, b) { return a + Math.random() * (b - a); };
  root.classList.add('fx');

  /* ---- one clock for every canvas; a layer only draws while it is on screen */
  var layers = [], running = false, lastT = 0, slow = 0, lowQ = false;
  function loop(t) {
    var raw = t - lastT, dt = Math.min(raw / 1000 || 0.016, 0.05), any = false; lastT = t;
    if (!lowQ && raw < 400) { slow = raw > 30 ? slow + 1 : Math.max(0, slow - 1); if (slow > 90) lowQ = true; }   // a machine that cannot keep up gets a lighter show
    for (var i = 0; i < layers.length; i++) if (layers[i].on) { any = true; layers[i].draw(t, dt); }
    if (any && !doc.hidden) win.requestAnimationFrame(loop); else running = false;
  }
  function kick() { if (!running && !doc.hidden) { running = true; lastT = win.performance.now(); win.requestAnimationFrame(loop); } }
  doc.addEventListener('visibilitychange', kick);
  function layer(host, cls, scale, before) {
    var c = doc.createElement('canvas'); c.className = cls; c.setAttribute('aria-hidden', 'true');
    if (before) host.insertBefore(c, before); else host.appendChild(c);
    var L = { c: c, g: c.getContext('2d'), w: 0, h: 0, on: false, draw: function () {} };
    var size = function () { L.w = Math.max(1, Math.round(c.clientWidth * scale)); L.h = Math.max(1, Math.round(c.clientHeight * scale)); c.width = L.w; c.height = L.h; if (L.resize) L.resize(); };
    size();
    if (win.ResizeObserver) new win.ResizeObserver(size).observe(c); else win.addEventListener('resize', size);
    new win.IntersectionObserver(function (es) { L.on = es[0].isIntersecting; if (L.on) kick(); }).observe(c);
    layers.push(L);
    return L;
  }
  function blob(stops) {
    var c = doc.createElement('canvas'); c.width = c.height = 64;
    var g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    stops.forEach(function (s) { gr.addColorStop(s[0], s[1]); }); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return c;
  }
  var pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  if (fine) win.addEventListener('pointermove', function (e) { pointer.x = e.clientX / win.innerWidth - 0.5; pointer.y = e.clientY / win.innerHeight - 0.5; }, { passive: true });

  /* ---- the sky: stars that twinkle, falling stars, and (on the home page) an aurora */
  function sky(host, before, opts) {
    var L = layer(host, 'fx-sky', Math.min(DPR, opts.crisp ? 2 : 1), before), SC = Math.min(DPR, opts.crisp ? 2 : 1), g = L.g, stars = [], falls = [], nextFall = 1.5, bands = [];
    var STAR = blob([[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(200,255,244,.55)'], [1, 'rgba(72,245,208,0)']]);
    var strip = doc.createElement('canvas'); strip.width = 1; strip.height = 128;
    (function () { var s = strip.getContext('2d'), gr = s.createLinearGradient(0, 0, 0, 128);
      gr.addColorStop(0, 'rgba(72,245,208,0)'); gr.addColorStop(0.55, 'rgba(72,245,208,.20)'); gr.addColorStop(0.82, 'rgba(140,255,190,.42)'); gr.addColorStop(1, 'rgba(72,245,208,0)');
      s.fillStyle = gr; s.fillRect(0, 0, 1, 128); })();
    L.resize = function () {
      stars = []; var n = Math.round(opts.stars * (small ? 0.5 : 1));
      for (var i = 0; i < n; i++) stars.push({ x: Math.random(), y: Math.pow(Math.random(), 1.6) * opts.reach, r: rnd(0.5, 1.9), p: rnd(0, TAU), s: rnd(0.6, 2.4), d: rnd(0.2, 1) });
      bands = opts.aurora ? [{ y: 0.20, a: 0.055, f: 2.1, v: 0.11, h: 0.30 }, { y: 0.30, a: 0.07, f: 1.3, v: -0.07, h: 0.36 }, { y: 0.14, a: 0.04, f: 3.2, v: 0.16, h: 0.22 }] : [];
    };
    L.resize();
    L.draw = function (t, dt) {
      var w = L.w, h = L.h, T = t / 1000, i;
      pointer.sx += (pointer.x - pointer.sx) * 0.04; pointer.sy += (pointer.y - pointer.sy) * 0.04;
      g.clearRect(0, 0, w, h);
      g.globalCompositeOperation = 'lighter';
      for (i = 0; i < Math.min(lowQ ? 1 : 9, bands.length); i++) {          // aurora: tall soft strips hung along a slow wave
        var b = bands[i], step = Math.max(8, Math.round(w / (lowQ ? 70 : 120)));
        for (var x = 0; x < w; x += step) {
          var u = x / w, wave = Math.sin(u * TAU * b.f + T * b.v * TAU) * b.a + Math.sin(u * TAU * b.f * 2.3 - T * b.v * 4) * b.a * 0.4;
          var lum = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(u * 9 + T * 0.6 + i * 2), 2);
          g.globalAlpha = lum * (0.5 + 0.5 * Math.sin(T * 0.25 + i)) * (opts.auroraGain || 1) * Math.min(1, u * 2.4);
          g.drawImage(strip, x, (b.y + wave) * h, step + 1, b.h * h * (0.7 + 0.3 * lum));
        }
      }
      for (i = 0; i < stars.length; i++) {
        var s = stars[i], tw = 0.45 + 0.55 * Math.sin(T * s.s + s.p), r = s.r * (0.8 + tw * 0.7);
        g.globalAlpha = tw * 0.9;
        if (opts.crisp) {                                   // the footer: small hard points, no halo
          var cr = Math.max(0.5, s.r * 0.42 * SC); g.fillStyle = s.d > 0.7 ? '#ffffff' : '#bfeee4';
          g.beginPath(); g.arc(s.x * w, s.y * h, cr, 0, TAU); g.fill();
        } else
        g.drawImage(STAR, s.x * w - r * 3 - pointer.sx * 26 * s.d, s.y * h - r * 3 - pointer.sy * 16 * s.d, r * 6, r * 6);
      }
      nextFall -= dt;
      if (nextFall <= 0) { nextFall = rnd(2.2, 6); falls.push({ x: rnd(0.25, 1.05) * w, y: rnd(-0.05, 0.3) * h, vx: -rnd(520, 900), vy: rnd(160, 320), life: 0, max: rnd(0.55, 1) }); }
      for (i = falls.length - 1; i >= 0; i--) {
        var f = falls[i]; f.life += dt; f.x += f.vx * dt; f.y += f.vy * dt;
        var k = f.life / f.max; if (k >= 1) { falls.splice(i, 1); continue; }
        var len = 0.16, gr = g.createLinearGradient(f.x, f.y, f.x - f.vx * len, f.y - f.vy * len);
        gr.addColorStop(0, 'rgba(255,255,255,' + (0.95 * Math.sin(k * 3.1416)) + ')'); gr.addColorStop(0.3, 'rgba(123,255,228,' + (0.5 * Math.sin(k * 3.1416)) + ')'); gr.addColorStop(1, 'rgba(72,245,208,0)');
        g.globalAlpha = 1; g.strokeStyle = gr; g.lineWidth = 1.6; g.lineCap = 'round';
        g.beginPath(); g.moveTo(f.x, f.y); g.lineTo(f.x - f.vx * len, f.y - f.vy * len); g.stroke();
      }
      g.globalAlpha = 1;
    };
  }

  /* ---- energy rising out of the ground, in front of the figure */
  function rise(host, before) {
    var L = layer(host, 'fx-rise', 0.5, before), g = L.g, ps = [], acc = 0;
    var TEAL = blob([[0, 'rgba(220,255,248,.95)'], [0.3, 'rgba(72,245,208,.55)'], [1, 'rgba(72,245,208,0)']]);
    var GOLD = blob([[0, 'rgba(255,244,214,.95)'], [0.3, 'rgba(232,184,92,.55)'], [1, 'rgba(232,184,92,0)']]);
    var MIST = blob([[0, 'rgba(72,245,208,.20)'], [0.6, 'rgba(40,160,150,.08)'], [1, 'rgba(20,90,90,0)']]);
    var cap = small ? 60 : 150, rate = small ? 26 : 62;
    L.draw = function (t, dt) {
      var w = L.w, h = L.h, i, T = t / 1000;
      acc += rate * dt;
      while (acc >= 1 && ps.length < (lowQ ? cap / 2 : cap)) {
        acc -= 1; var kind = Math.random(), mist = kind < 0.22;
        ps.push({ x: rnd(0.3, 1.02) * w + (Math.random() < 0.3 ? -rnd(0, 0.3) * w : 0), y: h + 10, vy: -(mist ? rnd(14, 30) : rnd(26, 96)), vx: rnd(-8, 8),
          life: 0, max: mist ? rnd(3, 5.5) : rnd(2.2, 5), size: mist ? rnd(40, 90) : rnd(1.6, 4.6), seed: rnd(0, TAU), img: mist ? MIST : (kind > 0.9 ? GOLD : TEAL), mist: mist });
      }
      if (acc > 3) acc = 3;
      g.clearRect(0, 0, w, h); g.globalCompositeOperation = 'lighter';
      for (i = ps.length - 1; i >= 0; i--) {
        var p = ps[i]; p.life += dt; var k = p.life / p.max;
        if (k >= 1 || p.y < -60) { ps[i] = ps[ps.length - 1]; ps.pop(); continue; }
        p.x += (p.vx + Math.sin(T * 1.3 + p.seed) * (p.mist ? 6 : 16)) * dt; p.y += p.vy * dt;
        var s = p.mist ? p.size * (1 + k) : p.size * (1 - k * 0.5) * (0.8 + 0.2 * Math.sin(T * 9 + p.seed));
        g.globalAlpha = Math.min(1, k * 6) * (1 - k) * (p.mist ? 0.9 : 1);
        g.drawImage(p.img, p.x - s, p.y - s, s * 2, s * 2);
      }
      g.globalAlpha = 1;
    };
  }

  var hero = $('.hero');
  if (hero) {
    rise(hero, $('.hero-shade', hero));
    /* the figure and the sky answer the pointer, and the figure never stands quite still */
    var skyImg = $('.hero-sky img', hero), figImg = $('.hero-figure img', hero), fx = 0, fy = 0;
    var heroOn = true; new win.IntersectionObserver(function (es) { heroOn = es[0].isIntersecting; if (heroOn) kick(); }).observe(hero);
    layers.push({ get on() { return heroOn; }, draw: function (t) {
      fx += (pointer.x - fx) * 0.05; fy += (pointer.y - fy) * 0.05;
      var bob = Math.sin(t / 1900) * 5;
      /* 2026-12-28, owner: "turn off the wiggle/move on hover". The sky and the figure stand still now */
      void bob;
    } });
    kick();
  }
  $$('.page-head').forEach(function (ph) { sky(ph, $('.page-head-words', ph), { stars: 70, reach: 0.9, aurora: true, auroraGain: 0.55 }); });

  /* ---- the last picture on the home page: the gate wakes up (2026-12-28, owner: "this needs to be fancy and exciting").
     Everything is placed in the picture's own 1600 x 900 pixels and follows it however it is cropped. Every few seconds the gate surges:
     it flares, a column of light goes up to the ship, lightning runs over the pillars, a ring rolls out over the ground and the headline lights up. */
  function gate(fin) {
    var bg = $('.bg', fin), words = $('.final-words', fin), h2 = $('h2', fin); if (!bg || !words) return;
    var GX = 1310, GY = 540, GR = 66;
    var gl = null, prog, U = {}, pc = doc.createElement('canvas'); pc.className = 'fx-portal'; pc.setAttribute('aria-hidden', 'true'); fin.insertBefore(pc, words);
    try { gl = pc.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false }); } catch (x) {}
    if (gl) {
      var sh = function (type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
      prog = gl.createProgram();
      gl.attachShader(prog, sh(gl.VERTEX_SHADER, 'attribute vec2 p;varying vec2 v;void main(){v=p;gl_Position=vec4(p,0.,1.);}'));
      gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, 'precision mediump float;varying vec2 v;uniform float t,s;' +
        'float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}' +
        'float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}' +
        'float fb(vec2 p){float a=.5,r=0.;for(int i=0;i<4;i++){r+=a*n(p);p=p*2.03+7.1;a*=.5;}return r;}' +
        'void main(){vec2 q=v*2.6;float r=length(q),a=atan(q.y,q.x);float w=a+t*.9+2.4/(r+.35);vec2 d=vec2(cos(w),sin(w));' +
        'float f=fb(d*(1.6+r*2.2)+vec2(t*.35,-t*.2)),f2=fb(d*3.4-vec2(t*.5,t*.1)+f*2.);' +
        'float disc=smoothstep(1.02,.86,r),ring=exp(-pow((r-.86+f2*.16)/.11,2.));' +
        'float arms=pow(f2,2.2)*2.3*disc*smoothstep(.12,.7,r);float core=exp(-r*r*9.)*(.25+s*1.6);' +
        'float halo=exp(-max(r-.9,0.)*(3.4-s*1.6))*smoothstep(.8,1.,r)*(.16+s*.5)*(.7+.6*fb(vec2(a*2.,r*3.-t)));' +
        'float e=(ring*(.75+s)+arms*(.6+s*.7)+core+halo);vec3 c=mix(vec3(.05,.72,.58),vec3(.78,1.,.95),clamp(e*.55+s*.2,0.,1.))*e;' +
        'c*=smoothstep(2.6,1.7,r);gl_FragColor=vec4(c,0.);}'));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) gl = null;
      else {
        gl.useProgram(prog); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        var at = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0); U.t = gl.getUniformLocation(prog, 't'); U.s = gl.getUniformLocation(prog, 's');
      }
    }
    var L = layer(fin, 'fx-gate', small ? 1 : Math.min(DPR, 1.25), words), g = L.g, k = 1, ox = 0, oy = 0;
    var X = function (x) { return ox + x * k; }, Y = function (y) { return oy + y * k; };
    L.resize = function () {                                          // the same sum the browser does for object-fit: cover
      var r = L.w / Math.max(1, L.c.clientWidth), cw = L.c.clientWidth, ch = L.c.clientHeight, kk = Math.max(cw / 1600, ch / 900);
      var op = win.getComputedStyle(bg).objectPosition.split(' '), px = parseFloat(op[0]) / 100, py = parseFloat(op[1]) / 100;
      var cx = (cw - 1600 * kk) * px, cy = (ch - 900 * kk) * py; k = kk * r; ox = cx * r; oy = cy * r;
      var side = GR * kk * 5.2; pc.style.width = pc.style.height = side + 'px'; pc.style.left = (cx + GX * kk - side / 2) + 'px'; pc.style.top = (cy + GY * kk - side / 2) + 'px';
      pc.width = pc.height = Math.min(560, Math.round(side * Math.min(DPR, 1.25))); if (gl) gl.viewport(0, 0, pc.width, pc.height);
    };
    L.resize();
    var GLOW = blob([[0, 'rgba(210,255,246,1)'], [0.22, 'rgba(72,245,208,.55)'], [0.6, 'rgba(30,160,140,.14)'], [1, 'rgba(10,80,80,0)']]);
    var GOLD = blob([[0, 'rgba(255,246,220,1)'], [0.3, 'rgba(240,190,96,.5)'], [1, 'rgba(232,170,80,0)']]);
    var WHITE = blob([[0, 'rgba(255,255,255,1)'], [0.3, 'rgba(230,250,255,.5)'], [1, 'rgba(180,230,255,0)']]);
    var spot = function (im, x, y, r, a) { if (a <= 0) return; g.globalAlpha = Math.min(1, a); g.drawImage(im, X(x) - r * k, Y(y) - r * k, r * 2 * k, r * 2 * k); };
    /* the glowing rivers, traced off the picture */
    var RIV = [[[1300, 606], [1262, 626], [1215, 640], [1180, 662], [1146, 684], [1142, 724], [1168, 742], [1196, 760], [1150, 774], [1088, 782], [1070, 798], [1092, 808], [1036, 832], [1008, 836]],
      [[1252, 628], [1160, 640], [1060, 672], [980, 694], [900, 706], [850, 694], [790, 684], [716, 680]]].map(function (p) {
      var len = [0]; for (var i = 1; i < p.length; i++) len.push(len[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
      return { p: p, len: len, all: len[len.length - 1] };
    });
    var along = function (R, d) { var i = 1; while (i < R.len.length - 1 && R.len[i] < d) i++; var u = (d - R.len[i - 1]) / (R.len[i] - R.len[i - 1]); return [R.p[i - 1][0] + (R.p[i][0] - R.p[i - 1][0]) * u, R.p[i - 1][1] + (R.p[i][1] - R.p[i - 1][1]) * u]; };
    var beads = [], mot = [], i; for (i = 0; i < (small ? 26 : 54); i++) beads.push({ R: RIV[i % 3 === 2 ? 1 : 0], d: Math.random(), v: rnd(0.03, 0.07), r: rnd(3, 8) });
    var newMote = function () { var a = rnd(0, TAU); return { a: a, r: rnd(150, 520), v: rnd(26, 60), w: rnd(0.15, 0.5), s: rnd(1.4, 3.6), l: 0 }; };
    for (i = 0; i < (small ? 34 : 80); i++) { mot.push(newMote()); mot[i].r *= Math.random(); }
    var LAMPS = [[1100, 300], [1112, 302], [1170, 321], [1306, 330], [1320, 332], [1412, 361], [1428, 363]], PIL = [[1217, 446], [1396, 454], [1305, 436], [1236, 500], [1386, 505], [1202, 520], [1420, 540]];
    var bolts = [], falls = [], next = 1.1, s0 = -99, fallIn = 1;
    var bolt = function (a, b, amp) {
      var p = [a, b], n = 5; while (n--) { var q = [p[0]]; for (var i = 1; i < p.length; i++) { var A = p[i - 1], B = p[i]; q.push([(A[0] + B[0]) / 2 + rnd(-amp, amp), (A[1] + B[1]) / 2 + rnd(-amp, amp)], B); } p = q; amp *= 0.52; }
      bolts.push({ p: p, l: 0, m: rnd(0.12, 0.3) });
    };
    L.draw = function (t, dt) {
      var T = t / 1000, w = L.w, h = L.h, i, age;
      if (T - s0 > 0 && next <= 0) { s0 = T; next = rnd(6.5, 9); fin.classList.remove('surge'); void fin.offsetWidth; fin.classList.add('surge'); }
      next -= dt; age = T - s0;
      var s = age < 0.18 ? age / 0.18 : Math.exp(-(age - 0.18) * 1.05); if (s < 0.004) s = 0;
      if (gl) { gl.uniform1f(U.t, T % 600); gl.uniform1f(U.s, s); gl.drawArrays(gl.TRIANGLES, 0, 3); }
      g.clearRect(0, 0, w, h); g.globalCompositeOperation = 'lighter';
      var br = 0.5 + 0.5 * Math.sin(T * 1.7);
      spot(GLOW, GX, GY, 330 + 240 * s, 0.13 + 0.05 * br + 0.5 * s); spot(GLOW, GX, 640, 260, 0.08 + 0.3 * s);
      if (s > 0.01) {                                                  // the column of light up to the ship
        var bw = (16 + 26 * s) * k, x0 = X(GX), y0 = Y(GY - 40), y1 = Y(338), gr = g.createLinearGradient(x0 - bw * 2, 0, x0 + bw * 2, 0), f = s * (0.8 + 0.2 * Math.sin(T * 47));
        gr.addColorStop(0, 'rgba(72,245,208,0)'); gr.addColorStop(0.38, 'rgba(72,245,208,' + 0.32 * f + ')'); gr.addColorStop(0.5, 'rgba(235,255,250,' + 0.95 * f + ')'); gr.addColorStop(0.62, 'rgba(72,245,208,' + 0.32 * f + ')'); gr.addColorStop(1, 'rgba(72,245,208,0)');
        g.globalAlpha = 1; g.fillStyle = gr; g.fillRect(x0 - bw * 2, y1, bw * 4, y0 - y1); spot(GLOW, GX, 344, 210, 0.75 * f); spot(WHITE, GX, 344, 60, 0.8 * f);
        for (i = 0; i < 2; i++) {                                      // the ring over the ground
          var ra = (age - i * 0.28) * 520; if (ra <= 0 || ra > 1300) continue;
          var rf = Math.pow(1 - ra / 1300, 2.2) * (i ? 0.4 : 1); g.strokeStyle = '#48f5d0';
          for (var q2 = 0; q2 < 4; q2++) { g.globalAlpha = rf * [0.05, 0.07, 0.1, 0.22][q2]; g.lineWidth = [64, 34, 14, 2][q2] * k * (0.5 + ra / 900); g.beginPath(); g.ellipse(X(GX), Y(622), ra * k, ra * 0.15 * k, 0, 0, TAU); g.stroke(); }
        }
        if (s > 0.25 && Math.random() < dt * 26) { var A = PIL[Math.floor(rnd(0, PIL.length))], B = PIL[Math.floor(rnd(0, PIL.length))]; if (A !== B) bolt(A, B, 26); }
        if (s > 0.6 && Math.random() < dt * 9) bolt([GX + rnd(-30, 30), GY - 90], [GX + rnd(-190, 190), 352], 50);
      } else if (Math.random() < dt * 0.9) bolt(PIL[Math.floor(rnd(0, 3))], PIL[3 + Math.floor(rnd(0, 4))], 16);
      g.lineCap = g.lineJoin = 'round';
      for (i = bolts.length - 1; i >= 0; i--) {
        var b = bolts[i]; b.l += dt; if (b.l > b.m) { bolts.splice(i, 1); continue; }
        var ba = (1 - b.l / b.m) * (Math.random() < 0.25 ? 0.4 : 1);
        g.beginPath(); b.p.forEach(function (p, j) { if (j) g.lineTo(X(p[0]), Y(p[1])); else g.moveTo(X(p[0]), Y(p[1])); });
        g.globalAlpha = ba * 0.3; g.strokeStyle = '#48f5d0'; g.lineWidth = 7 * k; g.stroke(); g.globalAlpha = ba; g.strokeStyle = '#effffb'; g.lineWidth = 1.5 * k; g.stroke();
      }
      for (i = 0; i < beads.length; i++) {                             // light running down the rivers, faster and brighter after a surge
        var d = beads[i]; d.d += d.v * dt * (1 + s * 6); if (d.d > 1) d.d = 0; var P = along(d.R, d.d * d.R.all); spot(GLOW, P[0], P[1], d.r * (1 + s), (0.75 + s) * Math.min(1, d.d * 12) * Math.min(1, (1 - d.d) * 5));
      }
      for (i = 0; i < mot.length; i++) {                               // motes drawn into the gate
        var m = mot[i]; m.l += dt; m.r -= m.v * dt * (1 + 90 / Math.max(m.r, 40)) * (1 + s * 2); m.a += m.w * dt * (1 + 160 / Math.max(m.r, 40)); if (m.r < 22) { mot[i] = newMote(); continue; }
        spot(i % 9 ? GLOW : GOLD, GX + Math.cos(m.a) * m.r, GY + Math.sin(m.a) * m.r * 0.62, m.s * 2.2, Math.min(1, m.l) * 0.9);
      }
      for (i = 0; i < LAMPS.length; i++) spot(WHITE, LAMPS[i][0], LAMPS[i][1], 15, 0.35 + 0.35 * Math.sin(T * 2.2 + i * 1.7) + s * 0.6);
      spot(GOLD, 1512, 312, 58, 0.24 + 0.1 * Math.sin(T * 3.1) + s * 0.4);
      fallIn -= dt; if (fallIn <= 0) { fallIn = rnd(1.4, 4); falls.push({ x: rnd(60, 1150), y: rnd(-20, 190), v: rnd(620, 1000), l: 0, m: rnd(0.5, 0.9) }); }
      for (i = falls.length - 1; i >= 0; i--) {
        var q = falls[i]; q.l += dt; if (q.l > q.m) { falls.splice(i, 1); continue; }
        var qa = Math.sin(q.l / q.m * 3.14), qx = q.x - q.v * q.l, qy = q.y + q.v * 0.36 * q.l, lg = g.createLinearGradient(X(qx), Y(qy), X(qx + 150), Y(qy - 54));
        lg.addColorStop(0, 'rgba(255,255,255,' + qa + ')'); lg.addColorStop(1, 'rgba(72,245,208,0)'); g.globalAlpha = 1; g.strokeStyle = lg; g.lineWidth = 1.7 * k; g.beginPath(); g.moveTo(X(qx), Y(qy)); g.lineTo(X(qx + 150), Y(qy - 54)); g.stroke();
      }
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    };
    if (h2) {                                                          // every letter can be lit on its own; a screen reader still gets one sentence
      h2.setAttribute('aria-label', h2.textContent.replace(/\s+/g, ' ').trim()); var n = 0;
      $$('span', h2).forEach(function (line) {
        var txt = line.textContent; line.textContent = ''; line.setAttribute('aria-hidden', 'true');
        txt.split(' ').forEach(function (word, wi) {
          if (wi) line.appendChild(doc.createTextNode(' ')); var wd = doc.createElement('i'); wd.className = 'w';
          word.split('').forEach(function (ch) { var c = doc.createElement('i'); c.textContent = ch; c.style.setProperty('--n', n++); wd.appendChild(c); }); line.appendChild(wd);
        });
      });
      h2.style.setProperty('--all', n);
      new win.IntersectionObserver(function (es, o) { if (es[0].isIntersecting) { fin.classList.add('lit'); o.disconnect(); } }, { threshold: 0.5 }).observe(h2);
    }
    kick();
  }
  var fin = $('.final'); if (fin) gate(fin);

  /* ---- a light under the pointer, and a beam along the top that follows the scroll */
  if (fine) {
    var light = doc.createElement('div'); light.className = 'fx-light'; light.setAttribute('aria-hidden', 'true'); doc.body.appendChild(light);
    var lx = 0, ly = 0, tx = 0, ty = 0, lit = false;
    win.addEventListener('pointermove', function (e) { tx = e.clientX; ty = e.clientY; if (!lit) { lit = true; lx = tx; ly = ty; light.classList.add('on'); follow(); } }, { passive: true });
    doc.addEventListener('pointerleave', function () { light.classList.remove('on'); lit = false; });
    var follow = function () { if (!lit) return; lx += (tx - lx) * 0.16; ly += (ty - ly) * 0.16; light.style.transform = 'translate3d(' + lx.toFixed(1) + 'px,' + ly.toFixed(1) + 'px,0)'; win.requestAnimationFrame(follow); };
  }
  var beam = doc.createElement('div'); beam.className = 'fx-beam'; beam.setAttribute('aria-hidden', 'true'); doc.body.appendChild(beam);
  var bgs = $$('.beta .bg, .cta .bg'), ticking = false;
  var onScroll = function () {
    if (ticking) return; ticking = true;
    win.requestAnimationFrame(function () {
      ticking = false;
      var max = root.scrollHeight - win.innerHeight, vh = win.innerHeight;
      beam.style.transform = 'scaleX(' + (max > 0 ? Math.min(1, win.scrollY / max) : 0).toFixed(4) + ')';
      if (!small) bgs.forEach(function (im) {                 // pictures behind a section slide a little slower than the page
        var r = im.parentNode.getBoundingClientRect(); if (r.bottom < 0 || r.top > vh) return;
        var lim = r.height * 0.06, sh = Math.max(-lim, Math.min(lim, ((r.top + r.height / 2) - vh / 2) * -0.08));   // never slide further than the extra picture the scale gives
        im.style.transform = 'translate3d(0,' + sh.toFixed(1) + 'px,0) scale(1.14)';
      });
    });
  };
  win.addEventListener('scroll', onScroll, { passive: true }); onScroll();

  /* ---- entrances, in turn */
  var io = new win.IntersectionObserver(function (es) { es.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } }); }, { rootMargin: '0px 0px -6% 0px' });
  ['.gear', '.boss-pick a', '.orb', '.skills li', '.regions li', '.marks li', '.shots li', '.feat-words', '.beta-panel', '.cta-in', '.class-tabs [role=tab]', 'main details', '.wave-words'].forEach(function (sel) {
    $$(sel).forEach(function (el) {
      if (el.classList.contains('reveal')) return;
      var sibs = el.parentNode ? Array.prototype.indexOf.call(el.parentNode.children, el) : 0;
      el.style.setProperty('--fxi', String(Math.min(sibs, 9)));
      el.classList.add('fx-rv'); io.observe(el);
    });
  });

  /* ---- the footer: stars, and a way back up */
  var foot = $('.foot');
  if (foot) {
    sky(foot, foot.firstChild, { stars: 180, reach: 1, aurora: false, crisp: true });
    var up = doc.createElement('button'); up.type = 'button'; up.className = 'fx-top'; up.innerHTML = '<i aria-hidden="true"></i>Back to orbit';
    up.addEventListener('click', function () { win.scrollTo({ top: 0, behavior: 'smooth' }); });
    foot.insertBefore(up, foot.firstChild);
  }

  /* ---- cards lean toward the pointer; the main buttons pull toward it */
  if (fine) {
    $$('.tier, .tile, .shots a, .gear button').forEach(function (el) {
      var max = el.matches('.tier') ? 5 : 7;
      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect(), px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
        el.classList.add('fx-tilting');
        el.style.transform = 'perspective(900px) rotateX(' + (-py * max).toFixed(2) + 'deg) rotateY(' + (px * max).toFixed(2) + 'deg) translateZ(0)';
      });
      el.addEventListener('pointerleave', function () { el.classList.remove('fx-tilting'); el.style.transform = ''; });
    });
  }

  /* ---- the warp: a slow drift into the stars as the page dims, then the next page fades up out of the dark */
  var warpC = null, warping = false;
  function warp(go) {
    if (warping) return; warping = true;
    warpC = doc.createElement('canvas'); warpC.className = 'fx-warp'; warpC.setAttribute('aria-hidden', 'true'); doc.body.appendChild(warpC);
    var w = warpC.width = Math.round(win.innerWidth * 0.75), h = warpC.height = Math.round(win.innerHeight * 0.75), g = warpC.getContext('2d'), cx = w / 2, cy = h / 2, st = [], t0 = win.performance.now(), DUR = 760;
    for (var i = 0; i < 150; i++) st.push({ a: rnd(0, TAU), r: rnd(0.04, 0.6), sp: rnd(0.5, 1.2), c: Math.random() < 0.7 ? '123,255,228' : '235,250,247' });
    warpC.offsetWidth; warpC.classList.add('go');
    var done = false, leave = function () { if (!done) { done = true; go(); } };
    var frame = function (t) {
      var k = Math.min(1, (t - t0) / DUR), e = k * k * (3 - 2 * k), R = Math.max(w, h);
      g.clearRect(0, 0, w, h); g.fillStyle = 'rgba(3,7,8,' + (e * 0.96) + ')'; g.fillRect(0, 0, w, h);
      g.lineCap = 'round';
      for (var i = 0; i < st.length; i++) {
        var s = st[i], r0 = s.r * R * (1 + e * 0.45 * s.sp), r1 = r0 * (1 + 0.003 + e * 0.045 * s.sp), ca = Math.cos(s.a), sa = Math.sin(s.a);
        g.strokeStyle = 'rgba(' + s.c + ',' + (Math.sin(k * Math.PI) * 0.7 * s.sp / 1.2) + ')'; g.lineWidth = 1.1 + e * 0.6;
        g.beginPath(); g.moveTo(cx + ca * r0, cy + sa * r0); g.lineTo(cx + ca * r1, cy + sa * r1); g.stroke();
      }
      if (k < 1) win.requestAnimationFrame(frame); else leave();
    };
    win.requestAnimationFrame(frame);
    win.setTimeout(leave, DUR + 160);                         // the link is followed even if the tab stops drawing
  }
  doc.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a || a.target || a.hasAttribute('download') || a.closest('.shots, .boss-pick, .lightbox')) return;
    var url; try { url = new win.URL(a.href, win.location.href); } catch (x) { return; }
    if (url.origin !== win.location.origin || !/^https?:$/.test(url.protocol)) return;
    if (url.pathname === win.location.pathname) return;       // same page: let the browser scroll to the anchor
    if (/^\/(claim|download|api|admin|checkout|thanks)/.test(url.pathname)) return;   // store actions go straight through
    e.preventDefault();
    try { win.sessionStorage.setItem('fx-arrive', '1'); } catch (x) {}
    warp(function () { win.location.href = url.href; });
  });
  win.addEventListener('pageshow', function () { warping = false; if (warpC) { warpC.remove(); warpC = null; } });
  try { if (win.sessionStorage.getItem('fx-arrive')) { win.sessionStorage.removeItem('fx-arrive'); root.classList.add('fx-arriving'); win.setTimeout(function () { root.classList.remove('fx-arriving'); }, 1300); } } catch (x) {}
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
})();


/* ==========================================================================================================
   FORGE LAYER (2026-12-28). The rails between sections. The armor wall behind the page is gone: the ground is one solid color (owner, 2026-12-28).
   ========================================================================================================== */
(function () {
  'use strict';
  var win = window, doc = document, main = doc.getElementById('main');
  if (!main || doc.body.classList.contains('plain')) return;

  // rails: decoration only, so they are added here and not in the page
  function seam(before) { if (!before) return; var s = doc.createElement('div'); s.className = 'seam'; s.setAttribute('aria-hidden', 'true'); before.parentNode.insertBefore(s, before); }
  ['film', 'explore', 'beta', 'join'].forEach(function (id) { var el = doc.getElementById(id); if (el && el.parentNode === main) seam(el); });
  var head = main.querySelector('.page-head'); if (head) seam(head.nextElementSibling);
  seam(doc.querySelector('.foot'));
})();
/* GATE (2026-12-28). The storm behind the boss at the top of the home page: a ring of steel with lightning in it, drawn by the graphics card. It stops when it is off the screen;
   with reduced motion it is one still picture; without WebGL the band keeps its painted glow. */
(function () {
  'use strict';
  var c = document.querySelector('canvas.gate'); if (!c) return;
  var g = c.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' }); if (!g) return;
  var fs = 'precision highp float;uniform vec2 R;uniform float T,N;' +
    'float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}' +
    'float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}' +
    'float f4(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;a*=.5;}return v;}' +
    'float bolt(vec2 d,float r,float s,float k){float w=(f4(d*2.6+vec2(s*9.+T*.5,T*1.7+s*5.))-.5)*k;return .0045/(abs(r+w)+.0035);}' +
    'vec3 sky(vec2 p,float r0){float r=length(p),a=atan(p.y,p.x);vec2 e=p/max(r,1e-4);vec3 teal=vec3(.12,.95,.76),vio=vec3(.42,.2,1.),col=vec3(.004,.012,.014);' +
    'float w=6.*exp(-r*2.2/r0);vec2 q=mat2(cos(w+T*.35),-sin(w+T*.35),sin(w+T*.35),cos(w+T*.35))*p/r0;' +
    'float s=f4(q*2.3+vec2(T*.12,0.)),s2=f4(q*4.6-T*.2+s*2.);float in_=smoothstep(r0*1.0,r0*.86,r);' +
    'vec3 storm=mix(vio*.55,teal,smoothstep(.3,.75,s2))*pow(s*1.35,2.2)*1.7;storm+=vec3(.75,1.,.95)*exp(-r*r/(r0*r0)*9.)*(.75+.25*sin(T*2.3))*.9;storm*=.65+.6*smoothstep(.2,1.,r/r0);' +
    /* flashes inside */
    'float fl=step(.93,h(vec2(floor(T*7.),3.)))*.9;storm*=1.+fl;' +
    'col=mix(col,storm,in_);' +
    /* glow and rays outside */
    'float o=max(r-r0,0.);float out_=1.-in_;float ray=pow(n(e*6.+vec2(9.,T*.3))*n(e*14.+vec2(40.,-T*.22)),1.5)*2.6;' +
    'col+=out_*(teal*.34*exp(-o*3.6/r0)+vio*.22*exp(-o*1.7/r0))+out_*teal*ray*exp(-o*2.1/r0)*.55;' +
    'float smoke=f4(p*2.4+vec2(-T*.07,T*.03));col+=out_*mix(vio,teal,smoke)*smoke*smoke*.16*exp(-o*.8/r0);' +
    /* the ring: plates, bolts, lit slots, light on its inner edge */
    'float ring=smoothstep(.003,-.003,abs(r-r0*1.08)-r0*.105);float sg=a/6.28318*24.+T*.10;float pl=abs(fract(sg)-.5);float seam_=smoothstep(.47,.49,pl);' +
    'float lit=.5+.5*dot(normalize(p+1e-4),normalize(vec2(-.5,.85)));float rr=(r-r0*1.08)/(r0*.105);float bev=1.-rr*rr*.75;' +
    'vec3 steel=mix(vec3(.05,.07,.08),vec3(.33,.38,.40),lit*lit)*bev*(.72+.5*f4(vec2(sg*3.,rr*2.)));steel*=1.-.85*seam_;' +
    'float slot=smoothstep(.10,.07,abs(rr+.05))*smoothstep(.30,.27,pl);float on=.35+.65*step(.45,n(vec2(floor(sg)*1.7,floor(T*1.2))));steel=mix(steel,mix(teal,vec3(.85,1.,.96),.3)*(1.1*on+.1),slot);' +
    'steel+=teal*smoothstep(-.55,-1.,rr)*1.1;steel+=vec3(.9,.72,.36)*.55*smoothstep(.70,.76,rr)*smoothstep(.92,.86,rr);col=mix(col,steel,ring);' +
    /* lightning on the ring and across it */
    'float b=0.;for(int i=0;i<3;i++){float s=float(i);float g1=smoothstep(.45,.8,n(e*1.1+vec2(s*3.+T*.8,T*1.3+s*11.)));b+=bolt(e,(r-r0*(.95+.03*s))/r0,s,.34)*g1;}' +
    'for(int i=0;i<2;i++){float s=float(i)+4.;float an=floor(T*(1.3+s*.2))*2.4+s*1.9;vec2 d=vec2(cos(an),sin(an));float al=dot(p,d)/r0,ac=dot(p,vec2(-d.y,d.x))/r0;float k=(f4(vec2(al*4.+s,T*3.+s*7.))-.5)*.55;' +
    'float life=fract(T*(1.3+s*.2));b+=.005/(abs(ac+k)+.004)*smoothstep(0.,.1,al)*smoothstep(1.9,.9,al)*(1.-life)*step(.35,h(vec2(floor(T*(1.3+s*.2)),s)));}' +
    'col+=mix(teal,vec3(.85,1.,1.),clamp(b*.6,0.,1.))*b*.95;return col;}' +
    'void main(){vec2 u=gl_FragCoord.xy;float m=N>.5?1.:0.;vec2 ctr=mix(vec2(R.x*.72,R.y*.50),vec2(R.x*.5,R.y*.62),m);float r0=mix(min(R.y*.375,R.x*.25),R.x*.40,m);vec2 p=(u-ctr)/R.y;r0/=R.y;' +
    'float fy=-r0*1.12;vec3 col;if(p.y<fy){float d=fy-p.y;vec2 q=vec2(p.x+(n(vec2(p.x*9.,d*60.-T*1.5))-.5)*.05*(1.+d*8.),fy+d*1.7);col=sky(q,r0)*.42*exp(-d*3.5);col+=vec3(.12,.95,.76)*.03;}else col=sky(p,r0);' +
    /* sparks coming at you */
    'for(int i=0;i<14;i++){float s=float(i);float t=fract(T*(.13+.07*h(vec2(s,1.)))+h(vec2(s,2.)));float an=6.283*h(vec2(s,floor(T*(.13+.07*h(vec2(s,1.)))+h(vec2(s,2.)))));vec2 sp=vec2(cos(an),sin(an))*r0*(.15+t*t*3.2);float z=.0011*(.5+3.*t*t);col+=vec3(.45,1.,.86)*z*z*9./(dot(p-sp,p-sp)+z*z*.4)*sin(t*3.14);}' +
    'col=col/(1.+col*.35);col=pow(col,vec3(.86));col*=1.-.35*pow(abs(u.x/R.x-.5)*1.7,3.);gl_FragColor=vec4(col+(h(u)-.5)/255.,1.);}';
  function sh(t, s) { var o = g.createShader(t); g.shaderSource(o, s); g.compileShader(o); if (!g.getShaderParameter(o, g.COMPILE_STATUS)) { console.warn(g.getShaderInfoLog(o)); return null; } return o; }
  var v = sh(g.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0,1);}'), f = sh(g.FRAGMENT_SHADER, fs); if (!v || !f) { c.style.visibility = 'hidden'; return; }
  var p = g.createProgram(); g.attachShader(p, v); g.attachShader(p, f); g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) { c.style.visibility = 'hidden'; return; } g.useProgram(p);
  g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.bindAttribLocation(p, 0, 'a');
  var at = g.getAttribLocation(p, 'a'); g.enableVertexAttribArray(at); g.vertexAttribPointer(at, 2, g.FLOAT, false, 0, 0);
  var uR = g.getUniformLocation(p, 'R'), uT = g.getUniformLocation(p, 'T'), uN = g.getUniformLocation(p, 'N'), q = Math.min(window.devicePixelRatio || 1, 1.25), seen = false, raf = 0, t0 = 0, slow = 0, last = 0;
  var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function size() { var w = Math.max(1, Math.round(c.clientWidth * q)), h = Math.max(1, Math.round(c.clientHeight * q)); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; g.viewport(0, 0, w, h); } }
  function draw(t) { size(); g.uniform2f(uR, c.width, c.height); g.uniform1f(uT, t); g.uniform1f(uN, c.clientWidth <= 900 ? 1 : 0); g.drawArrays(g.TRIANGLES, 0, 3); }
  function step(now) {
    raf = 0; if (!seen || document.hidden) return; raf = requestAnimationFrame(step); if (!t0) t0 = now - 9000;
    if (now - last < 15) return; if (last && now - last > 40 && now - last < 400) { if (++slow > 24 && q > .5) { q *= .75; slow = 0; } } else if (slow) slow--;      /* a slow machine gets fewer dots, not fewer pictures */
    last = now; draw((now - t0) / 1000);
  }
  function go() { if (still) draw(9.3); else if (seen && !raf) { last = 0; raf = requestAnimationFrame(step); } }
  c.addEventListener('webglcontextlost', function () { seen = false; c.style.visibility = 'hidden'; });
  new IntersectionObserver(function (e) { seen = e[0].isIntersecting; if (seen) go(); }, { rootMargin: '120px' }).observe(c);
  document.addEventListener('visibilitychange', go); if (still) window.addEventListener('resize', go);
})();
