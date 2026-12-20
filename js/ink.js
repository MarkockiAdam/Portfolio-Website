/* INK — the essay style. The whole site as one long essay on paper; a red marker
   annotates it as you read. Renders from window.SITE (content.js) into #ink and shares
   language, toasts and GitHub data with main.js through window.App. */
(function () {
  var App = window.App, S = App && App.S, doc = document.documentElement;
  var root = document.getElementById('ink');
  if (!root || !App) return;

  var $ = function (s, r) { return (r || root).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || root).querySelectorAll(s)); };
  var T = function (k) { return App.T(k); };
  var lang = function () { return App.lang(); };
  var L = function (o) { return o == null ? '' : typeof o === 'string' ? o : (o[lang()] || o.en || ''); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var reduce = matchMedia('(prefers-reduced-motion: reduce)');
  var isDomain = function (s) { return /^[\w.-]+\.[a-z]{2,}$/i.test(s); };
  var NS = 'http://www.w3.org/2000/svg';
  var state = { visible: false, io: null, raf: 0, scrollBound: false, ro: null };

  var ext = function (url, label, cls) {
    return '<a class="' + (cls || 'k-link') + '" href="' + esc(url) + '" target="_blank" rel="noopener">' + esc(label) + '</a>';
  };

  /* ---------- the marker: hand-drawn SVG strokes ---------- */
  function rng(seed) { return function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }
  function roughPaths(type, w, h, seed) {
    var r = rng(seed || 7), j = function (a) { return (r() - 0.5) * a; }, P = 14, d = [];
    if (type === 'circle') {
      var cx = w / 2 + P, cy = h / 2 + P, rx = w / 2 + 9, ry = h / 2 + 7, a0 = -2.5, turns = 1.13, n = 46, pts = [];
      for (var i = 0; i <= n; i++) {
        var t = i / n, a = a0 + t * Math.PI * 2 * turns, k = 1 + j(0.05) + (t > 0.85 ? 0.05 : 0);
        pts.push((cx + Math.cos(a) * rx * k).toFixed(1) + ' ' + (cy + Math.sin(a) * ry * k).toFixed(1));
      }
      d.push('M' + pts.join(' L'));
    } else if (type === 'underline') {
      var y = h + P + 3;
      d.push('M' + (P - 4) + ' ' + (y + j(3)) + ' Q' + (P + w / 2) + ' ' + (y + 5 + j(4)) + ' ' + (P + w + 6) + ' ' + (y - 1 + j(3)));
      d.push('M' + (P + w - 6) + ' ' + (y + 6) + ' Q' + (P + w / 2) + ' ' + (y + 11 + j(3)) + ' ' + (P + w * 0.12) + ' ' + (y + 9 + j(3)));
    }
    return d;
  }
  /* Wrap the drawing around an element; it draws itself once its .mk gets .on */
  function mark(el, type, seed, delay) {
    if (!el) return;
    var old = el.querySelector(':scope > svg.mk'); if (old) old.remove();
    var w = el.offsetWidth, h = el.offsetHeight, P = 14;
    if (!w || !h) return;
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'mk mk-' + type); svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('width', w + P * 2); svg.setAttribute('height', h + P * 2 + 10);
    svg.style.setProperty('--d', (delay || 0) + 'ms');
    roughPaths(type, w, h, seed).forEach(function (d, i) {
      var p = document.createElementNS(NS, 'path');
      p.setAttribute('d', d); p.setAttribute('pathLength', '1');
      p.style.setProperty('--k', i);
      svg.appendChild(p);
    });
    el.classList.add('mk-host'); el.appendChild(svg);
    if (el.closest('.k-seen')) svg.classList.add('on');
  }
  function markAll() {
    $$('[data-mark]').forEach(function (el, i) { mark(el, el.dataset.mark, 11 + i * 7, +el.dataset.markDelay || 0); });
  }

  /* ---------- pieces ---------- */
  function heroTitle() {
    var lines = T('hero.title').split(/<br\s*\/?>/i);
    return lines.map(function (line, li) {
      var words = line.trim().split(/\s+/), html = '', n = words.length;
      words.forEach(function (w, wi) {
        var span = '<span class="k-w" style="--i:' + (li * 4 + wi) + '">' + esc(w) + '</span>';
        /* line 1: the marker circles the last word (without its full stop) */
        if (li === 0 && wi === n - 1) {
          var m = w.match(/^(.*?)([.!?…]*)$/);
          span = '<span class="k-w" style="--i:' + (li * 4 + wi) + '"><span data-mark="circle" data-mark-delay="900">' + esc(m[1]) + '</span>' + esc(m[2]) + '</span>';
        }
        html += span + (wi < n - 1 ? ' ' : '');
      });
      return li === 1 ? '<span class="k-line" data-mark="underline" data-mark-delay="1500">' + html + '</span>' : '<span class="k-line">' + html + '</span>';
    }).join('<br>');
  }

  function bar() {
    var skins = ['pixel', 'atlas', 'ink'].map(function (k) {
      return '<button type="button" data-k-skin="' + k + '" aria-pressed="' + (k === 'ink') + '">' + k.toUpperCase() + '</button>';
    }).join('');
    var langs = ['en', 'pl', 'fr'].map(function (l) {
      return '<button type="button" data-k-lang="' + l + '" aria-pressed="' + (l === lang()) + '">' + l.toUpperCase() + '</button>';
    }).join('');
    var night = root.classList.contains('night');
    return '<header class="k-bar">' +
        '<a class="k-name" href="#k-top">' + esc(S.name) + '</a>' +
        '<div class="k-ctrl">' +
          '<div class="k-seg" role="group" aria-label="' + esc(T('skin.label')) + '">' + skins + '</div>' +
          '<div class="k-seg" role="group" aria-label="' + esc(T('ui.lang')) + '">' + langs + '</div>' +
          '<button type="button" class="k-night" data-k-night aria-label="' + esc(T('ui.theme')) + '" aria-pressed="' + night + '">' +
            '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M15.5 12.6A6.5 6.5 0 0 1 7.4 4.5a6.5 6.5 0 1 0 8.1 8.1z"/></svg></button>' +
        '</div>' +
      '</header>';
  }

  function mast() {
    var date = new Date().toLocaleDateString(lang(), { month: 'long', year: 'numeric' });
    return '<section class="k-mast" id="k-top">' +
      '<p class="k-dateline"><span>Kraków</span><span>·</span><span>' + esc(date) + '</span></p>' +
      '<h1 class="k-statement">' + heroTitle() + '</h1>' +
      '<p class="k-lede k-rv">' + T('hero.lede') + '</p>' +
      '<nav class="k-contents k-rv" aria-label="' + esc(T('ink.contents')) + '">' + [['k-made', 'ink.made'], ['k-essay', 'ink.essay'], ['k-collab', 'ink.collab'], ['k-chrono', 'ink.chrono'], ['k-contact', 'ink.write']].map(function (s) {
        return '<a href="#' + s[0] + '">' + esc(T(s[1]).replace('{y}', (S.wrapped || {}).year || '')) + '</a>';
      }).join('<span aria-hidden="true"> · </span>') + '</nav>' +
    '</section>';
  }

  function made() {
    var rows = S.projects.map(function (p, i) {
      var links = p.links || [];
      var site = links.filter(function (l) { return isDomain(l.label); })[0];
      var ordered = site ? [site].concat(links.filter(function (l) { return l !== site; })) : links;
      var btns = ordered.map(function (l, k) {
        return '<a class="k-pill' + (k === 0 ? ' main' : '') + '" href="' + esc(l.url) + '" target="_blank" rel="noopener"'+ '>' + esc(isDomain(l.label) ? T('work.site') : l.label) + ' ↗</a>';
      }).join('');
      var note = p.badge ? '<span class="k-tag">' + esc(T('work.winner')) + '</span>' : '';
      return '<li class="k-entry">' +
        '<button type="button" class="k-row" aria-expanded="false" aria-controls="k-more-' + i + '">' +
          '<span class="k-num">' + (i + 1) + '.</span>' +
          '<span class="k-title">' + esc(p.name) + '</span>' + note +
          '<span class="k-leader" aria-hidden="true"></span>' +
          '<span class="k-meta">' + esc(L(p.kind)) + (p.oss ? ' · ' + esc(T('work.oss')) : '') + '<span class="k-plat"> · ' + esc(p.platform || '') + '</span></span>' +
        '</button>' +
        '<div class="k-more" id="k-more-' + i + '"><div>' +
          (p.image ? '<img class="k-icon" src="' + esc(p.image) + '" alt="" width="72" height="72" loading="lazy">' : '') +
          '<div><p>' + esc(L(p.desc)) + '</p><p class="k-pills">' + btns + '</p></div>' +
        '</div></div>' +
      '</li>';
    }).join('');
    return '<section class="k-sec" id="k-made"><h2 class="k-h">' + esc(T('ink.made')) + '</h2>' +
      '<p class="k-sub">' + esc(T('ink.made.sub')) + '</p><ol class="k-index">' + rows + '</ol></section>';
  }

  function essay() {
    var J = S.journey || [];
    var find = function (re) { return J.filter(function (q) { return re.test(L(q.title) + ' ' + (q.title.en || '')); })[0]; };
    var ir = find(/International|Stosunki|Relations/i), mont = find(/Montessori/i), terra = find(/Terra/i);
    var note = function (n, q) { return q ? '<aside class="k-side" id="k-sn' + n + '"><b>' + n + '</b> <em>' + esc(L(q.when)) + '.</em> ' + esc(L(q.title)) + '. ' + esc(L(q.text)) + '</aside>' : ''; };
    var ref = function (n) { return '<button type="button" class="k-ref" aria-controls="k-sn' + n + '" aria-expanded="false">' + n + '</button>'; };
    return '<section class="k-sec" id="k-essay"><h2 class="k-h">' + esc(T('ink.essay')) + '</h2>' +
      '<div class="k-essay">' +
        '<div class="k-para k-rv"><p class="k-drop">' + T('ink.essay.p1') + ref(1) + '</p>' + note(1, ir) + '</div>' +
        '<figure class="k-fig k-rv"><img src="' + esc(S.photo) + '" alt="' + esc(S.name) + '" width="220" height="220" loading="lazy"><figcaption>' + esc(T('ink.fig')) + '</figcaption></figure>' +
        '<div class="k-para k-rv"><p>' + T('about.p1') + ref(2) + '</p>' + note(2, terra) + '</div>' +
        '<div class="k-para k-rv"><p>' + T('ink.essay.p3') + ref(3) + '</p>' + note(3, mont) + '</div>' +
      '</div></section>';
  }

  function review() {
    var W = S.wrapped; if (!W) return '';
    var item = function (num, suffix, label, cls) {
      return '<div class="k-big ' + (cls || '') + '"><b>' + Number(num).toLocaleString(lang()) + suffix + '</b><span>' + esc(label) + '</span></div>';
    };
    var top = parseInt(String(W.rank).replace(/\D/g, ''), 10) || 1;
    return '<section class="k-sec" id="k-review"><h2 class="k-h">' + esc(T('ink.review').replace('{y}', W.year)) + '</h2>' +
      '<div class="k-bigs">' +
        item(W.commits, '', T('w.commits')) +
        '<div class="k-big"><b>Top ' + top + '%</b><span>' + esc(T('ink.ofdevs')) + '<sup class="k-fn-ref">4</sup></span></div>' +
        item(W.streak, '', T('w.inarow')) +
      '</div>' +
      '<p class="k-footnote"><sup>4</sup> ' + esc(T('ink.note.notdev')) + '</p>' +
      '<p class="k-small">' + esc(T('ink.review.src')) + ' ' + ext(W.source.url, W.source.label) + '</p>' +
    '</section>';
  }

  function ledger() {
    return '<section class="k-sec" id="k-ledger"><h2 class="k-h">' + esc(T('ink.ledger')) + '</h2>' +
      '<p class="k-sub">' + esc(T('ink.ledger.sub')) + '</p>' +
      '<div class="k-ledger-scroll"><div class="k-ledger" data-ledger></div></div>' +
      '<p class="k-small"><span data-ledger-total></span> · ' + ext('https://github.com/' + S.github, 'github.com/' + S.github) + '</p>' +
    '</section>';
  }
  function drawLedger() {
    var box = $('[data-ledger]'), tot = $('[data-ledger-total]'); if (!box) return;
    var days = App.heat.days, total = App.heat.total;
    if (tot) tot.textContent = total == null ? '…' : total < 0 ? T('code.error') : T('code.total').replace('{n}', total.toLocaleString(lang()));
    if (!days || !days.length) return;
    var first = new Date(days[0].date + 'T00:00:00').getDay(), cols = Math.ceil((days.length + first) / 7), html = '';
    for (var i = 0; i < first; i++) html += '<i class="pad"></i>';
    days.forEach(function (d, k) {
      var c = Math.floor((k + first) / 7);
      html += '<i class="l' + d.level + '" title="' + d.count + ' · ' + d.date + '"></i>';
    });
    box.innerHTML = html;
    var sc = $('.k-ledger-scroll'); if (sc) sc.scrollLeft = sc.scrollWidth;
  }

  function collab() {
    var C = S.collab; if (!C) return '';
    return '<section class="k-sec" id="k-collab"><h2 class="k-h">' + esc(T('ink.collab')) + '</h2>' +
      '<div class="k-collab-head k-rv"><img class="k-crest" src="' + esc(C.logo) + '" alt="" width="80" height="80" loading="lazy"><p>' + esc(T('collab.text')) + '</p></div>' +
      '<ul class="k-tools">' + C.items.map(function (t) {
        var l = t.links && t.links[0];
        return '<li class="k-rv"><p class="k-kind">' + esc(L(t.kind)) + '</p><h3>' + (l ? ext(l.url, L(t.name), 'k-link k-strong') : esc(L(t.name))) + '</h3><p>' + esc(L(t.desc)) + '</p></li>';
      }).join('') + '</ul>' +
      '<p class="k-small">' + ext(C.url, T('collab.all') + ' ↗') + '</p></section>';
  }

  function youtube() {
    var yt = (S.socials || []).filter(function (s) { return /youtube/i.test(s.label); })[0]; if (!yt) return '';
    var handle = '@' + (yt.url.split('@')[1] || S.github).replace(/\/$/, '');
    return '<section class="k-sec" id="k-yt"><h2 class="k-h">' + esc(T('ink.yt')) + '</h2>' +
      '<p class="k-yt-row k-rv">' + ext(yt.url, 'YouTube — ' + handle + ' ↗', 'k-link k-strong') + '</p>' +
      '<p class="k-sub">' + esc(T('ink.yt.text')) + '</p>' +
    '</section>';
  }

  function chrono() {
    return '<section class="k-sec" id="k-chrono"><h2 class="k-h">' + esc(T('ink.chrono')) + '</h2>' +
      '<ol class="k-chrono"><i class="k-spine" aria-hidden="true"></i>' + (S.journey || []).map(function (q) {
        return '<li class="k-rv' + (q.gold ? ' gold' : '') + (q.next ? ' next' : '') + '"><p class="k-when">' + esc(L(q.when)) + '</p>' +
          '<h3>' + esc(L(q.title)) + '</h3>' +
          '<p>' + esc(L(q.text)) + '</p>' + (q.link ? '<p>' + ext(q.link.url, q.link.label + ' ↗') + '</p>' : '') + '</li>';
      }).join('') + '</ol></section>';
  }

  function appendix() {
    var cv = S.cv; if (!cv) return '';
    var list = function (k, items) { return '<div class="k-cv-block"><h3>' + esc(T('cv.' + k)) + '</h3><ul>' + items + '</ul></div>'; };
    return '<section class="k-sec" id="k-appendix">' +
      '<button type="button" class="k-appx" aria-expanded="false" aria-controls="k-cv"><span class="k-h">' + esc(T('ink.appendix')) + '</span><span class="k-appx-state" data-show="' + esc(T('ink.show')) + '" data-hide="' + esc(T('ink.hide')) + '">' + esc(T('ink.show')) + '</span></button>' +
      '<div class="k-cv" id="k-cv"><div><div class="k-cv-grid">' +
        list('experience', cv.experience.map(function (e) { return '<li><b>' + esc(L(e.title)) + '</b>, ' + esc(e.place) + ' <span class="k-yr">' + esc(e.years) + '</span></li>'; }).join('')) +
        list('activities', cv.activities.map(function (a) { return '<li><b>' + esc(L(a.name)) + '</b> — ' + esc(L(a.role)) + '</li>'; }).join('')) +
        list('languages', cv.languages.map(function (l) { return '<li><b>' + esc(L(l.name)) + '</b> — ' + esc(L(l.level)) + '</li>'; }).join('')) +
        list('certificates', cv.certificates.map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('')) +
      '</div></div></div></section>';
  }

  function contact() {
    var yt = (S.socials || []).filter(function (s) { return /youtube/i.test(s.label); })[0];
    return '<section class="k-sec k-letter" id="k-contact"><h2 class="k-h">' + esc(T('ink.write')) + '</h2>' +
      '<p class="k-lede">' + esc(T('contact.text')) + '</p>' +
      (S.email ? '<p><button type="button" class="k-mail" data-k-mail>' + esc(S.email) + '</button></p>' : '') +
      '<ul class="k-socials">' + S.socials.map(function (s) { return '<li>' + ext(s.url, s.label) + '</li>'; }).join('') + '</ul>' +
      '<p class="k-sign-off">' + esc(T('ink.signoff')) + '</p>' +
      '<svg class="k-sig" viewBox="0 0 360 120" aria-label="Adam M."><text x="8" y="88">Adam M.</text><path pathLength="1" d="M14 104 C90 96 200 112 330 92"/></svg>' +
      '<footer class="k-foot"><span>© 2026 ' + esc(S.name) + ' · ' + esc(T('footer.made')) + '</span>' +
        (yt ? ext(yt.url, 'YouTube ↗') : '') + '<a class="k-link" href="#k-top">' + esc(T('ink.top')) + ' ↑</a></footer>' +
    '</section>';
  }

  /* ---------- behaviour ---------- */
  function wire() {
    $$('[data-k-skin]').forEach(function (b) { b.addEventListener('click', function () { App.setSkin(b.dataset.kSkin); }); });
    $$('[data-k-lang]').forEach(function (b) { b.addEventListener('click', function () { App.setLang(b.dataset.kLang); }); });
    var nb = $('[data-k-night]');
    nb.addEventListener('click', function () {
      var on = !root.classList.contains('night');
      root.classList.toggle('night', on); nb.setAttribute('aria-pressed', on);
      App.store.set('inkNight', on ? '1' : '0'); setThemeColor();
    });

    /* index: open an entry */
    $$('.k-row').forEach(function (b) {
      b.addEventListener('click', function () {
        var li = b.parentNode, open = b.getAttribute('aria-expanded') !== 'true';
        b.setAttribute('aria-expanded', open); li.classList.toggle('open', open);
      });
    });

    /* sidenote refs: phones open the note inline */
    $$('.k-ref').forEach(function (b) {
      b.addEventListener('click', function () {
        var n = document.getElementById(b.getAttribute('aria-controls')), open = b.getAttribute('aria-expanded') !== 'true';
        b.setAttribute('aria-expanded', open); if (n) { n.classList.toggle('open', open); }
      });
    });

    var ax = $('.k-appx');
    if (ax) ax.addEventListener('click', function () {
      var open = ax.getAttribute('aria-expanded') !== 'true', st = $('.k-appx-state', ax);
      ax.setAttribute('aria-expanded', open); $('#k-cv').classList.toggle('open', open);
      st.textContent = open ? st.dataset.hide : st.dataset.show;
    });

    var mail = $('[data-k-mail]');
    if (mail) mail.addEventListener('click', function () {
      if (navigator.clipboard) navigator.clipboard.writeText(S.email).then(function () { App.toast(T('contact.copied'), S.email, 'mail'); }, function () {});
      setTimeout(function () { location.href = 'mailto:' + S.email; }, 300);
    });

  }

  function observe() {
    if (state.io) state.io.disconnect();
    state.io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        var el = e.target; el.classList.add('k-seen');
        $$('svg.mk', el).forEach(function (s) { s.classList.add('on'); });
        state.io.unobserve(el);
      });
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.01 });
    $$('.k-mast, .k-sec, .k-rv, .k-chrono li').forEach(function (el) { state.io.observe(el); });
  }

  function setThemeColor() {
    var m = document.querySelector('meta[name="theme-color"]');
    if (m && state.visible) m.content = root.classList.contains('night') ? '#16140f' : '#f6f1e7';
  }

  function render() {
    if (!state.visible) return;
    root.innerHTML = bar() + '<main class="k-page">' + mast() + made() + essay() + review() + ledger() + collab() + youtube() + chrono() + appendix() + contact() + '</main>';
    wire();
    drawLedger();
    var done = function () { markAll(); observe(); };
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (state.visible) done(); }); else done();
    done();
  }

  var rz;
  addEventListener('resize', function () { if (!state.visible) return; clearTimeout(rz); rz = setTimeout(markAll, 150); });

  window.Ink = {
    render: render,
    show: function () {
      state.visible = true;
      var saved = App.store.get('inkNight');
      root.classList.toggle('night', saved === '1' || (saved == null && matchMedia('(prefers-color-scheme: dark)').matches));
      render(); setThemeColor();
    },
    hide: function () { state.visible = false; cancelAnimationFrame(state.raf); if (state.io) state.io.disconnect(); root.innerHTML = ''; },
    onHeat: function () { if (state.visible) drawLedger(); }
  };
  if (doc.dataset.skin === 'ink') window.Ink.show();
})();
