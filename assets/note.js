// gb-ai-note 공용 노트 스크립트. 노트 HTML에 <script src="assets/note.js" defer></script>로 붙인다.
// 1) 맨 위에 사이트 머리글(로고, 전체 글 링크)을 넣는다.
// 2) notes.json에서 이 노트를 찾아, 첫 h1 아래에 작성자 뱃지와 UPDATED/CREATED 칩을 넣는다.
// 3) 사이트 파비콘 링크를 넣는다.
(function () {
  var me = document.currentScript || document.querySelector('script[src$="assets/note.js"]');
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
      '<span class="gbn-badge"' + (n.badge ? ' style="background:' + esc(n.badge) + '"' : '') + '>' + esc(n.author || '') + '</span>' + ((n.tags || []).indexOf('crimate') >= 0 ? '<span class="gbn-badge crimate">Crimate</span>' : '') +
      '<span class="gbn-chip u"><span class="k">Updated</span><time datetime="' + esc(n.updated) + '">' +
        esc(n.updated.slice(0, 16).replace('T', ' ').replace(/-/g, '.')) + '</time>' + (a ? '<span class="ago">' + a + '</span>' : '') + '</span>' +
      '<span class="gbn-chip"><span class="k">Created</span><time datetime="' + esc(n.created) + '">' +
        esc(n.created.replace(/-/g, '.')) + '</time></span>';
    h1.insertAdjacentElement('afterend', meta);
  }).catch(function () {});
})();
