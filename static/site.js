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

  /* ---- seats: the moon is the counter. Full when every seat is left, new when the wave is sold out */
  function drawMoon(seats, left) {
    var lit = $('.moon-lit');
    if (!lit) return;
    var k = seats > 0 ? Math.max(0, Math.min(1, left / seats)) : 0;
    if (k <= 0) { lit.setAttribute('d', 'M0 0'); return; }
    if (k >= 1) { lit.setAttribute('d', 'M0-50A50 50 0 0 1 0 50A50 50 0 0 1 0-50Z'); return; }
    var rx = Math.abs(1 - 2 * k) * 50;
    lit.setAttribute('d', 'M0-50A50 50 0 0 1 0 50A' + rx.toFixed(2) + ' 50 0 0 ' + (k > 0.5 ? 1 : 0) + ' 0-50Z');
  }
  function show(st) {
    body.setAttribute('data-state', st.state);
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
    drawMoon(st.seats, st.left);
    if (st.test && STORE && !$('.testmode')) { var tb = doc.createElement('p'); tb.className = 'testmode'; tb.textContent = 'Test mode. No real money moves and nothing here is for sale yet.'; body.insertBefore(tb, body.firstChild); }
  }
  var lit = $('.moon-lit');
  if (lit) {
    drawMoon(+lit.getAttribute('data-seats'), +lit.getAttribute('data-left'));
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
      for (i = 0; i < (lowQ ? 1 : bands.length); i++) {          // aurora: tall soft strips hung along a slow wave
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
    sky(hero, $('.hero-fog', hero), { stars: 190, reach: 0.78, aurora: true, auroraGain: 1 });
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
  var fin = $('.final'); if (fin) rise(fin, $('.final-words', fin));

  /* ---- a light under the pointer, and a beam along the top that follows the scroll */
  if (fine) {
    var light = doc.createElement('div'); light.className = 'fx-light'; light.setAttribute('aria-hidden', 'true'); doc.body.appendChild(light);
    var lx = 0, ly = 0, tx = 0, ty = 0, lit = false;
    win.addEventListener('pointermove', function (e) { tx = e.clientX; ty = e.clientY; if (!lit) { lit = true; lx = tx; ly = ty; light.classList.add('on'); follow(); } }, { passive: true });
    doc.addEventListener('pointerleave', function () { light.classList.remove('on'); lit = false; });
    var follow = function () { if (!lit) return; lx += (tx - lx) * 0.16; ly += (ty - ly) * 0.16; light.style.transform = 'translate3d(' + lx.toFixed(1) + 'px,' + ly.toFixed(1) + 'px,0)'; win.requestAnimationFrame(follow); };
  }
  var beam = doc.createElement('div'); beam.className = 'fx-beam'; beam.setAttribute('aria-hidden', 'true'); doc.body.appendChild(beam);
  var bgs = $$('.beta .bg, .final .bg, .cta .bg'), ticking = false;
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

  /* ---- the footer: stars over a horizon, and a way back up */
  var foot = $('.foot');
  if (foot) {
    sky(foot, foot.firstChild, { stars: 150, reach: 0.8, aurora: false, crisp: true });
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
    $$('.hero-acts .btn, .cta-in .btn').forEach(function (b) {
      b.addEventListener('pointermove', function (e) { var r = b.getBoundingClientRect(); b.style.transform = 'translate(' + ((e.clientX - r.left - r.width / 2) * 0.16).toFixed(1) + 'px,' + ((e.clientY - r.top - r.height / 2) * 0.28).toFixed(1) + 'px)'; });
      b.addEventListener('pointerleave', function () { b.style.transition = 'transform .5s cubic-bezier(.16,1,.3,1)'; b.style.transform = ''; win.setTimeout(function () { b.style.transition = ''; }, 500); });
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
