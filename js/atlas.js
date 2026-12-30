/* ATLAS — the analyst-console style. Renders everything from window.SITE (content.js)
   into #atlas. Shares language, sound, toasts and GitHub data with main.js via window.App. */
(function () {
  var App = window.App, S = App.S, doc = document.documentElement;
  var root = document.getElementById('atlas');
  if (!root || !App) return;

  var $ = function (s, r) { return (r || root).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || root).querySelectorAll(s)); };
  var T = function (k) { return App.T(k); };
  var lang = function () { return App.lang(); };
  var L = function (o) { return o == null ? '' : typeof o === 'string' ? o : (o[lang()] || o.en || ''); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var reduce = matchMedia('(prefers-reduced-motion: reduce)');
  var NS = 'http://www.w3.org/2000/svg';
  var C = { org: '#4c90f0', proj: '#29a16a', award: '#d68a2e' };   /* validated: dataviz validate_palette (dark, #1c2127); shapes + labels carry identity too */

  var state = { visible: false, declassified: false, sort: { key: null, dir: 1 }, filter: 'all', open: {}, timers: [], raf: 0, io: [] };

  /* ---------- small helpers ---------- */
  var ICON = {
    overview: '<path d="M3 3h6v6H3zM11 3h6v4h-6zM11 9h6v8h-6zM3 11h6v6H3z"/>',
    assets: '<path d="M10 2l7 4v8l-7 4-7-4V6zM3 6l7 4 7-4M10 10v8"/>',
    ops: '<circle cx="10" cy="10" r="7"/><circle cx="10" cy="10" r="3"/><path d="M10 1v4M10 15v4M1 10h4M15 10h4"/>',
    signals: '<path d="M2 11h3l2-6 3 11 3-8 2 3h3"/>',
    timeline: '<path d="M3 5h9M6 10h11M3 15h7"/><circle cx="12" cy="5" r="1.5"/><circle cx="17" cy="10" r="1.5"/><circle cx="10" cy="15" r="1.5"/>',
    dossier: '<path d="M5 2h7l4 4v12H5zM12 2v4h4M8 10h5M8 13h5"/>',
    contact: '<path d="M10 12a2 2 0 100-4 2 2 0 000 4zM6 14a6 6 0 010-8M14 6a6 6 0 010 8M3.5 16.5a9.5 9.5 0 010-13M16.5 3.5a9.5 9.5 0 010 13"/>',
    search: '<circle cx="9" cy="9" r="5.5"/><path d="M13 13l4 4"/>',
    ext: '<path d="M7 4h9v9M16 4L5 15"/>',
    chart: '<path d="M3 17h14M6 14V9M10 14V5M14 14v-3"/>',
    flag: '<path d="M5 18V3M5 4h10l-2 3.5 2 3.5H5"/>',
    globe: '<circle cx="10" cy="10" r="7"/><path d="M3 10h14M10 3c2.5 2 2.5 12 0 14M10 3c-2.5 2-2.5 12 0 14"/>',
    calc: '<rect x="4" y="2.5" width="12" height="15" rx="1"/><path d="M7 6h6M7 10h1M10 10h1M7 13.5h1M10 13.5h1M13 10v4"/>',
    map: '<path d="M3 5l4.5-2 5 2 4.5-2v12l-4.5 2-5-2L3 17zM7.5 3v12M12.5 5v12"/>',
    ballot: '<path d="M3 11h14v6H3zM7 11V3h6v8M8.5 7l1.2 1.2L12 6"/>',
    bell: '<path d="M5 14V9a5 5 0 0110 0v5l1.5 2h-13zM8.5 18h3"/>',
    award: '<circle cx="10" cy="8" r="5"/><path d="M7 12l-1.5 6L10 16l4.5 2L13 12"/>',
    copy: '<rect x="7" y="7" width="9" height="10" rx="1"/><path d="M4 13V4a1 1 0 011-1h8"/>'
  };
  var ico = function (n, cls) { return '<svg class="' + (cls || 'ai') + '" viewBox="0 0 20 20" aria-hidden="true">' + ICON[n] + '</svg>'; };
  var ext = function (url, label, cls) {
    return '<a class="' + (cls || 'a-link') + '" href="' + esc(url) + '" target="_blank" rel="noopener">' + esc(label) + ico('ext', 'ai ai-ext') + '</a>';
  };
  var SECTIONS = [
    ['overview', 'atlas.nav.overview'], ['assets', 'atlas.nav.assets'], ['ops', 'atlas.nav.ops'], ['signals', 'atlas.nav.signals'],
    ['timeline', 'atlas.nav.timeline'], ['dossier', 'atlas.nav.dossier'], ['contact', 'atlas.nav.contact']
  ];
  var MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
  var fmtNum = function (n) { return Number(n || 0).toLocaleString(lang()); };
  var fmtDate = function (d, o) { return new Date(d + (d.length === 10 ? 'T00:00:00' : '')).toLocaleDateString(lang(), o || { day: 'numeric', month: 'short', year: 'numeric' }); };
  var later = function (fn, ms) { state.timers.push(setTimeout(fn, ms)); };

  /* ---------- the shell ---------- */
  function shell() {
    var langs = ['en', 'pl', 'fr'].map(function (l) {
      return '<button type="button" data-a-lang="' + l + '" aria-pressed="' + (l === lang()) + '">' + l.toUpperCase() + '</button>';
    }).join('');
    var skins = '<button type="button" data-a-skin="pixel" aria-pressed="false">PIXEL</button><button type="button" data-a-skin="atlas" aria-pressed="true">ATLAS</button><button type="button" data-a-skin="ink" aria-pressed="false">INK</button>';
    var rail = SECTIONS.map(function (s, i) {
      return '<a href="#a-' + s[0] + '" data-a-nav="' + s[0] + '"><i class="a-step"></i>' + ico(s[0]) +
        '<span class="a-rl"><b><em>' + ('0' + (i + 1)) + '</em>' + esc(T(s[1])) + '</b><small data-sub="' + s[0] + '">' + esc(railSub(s[0])) + '</small></span><kbd>' + (i + 1) + '</kbd></a>';
    }).join('') +
      '<div class="a-progress"><p><span>' + esc(T('atlas.explored')) + '</span><b class="mono" data-prog>0%</b></p><div class="a-dots"><i data-progbar></i></div><small data-left></small></div>';
    return '' +
      '<header class="a-bar">' +
        '<a class="a-brand" href="#a-overview" aria-label="ATLAS, Adam Markocki">' +
          '<svg class="a-logo" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/></svg>' +
          '<span>ATLAS</span><i>⁄</i><span class="a-brand-sub">MARKOCKI</span></a>' +
        '<nav class="a-crumbs" aria-label="Breadcrumb"><span>' + esc(T('atlas.profiles')) + '</span><i>›</i><b>Markocki, Adam</b></nav>' +
        '<button type="button" class="a-search" data-a-palette>' + ico('search') + '<span>' + esc(T('atlas.search')) + '</span><kbd>⌘K</kbd></button>' +
        '<div class="a-clock" aria-hidden="true"><span><em>UTC</em><b data-clock="UTC">--:--:--</b></span><span><em>KRK</em><b data-clock="Europe/Warsaw">--:--:--</b></span></div>' +
        '<span class="a-livebadge"><i></i>LIVE</span>' +
        '<div class="a-seg" role="group" aria-label="Language">' + langs + '</div>' +
        '<div class="a-seg a-skin" role="group" aria-label="' + esc(T('skin.label')) + '">' + skins + '</div>' +
      '</header>' +
      '<nav class="a-rail" aria-label="Sections">' + rail + '</nav>' +
      '<main class="a-main" id="a-main">' +
        '<div class="a-cophead"><div><p class="a-cop-k mono">ATLAS · ' + esc(T('atlas.profiles')) + ' / AM-0001</p><h1 class="a-cop-t">' + esc(T('atlas.cop')) + '</h1></div>' +
          '<p class="a-cop-u"><span class="a-livebadge"><i></i>LIVE</span><span data-updated>' + esc(T('atlas.updated')) + ' —</span></p></div>' +
        sOverview() + sGraph() + sAssets() + sOps() + sSignals() + sTimeline() + sDossier() + sContact() +
        '<footer class="a-foot"><span>© 2026 Adam Markocki · ' + esc(T('footer.made')) + ' · ' + ext('https://www.youtube.com/@MarkockiAdam', 'YouTube', 'a-link sm') + '</span><span class="mono">SRC: GITHUB · APP STORE · TERRACRACOVIANUM.ORG</span></footer>' +
      '</main>' +
      '<div class="a-palette" hidden><div class="a-pal-box" role="dialog" aria-modal="true" aria-label="' + esc(T('atlas.search')) + '">' +
        '<div class="a-pal-in">' + ico('search') + '<input type="text" autocomplete="off" spellcheck="false" placeholder="' + esc(T('atlas.search')) + '…" aria-label="' + esc(T('atlas.search')) + '"><kbd>Esc</kbd></div>' +
        '<div class="a-pal-list" role="listbox"></div><p class="a-pal-hint">' + esc(T('atlas.pal.hint')) + '</p></div></div>' +
      '';
  }
  function railSub(id) {
    var n = { assets: S.projects.length, ops: S.collab ? S.collab.items.length : 0, timeline: timelineItems ? timelineItems().length : 0, signals: App.heat.total > 0 ? fmtNum(App.heat.total) : '—' }[id];
    return T('atlas.sub.' + id).replace('{n}', n == null ? '' : n).replace('{state}', T(state.declassified ? 'atlas.declassified' : 'atlas.restricted'));
  }
  function plural(key, n) {
    var form = new Intl.PluralRules(lang()).select(n);
    var t = T(key + '.' + form) || T(key + '.other');
    return t.replace('{n}', fmtNum(n));
  }
  var head = function (id, idx, key, meta) {
    return '<header class="a-head"><span class="a-idx">' + esc(T('atlas.section')).toUpperCase() + ' · ' + idx + ' / 0' + SECTIONS.length + '</span><h2>' + esc(T(key)) + '</h2>' + (meta ? '<span class="a-meta">' + meta + '</span>' : '') + '</header>';
  };

  /* ---------- link graph ---------- */
  function graphModel() {
    var nodes = [], edges = [];
    var add = function (id, label, kind, x, y, extra) { nodes.push(Object.assign({ id: id, label: label, kind: kind, x: x, y: y }, extra || {})); };
    add('adam', 'ADAM MARKOCKI', 'center', 500, 270);
    add('terra', 'Terra Cracovianum', 'org', 310, 165, { go: 'ops' });
    add('uek', 'Krakow Univ. of Economics', 'org', 330, 395, { go: 'timeline' });
    add('wise', 'UEK Honors WISE', 'org', 140, 455, { go: 'dossier' });
    add('parl', 'Student Parliament', 'org', 150, 345, { go: 'dossier' });
    add('apple', 'Swift Student Challenge', 'award', 650, 38, { go: 'timeline' });
    /* projects on an even arc to the right of the subject: scales to any count without collisions */
    var np = S.projects.length, a0 = -62, a1 = 78;
    S.projects.forEach(function (p, i) {
      var ang = (np > 1 ? a0 + (a1 - a0) * i / (np - 1) : 0) * Math.PI / 180;
      add('p' + i, p.name, 'proj', 500 + Math.cos(ang) * 370, 270 + Math.sin(ang) * 215, { go: 'assets', row: 'p' + i });
      edges.push(['adam', 'p' + i]);
    });
    var tools = S.collab ? S.collab.items : [];
    var tspots = [[95, 250], [80, 150], [150, 62], [300, 32], [450, 52], [540, 135]];   /* fanned so labels never collide */
    tools.forEach(function (t, i) {
      var sp = tspots[i] || [310 + Math.cos(3.4 + i * 0.5) * 230, 165 + Math.sin(3.4 + i * 0.5) * 130];
      add('t' + i, L(t.name), 'tool', sp[0], sp[1], { url: t.links[0].url });
      edges.push(['terra', 't' + i]);
    });
    edges.push(['adam', 'terra'], ['adam', 'uek'], ['uek', 'wise'], ['uek', 'parl'], ['adam', 'apple']);
    var award = S.projects.findIndex(function (p) { return p.badge; });
    if (award > -1) edges.push(['apple', 'p' + award, 'award']);
    /* nudge overlapping labels apart (estimated label boxes below each node) */
    var box = function (n) {
      var w = Math.min(260, String(n.label).length * (n.kind === 'tool' ? 6 : 7) + 8), ly = n.kind === 'center' ? 52 : n.kind === 'tool' ? 20 : 27;
      return { x0: n.x - w / 2, x1: n.x + w / 2, y0: n.y - 12, y1: n.y + ly + 4 };
    };
    for (var pass = 0; pass < 40; pass++) {
      var moved = false;
      for (var i = 0; i < nodes.length; i++) for (var j = i + 1; j < nodes.length; j++) {
        var A = box(nodes[i]), B = box(nodes[j]);
        if (A.x0 < B.x1 && B.x0 < A.x1 && A.y0 < B.y1 && B.y0 < A.y1) {
          var mv = nodes[j].kind === 'center' ? nodes[i] : nodes[j], other = mv === nodes[j] ? nodes[i] : nodes[j];
          mv.y += mv.y >= other.y ? 6 : -6; mv.y = Math.max(20, Math.min(490, mv.y)); moved = true;
        }
      }
      if (!moved) break;
    }
    return { nodes: nodes, edges: edges };
  }
  function sGraph() {
    return '<section class="a-sec" id="a-graph" data-a-sec="overview">' +
      '<article class="a-card a-graphcard"><div class="a-card-head"><div><h3>' + esc(T('atlas.graph')) + '</h3><p class="a-note">' + esc(T('atlas.graph.sub')) + '</p></div>' +
      '<ul class="a-legend"><li><i class="lg-org"></i>' + esc(T('atlas.legend.org')) + '</li><li><i class="lg-proj"></i>' + esc(T('atlas.legend.proj')) + '</li><li><i class="lg-award"></i>' + esc(T('atlas.legend.award')) + '</li></ul></div>' +
      '<div class="a-scroll"><svg class="a-graph" data-graph viewBox="0 0 1000 520" role="img" aria-label="' + esc(T('atlas.graph')) + '"></svg></div></article></section>';
  }
  function drawGraph() {
    var svg = $('[data-graph]'); if (!svg) return;
    var m = graphModel(), byId = {};
    m.nodes.forEach(function (n) { byId[n.id] = n; n.nb = {}; n.nb[n.id] = 1; });
    var html = '<g class="g-edges">';
    m.edges.forEach(function (e, i) {
      var a = byId[e[0]], b = byId[e[1]]; a.nb[b.id] = 1; b.nb[a.id] = 1;
      var len = Math.hypot(b.x - a.x, b.y - a.y);
      html += '<line class="g-edge' + (e[2] ? ' g-' + e[2] : '') + '" data-a="' + a.id + '" data-b="' + b.id + '" x1="' + a.x + '" y1="' + a.y + '" x2="' + b.x + '" y2="' + b.y + '" style="--len:' + len.toFixed(0) + ';--d:' + (i * 35) + 'ms"/>';
    });
    html += '</g><g class="g-nodes">';
    m.nodes.forEach(function (n) {
      var shape;
      if (n.kind === 'center') shape = '<circle r="26" class="g-center"/><circle r="34" class="g-halo"/><text class="g-in" dy="4">AM</text>';
      else if (n.kind === 'org') shape = '<circle r="11" fill="' + C.org + '"/>';
      else if (n.kind === 'award') shape = '<rect x="-10" y="-10" width="20" height="20" transform="rotate(45)" fill="' + C.award + '"/>';
      else if (n.kind === 'proj') shape = '<rect x="-10" y="-10" width="20" height="20" rx="4" fill="' + C.proj + '"/>';
      else shape = '<rect x="-6" y="-6" width="12" height="12" rx="2" fill="none" stroke="' + C.proj + '" stroke-width="2"/>';
      var ly = n.kind === 'center' ? 52 : n.kind === 'tool' ? 20 : 27;
      html += '<g class="g-node g-' + n.kind + '" data-id="' + n.id + '" transform="translate(' + n.x.toFixed(1) + ',' + n.y.toFixed(1) + ')" tabindex="0" role="button" aria-label="' + esc(n.label) + '">' +
        '<circle r="22" class="g-hit"/>' + shape + '<text class="g-label' + (n.kind === 'tool' ? ' g-small' : '') + '" y="' + ly + '">' + esc(n.label) + '</text></g>';
    });
    svg.innerHTML = html + '</g>';
    var hl = function (id) {
      svg.classList.toggle('hl', !!id);
      $$('.g-node', svg).forEach(function (g) { g.classList.toggle('on', !!id && !!byId[id].nb[g.dataset.id]); });
      $$('.g-edge', svg).forEach(function (l) { l.classList.toggle('on', !!id && (l.dataset.a === id || l.dataset.b === id)); });
    };
    $$('.g-node', svg).forEach(function (g) {
      var n = byId[g.dataset.id];
      g.addEventListener('mouseenter', function () { hl(n.id); });
      g.addEventListener('mouseleave', function () { hl(null); });
      g.addEventListener('focus', function () { hl(n.id); });
      g.addEventListener('blur', function () { hl(null); });
      var act = function () {
        if (n.url) return window.open(n.url, '_blank', 'noopener');
        if (n.row) { state.open[n.row] = true; renderAssetRows(); }
        if (n.go) go(n.go, n.row ? '[data-row="' + n.row + '"]' : null);
      };
      g.addEventListener('click', act);
      g.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); act(); } });
    });
  }

  /* ---------- 02 assets ---------- */
  function statusPill(s) {
    var map = { award: ['◆', 'award'], live: ['●', 'live'], beta: ['◐', 'beta'], oss: ['◇', 'oss'], soon: ['○', 'soon'] }, m = map[s] || map.live;
    return '<span class="a-pill a-' + m[1] + '">' + m[0] + ' ' + esc(T('atlas.status.' + m[1])) + '</span>';
  }
  function sAssets() {
    var chips = [['all', T('atlas.filter.all')], ['ios', 'iOS'], ['mac', T('atlas.filter.desktop')]].map(function (c) {
      return '<button type="button" class="a-chipbtn" data-filter="' + c[0] + '" aria-pressed="' + (state.filter === c[0]) + '">' + esc(c[1]) + '</button>';
    }).join('');
    var th = function (k, key) { return '<th scope="col"><button type="button" data-sort="' + k + '">' + esc(T(key)) + '<span class="a-sort"></span></button></th>'; };
    return '<section class="a-sec" id="a-assets" data-a-sec="assets">' + head('assets', '02', 'atlas.assets', esc(plural('atlas.pl.records', S.projects.length))) +
      '<article class="a-card a-tablecard"><div class="a-toolbar">' + chips + '</div>' +
      '<div class="a-scroll"><table class="a-table"><thead><tr>' + th('name', 'atlas.col.name') + th('type', 'atlas.col.type') + th('platform', 'atlas.col.platform') + th('status', 'atlas.col.status') +
      '<th scope="col">' + esc(T('atlas.col.links')) + '</th></tr></thead><tbody data-assets></tbody></table></div></article></section>';
  }
  function renderAssetRows() {
    var tb = $('[data-assets]'); if (!tb) return;
    var rows = S.projects.map(function (p, i) { return { p: p, id: 'p' + i, name: p.name, type: L(p.kind), platform: p.platform || '', status: p.status || 'live' }; });
    rows = rows.filter(function (r) { return state.filter === 'all' || (state.filter === 'ios' ? /iOS/.test(r.platform) : /mac|desktop/i.test(r.platform)); });
    if (state.sort.key) {
      var order = { award: 0, live: 1, oss: 2, beta: 3, soon: 4 };
      rows.sort(function (a, b) {
        var x = a[state.sort.key], y = b[state.sort.key];
        if (state.sort.key === 'status') { x = order[x]; y = order[y]; }
        return (x > y ? 1 : x < y ? -1 : 0) * state.sort.dir;
      });
    }
    tb.innerHTML = rows.map(function (r) {
      var open = !!state.open[r.id];
      var links = (r.p.links || []).map(function (l) { return ext(l.url, /^[\w.-]+\.[a-z]{2,}$/i.test(l.label) ? T('work.site') : l.label, 'a-link sm'); }).join('');
      return '<tr class="a-row' + (open ? ' open' : '') + '" data-row="' + r.id + '" tabindex="0" aria-expanded="' + open + '">' +
        '<td><span class="a-namecell"><img src="' + esc(r.p.image) + '" alt="" width="28" height="28" loading="lazy"><b>' + esc(r.name) + '</b></span></td>' +
        '<td>' + esc(r.type) + '</td><td class="mono">' + esc(r.platform) + '</td><td>' + statusPill(r.status) + '</td><td class="a-links">' + links + '</td></tr>' +
        '<tr class="a-detail"' + (open ? '' : ' hidden') + '><td colspan="5">' + esc(L(r.p.desc)) + (r.p.badge ? ' <span class="amber">◆ ' + esc(T('toast.ssc')) + '</span>' : '') + '</td></tr>';
    }).join('');
    $$('.a-row', tb).forEach(function (tr) {
      var toggle = function (e) {
        if (e.target.closest('a')) return;
        var open = !state.open[tr.dataset.row]; state.open[tr.dataset.row] = open;
        tr.classList.toggle('open', open); tr.setAttribute('aria-expanded', open);
        var det = tr.nextElementSibling; if (det) det.hidden = !open;
      };
      tr.addEventListener('click', toggle);
      tr.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(e); } });
    });
    $$('[data-sort]').forEach(function (b) {
      var on = state.sort.key === b.dataset.sort;
      b.closest('th').setAttribute('aria-sort', on ? (state.sort.dir > 0 ? 'ascending' : 'descending') : 'none');
      $('.a-sort', b).textContent = on ? (state.sort.dir > 0 ? '▲' : '▼') : '↕';
    });
  }

  /* ---------- 03 operations ---------- */
  function sOps() {
    var Cb = S.collab; if (!Cb) return '';
    var rows = Cb.items.map(function (t, i) {
      return '<tr><td><span class="a-namecell"><span class="a-tico">' + (ICON[t.icon] ? ico(t.icon) : ico('ops')) + '</span><b>' + esc(L(t.name)) + '</b></span><span class="a-rowdesc">' + esc(L(t.desc)) + '</span></td>' +
        '<td>' + esc(L(t.kind)) + '</td><td class="a-links">' + t.links.map(function (l) { return ext(l.url, L(l.label), 'a-link sm'); }).join('') + '</td></tr>';
    }).join('');
    return '<section class="a-sec" id="a-ops" data-a-sec="ops">' + head('ops', '03', 'atlas.ops', esc(plural('atlas.pl.tools', Cb.items.length)) + ' · LIVE') +
      '<article class="a-card a-tablecard"><div class="a-opshead"><img class="a-crest" src="' + esc(Cb.logo) + '" alt="" width="48" height="48"><p>' + esc(T('collab.text')) + '</p>' + ext(Cb.url, T('collab.all'), 'a-btn ghost') + '</div>' +
      '<div class="a-scroll"><table class="a-table a-ops"><thead><tr><th scope="col">' + esc(T('atlas.col.name')) + '</th><th scope="col">' + esc(T('atlas.col.type')) + '</th><th scope="col">' + esc(T('atlas.col.links')) + '</th></tr></thead><tbody>' + rows + '</tbody></table></div></article></section>';
  }

  /* ---------- 04 signals ---------- */
  function sSignals() {
    return '<section class="a-sec" id="a-signals" data-a-sec="signals">' + head('signals', '04', 'atlas.signals', 'SRC: GITHUB · ' + esc(S.github.toUpperCase())) +
      '<div class="a-grid">' +
        '<article class="a-card span-8"><div class="a-card-head"><h3>' + esc(T('atlas.weekly')) + '</h3><span class="a-readout mono" data-weekread></span></div><div class="a-chart" data-weekly></div></article>' +
        '<article class="a-card span-4 a-stats" data-stats></article>' +
        sReview() +
        '<article class="a-card span-12"><div class="a-card-head"><h3>' + esc(T('atlas.daily')) + '</h3>' + ext('https://github.com/' + S.github, 'GitHub', 'a-link sm') + '</div><div class="a-heatwrap"><ul class="a-daylabels" data-daylabels></ul><div class="a-scroll" data-heatscroll><svg class="a-heat" data-heat></svg></div></div></article>' +
      '</div></section>';
  }
  function sReview() {
    var w = S.wrapped; if (!w) return '';
    var d = function (kind, n) { var x = kind === 'm' ? new Date(2026, n, 1) : new Date(2026, 10, 1 + ((n - new Date(2026, 10, 1).getDay()) + 7) % 7); return x.toLocaleDateString(lang(), kind === 'm' ? { month: 'long' } : { weekday: 'long' }); };
    var cap = function (s) { return s.charAt(0).toUpperCase() + s.slice(1); };
    var tile = function (k, v, cls) { return '<div class="a-rv-k' + (cls ? ' ' + cls : '') + '"><span>' + esc(k) + '</span><b class="mono">' + esc(v) + '</b></div>'; };
    return '<article class="a-card a-review span-12"><div class="a-card-head"><div><h3>' + esc(T('atlas.review')) + ' · ' + w.year + '</h3><p class="a-note">' + esc(T('atlas.review.sub')) + '</p></div>' +
      '<span class="a-chip a-sage">' + esc(T('atlas.class')) + ': ' + esc(w.power.toUpperCase()) + '</span></div>' +
      '<div class="a-rv-row">' +
        tile(T('w.commits'), fmtNum(w.commits)) + tile(T('atlas.rank'), w.rank, 'hi') + tile(T('w.streak'), w.streak + 'd') + tile(T('w.stars'), String(w.stars)) +
      '</div>' +
      '<div class="a-rv-low"><div class="a-rv-mix"><p class="a-rv-l">' + esc(T('w.langs')) + '</p><div class="a-mix-bar">' +
        w.languages.map(function (l, i) { return '<i style="flex:' + l[1] + ';background:' + ['#4c90f0', '#29a16a', '#d68a2e', '#8f99a8', '#5d6b7d'][i % 5] + '"></i>'; }).join('') + '</div>' +
        '<ul class="a-rv-legend">' + w.languages.map(function (l, i) { return '<li><i style="background:' + ['#4c90f0', '#29a16a', '#d68a2e', '#8f99a8', '#5d6b7d'][i % 5] + '"></i>' + esc(l[0]) + ' <em class="mono">' + l[1] + '%</em></li>'; }).join('') + '</ul></div>' +
        '<div class="a-rv-peak"><p class="a-rv-l">' + esc(T('atlas.peak')) + '</p><b>' + esc(cap(d('m', w.bestMonth))) + '</b><span>' + esc(cap(d('d', w.bestDay))) + '</span>' +
        ext(w.source.url, w.source.label, 'a-link sm') + '</div></div></article>';
  }
  function drawSignals() {
    var days = App.heat.days;
    var wk = $('[data-weekly]'), st = $('[data-stats]'), hm = $('[data-heat]');
    if (!wk) return;
    if (!days || !days.length) {
      if (App.heat.total === -1) { wk.innerHTML = '<p class="a-empty">' + esc(T('code.error')) + '</p>'; if (st) st.innerHTML = ''; }
      return;
    }
    var weeks = [];
    for (var i = 0; i < days.length; i += 7) {
      var chunk = days.slice(i, i + 7);
      weeks.push({ date: chunk[0].date, n: chunk.reduce(function (a, d) { return a + d.count; }, 0) });
    }
    /* area chart */
    var W = 760, H = 220, P = { l: 40, r: 12, t: 14, b: 26 }, max = Math.max.apply(null, weeks.map(function (w) { return w.n; })) || 1;
    var nice = Math.ceil(max / 50) * 50 || 10;
    var x = function (i) { return P.l + i * (W - P.l - P.r) / Math.max(1, weeks.length - 1); };
    var y = function (v) { return H - P.b - v / nice * (H - P.t - P.b); };
    var line = weeks.map(function (w, i) { return (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(w.n).toFixed(1); }).join('');
    var area = line + 'L' + x(weeks.length - 1).toFixed(1) + ' ' + y(0) + 'L' + x(0) + ' ' + y(0) + 'Z';
    var grid = [0, nice / 2, nice].map(function (v) { return '<line class="c-grid" x1="' + P.l + '" x2="' + (W - P.r) + '" y1="' + y(v) + '" y2="' + y(v) + '"/><text class="c-ax" x="' + (P.l - 8) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + v + '</text>'; }).join('');
    var lastM = -1, ticks = '';
    weeks.forEach(function (w, i) {
      var m = new Date(w.date + 'T00:00:00').getMonth();
      if (m !== lastM && i > 0) ticks += '<text class="c-ax" x="' + x(i) + '" y="' + (H - 8) + '" text-anchor="middle">' + esc(new Date(w.date + 'T00:00:00').toLocaleDateString(lang(), { month: 'short' })) + '</text>';
      lastM = m;
    });
    wk.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" class="a-area" role="img" aria-label="' + esc(T('atlas.weekly')) + '"><defs><linearGradient id="ag" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4c90f0" stop-opacity=".35"/><stop offset="1" stop-color="#4c90f0" stop-opacity="0"/></linearGradient></defs>' +
      grid + ticks + '<path class="c-area" d="' + area + '"/><path class="c-line" d="' + line + '"/><line class="c-cross" y1="' + P.t + '" y2="' + y(0) + '" x1="-10" x2="-10"/><circle class="c-dot" r="4" cx="-10" cy="-10"/><rect class="c-hit" x="' + P.l + '" y="0" width="' + (W - P.l - P.r) + '" height="' + H + '"/></svg>';
    var svg = $('svg', wk), cross = $('.c-cross', svg), dot = $('.c-dot', svg), read = $('[data-weekread]');
    var idle = T('atlas.total') + ' · ' + fmtNum(App.heat.total > 0 ? App.heat.total : weeks.reduce(function (a, w) { return a + w.n; }, 0));
    read.textContent = idle;
    $('.c-hit', svg).addEventListener('pointermove', function (e) {
      var r = svg.getBoundingClientRect(), px = (e.clientX - r.left) / r.width * W;
      var i = Math.max(0, Math.min(weeks.length - 1, Math.round((px - P.l) / ((W - P.l - P.r) / Math.max(1, weeks.length - 1)))));
      cross.setAttribute('x1', x(i)); cross.setAttribute('x2', x(i)); dot.setAttribute('cx', x(i)); dot.setAttribute('cy', y(weeks[i].n));
      read.textContent = T('atlas.week') + ' ' + fmtDate(weeks[i].date) + ' · ' + fmtNum(weeks[i].n);
    });
    $('.c-hit', svg).addEventListener('pointerleave', function () { cross.setAttribute('x1', -10); cross.setAttribute('x2', -10); dot.setAttribute('cx', -10); read.textContent = idle; });
    /* stats */
    var last7 = days.slice(-7).reduce(function (a, d) { return a + d.count; }, 0), streak = 0, run = 0, best = days[0];
    days.forEach(function (d) { run = d.count > 0 ? run + 1 : 0; streak = Math.max(streak, run); if (d.count > best.count) best = d; });
    var total = App.heat.total > 0 ? App.heat.total : days.reduce(function (a, d) { return a + d.count; }, 0);
    st.innerHTML = '<h3>' + esc(T('atlas.nav.signals')) + '</h3><dl class="a-statlist">' +
      '<div><dt>' + esc(T('atlas.total')) + '</dt><dd class="mono" data-count="' + total + '">' + fmtNum(total) + '</dd></div>' +
      '<div><dt>' + esc(T('atlas.last7')) + '</dt><dd class="mono">' + fmtNum(last7) + '</dd></div>' +
      '<div><dt>' + esc(T('atlas.streak')) + '</dt><dd class="mono">' + streak + ' <small>' + esc(T('atlas.days')) + '</small></dd></div>' +
      '<div><dt>' + esc(T('atlas.best')) + '</dt><dd class="mono">' + fmtNum(best.count) + ' <small>' + esc(fmtDate(best.date)) + '</small></dd></div></dl>';
    /* heatmap: real pixel cells, day labels pinned, opens on the most recent weeks */
    var hs = $('[data-heatscroll]'), gap = 3, first = new Date(days[0].date + 'T00:00:00').getDay(), cols = Math.ceil((days.length + first) / 7);
    var avail = hs.clientWidth || 700, cell = Math.max(11, Math.min(20, Math.floor(avail / cols) - gap)), step = cell + gap, top = 18;
    var colors = ['#252a31', '#184a90', '#215db0', '#2d72d2', '#8abbff'], cells = '', months = '', lastM = -1, lastX = -99;
    days.forEach(function (d, k) {
      var c = Math.floor((k + first) / 7), r = (k + first) % 7, dt = new Date(d.date + 'T00:00:00');
      cells += '<rect x="' + (c * step) + '" y="' + (top + r * step) + '" width="' + cell + '" height="' + cell + '" rx="2" fill="' + colors[d.level] + '"><title>' + esc(fmtDate(d.date)) + ' · ' + d.count + '</title></rect>';
      if (dt.getMonth() !== lastM) {
        var mx = (r === 0 ? c : c + 1) * step;
        if (mx - lastX > 30 && mx < cols * step - 20) { months += '<text class="c-ax" x="' + mx + '" y="11">' + esc(dt.toLocaleDateString(lang(), { month: 'short' })) + '</text>'; lastX = mx; }
        lastM = dt.getMonth();
      }
    });
    var wpx = cols * step - gap, hpx = top + 7 * step - gap;
    hm.setAttribute('width', wpx); hm.setAttribute('height', hpx); hm.setAttribute('viewBox', '0 0 ' + wpx + ' ' + hpx);
    hm.innerHTML = months + cells;
    var dl = $('[data-daylabels]');
    if (dl) {
      dl.style.paddingTop = top + 'px';
      dl.innerHTML = [0, 1, 2, 3, 4, 5, 6].map(function (r) {
        var dt = new Date(2026, 10, 1 + r + (7 - new Date(2026, 10, 1).getDay()) % 7);   /* a Sunday + r */
        return '<li style="height:' + step + 'px;line-height:' + cell + 'px">' + (r % 2 ? esc(dt.toLocaleDateString(lang(), { weekday: 'short' })) : '') + '</li>';
      }).join('');
    }
    pinRight(hs);
    /* KPI sparkline */
    var sp = root.querySelector('.a-spark');
    if (sp) {
      var sx = function (i) { return i * 120 / Math.max(1, weeks.length - 1); }, sy = function (v) { return 26 - v / nice * 24; };
      var sx2 = function (i) { return i * 120 / Math.max(1, weeks.length - 1); }, sy2 = function (v) { return 40 - v / nice * 30; };
      var ln = weeks.map(function (w, i) { return (i ? 'L' : 'M') + sx2(i).toFixed(1) + ' ' + sy2(w.n).toFixed(1); }).join('');
      sp.innerHTML = '<defs><linearGradient id="kg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4c90f0" stop-opacity=".28"/><stop offset="1" stop-color="#4c90f0" stop-opacity="0"/></linearGradient></defs>' +
        '<path d="' + ln + 'L120 40L0 40Z" fill="url(#kg)"/><path d="' + ln + '" fill="none" stroke="#4c90f0" stroke-width="1.2" vector-effect="non-scaling-stroke"/>';
      var dl = root.querySelector('[data-delta]'); if (dl) dl.textContent = '+' + fmtNum(last7) + ' · 7d';
      var sb = root.querySelector('[data-sub="signals"]'); if (sb) sb.textContent = railSub('signals');
      var up = root.querySelector('[data-updated]'); if (up) up.textContent = T('atlas.updated') + ' ' + fmtDate(days[days.length - 1].date);
    }
    var k = root.querySelector('[data-kpi="contrib"] .a-kpi-num');
    if (k && total) { k.dataset.count = total; if (k.dataset.done) k.textContent = fmtNum(total); }
  }

  /* ---------- 05 timeline ---------- */
  function parseSpan(str) {
    var now = new Date(), s = String(str).toLowerCase(), parts = s.split(/\s*[—–-]\s*/);
    var read = function (p) {
      var y = (p.match(/\d{4}/) || [])[0], m = (p.match(/[a-z]{3}/) || [])[0];
      return { y: y ? +y : null, m: m in MONTHS ? MONTHS[m] : null, now: /now|obecnie|aujourd/.test(p) };
    };
    var a = read(parts[0]), b = parts[1] ? read(parts[1]) : null;
    if (!a.y && b && b.y) a.y = b.y;
    if (b && !b.y && !b.now) b.y = a.y;
    var start = new Date(a.y, a.m != null ? a.m : 0, 1);
    var end = !b ? new Date(a.y, a.m != null ? a.m + 1 : 12, 0) : b.now ? now : new Date(b.y, b.m != null ? b.m + 1 : 12, 0);
    return { start: start, end: end, point: !b && a.m == null, ongoing: !!(b && b.now) };
  }
  function timelineItems() {
    var items = [];
    (S.journey || []).forEach(function (j) {
      if (j.next || j.between) return;
      var sp = parseSpan(L(j.when).split('·')[0]);
      var lane = j.gold ? 'award' : /education|liceum|lycée|school|relations|stosunki/i.test(L(j.title) + ' ' + j.icon) || j.icon === 'book' || j.icon === 'globe' ? 'edu' : 'work';
      items.push({ label: L(j.title), sub: L(j.text), lane: lane, span: sp, point: lane === 'award' });
    });
    (S.cv && S.cv.experience || []).forEach(function (e) {
      if (/terra/i.test(e.place)) return;
      items.push({ label: L(e.title) + ' · ' + e.place, sub: e.years, lane: 'work', span: parseSpan(e.years) });
    });
    var order = { award: 0, work: 1, edu: 2 };
    return items.sort(function (a, b) { return order[a.lane] - order[b.lane] || b.span.start - a.span.start; });
  }
  function sTimeline() {
    return '<section class="a-sec" id="a-timeline" data-a-sec="timeline">' + head('timeline', '05', 'atlas.timeline', (function () { var ys = timelineItems().map(function (it) { return it.span.start.getFullYear(); }).filter(function (y) { return y > 1900; }); return ys.length ? Math.min.apply(null, ys) + ' — ' + (new Date().getFullYear() + 1) : ''; })()) +
      '<article class="a-card"><div class="a-card-head"><span class="a-readout mono" data-tlread></span>' +
      '<ul class="a-legend"><li><i class="lg-award"></i>' + esc(T('atlas.lane.award')) + '</li><li><i class="lg-proj"></i>' + esc(T('atlas.lane.work')) + '</li><li><i class="lg-org"></i>' + esc(T('atlas.lane.edu')) + '</li></ul></div>' +
      '<div class="a-tlwrap"><ul class="a-tl-labels" data-tllabels></ul><div class="a-scroll" data-tlscroll><svg class="a-tl" data-tl></svg></div></div></article></section>';
  }
  function drawTimeline() {
    var svg = $('[data-tl]'), sc = $('[data-tlscroll]'), lab = $('[data-tllabels]'); if (!svg || !sc) return;
    var items = timelineItems().filter(function (it) { return !isNaN(it.span.start) && !isNaN(it.span.end); }), R = 30, top = 30, pad = 10;
    var Y0 = Math.min.apply(null, items.map(function (it) { return it.span.start.getFullYear(); }).concat([new Date().getFullYear()]));
    var Y1 = Math.max.apply(null, items.map(function (it) { return it.span.end.getFullYear(); }).concat([new Date().getFullYear()])) + 1;
    var W = Math.max(sc.clientWidth || 700, 640), H = top + items.length * R + 10, now = new Date();
    var x = function (d) { return pad + (d.getFullYear() + d.getMonth() / 12 + d.getDate() / 365 - Y0) / (Y1 - Y0) * (W - pad * 2 - 6); };
    var col = { award: C.award, work: C.proj, edu: C.org };
    var g = '';
    for (var yr = Y0; yr <= Y1; yr++) {
      var xx = x(new Date(yr, 0, 1));
      g += '<line class="c-grid" x1="' + xx + '" x2="' + xx + '" y1="' + (top - 8) + '" y2="' + (H - 4) + '"/>' + (yr < Y1 ? '<text class="c-ax" x="' + (xx + 4) + '" y="14">' + yr + '</text>' : '');
    }
    var tx = x(now);
    g += '<line class="c-today" x1="' + tx + '" x2="' + tx + '" y1="' + (top - 10) + '" y2="' + (H - 4) + '"/><text class="c-ax c-todayl" x="' + (tx + 4) + '" y="' + (H - 6) + '">' + esc(T('atlas.today')) + '</text>';
    items.forEach(function (it, i) {
      var cy = top + i * R + R / 2, x1 = x(it.span.start), x2 = Math.max(x1 + 6, x(it.span.end));
      g += '<g class="tl-row" data-i="' + i + '" tabindex="0" aria-label="' + esc(it.label) + '"><rect class="tl-band" x="0" y="' + (cy - R / 2) + '" width="' + W + '" height="' + R + '"/>';
      if (it.point) {
        g += '<rect x="' + (x1 - 7) + '" y="' + (cy - 7) + '" width="14" height="14" transform="rotate(45 ' + x1 + ' ' + cy + ')" fill="' + col[it.lane] + '"/>';
      } else {
        var past = Math.min(x2, tx);
        if (past > x1) g += '<rect class="tl-bar" x="' + x1 + '" y="' + (cy - 6) + '" width="' + Math.max(4, past - x1) + '" height="12" rx="3" fill="' + col[it.lane] + '"/>';
        if (x2 > tx) g += '<rect class="tl-future" x="' + Math.max(x1, tx) + '" y="' + (cy - 6) + '" width="' + (x2 - Math.max(x1, tx)) + '" height="12" rx="3" stroke="' + col[it.lane] + '"/>';
        if (it.span.ongoing) g += '<circle class="tl-pulse" cx="' + tx + '" cy="' + cy + '" r="4" fill="' + col[it.lane] + '"/>';
      }
      g += '</g>';
    });
    svg.setAttribute('width', W); svg.setAttribute('height', H); svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.innerHTML = g;
    lab.style.paddingTop = top + 'px';
    lab.innerHTML = items.map(function (it, i) {
      return '<li data-i="' + i + '" title="' + esc(it.label) + '"><i style="background:' + col[it.lane] + '"></i><span>' + esc(it.label) + '</span></li>';
    }).join('');
    var read = $('[data-tlread]'), idle = plural('atlas.pl.events', items.length);
    read.textContent = idle;
    var fmtM = function (d) { return d.toLocaleDateString(lang(), { month: 'short', year: 'numeric' }); };
    var hl = function (i) {
      $$('.tl-row', svg).forEach(function (r) { r.classList.toggle('hl', +r.dataset.i === i); });
      $$('li', lab).forEach(function (l) { l.classList.toggle('hl', +l.dataset.i === i); });
      if (i < 0) { read.textContent = idle; return; }
      var it = items[i];
      read.textContent = it.label + ' · ' + (it.point ? it.span.start.getFullYear() : fmtM(it.span.start) + ' — ' + (it.span.ongoing ? T('atlas.today') : fmtM(it.span.end)));
    };
    $$('.tl-row', svg).concat($$('li', lab)).forEach(function (r) {
      var i = +r.dataset.i;
      r.addEventListener('pointerenter', function () { hl(i); }); r.addEventListener('pointerdown', function () { hl(i); }); r.addEventListener('focus', function () { hl(i); });
      r.addEventListener('mouseleave', function () { hl(-1); });
    });
    pinRight(sc);
  }

  /* open wide charts on the most recent data; fade the edge that has more to scroll */
  function pinRight(el) {
    if (!el) return;
    var fade = function () {
      el.classList.toggle('can-left', el.scrollLeft > 4);
      el.classList.toggle('can-right', el.scrollLeft < el.scrollWidth - el.clientWidth - 4);
    };
    if (!el.dataset.pinned) { el.dataset.pinned = '1'; el.addEventListener('scroll', fade, { passive: true }); }
    requestAnimationFrame(function () { el.scrollLeft = el.scrollWidth; fade(); });
  }

  /* ---------- 06 dossier ---------- */
  function sDossier() {
    var cv = S.cv || {}, rd = function (t) { return '<span class="rd">' + esc(t) + '</span>'; };
    var exp = (cv.experience || []).map(function (e) { return '<li><span><b>' + rd(L(e.title)) + '</b> · ' + rd(e.place) + '</span><span class="mono dim">' + rd(e.years) + '</span></li>'; }).join('');
    var act = (cv.activities || []).map(function (a) { return '<li><b>' + rd(L(a.name)) + '</b><span class="dim">' + rd(L(a.role)) + '</span></li>'; }).join('');
    var lng = (cv.languages || []).map(function (l) { return '<li><b>' + rd(L(l.name)) + '</b><span class="mono dim">' + rd(L(l.level)) + '</span></li>'; }).join('');
    var cert = (cv.certificates || []).map(function (c) { return '<li>' + rd(c) + '</li>'; }).join('');
    var dc = state.declassified;
    return '<section class="a-sec" id="a-dossier" data-a-sec="dossier">' + head('dossier', '06', 'atlas.dossier', 'FILE AM-2026-CV') +
      '<article class="a-card a-file' + (dc ? ' open' : '') + '">' +
        '<div class="a-filehead"><span class="a-stamp ' + (dc ? 'ok' : '') + '">' + esc(T(dc ? 'atlas.declassified' : 'atlas.restricted')) + '</span>' +
        '<p class="a-note">' + esc(dc ? T('atlas.cleared') : T('atlas.redacted')) + '</p>' +
        (dc ? '' : '<button type="button" class="a-btn" data-declassify>' + esc(T('atlas.declassify')) + '</button>') + '</div>' +
        '<div class="a-filebody"><span class="a-scanline"></span>' +
          '<section><h4>' + esc(T('cv.experience')) + '</h4><ul class="a-rows">' + exp + '</ul></section>' +
          '<section><h4>' + esc(T('cv.activities')) + '</h4><ul class="a-rows stack">' + act + '</ul></section>' +
          '<section><h4>' + esc(T('cv.languages')) + '</h4><ul class="a-rows">' + lng + '</ul></section>' +
          '<section class="wide"><h4>' + esc(T('cv.certificates')) + '</h4><ul class="a-cert">' + cert + '</ul></section>' +
        '</div></article></section>';
  }
  function declassify(instant) {
    if (state.declassified) return;
    state.declassified = true;
    var file = $('.a-file'); if (!file) return;
    var body = $('.a-filebody', file), h = body.offsetHeight || 1;
    $$('.rd', body).forEach(function (r) { r.style.setProperty('--d', Math.round((r.offsetTop / h) * 1100) + 'ms'); });
    var done = function () {
      var stamp = $('.a-stamp', file); stamp.textContent = T('atlas.declassified'); stamp.classList.add('ok');
      var dsub = $('[data-sub="dossier"]'); if (dsub) dsub.textContent = railSub('dossier');
      $('.a-note', file).textContent = T('atlas.cleared');
      var b = $('[data-declassify]', file); if (b) b.remove();
    };
    if (instant || reduce.matches) { file.classList.add('open', 'nomotion'); done(); return; }
    file.classList.add('scanning');
    var sl = $('.a-scanline', file);
    if (sl && sl.animate) sl.animate([{ transform: 'translateY(-70px)', opacity: 1 }, { transform: 'translateY(' + h + 'px)', opacity: 1, offset: .95 }, { transform: 'translateY(' + h + 'px)', opacity: 0 }], { duration: 1250, easing: 'linear' });
    requestAnimationFrame(function () { file.classList.add('open'); });
    App.blip([330, 440, 660]);
    later(function () { done(); file.classList.remove('scanning'); }, 1300);
    if (App.once('declassify')) later(function () { App.toast(T('toast.title'), T('atlas.cleared'), 'star'); }, 900);
  }

  /* ---------- 07 contact ---------- */
  function sContact() {
    var email = S.email;
    var socials = S.socials.map(function (s) { return '<li><span class="mono dim">' + esc(s.label) + '</span>' + ext(s.url, s.url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''), 'a-link') + '</li>'; }).join('');
    return '<section class="a-sec" id="a-contact" data-a-sec="contact">' + head('contact', '07', 'atlas.channel', 'ENCRYPTED · TLS 1.3') +
      '<div class="a-grid"><article class="a-card a-term span-7"><div class="a-term-bar"><i></i><i></i><i></i><span>secure-channel — adam@krk</span></div>' +
        '<div class="a-term-body mono"><p><span class="pr">$</span> establish-contact --with adam --lang ' + lang() + '</p>' +
        '<p class="ok">→ ' + esc(T('contact.title')) + '</p><p class="dim">→ ' + esc(T('contact.text')) + '</p>' +
        '<p><span class="pr">$</span> <span class="a-caret"></span></p></div>' +
        (email ? '<div class="a-term-actions"><a class="a-btn" href="mailto:' + esc(email) + '">' + esc(T('contact.email')) + '</a><button type="button" class="a-btn ghost a-copy" data-copy><span class="a-ic">' + ico('copy') + '<svg class="ai a-check" viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10.5l4 4 8-9"/></svg></span>' + esc(T('atlas.copy')) + '</button><span class="mono dim">' + esc(email) + '</span></div>' : '') +
      '</article><article class="a-card span-5"><h3>Channels</h3><ul class="a-socials">' + socials + '</ul></article></div></section>';
  }

  /* ---------- 01 overview ---------- */
  function sOverview() {
    var langs = (S.cv && S.cv.languages || []).map(function (l) { return esc(L(l.name)) + ' <span class="dim">' + esc(L(l.level)) + '</span>'; }).join(' · ');
    var title = T('hero.title').replace(/<br\s*\/?>/gi, ' ');
    return '<section class="a-sec" id="a-overview" data-a-sec="overview">' + head('overview', '01', 'atlas.nav.overview', 'SUBJECT · AM-0001') +
      '<div class="a-grid">' +
        '<article class="a-card a-kpi a-status span-3"><span class="a-kpi-label">' + esc(T('atlas.status')) + '</span>' +
          '<b class="a-status-word">' + esc(T('atlas.statusval')) + '</b><span class="a-kpi-sub">' + esc(T('atlas.statussub')) + '</span></article>' +
        kpi(App.heat.total > 0 ? App.heat.total : 0, 'atlas.kpi.contrib', 'github.com/' + S.github, 'contrib') +
        kpi(S.projects.length, 'atlas.kpi.apps', 'iOS ' + S.projects.filter(function (p) { return /iOS/.test(p.platform || ''); }).length + ' · ' + T('atlas.filter.desktop') + ' ' + S.projects.filter(function (p) { return !/iOS/.test(p.platform || ''); }).length, 'apps') +
        kpi((S.cv && S.cv.languages || []).length, 'atlas.kpi.langs', 'PL · EN · FR') +
        '<article class="a-card a-subject span-5">' +
          '<div class="a-subj-top">' +
            '<div class="a-photo"><img src="' + esc(S.photo) + '" alt="Adam Markocki" width="132" height="132"><span class="a-ret"></span></div>' +
            '<div><span class="a-chip">' + esc(T('atlas.classification')) + '</span><h1>MARKOCKI, ADAM</h1><p class="a-sub">' + esc(title) + '</p></div>' +
          '</div>' +
          '<dl class="a-facts">' +
            '<dt>' + esc(T('atlas.base')) + '</dt><dd>Kraków, PL <span class="mono dim">50.06°N 19.94°E</span></dd>' +
            '<dt>' + esc(T('atlas.role')) + '</dt><dd>' + esc(T('atlas.roleval')) + '</dd>' +
            '<dt>' + esc(T('atlas.affiliation')) + '</dt><dd>Krakow University of Economics<br>Terra Cracovianum</dd>' +
            '<dt>' + esc(T('atlas.distinction')) + '</dt><dd class="amber">◆ ' + esc(T('toast.ssc')) + '</dd>' +
            '<dt>' + esc(T('atlas.kpi.langs')) + '</dt><dd>' + langs + '</dd>' +
          '</dl>' +
        '</article>' +
        sMix() +
        sGlobe() +
      '</div></section>';
  }
  function kpi(n, key, sub, id) {
    return '<article class="a-card a-kpi span-3"' + (id ? ' data-kpi="' + id + '"' : '') + '>' +
      (id === 'contrib' ? '<svg class="a-spark" viewBox="0 0 120 40" preserveAspectRatio="none" aria-hidden="true"></svg>' : '') +
      '<span class="a-kpi-label">' + esc(T(key)) + '</span>' +
      (id === 'contrib' ? '<span class="a-delta" data-delta></span>' : '') +
      '<b class="a-kpi-num mono" data-count="' + n + '">0</b><span class="a-kpi-sub">' + esc(sub) + '</span></article>';
  }

  /* shipped-work breakdown: one big number, a segmented bar, and the split */
  function sMix() {
    var ios = S.projects.filter(function (p) { return /iOS/.test(p.platform || ''); }).length;
    var mac = S.projects.length - ios, web = S.collab ? S.collab.items.length : 0, total = ios + mac + web;
    var parts = [['ios', ios, 'atlas.mix.ios', C.org], ['mac', mac, 'atlas.mix.mac', C.proj], ['web', web, 'atlas.mix.web', C.award]];
    var pct = function (n) { return total ? Math.round(n / total * 100) : 0; };
    return '<article class="a-card a-mix span-7">' +
      '<div class="a-card-head"><div><h3>' + esc(T('atlas.shipped')) + '</h3><p class="a-note">' + esc(T('atlas.mix.sub')) + '</p></div></div>' +
      '<div class="a-mix-hero"><b class="mono" data-count="' + total + '">0</b><span>' + esc(T('atlas.mix.unit')) + '</span></div>' +
      '<div class="a-mix-bar" role="img" aria-label="' + parts.map(function (p) { return T(p[2]) + ' ' + pct(p[1]) + '%'; }).join(', ') + '">' +
        parts.map(function (p) { return '<i style="flex:' + p[1] + ';background:' + p[3] + '"></i>'; }).join('') + '</div>' +
      '<ul class="a-mix-cols">' + parts.map(function (p) {
        return '<li><b class="mono">' + pct(p[1]) + '<small>%</small></b><span><i style="background:' + p[3] + '"></i>' + esc(T(p[2])) + '</span><em class="mono">' + p[1] + '</em></li>';
      }).join('') + '</ul></article>';
  }

  /* ---------- globe: area of operations ---------- */
  var PINS = {
    krk: { lat: 50.06, lon: 19.94, name: 'Kraków', kind: 'home',
      role: { en: 'Base of operations', pl: 'Baza operacyjna', fr: 'Base d’opérations' },
      links: [
        ['org', 'Krakow University of Economics', { en: 'International Relations · 2024 — 2027', pl: 'Stosunki międzynarodowe · 2024 — 2027', fr: 'Relations internationales · 2024 — 2027' }],
        ['org', 'Terra Cracovianum', { en: 'Co-founder & President', pl: 'Współzałożyciel i prezes', fr: 'Cofondateur et président' }],
        ['org', 'Kraków City Council', { en: 'Intern · Sep 2026', pl: 'Stażysta · wrz 2026', fr: 'Stagiaire · sept. 2026' }],
        ['proj', { en: 'Referendum & mayoral election maps', pl: 'Mapy referendum i wyborów prezydenta', fr: 'Cartes du référendum et des municipales' }, 'Terra Cracovianum']
      ] },
    par: { lat: 48.86, lon: 2.35, name: 'Paris', kind: 'loc', side: 'l',
      role: { en: 'Project location', pl: 'Miejsce projektu', fr: 'Lieu de projet' },
      links: [
        ['proj', { en: 'World Embassies map', pl: 'Mapa „Ambasady świata”', fr: 'Carte « Ambassades du monde »' }, 'Terra Cracovianum'],
        ['org', { en: 'French language', pl: 'Język francuski', fr: 'Langue française' }, 'A1–A2']
      ] },
    cup: { lat: 37.33, lon: -122.01, name: 'Cupertino', kind: 'award',
      role: { en: 'Award · Apple', pl: 'Nagroda · Apple', fr: 'Distinction · Apple' },
      links: [
        ['award', 'Swift Student Challenge 2026', { en: 'Winner', pl: 'Zwycięzca', fr: 'Lauréat' }],
        ['proj', 'SafePoland', { en: 'Winning iOS app', pl: 'Zwycięska aplikacja iOS', fr: 'App iOS lauréate' }]
      ] }
  };
  var ROUTES = [['krk', 'cup', 'award'], ['krk', 'par', 'loc']];
  var map = { t0: 0, raf: 0, lon0: 6, lat0: 28, target: null, drag: null, idle: 0, sel: 'krk', layers: { home: true, loc: true, award: true, routes: true }, pts: null, onscreen: true };
  var D2R = Math.PI / 180;
  var KIND_COL = { home: C.org, loc: C.org, award: C.award, org: C.org, proj: C.proj };

  function sGlobe() {
    var eye = '<svg viewBox="0 0 20 20" aria-hidden="true"><path class="eo" d="M1.5 10S5 4 10 4s8.5 6 8.5 6-3.5 6-8.5 6-8.5-6-8.5-6z"/><circle class="eo" cx="10" cy="10" r="2.5"/><path class="ec" d="M3 3l14 14"/></svg>';
    var layer = function (k, cls, key) {
      return '<li><span><i class="' + cls + '"></i>' + esc(T(key)) + '</span><button type="button" class="a-eye" data-layer="' + k + '" aria-pressed="true" aria-label="' + esc(T(key)) + '">' + eye + '</button></li>';
    };
    return '<article class="a-card a-cop span-12">' +
      '<div class="a-card-head"><div><h3>' + esc(T('atlas.map')) + '</h3><p class="a-note">' + esc(T('atlas.drag')) + '</p></div><span class="a-readout mono" data-readout></span></div>' +
      '<div class="a-cop-body">' +
        '<div class="a-globe" data-globe><canvas data-map></canvas><div class="a-glabels" data-glabels></div>' +
          '<div class="a-layers"><p>' + esc(T('atlas.layers')) + '</p><ul>' +
            layer('home', 'lg-home', 'atlas.legend.home') + layer('loc', 'lg-org', 'atlas.legend.loc') +
            layer('award', 'lg-award', 'atlas.legend.award') + layer('routes', 'lg-route', 'atlas.layer.routes') +
          '</ul></div></div>' +
        '<aside class="a-details" data-details aria-live="polite"></aside>' +
      '</div></article>';
  }

  function landPoints() {
    if (map.pts) return map.pts;
    var Wd = window.WORLD, pts = [];
    Wd.rows.forEach(function (row, ri) {
      var lat = Wd.latMax - ri * Wd.step, stride = Math.max(1, Math.round(1 / Math.max(0.12, Math.cos(lat * D2R))));
      for (var c = 0; c < Wd.cols; c += 1) {
        if (c % stride) continue;
        if (!((parseInt(row[c >> 2], 16) >> (3 - (c & 3))) & 1)) continue;
        var lon = -180 + Wd.step / 2 + c * Wd.step, cl = Math.cos(lat * D2R);
        pts.push(cl * Math.cos(lon * D2R), cl * Math.sin(lon * D2R), Math.sin(lat * D2R));
      }
    });
    map.pts = new Float32Array(pts);
    return map.pts;
  }
  function vec(lat, lon) { var cl = Math.cos(lat * D2R); return [cl * Math.cos(lon * D2R), cl * Math.sin(lon * D2R), Math.sin(lat * D2R)]; }
  /* orthographic: rotate by -lon0 around z, tilt by lat0 around y; x' > 0 faces the viewer */
  function rot(v) {
    var cl = Math.cos(-map.lon0 * D2R), sl = Math.sin(-map.lon0 * D2R), ct = Math.cos(map.lat0 * D2R), st = Math.sin(map.lat0 * D2R);
    var x = v[0] * cl - v[1] * sl, y = v[0] * sl + v[1] * cl, z = v[2];
    return [x * ct + z * st, y, -x * st + z * ct];
  }

  function renderDetails() {
    var box = $('[data-details]'); if (!box) return;
    var P = PINS[map.sel];
    var chip = { org: 'atlas.legend.org', proj: 'atlas.legend.proj', award: 'atlas.legend.award' };
    box.innerHTML = '<p class="a-details-k">' + esc(T('atlas.details')) + '</p>' +
      '<div class="a-details-h"><span class="a-dpin" style="background:' + KIND_COL[P.kind] + '"></span><div><h4>' + esc(L(P.name)) + '</h4>' +
      '<p class="mono dim">' + P.lat.toFixed(2) + '°N · ' + Math.abs(P.lon).toFixed(2) + '°' + (P.lon < 0 ? 'W' : 'E') + '</p></div></div>' +
      '<span class="a-pill ' + (P.kind === 'award' ? 'a-award' : 'a-beta') + '">' + esc(L(P.role)) + '</span>' +
      '<table class="a-dtable"><tbody>' + P.links.map(function (l) {
        return '<tr><td><i style="background:' + KIND_COL[l[0]] + '"></i></td><td><b>' + esc(L(l[1])) + '</b><span>' + esc(L(l[2])) + '</span></td><td><em>' + esc(T(chip[l[0]])) + '</em></td></tr>';
      }).join('') + '</tbody></table>' +
      '<div class="a-dnav">' + Object.keys(PINS).map(function (k) {
        return '<button type="button" data-goto="' + k + '" aria-pressed="' + (k === map.sel) + '">' + esc(L(PINS[k].name)) + '</button>';
      }).join('') + '</div>';
    $$('[data-goto]', box).forEach(function (b) { b.addEventListener('click', function () { selectPin(b.dataset.goto); }); });
  }
  function selectPin(k) {
    map.sel = k; renderDetails();
    var P = PINS[k];
    map.target = { lon: P.lon, lat: Math.max(-10, Math.min(45, P.lat - 12)) };
    map.idle = performance.now() + 6000;
    if (reduce.matches) { map.lon0 = map.target.lon; map.lat0 = map.target.lat; map.target = null; }
  }

  function drawMap() {
    var host = $('[data-globe]'), cv = $('[data-map]'); if (!host || !cv || !window.WORLD) return;
    var dpr = Math.min(2, window.devicePixelRatio || 1), W = host.clientWidth, H = Math.max(300, Math.min(560, Math.round(W * 0.72)));
    cv.width = W * dpr; cv.height = H * dpr; cv.style.height = H + 'px';
    var g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    var R = Math.min(W, H) * 0.44, cx = W / 2, cy = H / 2 + 4, pts = landPoints(), labels = $('[data-glabels]');
    var dot = Math.max(1, R / 170);
    if (!map.t0) map.t0 = performance.now();
    labels.innerHTML = Object.keys(PINS).map(function (k) {
      var P = PINS[k];
      return '<button type="button" class="a-glabel" data-pin="' + k + '"><i style="background:' + KIND_COL[P.kind] + '"></i>' + esc(L(P.name)) +
        (P.kind === 'home' ? '<em>' + esc(T('atlas.base')) + '</em>' : P.kind === 'award' ? '<em>SSC 2026</em>' : '') + '</button>';
    }).join('');
    $$('[data-pin]', labels).forEach(function (b) { b.addEventListener('click', function () { selectPin(b.dataset.pin); }); });
    renderDetails();
    var labNodes = {}; Object.keys(PINS).forEach(function (k) { labNodes[k] = labels.querySelector('[data-pin="' + k + '"]'); });
    var readout = $('[data-readout]'); map.bg = null; map.last = 0;

    var frame = function (now) {
      var t = now - map.t0, dt = Math.min(3, (now - (map.last || now)) / 16.7 || 1); map.last = now;
      /* camera: ease to a selected place, otherwise drift slowly west → east */
      if (map.target) {
        var dl = ((map.target.lon - map.lon0 + 540) % 360) - 180;
        var k8 = 1 - Math.pow(0.92, dt);
        map.lon0 += dl * k8; map.lat0 += (map.target.lat - map.lat0) * k8;
        if (Math.abs(dl) < 0.2 && Math.abs(map.target.lat - map.lat0) < 0.2) map.target = null;
      } else if (!map.drag && Math.abs(map.vx || 0) > 0.01) { map.lon0 -= map.vx * dt; map.lat0 = Math.max(-20, Math.min(60, map.lat0 + (map.vy || 0) * dt)); map.vx *= Math.pow(0.95, dt); map.vy *= Math.pow(0.95, dt); }
      else if (!map.drag && !reduce.matches && now > map.idle) map.lon0 -= 0.05 * dt;
      g.clearRect(0, 0, W, H);
      /* atmosphere + disc */
      if (!map.bg || map.bg.w !== W || map.bg.h !== H) {
        var off = document.createElement('canvas'); off.width = W * dpr; off.height = H * dpr;
        var o = off.getContext('2d'); o.setTransform(dpr, 0, 0, dpr, 0, 0);
        var glow = o.createRadialGradient(cx, cy, R * 0.92, cx, cy, R * 1.18);
        glow.addColorStop(0, 'rgba(76,144,240,.16)'); glow.addColorStop(1, 'rgba(76,144,240,0)');
        o.fillStyle = glow; o.beginPath(); o.arc(cx, cy, R * 1.18, 0, 6.2832); o.fill();
        var disc = o.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.1, cx, cy, R);
        disc.addColorStop(0, '#181c22'); disc.addColorStop(1, '#0d0f12');
        o.fillStyle = disc; o.beginPath(); o.arc(cx, cy, R, 0, 6.2832); o.fill();
        o.strokeStyle = 'rgba(143,153,168,.18)'; o.lineWidth = 1; o.stroke();
        map.bg = { c: off, w: W, h: H };
      }
      g.drawImage(map.bg.c, 0, 0, W, H);
      if (false) {
      var glow = g.createRadialGradient(cx, cy, R * 0.92, cx, cy, R * 1.18);
      glow.addColorStop(0, 'rgba(76,144,240,.16)'); glow.addColorStop(1, 'rgba(76,144,240,0)');
      g.fillStyle = glow; g.beginPath(); g.arc(cx, cy, R * 1.18, 0, 6.2832); g.fill();
      var disc = g.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.1, cx, cy, R);
      disc.addColorStop(0, '#181c22'); disc.addColorStop(1, '#0d0f12');
      g.fillStyle = disc; g.beginPath(); g.arc(cx, cy, R, 0, 6.2832); g.fill();
      g.strokeStyle = 'rgba(143,153,168,.18)'; g.lineWidth = 1; g.stroke();
      }
      /* graticule: equator + meridian ring */
      g.strokeStyle = 'rgba(143,153,168,.07)';
      for (var gl = -60; gl <= 60; gl += 30) {
        g.beginPath(); var first = true;
        for (var lo = -180; lo <= 180; lo += 4) {
          var q = rot(vec(gl, lo)); if (q[0] <= 0) { first = true; continue; }
          var X = cx + R * q[1], Y = cy - R * q[2];
          if (first) { g.moveTo(X, Y); first = false; } else g.lineTo(X, Y);
        }
        g.stroke();
      }
      /* land dots, shaded by how directly they face us */
      var home = rot(vec(PINS.krk.lat, PINS.krk.lon));
      var buckets = [[], [], [], []], hot = [];
      for (var i = 0; i < pts.length; i += 3) {
        var p = rot([pts[i], pts[i + 1], pts[i + 2]]);
        if (p[0] <= 0.1) continue;
        var sx = cx + R * p[1], sy = cy - R * p[2];
        if (map.layers.home && (p[0] - home[0]) * (p[0] - home[0]) + (p[1] - home[1]) * (p[1] - home[1]) + (p[2] - home[2]) * (p[2] - home[2]) < 0.012) { hot.push(sx, sy); continue; }
        buckets[Math.min(3, Math.floor(p[0] * 4))].push(sx, sy);
      }
      var tones = ['#2a2f36', '#363c45', '#434a55', '#525b67'];
      buckets.forEach(function (b, bi) { g.fillStyle = tones[bi]; for (var j = 0; j < b.length; j += 2) g.fillRect(b[j] - dot / 2, b[j + 1] - dot / 2, dot, dot); });
      g.fillStyle = 'rgba(76,144,240,.75)'; for (var h2 = 0; h2 < hot.length; h2 += 2) g.fillRect(hot[h2] - dot / 2, hot[h2 + 1] - dot / 2, dot, dot);
      /* routes: great-circle arcs lifted off the surface */
      if (map.layers.routes) ROUTES.forEach(function (rt, ri) {
        if (!map.layers[rt[2]]) return;
        var A = vec(PINS[rt[0]].lat, PINS[rt[0]].lon), B = vec(PINS[rt[1]].lat, PINS[rt[1]].lon);
        var om = Math.acos(Math.max(-1, Math.min(1, A[0] * B[0] + A[1] * B[1] + A[2] * B[2]))), so = Math.sin(om) || 1;
        var k = reduce.matches ? 1 : Math.max(0, Math.min(1, (t - 400 - ri * 500) / 1400)), N = 64, prev = null;
        var col = rt[2] === 'award' ? '214,138,46' : '76,144,240', lead = null;
        g.lineWidth = 1.6;
        for (var s = 0; s <= Math.round(N * k); s++) {
          var u = s / N, a = Math.sin((1 - u) * om) / so, b2 = Math.sin(u * om) / so, lift = 1 + 0.32 * Math.sin(Math.PI * u) * (om / Math.PI);
          var v = rot([(a * A[0] + b2 * B[0]) * lift, (a * A[1] + b2 * B[1]) * lift, (a * A[2] + b2 * B[2]) * lift]);
          var vis = v[0] > 0 || v[1] * v[1] + v[2] * v[2] > 1;
          var pt = [cx + R * v[1], cy - R * v[2], vis];
          if (prev && prev[2] && vis) { g.strokeStyle = 'rgba(' + col + ',' + (0.35 + 0.6 * u) + ')'; g.beginPath(); g.moveTo(prev[0], prev[1]); g.lineTo(pt[0], pt[1]); g.stroke(); }
          prev = pt; if (vis) lead = pt;
        }
        if (k >= 1 && !reduce.matches) {
          var uu = ((t / 3200) + ri * 0.4) % 1, a3 = Math.sin((1 - uu) * om) / so, b3 = Math.sin(uu * om) / so, l3 = 1 + 0.32 * Math.sin(Math.PI * uu) * (om / Math.PI);
          var tv = rot([(a3 * A[0] + b3 * B[0]) * l3, (a3 * A[1] + b3 * B[1]) * l3, (a3 * A[2] + b3 * B[2]) * l3]);
          if (tv[0] > 0 || tv[1] * tv[1] + tv[2] * tv[2] > 1) { g.fillStyle = '#fff'; g.beginPath(); g.arc(cx + R * tv[1], cy - R * tv[2], 2.2, 0, 6.2832); g.fill(); }
        }
      });
      /* pins + HTML labels */
      Object.keys(PINS).forEach(function (key) {
        var P = PINS[key], lab = labNodes[key];
        var on = map.layers[P.kind === 'home' ? 'home' : P.kind === 'award' ? 'award' : 'loc'];
        var q = rot(vec(P.lat, P.lon)), X = cx + R * q[1], Y = cy - R * q[2], vis = on && q[0] > 0.05;
        if (lab) {
          lab.style.transform = P.side === 'l' ? 'translate(' + Math.round(X - 12) + 'px,' + Math.round(Y - 14) + 'px) translateX(-100%)' : 'translate(' + Math.round(X + 12) + 'px,' + Math.round(Y - 14) + 'px)';
          lab.classList.toggle('off', !vis); lab.classList.toggle('sel', key === map.sel);
        }
        if (!vis) return;
        var col = KIND_COL[P.kind];
        if (P.kind === 'home' || key === map.sel) {
          var ph = reduce.matches ? 0.4 : (t % 2200) / 2200;
          g.strokeStyle = 'rgba(' + (P.kind === 'award' ? '214,138,46' : '76,144,240') + ',' + (1 - ph) * 0.8 + ')'; g.lineWidth = 1.5;
          g.beginPath(); g.arc(X, Y, 6 + ph * 18, 0, 6.2832); g.stroke();
        }
        g.fillStyle = col; g.beginPath();
        if (P.kind === 'award') { g.moveTo(X, Y - 6); g.lineTo(X + 6, Y); g.lineTo(X, Y + 6); g.lineTo(X - 6, Y); g.closePath(); }
        else g.arc(X, Y, P.kind === 'home' ? 5.5 : 4.5, 0, 6.2832);
        g.fill(); g.strokeStyle = '#0d0f12'; g.lineWidth = 2; g.stroke();
      });
      var rd = readout;
      if (rd) { var ln = ((map.lon0 + 540) % 360) - 180; var txt = 'CAM ' + map.lat0.toFixed(1) + '°N · ' + Math.abs(ln).toFixed(1) + '°' + (ln < 0 ? 'W' : 'E'); if (txt !== map.rdTxt) { rd.textContent = txt; map.rdTxt = txt; } }
      if (state.visible && map.onscreen && !reduce.matches) map.raf = requestAnimationFrame(frame);
    };
    cancelAnimationFrame(map.raf);
    frame(performance.now());
    map.frame = frame;

    /* drag to rotate */
    cv.onpointerdown = function (e) {
      if (map.drag) return;                       /* ignore a second finger */
      map.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, lon: map.lon0, lat: map.lat0, px: e.clientX, py: e.clientY, pt: performance.now() };
      map.target = null; map.vx = map.vy = 0; cv.setPointerCapture(e.pointerId);
    };
    cv.onpointermove = function (e) {
      if (!map.drag || e.pointerId !== map.drag.id) return;
      var nt = performance.now(), fdt = Math.max(1, (nt - map.drag.pt) / 16.7);
      map.vx = (e.clientX - map.drag.px) * 0.35 / fdt; map.vy = (e.clientY - map.drag.py) * 0.35 / fdt;
      map.drag.px = e.clientX; map.drag.py = e.clientY; map.drag.pt = nt;
      map.lon0 = map.drag.lon - (e.clientX - map.drag.x) * 0.35;
      map.lat0 = Math.max(-20, Math.min(60, map.drag.lat + (e.clientY - map.drag.y) * 0.35));
      if (reduce.matches) frame(performance.now());
    };
    cv.onpointerup = cv.onpointercancel = function (e) {
      if (!map.drag || e.pointerId !== map.drag.id) return;
      if (performance.now() - map.drag.pt > 80) map.vx = map.vy = 0;   /* held still before release: no fling */
      map.drag = null; map.idle = performance.now() + 4000;
      if (reduce.matches) map.vx = map.vy = 0;
    };
    /* only animate while the globe is on screen */
    if (!map.io) {
      map.io = new IntersectionObserver(function (es) {
        var was = map.onscreen; map.onscreen = es[0].isIntersecting;
        if (map.onscreen && !was && map.frame && state.visible && !reduce.matches) { cancelAnimationFrame(map.raf); map.raf = requestAnimationFrame(map.frame); }
      });
    }
    map.io.disconnect(); map.io.observe(host);
    $$('[data-layer]').forEach(function (b) {
      b.setAttribute('aria-pressed', map.layers[b.dataset.layer]);
      b.onclick = function () {
        map.layers[b.dataset.layer] = !map.layers[b.dataset.layer];
        b.setAttribute('aria-pressed', map.layers[b.dataset.layer]);
        if (reduce.matches) frame(performance.now());
      };
    });
  }

  /* ---------- command palette ---------- */
  function paletteItems() {
    var items = SECTIONS.map(function (s, i) { return { g: 'atlas.pal.sections', label: T(s[1]), hint: String(i + 1), run: function () { go(s[0], null, true); } }; });
    S.projects.forEach(function (p, i) { items.push({ g: 'atlas.pal.items', label: p.name, hint: L(p.kind), run: function () { state.open['p' + i] = true; renderAssetRows(); go('assets', '[data-row="p' + i + '"]', true); } }); });
    (S.collab ? S.collab.items : []).forEach(function (t) { items.push({ g: 'atlas.pal.items', label: L(t.name), hint: L(t.kind) + ' ↗', run: function () { window.open(t.links[0].url, '_blank', 'noopener'); } }); });
    if (S.email) items.push({ g: 'atlas.pal.actions', label: T('atlas.copy'), hint: S.email, run: copyEmail });
    items.push({ g: 'atlas.pal.actions', label: T('atlas.declassify'), hint: 'CV', run: function () { go('dossier', null, true); later(function () { declassify(); }, 150); } });
    items.push({ g: 'atlas.pal.actions', label: T('atlas.pal.pixel'), hint: 'PIXEL', run: function () { App.setSkin('pixel'); } });
    items.push({ g: 'atlas.pal.actions', label: T('atlas.pal.ink'), hint: 'INK', run: function () { App.setSkin('ink'); } });
    ['en', 'pl', 'fr'].forEach(function (l) { items.push({ g: 'atlas.pal.actions', label: 'Language → ' + l.toUpperCase(), hint: l.toUpperCase(), run: function () { App.setLang(l); openPalette(); } }); });
    return items;
  }
  var palSel = 0, palList = [];
  function norm(s) { return String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
  function renderPalette(q) {
    var list = $('.a-pal-list'), all = paletteItems(), nq = norm(q || '');
    palList = all.filter(function (it) { return !nq || norm(it.label + ' ' + it.hint).indexOf(nq) > -1; });
    palSel = Math.min(palSel, Math.max(0, palList.length - 1));
    if (!palList.length) { list.innerHTML = '<p class="a-pal-empty">' + esc(T('atlas.pal.empty')) + '</p>'; return; }
    var html = '', lastG = '';
    palList.forEach(function (it, i) {
      if (it.g !== lastG) { html += '<p class="a-pal-g">' + esc(T(it.g)) + '</p>'; lastG = it.g; }
      html += '<button type="button" role="option" class="a-pal-it' + (i === palSel ? ' sel' : '') + '" aria-selected="' + (i === palSel) + '" data-i="' + i + '"><span>' + esc(it.label) + '</span><span class="mono dim">' + esc(it.hint) + '</span></button>';
    });
    list.innerHTML = html;
    $$('.a-pal-it', list).forEach(function (b) {
      b.addEventListener('click', function () { runPal(+b.dataset.i); });
      b.addEventListener('pointermove', function () {
        if (palSel === +b.dataset.i) return;
        palSel = +b.dataset.i;
        $$('.a-pal-it', list).forEach(function (x) { var on = x === b; x.classList.toggle('sel', on); x.setAttribute('aria-selected', on); });
      });
    });
    var sel = $('.a-pal-it.sel', list); if (sel) sel.scrollIntoView({ block: 'nearest' });
  }
  function runPal(i) { var it = palList[i]; if (!it) return; closePalette(); it.run(); }
  function openPalette() {
    var p = $('.a-palette'); if (!p) return;
    p.hidden = false; palSel = 0;
    var inp = $('.a-pal-in input'); inp.value = ''; renderPalette(''); inp.focus();
    App.blip([700]);
  }
  function closePalette() { var p = $('.a-palette'); if (p) p.hidden = true; }

  /* ---------- behaviour ---------- */
  function go(sec, sel, kbd) {
    var el = root.querySelector('#a-' + sec); if (!el) return;
    var target = sel ? root.querySelector(sel) || el : el;
    var y = target.getBoundingClientRect().top + scrollY - (innerWidth <= 900 ? 64 : 76);
    scrollTo({ top: y, behavior: reduce.matches || kbd ? 'auto' : 'smooth' });   /* never animate keyboard-initiated moves */
    if (sel && target !== el) { target.classList.add('flash'); later(function () { target.classList.remove('flash'); }, 1600); }
  }
  function copyEmail() {
    var btn = $('[data-copy]');
    var fail = function () { App.toast(T('atlas.copyfail'), S.email, 'mail'); };
    if (!S.email || !navigator.clipboard) return fail();
    navigator.clipboard.writeText(S.email).then(function () {
      if (btn) { btn.classList.add('done'); clearTimeout(btn._t); btn._t = setTimeout(function () { btn.classList.remove('done'); }, 1600); }
      App.toast(T('atlas.copied'), S.email, 'mail');
    }, fail);
  }
  /* numbers are data: show the final value, never count up (remove-animations) */
  function countUp(el) { el.dataset.done = '1'; var n = +el.dataset.count; el.textContent = n > 0 ? fmtNum(n) : (el.closest('[data-kpi="contrib"]') ? '—' : fmtNum(n || 0)); }
  function wire() {
    $$('[data-a-lang]').forEach(function (b) { b.addEventListener('click', function () { App.setLang(b.dataset.aLang); }); });
    $$('[data-a-skin]').forEach(function (b) { b.addEventListener('click', function () { App.setSkin(b.dataset.aSkin); }); });
    $('[data-a-palette]').addEventListener('click', openPalette);
    $('.a-palette').addEventListener('click', function (e) { if (e.target === this) closePalette(); });
    $('.a-pal-in input').addEventListener('input', function () { palSel = 0; renderPalette(this.value); });
    $('.a-pal-in input').addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); palSel = Math.min(palList.length - 1, palSel + 1); renderPalette(this.value); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); palSel = Math.max(0, palSel - 1); renderPalette(this.value); }
      else if (e.key === 'Enter') { e.preventDefault(); runPal(palSel); }
      else if (e.key === 'Escape') { e.preventDefault(); closePalette(); }
    });
    $$('[data-filter]').forEach(function (b) {
      b.addEventListener('click', function () {
        state.filter = b.dataset.filter;
        $$('[data-filter]').forEach(function (x) { x.setAttribute('aria-pressed', x === b); });
        renderAssetRows();
      });
    });
    $$('[data-sort]').forEach(function (b) {
      b.addEventListener('click', function () {
        var k = b.dataset.sort;
        state.sort = state.sort.key === k ? { key: k, dir: -state.sort.dir } : { key: k, dir: 1 };
        renderAssetRows();
      });
    });
    var dc = $('[data-declassify]'); if (dc) dc.addEventListener('click', function () { declassify(); });
    var tlsub = $('[data-sub="timeline"]'); if (tlsub) tlsub.textContent = railSub('timeline');
    var cp = $('[data-copy]'); if (cp) cp.addEventListener('click', copyEmail);
    $$('[data-a-nav]').forEach(function (a) { a.addEventListener('click', function (e) { e.preventDefault(); go(a.dataset.aNav); }); });
    $('.a-brand').addEventListener('click', function (e) { e.preventDefault(); go('overview'); });

    /* active section in the rail, reveal + count-ups */
    state.io.forEach(function (o) { o.disconnect(); }); state.io = [];
    var navIO = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        var s = e.target.dataset.aSec;
        state.seen = state.seen || {}; state.seen[s] = 1;
        $$('[data-a-nav]').forEach(function (a) {
          var on = a.dataset.aNav === s; a.classList.toggle('on', on); a.classList.toggle('seen', !!state.seen[a.dataset.aNav] && !on);
          if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
        });
        var n = Object.keys(state.seen).length, pc = Math.round(n / SECTIONS.length * 100), pr = $('[data-prog]');
        if (pr) { pr.textContent = pc + '%'; $('[data-progbar]').style.setProperty('--p', pc / 100); $('[data-left]').textContent = n >= SECTIONS.length ? T('atlas.done') : T('atlas.minleft').replace('{n}', Math.max(1, Math.ceil((SECTIONS.length - n) * 0.5))); }
      });
    }, { rootMargin: '-40% 0px -55% 0px' });
    $$('[data-a-sec]').forEach(function (s) { navIO.observe(s); });
    var revIO = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.add('in');
        $$('[data-count]', e.target).forEach(countUp);
        revIO.unobserve(e.target);
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    $$('.a-grid').forEach(function (gr) {
      var d = 0; Array.prototype.forEach.call(gr.children, function (c, i) { c.style.setProperty('--sd', d + 'ms'); d += [40, 70, 30, 60, 50][i % 5]; });
    });
    $$('.a-card').forEach(function (c) { revIO.observe(c); });
    state.io.push(navIO, revIO);
  }
  function tickClock() {
    $$('[data-clock]').forEach(function (b) {
      try { b.textContent = new Date().toLocaleTimeString('en-GB', { timeZone: b.dataset.clock, hour12: false }); } catch (e) {}
    });
  }
  function onKey(e) {
    if (!state.visible) return;
    var typing = /input|textarea|select/i.test(e.target.tagName);
    if ((e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey)) { e.preventDefault(); var p = $('.a-palette'); if (p.hidden) openPalette(); else closePalette(); return; }
    if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === '/') { e.preventDefault(); openPalette(); return; }
    if (e.key === 'Escape') { closePalette(); return; }
    var n = parseInt(e.key, 10);
    if (n >= 1 && n <= SECTIONS.length && $('.a-palette').hidden) { e.preventDefault(); go(SECTIONS[n - 1][0], null, true); }
  }
  addEventListener('keydown', onKey);
  var rz, lastW = 0;
  addEventListener('resize', function () {
    if (!state.visible) return; clearTimeout(rz);
    rz = setTimeout(function () { var w = root.clientWidth; if (w === lastW) return; lastW = w; drawMap(); drawTimeline(); drawSignals(); }, 150);
  });

  /* ---------- public ---------- */
  function render() {
    if (doc.dataset.skin !== 'atlas') return;
    var y = scrollY;
    state.timers.forEach(clearTimeout); state.timers = [];
    root.innerHTML = shell();
    if (state.shown) root.classList.add('settled');      /* re-render (e.g. language): no entrance replay */
    $$('[data-count]').forEach(countUp);
    wire(); renderAssetRows(); drawGraph(); drawTimeline(); drawSignals();
    if (state.shown) $$('.a-card').forEach(function (c) { c.classList.add('in'); });
    state.shown = true;
    requestAnimationFrame(function () { lastW = root.clientWidth; drawMap(); drawTimeline(); drawSignals(); });
    tickClock();
    if (location.hash === '#cv') declassify(true);
    scrollTo(0, y);
  }
  function toast(title, text, icon) {
    var box = document.getElementById('toasts'); if (!box) return;
    var map = { trophy: 'award', star: 'dossier', mail: 'copy', globe: 'globe' };
    var el = document.createElement('div');
    el.className = 'a-toast' + (icon === 'trophy' ? ' warn' : '');
    el.innerHTML = '<span class="a-toast-ico">' + ico(map[icon] || 'bell') + '</span><span><b>' + esc(title) + '</b><span>' + esc(text) + '</span></span>';
    box.appendChild(el);
    var left = 4200, started = performance.now(), timer;
    var dismiss = function () { el.classList.add('out'); setTimeout(function () { el.remove(); }, 220); };
    var run = function () { started = performance.now(); timer = setTimeout(dismiss, left); };
    var pause = function () { clearTimeout(timer); left -= performance.now() - started; };
    el.addEventListener('pointerenter', pause); el.addEventListener('pointerleave', run);
    document.addEventListener('visibilitychange', function () { if (document.hidden) pause(); else if (el.isConnected) run(); });
    run();
  }
  window.Atlas = {
    toast: function (title, text, icon) { toast(title === T('toast.title') ? T('atlas.notice') : title, text, icon); },
    render: render,
    show: function () {
      state.visible = true; state.shown = false; root.classList.remove('settled'); render();
      clearInterval(state.clock); state.clock = setInterval(tickClock, 1000);
      if (location.hash === '#cv') later(function () { go('dossier'); }, 200);
    },
    hide: function () { state.visible = false; map.t0 = 0; map.pts = map.pts; clearInterval(state.clock); cancelAnimationFrame(state.raf); cancelAnimationFrame(map.raf); closePalette(); root.innerHTML = ''; },
    onHeat: function () { if (state.visible) drawSignals(); }
  };
  if (doc.dataset.skin === 'atlas') window.Atlas.show();
})();
