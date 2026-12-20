(function () {
  var S = window.SITE, doc = document.documentElement;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var store = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };
  var once = function (k) {
    try { if (sessionStorage.getItem(k)) return false; sessionStorage.setItem(k, '1'); } catch (e) {}
    return true;
  };
  var lang = S.i18n[doc.lang] ? doc.lang : 'en';
  var T = function (k) { return (S.i18n[lang] && S.i18n[lang][k]) || S.i18n.en[k] || ''; };
  var App = window.App = { S: S, T: T, lang: function () { return lang; }, heat: { total: null, days: null } };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };

  /* ---------- sound (off by default, synthesized — no files) ---------- */
  var soundOn = store.get('sound') === 'on', actx = null;
  function blip(notes) {
    if (!soundOn) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      notes.forEach(function (f, i) {
        var o = actx.createOscillator(), g = actx.createGain(), at = actx.currentTime + i * 0.09;
        o.type = doc.dataset.skin === 'atlas' ? 'sine' : 'square'; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, at);
        g.gain.exponentialRampToValueAtTime(doc.dataset.skin === 'atlas' ? 0.035 : 0.06, at + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, at + 0.12);
        o.connect(g).connect(actx.destination); o.start(at); o.stop(at + 0.14);
      });
    } catch (e) {}
  }
  var soundBtn = $('#sound');
  function syncSound() { soundBtn.setAttribute('aria-pressed', soundOn); soundBtn.classList.toggle('is-on', soundOn); }
  soundBtn.addEventListener('click', function () {
    soundOn = !soundOn; store.set('sound', soundOn ? 'on' : 'off'); syncSound(); blip([660, 990]);
  });
  syncSound();

  /* ---------- theme ---------- */
  function setTheme(t, save) {
    doc.dataset.theme = t;
    if (save) store.set('theme', t);
    if (window.Sky) Sky.setNight(t === 'night');
    if (window.Meadow) Meadow.redraw();
    var m = $('meta[name="theme-color"]'); if (m) m.content = t === 'night' ? '#0e1940' : '#3d6fe0';
  }
  $('#theme').addEventListener('click', function () {
    setTheme(doc.dataset.theme === 'night' ? 'day' : 'night', true); blip([440, 330]);
  });
  setTheme(doc.dataset.theme || 'day', false);

  /* ---------- toasts ---------- */
  function toast(title, text, icon) {
    if (doc.dataset.skin === 'ink') return;   /* INK stays quiet: no pop-ups */
    if (doc.dataset.skin === 'atlas' && window.Atlas && Atlas.toast) return Atlas.toast(title, text, icon);
    var el = document.createElement('div');
    el.className = 'toast notch';
    el.innerHTML = '<span class="toast-icon">' + PixelIcon(icon || 'trophy') + '</span>' +
      '<span><strong class="px">' + esc(title) + '</strong><span>' + esc(text) + '</span></span>';
    $('#toasts').appendChild(el);
    blip([784, 1047, 1319]);
    setTimeout(function () { el.classList.add('out'); }, 4200);
    setTimeout(function () { el.remove(); }, 4800);
  }

  /* ---------- rendering ---------- */
  function renderProjects() {
    var arrow = '<svg class="arr" viewBox="0 0 8 8" aria-hidden="true"><path d="M2 1h5v5H6V3H5v1H4v1H3v1H2V5h1V4h1V3h1V2H2z"/></svg>';
    $('#projects').innerHTML = S.projects.map(function (p, i) {
      var links = p.links || [];
      var primary = links.filter(function (l) { return l.label === 'App Store'; })[0] || links[0];
      var label = function (l) { return /^[\w.-]+\.[a-z]{2,}$/i.test(l.label) ? T('work.site') : l.label; };
      var ordered = primary ? [primary].concat(links.filter(function (l) { return l !== primary; })) : [];
      var btns = ordered.map(function (l, k) {
        return '<a class="pbtn notch' + (k === 0 ? ' main' : '') + '" href="' + esc(l.url) + '" target="_blank" rel="noopener">' +
          '<span>' + esc(label(l)) + '</span>' + arrow + '</a>';
      }).join('');
      var icon = p.image ? '<img class="app-icon" src="' + esc(p.image) + '" alt="" width="96" height="96" loading="lazy">' : '<span class="tile notch">' + PixelIcon(p.icon) + '</span>';
      var kind = p.kind ? (p.kind[lang] || p.kind.en) : '';
      var site = links.filter(function (l) { return /^[\w.-]+\.[a-z]{2,}$/i.test(l.label); })[0] || primary;
      var cover = site ? '<a class="card-link" href="' + esc(site.url) + '" target="_blank" rel="noopener" aria-label="' + esc(p.name + ' — ' + label(site)) + '"></a>' : '';
      return '<article class="project notch reveal' + (p.featured ? ' featured' : '') + (p.wide ? ' wide' : '') + '" style="--i:' + i + ';--acc:' + esc(p.accent || '#7fa6ff') + '">' +
        cover + '<div class="stage"><span class="glow"></span>' + icon + (kind ? '<span class="kind px">' + esc(kind) + '</span>' : '') + '</div>' +
        '<div class="pbody">' +
          (p.badge ? '<span class="win notch">' + PixelIcon('trophy') + '<span>' + esc(T('work.winner')) + '</span></span>' : '') +
        (p.oss ? '<span class="win oss notch">' + PixelIcon('heart') + '<span>' + esc(T('work.oss')) + '</span></span>' : '') +
          '<h3>' + esc(p.name) + '</h3>' +
          '<p>' + esc(p.desc[lang] || p.desc.en) + '</p>' +
          '<div class="pactions">' + btns + '</div>' +
        '</div></article>';
    }).join('');
  }

  function renderCollab() {
    var C = S.collab; if (!C) return;
    var L = function (o) { return typeof o === 'string' ? o : (o[lang] || o.en); };
    var arrow = '<svg class="arr" viewBox="0 0 8 8" aria-hidden="true"><path d="M2 1h5v5H6V3H5v1H4v1H3v1H2V5h1V4h1V3h1V2H2z"/></svg>';
    $('#collab').innerHTML =
      '<header class="collab-head reveal" data-dim>' +
        '<img class="crest" src="' + esc(C.logo) + '" alt="" width="64" height="64" loading="lazy">' +
        '<div class="collab-title"><p class="kicker px">' + esc(T('collab.kicker')) + '</p><h3>' + esc(C.name) + '</h3></div>' +
        '<p class="collab-text">' + esc(T('collab.text')) + '</p>' +
        '<a class="pbtn notch" href="' + esc(C.url) + '" target="_blank" rel="noopener"><span>' + esc(T('collab.all')) + '</span>' + arrow + '</a>' +
      '</header>' +
      '<div class="tools">' + C.items.map(function (t, i) {
        return '<article class="tool panel notch reveal" style="--i:' + (i % 3) + '">' +
          '<div class="tool-top"><span class="tool-icon notch">' + PixelIcon(t.icon) + '</span><span class="tool-kind px">' + esc(L(t.kind)) + '</span></div>' +
          '<h4>' + esc(L(t.name)) + '</h4><p>' + esc(L(t.desc)) + '</p>' +
          '<div class="pactions">' + t.links.map(function (l, k) {
            return '<a class="pbtn notch' + (k === 0 ? ' main' : '') + '" href="' + esc(l.url) + '" target="_blank" rel="noopener"><span>' + esc(L(l.label)) + '</span>' + arrow + '</a>';
          }).join('') + '</div></article>';
      }).join('') + '</div>';
  }

  function renderJourney() {
    $('#quests').innerHTML = S.journey.map(function (q) {
      var cls = 'quest reveal' + (q.gold ? ' gold' : '') + (q.next ? ' next' : '');
      return '<li class="' + cls + '">' +
        '<span class="node notch">' + PixelIcon(q.next ? 'lock' : q.icon) + '</span>' +
        '<div class="quest-card panel notch">' +
        '<p class="when px">' + esc(q.when[lang] || q.when.en) + '</p>' +
        '<h3>' + esc(q.title[lang] || q.title.en) + '</h3>' +
        '<p>' + esc(q.text[lang] || q.text.en) + '</p>' +
        (q.image ? '<img class="quest-img" src="' + esc(q.image) + '" alt="" width="160" height="160" loading="lazy">' : '') +
        (q.link ? '<a class="link-arrow" href="' + esc(q.link.url) + '" target="_blank" rel="noopener">' + esc(q.link.label) + ' ↗</a>' : '') +
        '</div></li>';
    }).join('');
  }

  function renderCV() {
    var cv = S.cv, L = function (o) { return typeof o === 'string' ? o : (o[lang] || o.en); };
    var rows = function (list) {
      return '<ul class="cv-rows">' + list.map(function (r) {
        return '<li><span><strong>' + esc(L(r.title)) + '</strong> · ' + esc(r.place) + '</span>' + (r.years ? '<span class="years">' + esc(r.years) + '</span>' : '') + '</li>';
      }).join('') + '</ul>';
    };
    var k = 0;
    var card = function (key, body, wide) {
      return '<section class="cv-card panel notch' + (wide ? ' wide' : '') + '" style="--k:' + (k++) + '"><h3 class="px">' + esc(T(key)) + '</h3>' + body + '</section>';
    };
    $('#cv').innerHTML =
      card('cv.experience', rows(cv.experience), true) +
      card('cv.activities', '<ul class="cv-rows stacked">' + cv.activities.map(function (r) {
        return '<li><strong>' + esc(L(r.name)) + '</strong><span>' + esc(L(r.role)) + '</span></li>';
      }).join('') + '</ul>') +
      card('cv.languages', '<ul class="cv-rows">' + cv.languages.map(function (l) {
        return '<li><strong>' + esc(L(l.name)) + '</strong><span class="years">' + esc(L(l.level)) + '</span></li>';
      }).join('') + '</ul>') +
      card('cv.certificates', '<ul class="cv-list">' + cv.certificates.map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('') + '</ul>', true);
  }

  function renderStatic() {
    var soc = { 'X / Twitter': ['x', 'X'], 'LinkedIn': ['linkedin', 'LinkedIn'], 'Instagram': ['instagram', 'Instagram'], 'YouTube': ['youtube', 'YouTube'] };
    $('#about-socials').innerHTML = S.socials.filter(function (s) { return soc[s.label]; }).map(function (s) {
      return '<li><a class="sbtn notch" href="' + esc(s.url) + '" target="_blank" rel="noopener">' + PixelIcon(soc[s.label][0]) + '<span>' + esc(soc[s.label][1]) + '</span></a></li>';
    }).join('');
    $('#socials').innerHTML = S.socials.map(function (s) {
      return '<li><a class="link-arrow" href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.label) + ' ↗</a></li>';
    }).join('');
    $('#gh-link').href = 'https://github.com/' + S.github;
    if (S.photo) $('#avatar').innerHTML = '<img src="' + esc(S.photo) + '" alt="' + esc(S.name) + '" width="240" height="240" loading="lazy">';
    if (!S.email) $('#email-btn').hidden = true;
  }

  function applyLang(l) {
    lang = S.i18n[l] ? l : 'en';
    doc.lang = lang;
    $$('[data-i18n]').forEach(function (el) { el.innerHTML = T(el.dataset.i18n); });
    $$('[data-i18n-label]').forEach(function (el) { el.setAttribute('aria-label', T(el.dataset.i18nLabel)); });
    $$('.lang button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.lang === lang); });
    document.title = T('meta.title');
    renderProjects(); renderCollab(); renderWrapped(); renderJourney(); renderCV(); updateHeatTotal();
    syncChest();
    paintIcons(); observeReveals();
    if (window.Atlas) Atlas.render();
    if (window.Ink && Ink.render) Ink.render();
  }
  $$('.lang button').forEach(function (b) {
    b.addEventListener('click', function () {
      var pk = b.closest('.picker');
      if (!pk || matchMedia('(prefers-reduced-motion: reduce)').matches) return App.setLang(b.dataset.lang);
      pk.classList.add('switching');
      setTimeout(function () { App.setLang(b.dataset.lang); pk.classList.remove('switching'); }, 180);
    });
  });

  /* ---------- reveal on scroll ---------- */
  var revealIO = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); revealIO.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -8% 0px' });
  function observeReveals() { $$('.reveal:not(.in)').forEach(function (el) { revealIO.observe(el); }); }

  /* ---------- GitHub heatmap ---------- */
  var heatTotal = null;
  function updateHeatTotal() {
    App.heat.total = heatTotal; if (window.Atlas) Atlas.onHeat(); if (window.Ink && Ink.onHeat) Ink.onHeat();
    if (heatTotal === null) return;
    $('#heat-total').textContent = heatTotal < 0 ? T('code.error') : T('code.total').replace('{n}', heatTotal.toLocaleString(lang));
  }
  function renderHeat(days) {
    App.heat.days = days; if (window.Atlas) Atlas.onHeat(); if (window.Ink && Ink.onHeat) Ink.onHeat();
    var first = new Date(days[0].date + 'T00:00:00').getDay(), html = '';
    for (var i = 0; i < first; i++) html += '<i class="pad"></i>';
    days.forEach(function (d, k) {
      var col = Math.floor((k + first) / 7);
      html += '<i class="l' + d.level + '" style="--c:' + col + '" title="' + d.count + ' · ' + d.date + '"></i>';
    });
    var heat = $('#heat'); heat.innerHTML = html;
    new IntersectionObserver(function (es, o) {
      if (es[0].isIntersecting) { heat.classList.add('placed'); o.disconnect(); }
    }, { threshold: 0.3 }).observe(heat);
    var sc = $('.heat-scroll'); sc.scrollLeft = sc.scrollWidth;
  }
  /* data/contributions.json is refreshed every day by a GitHub Action (.github/workflows/contributions.yml).
     It renders instantly; the live API then replaces it if it answers. */
  var heatShown = false;
  fetch('data/contributions.json', { cache: 'no-cache' })
    .then(function (r) { if (!r.ok) throw r; return r.json(); })
    .then(function (j) { if (heatShown) return; heatShown = true; heatTotal = j.total; renderHeat(j.contributions); updateHeatTotal(); })
    .catch(function () {});
  fetch('https://github-contributions-api.jogruber.de/v4/' + encodeURIComponent(S.github) + '?y=last')
    .then(function (r) { if (!r.ok) throw r; return r.json(); })
    .then(function (j) {
      heatTotal = (j.total && (j.total.lastYear != null ? j.total.lastYear : 0)) || 0;
      heatShown = true; renderHeat(j.contributions); updateHeatTotal();
    })
    .catch(function () {
      if (heatShown) return;
      heatTotal = -1; updateHeatTotal();
      var fake = [], d = new Date(); d.setDate(d.getDate() - 364);
      for (var i = 0; i < 365; i++) { fake.push({ date: d.toISOString().slice(0, 10), count: 0, level: 0 }); d.setDate(d.getDate() + 1); }
      renderHeat(fake);
    });

  /* ---------- hotbar ---------- */
  var slots = $$('.hotbar a'), sections = $$('[data-section]');
  var navIO = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (!e.isIntersecting) return;
      var n = +e.target.dataset.section;
      slots.forEach(function (s, i) { s.classList.toggle('active', i === n); if (i === n) s.setAttribute('aria-current', 'true'); else s.removeAttribute('aria-current'); });
      if (n === 5 && once('explorer')) setTimeout(function () { toast(T('toast.title'), T('toast.explorer'), 'globe'); }, 600);
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  sections.forEach(function (s) { navIO.observe(s); });
  slots.forEach(function (s) { s.addEventListener('click', function () { blip([600]); }); });
  addEventListener('keydown', function (e) {
    if (doc.dataset.skin !== 'pixel' || doc.dataset.picker || e.metaKey || e.ctrlKey || e.altKey || /input|textarea|select/i.test(e.target.tagName)) return;
    var n = parseInt(e.key, 10);
    if (n >= 1 && n <= slots.length) { e.preventDefault(); slots[n - 1].click(); }
  });

  /* ---------- email ---------- */
  $('#email-btn').addEventListener('click', function () {
    if (!S.email) return;
    var go = function () { location.href = 'mailto:' + S.email; };
    if (navigator.clipboard) navigator.clipboard.writeText(S.email).then(function () { toast(T('contact.copied'), S.email, 'mail'); }, function () {});
    setTimeout(go, 300);
  });

  /* ---------- the CV chest ---------- */
  var chest = $('#chest'), drawer = $('#cv-drawer'), chestOpen = false;
  function syncChest() {
    if (!chest) return;
    $('.chest-title', chest).textContent = T(chestOpen ? 'cv.close' : 'cv.open');
    chest.setAttribute('aria-expanded', chestOpen);
  }
  /* ---------- 2026 Wrapped: a tappable story ---------- */
  var W = { i: 0, timer: 0, t0: 0, left: 0, paused: false, seen: false, n: 6, DUR: 4200 };
  function wDate(kind, n) {
    var d = kind === 'm' ? new Date(2026, n, 1) : new Date(2026, 10, 1 + ((n - new Date(2026, 10, 1).getDay()) + 7) % 7);
    return d.toLocaleDateString(lang, kind === 'm' ? { month: 'long' } : { weekday: 'long' });
  }
  function renderWrapped() {
    var box = $('#wrapped'), w = S.wrapped; if (!box) return;
    if (!w) { box.hidden = true; return; }
    var y = w.year, fmt = function (n) { return Number(n).toLocaleString(lang); };
    var cap = function (s) { return s.charAt(0).toUpperCase() + s.slice(1); };
    var month = cap(wDate('m', w.bestMonth)), day = cap(wDate('d', w.bestDay));
    var blocks = ''; for (var b = 0; b < 21; b++) blocks += '<i style="--b:' + b + '"></i>';
    var bar = w.languages.map(function (l) { return '<i style="flex:' + l[1] + ';background:' + l[2] + '"></i>'; }).join('');
    var legend = w.languages.map(function (l) { return '<li><i style="background:' + l[2] + '"></i>' + esc(l[0]) + ' <b>' + l[1] + '%</b></li>'; }).join('');
    var spark = ''; for (var k = 0; k < 14; k++) spark += '<i style="--k:' + k + '"></i>';
    var slides = [
      ['lime', '<p class="w-k">' + esc(T('w.shipped')) + '</p><b class="w-huge">' + fmt(w.commits) + '</b><p class="w-big">' + esc(T('w.commits')) + '.</p>' +
        '<p class="w-pill">' + esc(w.rank) + ' <span>' + esc(T('w.ofdevs')) + '</span></p>'],
      ['pink', '<p class="w-k">' + esc(T('w.streak')) + '</p><b class="w-huge" data-wcount="' + w.streak + '">' + w.streak + '</b><p class="w-big">' + esc(T('w.inarow')) + '</p><div class="w-blocks">' + blocks + '</div>'],
      ['lilac', '<p class="w-k">' + esc(T('w.peak')) + '</p><div class="w-peaks"><div><b>' + esc(month) + '</b><span>' + esc(T('w.bestmonth')) + '</span></div><div><b>' + esc(day) + '</b><span>' + esc(T('w.bestday')) + '</span></div></div>'],
      ['ink', '<p class="w-k">' + esc(T('w.langs')) + '</p><b class="w-lang">' + esc(w.languages[0][0]) + '</b><div class="w-bar">' + bar + '</div><ul class="w-legend">' + legend + '</ul>'],
      ['blue', '<p class="w-k">' + esc(T('w.stars')) + ' · ' + w.stars + ' ✦</p><p class="w-k w-k2">' + esc(T('w.power')) + '</p><b class="w-power">' + esc(w.power) + '</b><div class="w-spark" aria-hidden="true">' + spark + '</div>'],
      ['orange', '<p class="w-k">' + esc(T('w.recap')) + ' · ' + y + '</p><dl class="w-grid">' +
        '<div><dt>' + esc(T('w.commits')) + '</dt><dd>' + fmt(w.commits) + '</dd></div>' +
        '<div><dt>' + esc(T('w.streak')) + '</dt><dd>' + w.streak + '</dd></div>' +
        '<div><dt>' + esc(T('w.bestmonth')) + '</dt><dd>' + esc(month) + '</dd></div>' +
        '<div><dt>' + esc(T('w.bestday')) + '</dt><dd>' + esc(day) + '</dd></div>' +
        '<div><dt>' + esc(T('w.langs')) + '</dt><dd>' + esc(w.languages[0][0]) + '</dd></div>' +
        '<div><dt>' + esc(T('w.power')) + '</dt><dd>' + esc(w.power) + '</dd></div></dl>' +
        '<div class="w-end"><button type="button" class="w-replay notch">↺ ' + esc(T('w.replay')) + '</button>' +
        '<a href="' + esc(w.source.url) + '" target="_blank" rel="noopener">' + esc(T('w.data')) + ': ' + esc(w.source.label) + ' ↗</a></div>']
    ];
    W.n = slides.length;
    box.innerHTML =
      '<header class="w-head" data-dim><div><p class="kicker px">' + esc(T('w.my').replace('{y}', y)) + '</p><h2>' + esc(T('w.title').replace('{y}', y)) + '</h2><p class="muted">' + esc(T('w.sub')) + '</p></div></header>' +
      '<div class="w-story notch" tabindex="0" role="region" aria-roledescription="carousel" aria-label="' + esc(T('w.title').replace('{y}', y)) + '">' +
        '<div class="w-prog">' + slides.map(function () { return '<i><b></b></i>'; }).join('') + '</div>' +
        '<div class="w-top"><span class="w-av notch"><img src="' + esc(S.photo) + '" alt="" width="40" height="40"></span><span>@' + esc(S.github) + '</span><span class="w-yr">' + y + '</span></div>' +
        slides.map(function (sl, i) { return '<section class="w-slide w-' + sl[0] + '" aria-hidden="' + (i !== W.i) + '" data-w="' + i + '"><div class="w-in">' + sl[1] + '</div></section>'; }).join('') +
        '<button type="button" class="w-tap w-prev" aria-label="' + esc(T('w.prev')) + '"></button><button type="button" class="w-tap w-next" aria-label="' + esc(T('w.next')) + '"></button>' +
      '</div>';
    wireWrapped(box);
    wShow(W.i, true);
  }
  function wShow(i, quiet) {
    var box = $('#wrapped'); if (!box || !S.wrapped) return;
    W.i = (i + W.n) % W.n;
    $$('.w-slide', box).forEach(function (s, k) { var on = k === W.i; s.classList.toggle('on', on); s.classList.toggle('past', k < W.i); s.setAttribute('aria-hidden', !on); });
    $$('.w-prog i', box).forEach(function (p, k) { p.classList.toggle('done', k < W.i); p.classList.toggle('now', k === W.i); });
    var bar = $('.w-prog i.now b', box); if (bar) { bar.style.animation = 'none'; void bar.offsetWidth; bar.style.animation = ''; }
    if (!quiet) blip([520 + W.i * 70]);
    var slide = $('.w-slide.on', box);
    if (W.i === 4 && !quiet) {
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) slide.classList.add('pop');
      if (once('sage')) setTimeout(function () { toast(T('toast.title'), T('w.unlocked').replace('{p}', S.wrapped.power), 'star'); }, 500);
    }
    wTimer(W.DUR);
  }
  function wTimer(ms) {
    clearTimeout(W.timer);
    var box = $('#wrapped'); if (!box) return;
    var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    box.classList.toggle('w-static', reduce);
    if (reduce || W.paused || !W.seen || W.i === W.n - 1) { box.classList.add('w-hold'); return; }
    box.classList.remove('w-hold');
    W.t0 = performance.now(); W.left = ms;
    W.timer = setTimeout(function () { wShow(W.i + 1); }, ms);
  }
  function wPause(on) {
    var box = $('#wrapped'); if (!box) return;
    if (on && !W.paused) { W.paused = true; clearTimeout(W.timer); W.left = Math.max(300, W.left - (performance.now() - W.t0)); box.classList.add('w-hold'); }
    else if (!on && W.paused) { W.paused = false; wTimer(W.left || W.DUR); }
  }
  function wireWrapped(box) {
    var st = $('.w-story', box), downAt = 0, sx = 0;
    $('.w-next', box).addEventListener('click', function () { if (performance.now() - downAt < 300) wShow(W.i + 1); });
    $('.w-prev', box).addEventListener('click', function () { if (performance.now() - downAt < 300) wShow(W.i - 1); });
    st.addEventListener('pointerdown', function (e) { downAt = performance.now(); sx = e.clientX; wPause(true); });
    st.addEventListener('pointerup', function (e) {
      var dx = e.clientX - sx; wPause(false);
      if (Math.abs(dx) > 40) { downAt = 0; wShow(W.i + (dx < 0 ? 1 : -1)); }
    });
    st.addEventListener('pointercancel', function () { wPause(false); });
    st.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { e.preventDefault(); wShow(W.i + 1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); wShow(W.i - 1); }
    });
    var rp = $('.w-replay', box); if (rp) rp.addEventListener('click', function (e) { e.stopPropagation(); wShow(0); });
    var lk = $('.w-end a', box); if (lk) lk.addEventListener('click', function (e) { e.stopPropagation(); });
    if (W.io) W.io.disconnect();
    W.io = new IntersectionObserver(function (es) {
      var vis = es[0].isIntersecting;
      if (vis && !W.seen) { W.seen = true; W.paused = false; wTimer(W.DUR); }
      else if (!W.seen) return;
      else if (vis) wPause(false); else wPause(true);
    }, { threshold: 0.3 });
    W.io.observe(st);
  }
  function burst() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var loot = $('#loot'), colors = ['#f7c948', '#ffffff', '#7fd8ff', '#5fbf45', '#ffe27a', '#ef5a5a'];
    for (var i = 0; i < 22; i++) {
      var p = document.createElement('i');
      var ang = (-90 + (Math.random() * 150 - 75)) * Math.PI / 180, dist = 50 + Math.random() * 90;
      p.style.setProperty('--dx', Math.round(Math.cos(ang) * dist) + 'px');
      p.style.setProperty('--dy', Math.round(Math.sin(ang) * dist) + 'px');
      p.style.setProperty('--s', (4 + Math.floor(Math.random() * 3) * 2) + 'px');
      p.style.background = colors[i % colors.length];
      p.style.animationDelay = Math.round(Math.random() * 120) + 'ms';
      loot.appendChild(p);
      setTimeout(function (el) { el.remove(); }.bind(null, p), 1200);
    }
  }
  function toggleChest(force) {
    chestOpen = typeof force === 'boolean' ? force : !chestOpen;
    chest.classList.toggle('open', chestOpen);
    drawer.classList.toggle('open', chestOpen);
    drawer.inert = !chestOpen;
    syncChest();
    if (chestOpen) {
      burst(); blip([392, 523, 659, 784]);
      if (once('loot')) setTimeout(function () { toast(T('toast.title'), T('toast.loot'), 'star'); }, 500);
      setTimeout(function () {
        var r = chest.getBoundingClientRect();
        if (r.top > innerHeight * 0.45) scrollBy({ top: r.top - 120, behavior: 'smooth' });
      }, 250);
    } else { blip([523, 392]); }
  }
  chest.addEventListener('click', function () { toggleChest(); });
  addEventListener('keydown', function (e) {
    if (doc.dataset.skin !== 'pixel' || doc.dataset.picker || e.metaKey || e.ctrlKey || e.altKey || /input|textarea|select/i.test(e.target.tagName)) return;
    if (e.key === 'e' || e.key === 'E') {
      var r = $('#journey').getBoundingClientRect();
      if (r.top < innerHeight && r.bottom > 0) { e.preventDefault(); toggleChest(); }
    }
  });
  if (location.hash === '#cv') toggleChest(true);

  /* ---------- styles: PIXEL / ATLAS ---------- */
  var reduceMQ = matchMedia('(prefers-reduced-motion: reduce)');
  function syncSkinButtons() {
    $$('[data-skin-set]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.skinSet === doc.dataset.skin); });
  }
  function applySkin(k) {
    doc.dataset.skin = k;
    $('#atlas').hidden = k !== 'atlas';
    $('#ink').hidden = k !== 'ink';
    var m = $('meta[name="theme-color"]');
    if (m) m.content = k === 'atlas' ? '#0a0e13' : (doc.dataset.theme === 'night' ? '#0e1940' : '#3d6fe0');
    if (k !== 'atlas' && window.Atlas) Atlas.hide();
    if (k !== 'ink' && window.Ink && Ink.hide) Ink.hide();
    if (k === 'pixel') {
      if (window.Sky && Sky.resume) Sky.resume();
      if (window.Meadow && Meadow.resume) Meadow.resume();
    } else {
      if (window.Sky && Sky.pause) Sky.pause();
      if (window.Meadow && Meadow.pause) Meadow.pause();
      if (k === 'atlas' && window.Atlas) Atlas.show();
      if (k === 'ink' && window.Ink && Ink.show) Ink.show();
    }
    syncSkinButtons();
  }
  function rememberSkin(k) {
    store.set('skin', k);
    if (/[?&]skin=/.test(location.search)) {
      var q = location.search.replace(/([?&]skin=)(pixel|atlas|ink)/, '$1' + k);
      history.replaceState(null, '', location.pathname + q + location.hash);
    }
  }
  /* Into ATLAS. The full boot plays once ever; after that it's a 300ms flash.
     Any click or key skips it (no artificial waiting). */
  function bootThen(done) {
    var box = $('#boot'), first = once('boot'), lines = first ? [
      'ATLAS · secure session',
      '> resolving subject … MARKOCKI, ADAM',
      '> sources: github · app store · terracracovianum.org',
      '> building link graph … ' + (S.projects.length + (S.collab ? S.collab.items.length : 0) + 6) + ' nodes',
      '> ACCESS GRANTED'
    ] : ['> ACCESS GRANTED'];
    var step = first ? 150 : 0, end = (first ? 110 : 40) + lines.length * step + (first ? 180 : 220), timers = [], finished = false;
    box.innerHTML = ''; box.classList.add('on');
    lines.forEach(function (t, i) {
      timers.push(setTimeout(function () {
        var p = document.createElement('p'); p.textContent = t;
        if (i === lines.length - 1) p.className = 'ok';
        box.appendChild(p); if (first) blip([880 + i * 60]);
      }, (first ? 110 : 40) + i * step));
    });
    var finish = function () {
      if (finished) return; finished = true;
      timers.forEach(clearTimeout);
      removeEventListener('pointerdown', finish, true); removeEventListener('keydown', finish, true);
      done();
      /* let the heavy console render land first, then fade the overlay */
      requestAnimationFrame(function () { requestAnimationFrame(function () {
        box.classList.add('out');
        setTimeout(function () { box.classList.remove('on', 'out'); box.innerHTML = ''; }, 260);
      }); });
    };
    addEventListener('pointerdown', finish, true); addEventListener('keydown', finish, true);
    timers.push(setTimeout(finish, end));
  }
  /* Into INK: a sheet of paper with a torn edge slides up, the page changes under it, it slides away. */
  function paperThen(done) {
    var sh = document.createElement('div'); sh.className = 'k-sheet'; document.body.appendChild(sh);
    sh.getBoundingClientRect();
    sh.classList.add('in');
    setTimeout(function () {
      done();
      requestAnimationFrame(function () { requestAnimationFrame(function () {
        sh.classList.remove('in'); sh.classList.add('out');
        setTimeout(function () { sh.remove(); }, 600);
      }); });
    }, 430);
  }
  /* Back to PIXEL: random pixel cover/uncover — paints only the new cells each frame. */
  function dissolveThen(done) {
    var cv = $('#dissolve'), ctx = cv.getContext('2d'), C = 28;
    var w = Math.ceil(innerWidth / C), h = Math.ceil(innerHeight / C), cells = [];
    cv.width = w; cv.height = h; cv.classList.add('on');
    for (var i = 0; i < w * h; i++) cells.push(i);
    for (var j = cells.length - 1; j > 0; j--) { var r = Math.floor(Math.random() * (j + 1)), t = cells[j]; cells[j] = cells[r]; cells[r] = t; }
    var tones = ['#3d6fe0', '#6290ec', '#2855cc', '#a2c1f6'];
    var start = performance.now(), D = 300, phase = 0, drawn = 0;
    (function frame(now) {
      var k = Math.min(1, (now - start) / D), n = Math.floor(k * cells.length);
      if (phase === 0) {
        for (var a = drawn; a < n; a++) { var c = cells[a]; ctx.fillStyle = tones[c % 4]; ctx.fillRect(c % w, Math.floor(c / w), 1, 1); }
        drawn = n;
        if (k >= 1) { phase = 1; done(); start = now; drawn = 0; }
      } else {
        for (var b = drawn; b < n; b++) { var c2 = cells[b]; ctx.clearRect(c2 % w, Math.floor(c2 / w), 1, 1); }
        drawn = n;
        if (k >= 1) { cv.classList.remove('on'); return; }
      }
      requestAnimationFrame(frame);
    })(start);
  }
  function setSkin(k, opts) {
    opts = opts || {};
    if (k !== 'pixel' && k !== 'atlas' && k !== 'ink') return;
    rememberSkin(k);
    if (k === doc.dataset.skin && !opts.force) return;
    var go = function () { applySkin(k); scrollTo(0, 0); };
    if (reduceMQ.matches || opts.instant) return go();
    if (k === 'atlas') bootThen(go); else if (k === 'ink') paperThen(go); else dissolveThen(go);
  }
  $$('[data-skin-set]').forEach(function (b) {
    b.addEventListener('click', function () { setSkin(b.dataset.skinSet); });
  });

  /* first-visit picker */
  function openPicker() {
    var pk = $('#skin-picker'); pk.hidden = false;
    requestAnimationFrame(function () { pk.classList.add('on'); });
    var mapCv = $('.pick-map', pk);
    if (mapCv && window.WORLD) {
      var g = mapCv.getContext('2d'), W = window.WORLD, cw = mapCv.width / W.cols, ch = mapCv.height / W.rows.length;
      g.fillStyle = '#2b3b4d';
      W.rows.forEach(function (row, y) {
        for (var x = 0; x < W.cols; x++) {
          if ((parseInt(row[x >> 2], 16) >> (3 - (x & 3))) & 1) g.fillRect(x * cw + cw * 0.25, y * ch + ch * 0.25, cw * 0.5, ch * 0.5);
        }
      });
      g.fillStyle = '#4c9aff';
      g.fillRect(mapCv.width * (199.94 / 360) - 2, mapCv.height * ((80 - 50.06) / 138) - 2, 4, 4);
    }
    var cards = $$('.pick', pk); cards[0].focus();
    pk.addEventListener('keydown', function (e) {
      var i = cards.indexOf(document.activeElement);
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); cards[(i + 1) % cards.length].focus(); }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); cards[(i + cards.length - 1) % cards.length].focus(); }
    });
    cards.forEach(function (c) {
      c.addEventListener('click', function () {
        var k = c.dataset.pick;
        doc.removeAttribute('data-picker');
        pk.classList.remove('on');
        setTimeout(function () { pk.hidden = true; }, 350);
        if (k === 'atlas' || k === 'ink') setSkin(k, { force: true }); else { rememberSkin('pixel'); applySkin('pixel'); }
        if (once('ssc')) setTimeout(function () { toast(T('toast.title'), T('toast.ssc'), 'trophy'); }, k === 'atlas' ? 2200 : k === 'ink' ? 1800 : 1200);
      });
    });
  }

  /* ---------- boot ---------- */
  renderStatic();
  applyLang(lang);
  paintIcons();
  requestAnimationFrame(function () { doc.classList.add('ready'); });
  App.setLang = function (l) {
    store.set('lang', l); applyLang(l); blip([520]);
    /* keep a shareable ?lang= in the address bar */
    var q = location.search.replace(/([?&])lang=[a-z]{2}&?/, '$1').replace(/[?&]$/, '');
    history.replaceState(null, '', location.pathname + (q ? q + '&' : '?') + 'lang=' + l + location.hash);
  };
  App.setSkin = setSkin; App.toast = toast; App.blip = blip; App.once = once; App.store = store; App.esc = esc;
  applySkin(doc.dataset.skin);
  if (doc.dataset.picker) openPicker();
  else if (once('ssc')) setTimeout(function () { toast(T('toast.title'), T('toast.ssc'), 'trophy'); }, 1600);
})();
