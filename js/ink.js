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
  var fine = matchMedia('(hover: hover) and (pointer: fine)');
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
    } else if (type === 'box') {
      var x0 = P - 6, y0 = P - 5, x1 = P + w + 6, y1 = P + h + 5;
      d.push('M' + (x0 - 4) + ' ' + (y0 + j(3)) + ' L' + (x1 + 3) + ' ' + (y0 + j(3)) +
        ' M' + (x1 + j(3)) + ' ' + (y0 - 4) + ' L' + (x1 + j(3)) + ' ' + (y1 + 3) +
        ' M' + (x1 + 4) + ' ' + (y1 + j(3)) + ' L' + (x0 - 3) + ' ' + (y1 + j(3)) +
        ' M' + (x0 + j(3)) + ' ' + (y1 + 4) + ' L' + (x0 + j(3)) + ' ' + (y0 - 3));
    } else if (type === 'star') {
      var sx = P + w / 2, sy = P + h / 2, R = Math.min(w, h) / 2, st = [];
      for (var s = 0; s <= 5; s++) { var b = -Math.PI / 2 + s * Math.PI * 4 / 5; st.push((sx + Math.cos(b) * R + j(2)).toFixed(1) + ' ' + (sy + Math.sin(b) * R + j(2)).toFixed(1)); }
      d.push('M' + st.join(' L'));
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
    return '<div class="k-progress" aria-hidden="true"><i></i></div>' +
      '<header class="k-bar">' +
        '<a class="k-name" href="#k-top">' + esc(S.name) + '</a>' +
        '<nav class="k-toc" aria-label="' + esc(T('ink.contents')) + '">' +
          '<a href="#k-made">' + esc(T('ink.made')) + '</a><a href="#k-essay">' + esc(T('ink.essay')) + '</a>' +
          '<a href="#k-ledger">' + esc(T('ink.ledger')) + '</a><a href="#k-chrono">' + esc(T('ink.chrono')) + '</a><a href="#k-contact">' + esc(T('ink.write')) + '</a>' +
        '</nav>' +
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
      '<p class="k-note k-note-hero" aria-hidden="true"><svg class="k-arrow" viewBox="0 0 90 60"><path pathLength="1" d="M84 6 C60 8 30 18 18 48"/><path pathLength="1" d="M10 36 L18 49 L30 40"/></svg>' + esc(T('ink.note.ssc')) + '</p>' +
      '<p class="k-lede k-rv">' + T('hero.lede') + '</p>' +
      '<ol class="k-contents k-rv">' + [['k-made', 'ink.made'], ['k-essay', 'ink.essay'], ['k-review', 'ink.review'], ['k-ledger', 'ink.ledger'], ['k-collab', 'ink.collab'], ['k-yt', 'ink.yt'], ['k-chrono', 'ink.chrono'], ['k-appendix', 'ink.appendix'], ['k-contact', 'ink.write']].map(function (s, i) {
        return '<li><a href="#' + s[0] + '"><span class="k-num">' + (i + 1) + '.</span> ' + esc(T(s[1]).replace('{y}', (S.wrapped || {}).year || '')) + '</a></li>';
      }).join('') + '</ol>' +
    '</section>';
  }

  function made() {
    var rows = S.projects.map(function (p, i) {
      var links = p.links || [];
      var site = links.filter(function (l) { return isDomain(l.label); })[0];
      var ordered = site ? [site].concat(links.filter(function (l) { return l !== site; })) : links;
      var btns = ordered.map(function (l, k) {
        return '<a class="k-pill' + (k === 0 ? ' main' : '') + '" href="' + esc(l.url) + '" target="_blank" rel="noopener"' + (k === 0 ? ' data-mark-later="box"' : '') + '>' + esc(isDomain(l.label) ? T('work.site') : l.label) + ' ↗</a>';
      }).join('');
      var note = p.badge ? '<span class="k-scrawl" aria-hidden="true"><span class="k-starhost" data-mark="star"></span>' + esc(T('ink.note.winner')) + '</span>' :
        p.oss ? '<span class="k-scrawl soft" aria-hidden="true">' + esc(T('ink.note.oss')) + '</span>' : '';
      return '<li class="k-entry" data-icon-src="' + esc(p.image || '') + '" style="--acc:' + esc(p.accent || '#e0301e') + '">' +
        '<button type="button" class="k-row" aria-expanded="false" aria-controls="k-more-' + i + '">' +
          '<span class="k-num">' + (i + 1) + '.</span>' +
          '<span class="k-title">' + esc(p.name) + '</span>' + note +
          '<span class="k-leader" aria-hidden="true"></span>' +
          '<span class="k-meta">' + esc(L(p.kind)) + '<span class="k-plat"> · ' + esc(p.platform || '') + '</span></span>' +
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
      return '<div class="k-big ' + (cls || '') + '"><b data-count="' + num + '" data-suffix="' + esc(suffix) + '">' + (reduce.matches ? Number(num).toLocaleString(lang()) + suffix : '0' + suffix) + '</b><span>' + esc(label) + '</span></div>';
    };
    var top = parseInt(String(W.rank).replace(/\D/g, ''), 10) || 1;
    return '<section class="k-sec" id="k-review"><h2 class="k-h">' + esc(T('ink.review').replace('{y}', W.year)) + '</h2>' +
      '<div class="k-bigs">' +
        item(W.commits, '', T('w.commits')) +
        '<div class="k-big"><b><span data-mark="circle" data-mark-delay="600">Top ' + top + '%</span></b><span>' + esc(T('ink.ofdevs')) + '<sup class="k-fn-ref">4</sup></span></div>' +
        item(W.streak, '', T('w.inarow')) +
      '</div>' +
      '<p class="k-note k-note-review" aria-hidden="true">' + esc(T('ink.note.notbad')) + '</p>' +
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
      html += '<i class="l' + d.level + '" style="--c:' + (cols - c) + '" title="' + d.count + ' · ' + d.date + '"></i>';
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
    return '<section class="k-sec k-yt" id="k-yt"><h2 class="k-h">' + esc(T('ink.yt')) + '</h2>' +
      '<a class="k-frame" href="' + esc(yt.url) + '" target="_blank" rel="noopener" aria-label="YouTube ' + esc(handle) + '">' +
        '<span class="k-tape a" aria-hidden="true"></span><span class="k-tape b" aria-hidden="true"></span>' +
        '<span class="k-screen"><svg class="k-play" viewBox="0 0 100 100" aria-hidden="true"><path pathLength="1" d="M50 8 C24 6 8 24 9 50 C10 77 28 93 52 92 C78 91 93 74 92 48 C91 22 72 9 46 10"/><path pathLength="1" d="M40 31 L41 70 L72 50 Z"/></svg>' +
        '<span class="k-handle">' + esc(handle) + '</span></span>' +
        '<span class="k-caption">' + esc(T('ink.yt.text')) + '</span>' +
      '</a>' +
      '<p class="k-note k-note-yt" aria-hidden="true">' + esc(T('ink.note.watch')) + '<svg class="k-arrow" viewBox="0 0 90 60"><path pathLength="1" d="M6 10 C30 8 58 18 70 46"/><path pathLength="1" d="M58 40 L71 48 L78 34"/></svg></p>' +
    '</section>';
  }

  function chrono() {
    return '<section class="k-sec" id="k-chrono"><h2 class="k-h">' + esc(T('ink.chrono')) + '</h2>' +
      '<ol class="k-chrono"><i class="k-spine" aria-hidden="true"></i>' + (S.journey || []).map(function (q) {
        return '<li class="k-rv' + (q.gold ? ' gold' : '') + (q.next ? ' next' : '') + '"><p class="k-when">' + esc(L(q.when)) + '</p>' +
          '<h3>' + (q.gold ? '<span data-mark="underline" data-mark-delay="300">' + esc(L(q.title)) + '</span>' : esc(L(q.title))) + '</h3>' +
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
      (S.email ? '<p><button type="button" class="k-mail" data-k-mail><span data-mark="underline">' + esc(S.email) + '</span></button></p>' : '') +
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

    /* index: open an entry; the marker boxes its first link */
    $$('.k-row').forEach(function (b) {
      b.addEventListener('click', function () {
        var li = b.parentNode, open = b.getAttribute('aria-expanded') !== 'true';
        b.setAttribute('aria-expanded', open); li.classList.toggle('open', open);
        if (open) {
          var a = $('[data-mark-later]', li);
          setTimeout(function () { mark(a, 'box', 31, 0); var s = $('svg.mk', a); if (s) requestAnimationFrame(function () { s.classList.add('on'); }); }, reduce.matches ? 0 : 260);
        }
      });
    });

    /* sidenote refs: phones open the note inline */
    $$('.k-ref').forEach(function (b) {
      b.addEventListener('click', function () {
        var n = document.getElementById(b.getAttribute('aria-controls')), open = b.getAttribute('aria-expanded') !== 'true';
        b.setAttribute('aria-expanded', open); if (n) { n.classList.toggle('open', open); n.classList.add('flash'); setTimeout(function () { n.classList.remove('flash'); }, 900); }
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

    floater();
  }

  /* the app icon follows the cursor over the index, springy, tilting with speed */
  function floater() {
    var img = $('.k-float'), list = $('.k-index');
    if (!img || !list || !fine.matches || reduce.matches) return;
    var x = 0, y = 0, tx = 0, ty = 0, vx = 0, on = false, run = false;
    var loop = function () {
      var nx = x + (tx - x) * 0.2; vx = nx - x; x = nx; y += (ty - y) * 0.2;
      img.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) rotate(' + Math.max(-14, Math.min(14, vx * 0.8)).toFixed(2) + 'deg) scale(' + (on ? 1 : 0.6) + ')';
      if (on || Math.abs(vx) > 0.05) state.raf = requestAnimationFrame(loop); else run = false;
    };
    $$('.k-entry', list).forEach(function (li) {
      li.addEventListener('pointerenter', function (e) {
        if (!li.dataset.iconSrc) return;
        img.src = li.dataset.iconSrc; on = true; img.classList.add('on');
        if (!run) { x = tx = e.clientX + 24; y = ty = e.clientY - 40; run = true; state.raf = requestAnimationFrame(loop); }
      });
      li.addEventListener('pointerleave', function () { on = false; img.classList.remove('on'); });
    });
    list.addEventListener('pointermove', function (e) { tx = e.clientX + 28; ty = e.clientY - 46; if (!run && on) { run = true; state.raf = requestAnimationFrame(loop); } });
  }

  function countUp(el) {
    var to = +el.dataset.count, suf = el.dataset.suffix || '', t0 = performance.now(), D = 1400;
    if (reduce.matches) { el.textContent = to.toLocaleString(lang()) + suf; return; }
    (function f(now) {
      var k = Math.min(1, (now - t0) / D), e = 1 - Math.pow(1 - k, 4);
      el.textContent = Math.round(to * e).toLocaleString(lang()) + suf;
      if (k < 1 && state.visible) requestAnimationFrame(f);
    })(t0);
  }

  function observe() {
    if (state.io) state.io.disconnect();
    state.io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        var el = e.target; el.classList.add('k-seen');
        $$('svg.mk', el).forEach(function (s) { s.classList.add('on'); });
        $$('[data-count]', el).forEach(function (b) { if (!b.dataset.done) { b.dataset.done = 1; countUp(b); } });
        state.io.unobserve(el);
      });
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.01 });
    $$('.k-mast, .k-sec, .k-rv, .k-chrono li').forEach(function (el) { state.io.observe(el); });
  }

  function onScroll() {
    if (!state.visible) return;
    var h = document.documentElement.scrollHeight - innerHeight, p = h > 0 ? scrollY / h : 0;
    root.style.setProperty('--read', p.toFixed(4));
    var ch = $('.k-chrono');
    if (ch) {
      var r = ch.getBoundingClientRect(), q = (innerHeight * 0.7 - r.top) / r.height;
      ch.style.setProperty('--grow', Math.max(0, Math.min(1, q)).toFixed(3));
    }
  }

  function setThemeColor() {
    var m = document.querySelector('meta[name="theme-color"]');
    if (m && state.visible) m.content = root.classList.contains('night') ? '#16140f' : '#f6f1e7';
  }

  function render() {
    if (!state.visible) return;
    root.innerHTML = bar() + '<main class="k-page">' + mast() + made() + essay() + review() + ledger() + collab() + youtube() + chrono() + appendix() + contact() + '</main>' +
      '<img class="k-float" alt="" aria-hidden="true" width="84" height="84">';
    wire();
    drawLedger();
    var done = function () { markAll(); observe(); onScroll(); };
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (state.visible) done(); }); else done();
    done();
  }

  var rz;
  addEventListener('resize', function () { if (!state.visible) return; clearTimeout(rz); rz = setTimeout(function () { markAll(); onScroll(); }, 150); });
  addEventListener('scroll', onScroll, { passive: true });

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
