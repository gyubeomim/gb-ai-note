// gb-ai-note 공용 노트 스크립트. 노트 HTML에 <script src="assets/note.js" defer></script>로 붙인다.
// 1) 사이트 머리글에 GitHub 링크와 테마 선택을 넣는다.
// 2) notes.json에서 이 노트를 찾아, 첫 h1 아래에 작성자 뱃지와 UPDATED/CREATED 칩을 넣는다.
// 3) 사이트 파비콘 링크를 넣는다.
// 4) 오른쪽 아래에 맨 위로·맨 아래로 버튼을 띄운다(목차 index.html에도).
// 5) 수식(MathJax, KaTeX, 그림·애니메이션 속 수식)을 우클릭하면 LaTeX을 보거나 복사하는 메뉴를 띄운다(formula-menu.mjs).
(function () {
  var me = document.currentScript || document.querySelector('script[src$="assets/note.js"]');

  // 0) 애니메이션 자동 재생을 사이트 기본값으로 켠다(2026-12-18 사용자 지정).
  //    Crimate 재생기와 재생 막대는 고른 값이 없으면 OS의 "동작 줄이기" 설정을 따라 멈춰 있는다.
  //    고른 값이 없을 때만 'on'을 적는다. 재생 막대의 "자동" 스위치로 끈 값('off')은 그대로 둔다.
  //    화면에 보일 때만 재생하는 일은 재생기(observePlaybackVisibility)가 맡는다.
  try {
    var autoplayKey = 'crimate.autoplay:' + new URL('../', me.src).pathname;
    if (localStorage.getItem(autoplayKey) === null) localStorage.setItem(autoplayKey, 'on');
  } catch (_) { /* 저장소를 못 쓰면 재생기 기본 동작을 따른다. */ }
  function installHeaderActions(header, file) {
    var actions = document.createElement('div');
    actions.className = 'gbn-actions';
    var repo = document.createElement('a');
    repo.className = 'gbn-repo';
    repo.href = 'https://github.com/gyubeomim/gb-ai-note';
    if (file) repo.href += '/blob/main/' + file.split('/').map(encodeURIComponent).join('/');
    repo.target = '_blank';
    repo.rel = 'noopener noreferrer';
    repo.title = file ? 'GitHub에서 이 글의 HTML 보기 (새 탭)' : 'GitHub 저장소 (새 탭)';
    repo.setAttribute('aria-label', repo.title);
    repo.innerHTML = '<img width="20" height="20" alt="">';
    repo.firstElementChild.src = new URL('vendor/mark-github-16.svg', me.src).href;
    actions.appendChild(repo);
    installTheme(actions);
    header.appendChild(actions);

    // Pages can serve new markup alongside a cached, pre-actions theme.
    if (getComputedStyle(actions).display !== 'flex') {
      var sheet = document.createElement('link');
      sheet.rel = 'stylesheet';
      sheet.href = new URL('theme.css?v=23a3220ef6bd', me.src).href;
      document.head.appendChild(sheet);
    }
  }

  // All pages use the same preference. The resolved data-theme also lets
  // existing diagrams repaint when the system appearance changes.
  function installTheme(header) {
    var key = 'gb-ai-note.theme';
    var dark = matchMedia('(prefers-color-scheme: dark)');
    var control = document.createElement('div');
    control.className = 'gbn-theme';
    control.setAttribute('role', 'radiogroup');
    control.setAttribute('aria-label', '화면 테마');
    var choices = [
      ['system', '시스템', '<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M12 17v3m-4 0h8"/>'],
      ['light', '라이트', '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>'],
      ['dark', '다크', '<path d="M20.7 14.2A9 9 0 0 1 9.8 3.3a9 9 0 1 0 10.9 10.9Z"/>']
    ];
    control.innerHTML = choices.map(function (c) {
      return '<label title="'+c[1]+'"><input type="radio" name="gbn-theme" value="'+c[0]+'" aria-label="'+c[1]+'">' +
        '<span><svg viewBox="0 0 24 24" aria-hidden="true">'+c[2]+'</svg></span></label>';
    }).join('');
    var inputs = control.querySelectorAll('input');
    var mode = 'system';
    function apply() {
      var resolved = mode === 'system' ? (dark.matches ? 'dark' : 'light') : mode;
      var html = document.documentElement;
      if (html.dataset.theme !== resolved) html.dataset.theme = resolved;
      inputs.forEach(function (input) { input.checked = input.value === mode; });
    }
    function readPreference() {
      try {
        var value = localStorage.getItem(key);
        mode = value === 'dark' || value === 'light' ? value : 'system';
      } catch (_) { /* Storage can be disabled by the browser. */ }
      apply();
    }
    control.addEventListener('change', function (event) {
      mode = event.target.value;
      apply();
      try {
        if (mode === 'system') localStorage.removeItem(key);
        else localStorage.setItem(key, mode);
      } catch (_) { /* The current page still works. */ }
    });
    dark.addEventListener('change', apply);
    window.addEventListener('storage', function (event) {
      if (event.key === key || event.key === null) readPreference();
    });
    window.addEventListener('pageshow', function (event) {
      if (event.persisted) readPreference();
    });
    readPreference();
    header.appendChild(control);
  }

  // 4) 오른쪽 아래에 맨 위로·맨 아래로 버튼을 띄운다(2026-12-21 사용자 지정).
  //    alida 블로그의 #gotop·#gofoot과 같은 자리·크기(41px 회색 원)이고, alida처럼 바로 이동한다.
  //    쪽이 화면보다 짧아 스크롤할 곳이 없으면 숨긴다.
  function installJump() {
    var html = document.documentElement;
    var box = document.createElement('div');
    box.className = 'gbn-jump';
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', '페이지 이동');
    box.innerHTML = [['top', '맨 위로', 'M11 24.5l9.5-9.5 9.5 9.5'], ['bottom', '맨 아래로', 'M11 16.5l9.5 9.5 9.5-9.5']].map(function (b) {
      return '<button type="button" data-gbn-jump="' + b[0] + '" title="' + b[1] + '" aria-label="' + b[1] + '">' +
        '<svg viewBox="0 0 41 41" aria-hidden="true"><path d="' + b[2] + '"/></svg></button>';
    }).join('');
    function end() { return Math.max(html.scrollHeight, document.body.scrollHeight) - window.innerHeight; }
    function go(y) {
      try { window.scrollTo({ top: y, behavior: 'instant' }); } catch (_) { window.scrollTo(0, y); }
    }
    // 맨 아래로 간 뒤 늦게 읽히는 그림·수식이 쪽을 늘리면 잠깐(1.5초) 끝을 따라간다. 사용자가 손대면 멈춘다.
    var chase = 0, until = 0;
    function follow() {
      chase = 0;
      if (performance.now() > until) return;
      if (window.scrollY < end() - 1) go(end());
      chase = requestAnimationFrame(follow);
    }
    function stop() { until = 0; }
    ['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach(function (type) {
      window.addEventListener(type, stop, { passive: true, capture: true });
    });
    box.addEventListener('click', function (event) {
      var button = event.target.closest('button');
      if (!button) return;
      if (chase) cancelAnimationFrame(chase);
      chase = 0;
      if (button.getAttribute('data-gbn-jump') === 'top') { go(0); return; }
      go(end());
      until = performance.now() + 1500;
      chase = requestAnimationFrame(follow);
    });
    var queued = false;
    function update() {
      queued = false;
      box.hidden = end() <= 8;
    }
    function schedule() { if (!queued) { queued = true; requestAnimationFrame(update); } }
    window.addEventListener('resize', schedule);
    if (window.ResizeObserver) new ResizeObserver(schedule).observe(document.body);
    document.body.appendChild(box);
    update();
  }

  if (me.hasAttribute('data-gbn-index')) {
    installHeaderActions(document.querySelector('header.site .in'));
    installJump();
    return;
  }
  import(new URL('figure-viewer.mjs', me.src).href);
  // 5) 수식 우클릭 메뉴(2026-12-30 사용자 지정). 원본은 crimate-app의 formulaMenu.mjs이고 본문, 인라인 SVG, SVG 파일, 확대 보기에서 같이 쓴다.
  import(new URL('formula-menu.mjs', me.src).href).then(function (menu) { menu.listenForFormulaMenu(document, { pictures: true }); }).catch(function () {});
  var root = new URL('../', me.src);            // assets/의 한 단계 위 = 사이트 루트
  var here = decodeURIComponent(location.pathname);
  var rootPath = decodeURIComponent(root.pathname);
  var file = here.indexOf(rootPath) === 0 ? here.slice(rootPath.length) : here.split('/').pop();

  // 3) 사이트 파비콘(어두운 바탕에 흰 gb)을 붙인다. 노트가 자기 아이콘을 넣었으면 그대로 둔다.
  if (!document.querySelector('link[rel~="icon"]')) {
    [['icon', 'favicon.svg', 'image/svg+xml'], ['icon', 'favicon-32.png', 'image/png'], ['apple-touch-icon', 'apple-touch-icon.png']]
      .forEach(function (x) {
        var l = document.createElement('link');
        l.rel = x[0]; l.href = new URL(x[1], root).href;
        if (x[2]) l.type = x[2];
        if (x[1] === 'favicon-32.png') l.sizes = '32x32';
        document.head.appendChild(l);
      });
  }

  var site = document.createElement('div');   // header 태그면 노트 자체의 header 스타일을 물려받는다
  site.className = 'gbn-site';
  site.innerHTML = '<div class="gbn-in"><a class="gbn-logo" href="' + root.href + '">gb-ai-note</a>' +
                   '<a class="gbn-home" href="' + root.href + '">전체 글</a></div>';
  document.body.insertBefore(site, document.body.firstChild);
  installHeaderActions(site.querySelector('.gbn-in'), file);
  installJump();

  function ago(iso) {
    var s = (Date.now() - Date.parse(iso)) / 1000;
    if (!(s >= 0) || s > 30 * 86400) return '';
    return s < 60 ? '방금' : s < 3600 ? Math.floor(s / 60) + '분 전'
         : s < 86400 ? Math.floor(s / 3600) + '시간 전' : Math.floor(s / 86400) + '일 전';
  }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }

  // A normal reload can get a fresh HTML shell but a cached Pages manifest.
  // Use the same version as the index and keep anchors and other query options.
  var manifest = new URL('notes.json', root);
  manifest.searchParams.set('check', String(Date.now()));
  fetch(manifest, {cache:'no-store'}).then(function (r) {
    if (!r.ok) throw new Error('notes');
    return r.json();
  }).then(function (notes) {
    var n = notes.filter(function (x) { return (x.file || x.id + '.html') === file; })[0];
    var url = new URL(location.href);
    var revision = n && Date.parse(n.updated);
    var seen = url.searchParams.get('gbv');
    var navigation = performance.getEntriesByType('navigation')[0];
    if (revision && (seen !== null || (navigation && navigation.type === 'reload')) && Number(seen) < revision) {
      url.searchParams.set('gbv', String(revision));
      location.replace(url.href);
      return;
    }
    var selector = n && (n.tags || []).indexOf('crimate') >= 0
      ? 'figure img, figure video' : '[data-crimate-animation] img, [data-crimate-animation] video';
    var media = Array.from(document.querySelectorAll(selector)).filter(function (item) {
      // A video that follows a Crimate player (data-follow) is driven by that player's controls.
      if (item.hasAttribute('data-follow')) return false;
      return item.tagName === 'VIDEO' || /^data:image\/gif[;,]|\.gif(?:[?#]|$)/i.test(item.currentSrc || item.src);
    });
    if (media.length) import(new URL('assets/animation-media.mjs', root).href)
      .then(function (module) { module.enhanceAnimations(media); }).catch(function () {});
    var h1 = document.querySelector('h1');
    if (!n || !h1) return;
    var meta = document.createElement('div');
    meta.className = 'gbn-meta';
    var a = ago(n.updated);
    meta.innerHTML =
      '<span class="gbn-badge"' + (n.badge ? ' style="background:' + esc(n.badge) + '"' : '') + '>' + esc(n.author || '') + '</span>' + (n.contributors || []).map(function (c) { return '<span class="gbn-badge co"' + (c.badge ? ' style="background:' + esc(c.badge) + '"' : '') + '>' + esc(c.name || '') + '</span>'; }).join('') + ((n.tags || []).indexOf('crimate') >= 0 ? '<span class="gbn-badge crimate">Crimate</span>' : '') +
      '<span class="gbn-chip u"><span class="k">Updated</span><time datetime="' + esc(n.updated) + '">' +
        esc(n.updated.slice(0, 16).replace('T', ' ').replace(/-/g, '.')) + '</time>' + (a ? '<span class="ago">' + a + '</span>' : '') + '</span>' +
      '<span class="gbn-chip"><span class="k">Created</span><time datetime="' + esc(n.created) + '">' +
        esc(n.created.replace(/-/g, '.')) + '</time></span>';
    h1.insertAdjacentElement('afterend', meta);
  }).catch(function () {});
})();
