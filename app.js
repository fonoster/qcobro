// QCobro, sitio v4. Sin framework ni paso de compilación.
(function () {
  'use strict';

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ─── Ad attribution ───
  // Meta fills these into the ad's URL at click time (ad_id={{ad.id}}&…). Kept
  // for the visit in sessionStorage, since the visitor may browse before opening
  // the pilot form, and sent with the submission so a lead in the sheet can be
  // traced to the ad that brought it. sessionStorage, not localStorage: a
  // visitor who returns directly next week applied organically.
  var AD_PARAMS = ['ad_id', 'adset_id', 'campaign_id', 'ad_name', 'adset_name', 'campaign_name',
    'utm_source', 'utm_medium', 'utm_campaign', 'utm_content'];
  var AD_KEY = 'qcobro:ad-attribution';
  function readAttribution() {
    try { return JSON.parse(sessionStorage.getItem(AD_KEY)) || {}; } catch (e) { return {}; }
  }
  (function captureAttribution() {
    var params = new URLSearchParams(window.location.search);
    var found = {};
    AD_PARAMS.forEach(function (k) { var v = params.get(k); if (v) found[k] = v.slice(0, 200); });
    // Only a new ad click replaces what the visit already carries.
    if (!found.ad_id && !found.utm_source) return;
    try { sessionStorage.setItem(AD_KEY, JSON.stringify(found)); } catch (e) { /* private mode */ }
  })();

  // ─── Navegación: línea fina al bajar ───
  var nav = document.getElementById('nav');
  function onScroll() { nav.classList.toggle('is-scrolled', window.scrollY > 8); }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // ─── Revelado al llegar ───
  function onFirstView(el, cb) {
    if (!('IntersectionObserver' in window)) { cb(); return; }
    var io = new IntersectionObserver(function (entries) {
      if (entries.some(function (e) { return e.isIntersecting; })) { io.disconnect(); cb(); }
    }, { rootMargin: '0px 0px -12% 0px' });
    io.observe(el);
  }
  function reveal(el) { el.classList.add('is-in'); }
  document.querySelectorAll('[data-group]').forEach(function (g) {
    onFirstView(g, function () { g.querySelectorAll('.rise, .pop').forEach(reveal); });
  });
  document.querySelectorAll('.rise, .pop').forEach(function (el) {
    if (!el.closest('[data-group]')) onFirstView(el, function () { reveal(el); });
  });

  // Las cifras del piloto cuentan hasta su valor.
  document.querySelectorAll('[data-count]').forEach(function (el) {
    if (reduceMotion) return;
    var to = Number(el.dataset.count);
    onFirstView(el, function () {
      var t0 = performance.now();
      (function step(now) {
        var p = Math.min(1, Math.max(0, (now - t0) / 1100));
        el.textContent = Math.round(to * (1 - Math.pow(1 - p, 4)));
        if (p < 1) requestAnimationFrame(step);
      })(t0);
    });
  });

  // ─── La llamada: una grabación, dos reproductores (la Q del hero y la gestión) ───
  var DURATION = 61;
  // Volumen real de assets/cobro_demo.mp3, 25 muestras por segundo, 0–z.
  var ENV_RATE = 25;
  var ENV = '00000000000000000000000000000000000000000000dhhgfd960000000000000000000000000000000000000000000000000zzvqni46othhth33lki90000000000000000000000000000000000000000000000005644008pwuoa44zzzzzzzqmjf6000000000000000000000000000000006zzqzsro30zi0gpquvup99ikzvb04yokgim0ilogool80gf3hm96omlh80e900lkb5ff7ce03g80000000000000ozzzhzy70szortzzyoto035susqf000sqtsdll303rla80ld05mra07ojc00000000000000000000000000000000000000000000usrfc95aprpppppnmlifacmqknppkokomknkmmjggdfggc95000000000000000000000000000008svrtrn58qyzg0mpxxtoh0owpmokqwse0mkd0000000zzzuqxo30pzonpwwusltg074ptrpn500nstzzobqm300pjc3ch05il40gg60000000000000000000000000000000000000000000000000000000000000008bikjighhiiha000444555445grtrtwxlkob8twvwka60000000000000000000000000000000000quqoplikoqtl30kqqgirfhjsr0apemn96000omi806kkf80ed00di9fe30hhhgfffda03cfgghii70b503f90370000000004ttuw6lzlvm0nlmi06c00000000000000000000000000000000000000000000000000000000pnvi8wh5ozztnwna4ctwxzytpmieb5000000000000000000000000000000000gtnooonjhiiipl30a500004mqo4gk50kf7la0e00ghge40gggegfd907fe4aag900e80dl7043003000008wl0tnns90nn8ghficeg7lnj9500000000000000000000000000000000000000000000000000000000000000000000000000334409wzzzzzicovzzzzte54kljhijb38c70000000000000000000000000000000zwr0zz709mglwzylbqkjg55uk9e4000000zzzdqa0uupimnc0mrpbkmnnmrpppmceljhd03lodgfkilkhe46ihijkih70a600jmgc50000000000000000000000000000000000000000000000000000000000000000eqvzyukfpkdssvztoqmjdnla5lpjnmb5cg9500000000000000000000000000000kr50zpkpzntokfmooh500000000000000000000000000000000000000000000fkcemmookf9';
  // La misma grabación en 78 barras, para la gestión.
  var WAVE = [4, 4, 12, 4, 4, 38, 5, 4, 27, 40, 4, 35, 34, 19, 16, 37, 40, 23, 21, 4, 25, 21, 20, 11, 26, 33, 40, 31, 30, 20, 4, 4, 4, 14, 28, 15, 24, 23, 23, 15, 13, 27, 34, 4, 4, 26, 36, 9, 23, 20, 20, 12, 16, 27, 18, 4, 4, 4, 38, 34, 14, 38, 35, 40, 25, 22, 16, 17, 4, 4, 31, 30, 20, 4, 31, 12, 4, 19];
  // La Q del diseño: 132 barras en el sentido del reloj desde arriba. Radio exterior
  // en un lienzo de 660 y color de cada una.
  var OUTER = [249, 272, 275, 261, 264, 275, 275, 263, 271, 275, 275, 275, 275, 266, 268, 242, 275, 275, 245, 247, 265, 245, 260, 263, 285, 262, 313, 290, 280, 298, 246, 320, 320, 309, 320, 317, 321, 326, 322, 336, 333, 346, 353, 356, 375, 372, 399, 408, 425, 451, 415, 415, 390, 383, 372, 355, 356, 338, 340, 332, 325, 327, 313, 322, 315, 317, 286, 320, 291, 269, 282, 282, 320, 315, 250, 289, 253, 251, 272, 251, 267, 258, 272, 272, 253, 247, 271, 272, 272, 245, 271, 263, 298, 320, 261, 276, 246, 260, 253, 255, 262, 246, 319, 312, 253, 241, 249, 318, 320, 280, 257, 248, 263, 306, 278, 266, 249, 281, 265, 242, 264, 254, 307, 320, 285, 253, 253, 282, 320, 304, 244, 241];
  var COLOR_OF = '444444444445555555555555555555555000000000000000000000011111111111111111111112222222222222222222222333333333333333333333344444444444';
  var COLORS = ['#E9773A', '#1A9AA6', '#3F7BDB', '#CF3F83', '#6A4BD8', '#12B877'];
  var N = OUTER.length, INNER = 163.4, CAP = 3.4, TAU = Math.PI * 2;

  var audio = document.getElementById('llamada');
  var voz = document.getElementById('voz');
  var canvas = document.getElementById('voz-canvas');
  var ctx = canvas.getContext('2d');
  var turno = document.getElementById('voz-turno');
  var quien = document.getElementById('voz-quien');
  var frase = document.getElementById('voz-frase');
  var viva = turno.querySelectorAll('.voz__viva i');
  var resultado = document.getElementById('voz-resultado');
  var gestion = document.getElementById('gestion');
  var onda = document.getElementById('onda');
  var pos = document.getElementById('onda-pos');
  var playBtns = Array.prototype.slice.call(document.querySelectorAll('[data-play]'));
  var times = Array.prototype.slice.call(document.querySelectorAll('[data-time]'));
  var cues = Array.prototype.slice.call(gestion.querySelectorAll('[data-at]'));
  var REST = 32; // barras oscuras en reposo, como en el diseño

  var ondaBars = WAVE.map(function (h, i) {
    var b = document.createElement('span');
    b.style.setProperty('--h', h + 'px');
    b.style.setProperty('--n', i);
    b.classList.toggle('is-past', i < REST);
    onda.insertBefore(b, pos);
    return b;
  });

  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function fmt(s) {
    s = Math.max(0, Math.floor(s || 0));
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  }
  function loudness(t) {
    if (t < 0) return 0;
    var x = t * ENV_RATE, i = Math.floor(x);
    var a = parseInt(ENV[i] || '0', 36), b = parseInt(ENV[i + 1] || '0', 36);
    return (a + (b - a) * (x - i)) / 35;
  }
  // Sale un poco más allá de su largo y vuelve.
  function outBack(p) { var c = 1.25, q = p - 1; return 1 + (c + 1) * q * q * q + c * q * q; }

  var bars = OUTER.map(function (r, i) {
    var a = (i + 0.5) / N * TAU;
    return { sin: Math.sin(a), cos: Math.cos(a), a: a, r: r - CAP, color: COLORS[COLOR_OF[i]], len: reduceMotion ? 1 : 0, lit: 1 };
  });

  var born = performance.now() + 150;
  var armed = false;     // la llamada empezó y no ha terminado
  var blend = 0;         // 0 = reposo, 1 = la Q sigue la grabación
  var size = 0, dpr = 1, raf = 0, onScreen = true, last = 0;

  function resize() {
    size = voz.clientWidth;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = canvas.height = Math.round(size * dpr);
    draw(performance.now());
  }

  function draw(now) {
    var dt = Math.min(64, now - last || 16);
    last = now;
    var t = audio.currentTime;
    var playing = !audio.paused;
    var head = t / DURATION * N;
    blend += ((armed ? 1 : 0) - blend) * (1 - Math.exp(-dt / 180));

    ctx.setTransform(canvas.width / 660, 0, 0, canvas.width / 660, canvas.width / 2, canvas.height / 2);
    ctx.clearRect(-330, -330, 660, 660);
    ctx.lineWidth = CAP * 2;
    ctx.lineCap = 'round';

    for (var i = 0; i < N; i++) {
      var b = bars[i];
      // Reposo: dos olas lentas que recorren la Q sin salirse de su contorno.
      var rest = reduceMotion ? 1 :
        1 - 0.035 * (1 + Math.sin(now * 0.0012 - b.a * 3)) - 0.025 * (1 + Math.sin(now * 0.0019 + b.a * 5));
      // Llamada: la voz sale del punto que suena y corre por el anillo en ambos sentidos.
      var d = Math.abs(i + 0.5 - head);
      d = Math.min(d, N - d) / (N / 2);
      var call = reduceMotion ? 1 : playing ? 0.4 + 0.6 * loudness(t - d * 0.4) : 0.6;
      var target = rest + (call - rest) * blend;

      var grow = reduceMotion ? 1 : outBack(clamp((now - born - i / N * 900) / 750));
      if (now < born + 1700 && blend < 0.01) b.len = rest * Math.max(0, grow);
      // Sube rápido y baja despacio, como un medidor de volumen.
      else b.len += (target - b.len) * (1 - Math.exp(-dt / (target > b.len ? 45 : 150)));

      var on = !armed || i < head ? 1 : 0;
      b.lit += (on - b.lit) * (reduceMotion ? 1 : 1 - Math.exp(-dt / 140));

      if (b.len <= 0.004) continue;
      var r = INNER + (b.r - INNER) * b.len;
      ctx.globalAlpha = 0.24 + 0.76 * b.lit;
      ctx.strokeStyle = b.color;
      ctx.beginPath();
      ctx.moveTo(b.sin * INNER, -b.cos * INNER);
      ctx.lineTo(b.sin * r, -b.cos * r);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // ─── Burbujas del hero ───
  var TURNS = [
    { at: 4, who: 'Agente', text: 'Hola, ¿hablo con José?' },
    { at: 7, who: 'Cliente', text: 'Sí, él habla.' },
    { at: 9, who: 'Agente', text: 'Mire, usted tiene dos pagos atrasados de 650 pesos.' },
    { at: 15, who: 'Llamada en curso', live: true }
  ];
  var RESULT_AT = 55;
  var turnNow = 'rest', resultNow = 'rest';

  function pop(el, show) {
    el.classList.remove('is-nuevo', 'is-fuera');
    void el.offsetWidth; // reinicia la animación
    el.classList.add(show ? 'is-nuevo' : 'is-fuera');
  }
  function setTurn(key) {
    if (key === turnNow) return;
    turnNow = key;
    if (key === -1) { pop(turno, false); return; }
    var turn = TURNS[key === 'rest' ? 0 : key];
    quien.textContent = turn.who;
    frase.textContent = turn.text || '';
    turno.classList.toggle('es-cliente', turn.who === 'Cliente');
    turno.classList.toggle('es-viva', !!turn.live);
    pop(turno, true);
  }
  function setResult(key) {
    if (key === resultNow) return;
    var was = resultNow;
    resultNow = key;
    if (key === false) pop(resultado, false);
    else if (was === false) pop(resultado, true);
  }

  var lastSecond = -1;
  function sync() {
    var t = audio.currentTime;
    var key = -1;
    TURNS.forEach(function (turn, i) { if (t >= turn.at) key = i; });
    setTurn(key);
    setResult(t >= RESULT_AT);
    cues.forEach(function (c) { c.classList.toggle('is-on', t >= parseFloat(c.dataset.at)); });

    var past = t / DURATION * WAVE.length;
    ondaBars.forEach(function (b, i) {
      b.classList.toggle('is-past', i < past);
      var near = reduceMotion || audio.paused ? 0 : Math.max(0, 1 - Math.abs(i - past) / 5);
      b.style.setProperty('--live', (1 + near * (loudness(t) - 0.35) * 0.9).toFixed(3));
    });
    if (turnNow === 3) {
      for (var i = 0; i < viva.length; i++) {
        viva[i].style.setProperty('--v', (reduceMotion ? 0.5 : 0.18 + 0.82 * loudness(t - Math.abs(i - 2) * 0.07)).toFixed(3));
      }
    }
    var second = Math.floor(t);
    if (second !== lastSecond) {
      lastSecond = second;
      times.forEach(function (el) { el.textContent = fmt(t); });
      pos.value = second;
      pos.setAttribute('aria-valuetext', fmt(t) + ' de ' + fmt(DURATION));
    }
  }

  function frame(now) {
    raf = 0;
    if (armed && !audio.paused) sync();
    if (onScreen) draw(now);
    if ((onScreen && !reduceMotion) || (armed && !audio.paused)) wake();
  }
  function wake() { if (!raf) raf = requestAnimationFrame(frame); }

  // ─── Reproducción ───
  function setPlaying(on) {
    gestion.classList.toggle('is-playing', on);
    playBtns.forEach(function (b) {
      b.setAttribute('aria-pressed', String(on));
      b.setAttribute('aria-label', on ? 'Pausar la llamada' : 'Reproducir la llamada');
    });
  }
  function arm() {
    if (armed) return;
    armed = true;
    voz.classList.add('is-armed');
    gestion.classList.add('is-armed');
    sync();
  }
  function rest() {
    armed = false;
    lastSecond = -1;
    voz.classList.remove('is-armed');
    gestion.classList.remove('is-armed');
    cues.forEach(function (c) { c.classList.remove('is-on'); });
    ondaBars.forEach(function (b, i) { b.classList.toggle('is-past', i < REST); b.style.removeProperty('--live'); });
    times.forEach(function (el) { el.textContent = fmt(DURATION); });
    pos.value = 0;
    setTurn('rest');
    setResult('rest');
    wake();
  }
  function play() {
    var p = audio.play();
    if (p && p.catch) p.catch(function () { setPlaying(false); });
  }
  function toggle() { if (audio.paused) play(); else audio.pause(); }
  function seek(seconds) {
    audio.currentTime = Math.max(0, Math.min(DURATION - 0.5, seconds));
    if (armed) { sync(); wake(); }
  }

  playBtns.forEach(function (b) { b.addEventListener('click', toggle); });
  audio.addEventListener('play', function () { setPlaying(true); });
  // La ficha completa solo se vacía cuando ya hay sonido: con una red lenta nunca queda en blanco.
  audio.addEventListener('playing', function () { arm(); wake(); });
  audio.addEventListener('pause', function () { setPlaying(false); if (armed && !audio.ended) { sync(); wake(); } });
  audio.addEventListener('ended', function () { setPlaying(false); rest(); });

  pos.addEventListener('input', function () {
    var to = Number(pos.value);
    if (armed) { seek(to); return; }
    if (audio.readyState > 0) seek(to);
    else audio.addEventListener('loadedmetadata', function () { seek(to); }, { once: true });
    play();
  });
  // Con la llamada en marcha, tocar el anillo salta a ese momento.
  canvas.addEventListener('click', function (e) {
    if (!armed) return;
    var box = canvas.getBoundingClientRect();
    var x = e.clientX - box.left - box.width / 2, y = e.clientY - box.top - box.height / 2;
    if (Math.hypot(x, y) < box.width * 0.22) return;
    seek(((Math.atan2(x, -y) + TAU) % TAU) / TAU * DURATION);
  });

  document.getElementById('hero-listen').addEventListener('click', function () {
    var r = voz.getBoundingClientRect();
    if (r.top < 0 || r.bottom > window.innerHeight + 40) {
      voz.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
    }
    if (audio.paused) play();
  });

  // La Q se dibuja solo mientras se ve.
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      onScreen = entries[entries.length - 1].isIntersecting;
      if (onScreen) wake();
    }).observe(voz);
  }
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(voz);
  else window.addEventListener('resize', resize);
  resize();
  wake();

  // ─── FAQ: smooth open/close ───
  document.querySelectorAll('.faq details').forEach(function (d) {
    var summary = d.querySelector('summary');
    var body = d.querySelector('.faq__body');
    summary.addEventListener('click', function (e) {
      if (reduceMotion || !body.animate) return;
      e.preventDefault();
      if (d.open) {
        if (d.classList.contains('is-closing')) return;
        d.classList.add('is-closing');
        body.animate([{ height: body.offsetHeight + 'px' }, { height: '0px' }], { duration: 260, easing: 'ease' })
          .onfinish = function () { d.open = false; d.classList.remove('is-closing'); };
      } else {
        d.open = true;
        var target = body.offsetHeight;
        body.animate([{ height: '0px' }, { height: target + 'px' }], { duration: 300, easing: 'ease' });
      }
    });
  });

  // ─── Pilot modal ───
  var modal = document.getElementById('pilot-modal');
  var dialog = modal.querySelector('.modal__dialog');
  var ask = document.getElementById('pilot-ask');
  var done = document.getElementById('pilot-done');
  var lastFocus = null;
  function openModal() {
    // The pilot modal is the funnel step between landing and Lead.
    if (window.fbq) window.fbq('track', 'ViewContent', { content_name: 'demo-modal' });
    if (window.gtag) window.gtag('event', 'demo_form_open');
    lastFocus = document.activeElement;
    startCal();
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    setTimeout(function () {
      var f = done.hidden ? modal.querySelector('input') : document.getElementById('pilot-done-title');
      if (f) f.focus();
    }, 30);
  }
  function closeModal() {
    modal.hidden = true;
    document.body.style.overflow = '';
    if (lastFocus) lastFocus.focus();
  }
  document.querySelectorAll('[data-pilot-open]').forEach(function (el) { el.addEventListener('click', openModal); });
  document.querySelectorAll('[data-pilot-close]').forEach(function (el) { el.addEventListener('click', closeModal); });
  document.addEventListener('keydown', function (e) {
    if (modal.hidden) return;
    if (e.key === 'Escape') closeModal();
    if (e.key === 'Tab') {
      var items = Array.prototype.filter.call(modal.querySelectorAll('button, input, select, iframe'),
        function (el) { return el.offsetParent !== null; });
      var first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  // ─── Pilot form: same Apps Script endpoint and payload keys as v2 ───
  var ENDPOINT = 'https://script.google.com/macros/s/AKfycbwB2WuEvbyzje0xi5JyjminYUPZJmg5mVqf4I8zE0t4QKm8cFtMAwRoLOd-DC1ow4WyHA/exec';
  var form = document.getElementById('pilot-form');
  var submit = document.getElementById('pilot-submit');
  var status = document.getElementById('pilot-status');
  var emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  function setError(input, msg) {
    var field = input.closest('.field');
    field.classList.toggle('is-invalid', !!msg);
    field.querySelector('.field__error').textContent = msg || '';
    input.setAttribute('aria-invalid', msg ? 'true' : 'false');
  }
  form.querySelectorAll('input').forEach(function (i) {
    i.addEventListener('input', function () { setError(i, ''); });
  });

  function validate() {
    var errors = [
      [form.nombre, form.nombre.value.trim() ? '' : 'Escriba su nombre.'],
      [form.apellido, form.apellido.value.trim() ? '' : 'Escriba su apellido.'],
      [form.email, !form.email.value.trim() ? 'Escriba su correo.' : (emailRe.test(form.email.value.trim()) ? '' : 'Revise el correo: falta algo.')],
      [form.empresa, form.empresa.value.trim() ? '' : 'Escriba el nombre de su empresa.']
    ];
    var firstBad = null;
    errors.forEach(function (p) { setError(p[0], p[1]); if (p[1] && !firstBad) firstBad = p[0]; });
    if (firstBad) firstBad.focus();
    return !firstBad;
  }

  // A saved request swaps the form for a confirmation that stays until the
  // visitor closes it; reopening the modal shows it again. A tiny line that
  // auto-closed over an emptied form read as a failure and drew resubmissions.
  function showDone(p) {
    document.getElementById('pilot-done-name').textContent = p.nombre;
    document.getElementById('pilot-done-email').textContent = p.email;
    ask.hidden = true;
    done.hidden = false;
    dialog.setAttribute('aria-labelledby', 'pilot-done-title');
    dialog.scrollTop = 0;
    document.getElementById('pilot-done-title').focus();
    loadCalendar(p);
  }

  // ─── Booking step: Cal.com calendar with the form's answers filled in ───
  // The plain confirmation shows first and stays if Cal.com is blocked, slow or
  // the event is missing; the calendar takes over only once it is ready.
  // The config keys are the identifiers of the event's booking questions.
  var CAL_LINK = 'jissell-espinal/piloto';
  var calBox = document.getElementById('pilot-cal');
  var calNote = document.getElementById('pilot-done-note');
  var calNoteText = calNote.textContent;
  var calStarted = false;
  var calTimer = 0;

  // Cal.com only accepts international numbers; a bad one would block the booking.
  function e164(raw) {
    var digits = raw.replace(/\D/g, '');
    if (raw.trim().charAt(0) === '+') return digits.length >= 8 && digits.length <= 15 ? '+' + digits : '';
    if (digits.length === 10) return '+1' + digits;
    return digits.length === 11 && digits.charAt(0) === '1' ? '+' + digits : '';
  }
  // Says the calendar is on its way, so nobody closes the window too early.
  // Cal.com doesn't always report a failure, hence the time limit; a calendar
  // that arrives later still opens.
  function setLoading(on) {
    clearTimeout(calTimer);
    calNote.textContent = on ? 'Cargando el calendario para elegir la hora de su reunión…' : calNoteText;
    if (on) calTimer = setTimeout(setLoading, 20000, false);
  }
  function setBooking(on) {
    setLoading(false);
    dialog.classList.toggle('is-booking', on);
    document.getElementById('pilot-done-title').textContent = on ? 'Elija la hora de su reunión' : 'Solicitud enviada';
    document.getElementById('pilot-done-next').textContent = on ? '. Si ahora no puede elegir, le escribiremos a' : ' y le escribiremos a';
    document.getElementById('pilot-done-end').textContent = on ? '.' : ' para coordinar su piloto.';
  }
  // Cal.com's official loader: queues calls until embed.js arrives. It runs when
  // the form opens, without any visitor data, so the calendar is quick later.
  function startCal() {
    if (calStarted) return;
    calStarted = true;
    var cal = window.Cal = function () { cal.q.push(arguments); };
    cal.q = [];
    cal.ns = {};
    cal.loaded = true;
    var s = document.createElement('script');
    s.src = 'https://app.cal.com/embed/embed.js';
    document.head.appendChild(s);
    s.onerror = function () { setLoading(false); };
    window.Cal('init', { origin: 'https://app.cal.com' });
    window.Cal('preload', { calLink: CAL_LINK });
    window.Cal('on', { action: 'linkReady', callback: function () { if (!done.hidden && calBox.firstChild) setBooking(true); } });
    window.Cal('on', { action: 'linkFailed', callback: function () { calBox.textContent = ''; setBooking(false); } });
    window.Cal('on', { action: 'bookingSuccessfulV2', callback: function () {
      document.getElementById('pilot-done-title').textContent = 'Reunión agendada';
    } });
  }
  function label(select) { return select.options[select.selectedIndex].text; }
  function loadCalendar(p) {
    var config = {
      layout: 'month_view',
      theme: 'light',
      name: p.nombre + ' ' + p.apellido,
      email: p.email,
      empresa: p.empresa,
      tipo_empresa: label(form.tipo_empresa),
      cuentas_en_cartera: label(form.cuentas_en_cartera)
    };
    var phone = e164(p.telefono);
    if (phone) config.attendeePhoneNumber = phone;
    startCal();
    calBox.textContent = '';
    setLoading(true);
    window.Cal('inline', { elementOrSelector: calBox, calLink: CAL_LINK, config: config });
    window.Cal('ui', { theme: 'light', cssVarsPerTheme: { light: { 'cal-brand': '#252525' } } });
  }
  document.getElementById('pilot-again').addEventListener('click', function () {
    form.reset();
    calBox.textContent = '';
    setBooking(false);
    submit.disabled = false;
    submit.textContent = 'Enviar solicitud';
    done.hidden = true;
    ask.hidden = false;
    dialog.setAttribute('aria-labelledby', 'pilot-title');
    form.nombre.focus();
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!validate()) return;
    submit.disabled = true;
    submit.textContent = 'Enviando…';
    status.textContent = '';
    var payload = {
      nombre: form.nombre.value.trim(),
      apellido: form.apellido.value.trim(),
      email: form.email.value.trim(),
      telefono: form.telefono.value.trim(),
      empresa: form.empresa.value.trim(),
      tipo_empresa: form.tipo_empresa.value,
      cuentas_en_cartera: form.cuentas_en_cartera.value
    };
    var attribution = readAttribution();
    AD_PARAMS.forEach(function (k) { payload[k] = attribution[k] || ''; });
    // Apps Script saves the row, then 302s to a host that sends no CORS headers,
    // so a cors-mode fetch rejects after a successful save. no-cors resolves with
    // an opaque response; keep it a simple request (no Content-Type header).
    fetch(ENDPOINT, { method: 'POST', mode: 'no-cors', body: JSON.stringify(payload) })
      .then(function () {
        // Never pass form fields here: prospect PII must not reach Meta or Google.
        if (window.fbq) window.fbq('track', 'Lead', { content_name: 'demo-request' });
        if (window.gtag) window.gtag('event', 'generate_lead', { form_name: 'demo-request' });
        showDone(payload);
      })
      .catch(function () {
        submit.disabled = false;
        submit.textContent = 'Enviar solicitud';
        status.textContent = 'No se pudo enviar. Intente de nuevo en un momento.';
      });
  });
})();
