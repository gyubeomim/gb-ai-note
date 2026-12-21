// gb-ai-note 섹션 목차. alida.tistory.com 글의 오른쪽 목차(tocbot)와 같은 방식이다.
// 쓰고 싶은 노트만 note.css·note.js 뒤에 붙인다(opt-in):
//   <link rel="stylesheet" href="assets/outline.css">
//   <script src="assets/outline.js" defer></script>
// 1) 본문 h2와 번호 붙은 h3("5.1. …")를 "1. 제목", "1.1. 제목" 꼴 절 제목으로 맞춘다(번호 뱃지 span → 글자).
// 2) 본문 오른쪽 빈 공간이 충분하면 그 자리에 목차를 띄운다. 지금 읽는 절을 초록으로 칠하고, 그 절의 하위 절만 펼친다.
// 3) 목차가 보이는 동안은 노트 위쪽의 가로 목차(nav.toc)를 숨기고, 좁은 화면에서는 목차를 숨기고 가로 목차를 그대로 쓴다.
(function () {
  var NUM = /^\s*\d+(\.\d+)*\.?\s/;
  var TOP = 80, BOTTOM = 104, GAP = 40, GAP_MIN = 24, MAXW = 250, MINW = 150;

  // 번호 뱃지(<span class="n">1</span>Agent loop)를 "1. Agent loop" 글자로 바꾼다.
  function normalize(h) {
    var s = h.firstElementChild, n = h.firstChild;
    while (n && n !== s && n.nodeType === 3 && !n.textContent.trim()) n = n.nextSibling;
    if (s && n === s && s.tagName === 'SPAN' && /^\s*\d+\s*$/.test(s.textContent)) {
      h.replaceChild(document.createTextNode(s.textContent.trim() + '. '), s);
    }
  }
  function label(h) {
    var c = h.cloneNode(true);
    [].forEach.call(c.querySelectorAll('.ref, .venue, .katex-mathml'), function (e) { e.remove(); });
    [].forEach.call(c.querySelectorAll('[id]'), function (e) { e.removeAttribute('id'); });
    return c;
  }

  var heads = [].slice.call(document.querySelectorAll('h2, h3')).filter(function (h) {
    if (h.closest('nav, header, footer, figure, .gbn-site, .gbo')) return false;
    if (h.tagName === 'H2') return !h.classList.contains('small') && parseFloat(getComputedStyle(h).fontSize) >= 15;
    return NUM.test(label(h).textContent);   // 그림 패널 이름표 같은 h3는 빼고 번호 붙은 하위 절만
  });
  if (heads.length < 2) return;

  var used = {};
  var items = heads.map(function (h, i) {
    if (h.tagName === 'H2') normalize(h);
    h.classList.add(h.tagName === 'H2' ? 'gbo-h2' : 'gbo-h3');
    // 절의 첫 제목은 예전 링크(#s1 등)가 그대로 동작하도록 section id를 쓴다.
    var sec = h.closest('section[id]');
    var id = h.id || (sec && sec.querySelector('h2, h3') === h ? sec.id : '');
    if (!id) {
      var m = label(h).textContent.match(/^\s*(\d+(?:\.\d+)*)/);
      id = m ? 'sec-' + m[1].replace(/\./g, '-') : 'sec-h' + i;
      while (document.getElementById(id) || used[id]) id += '-';
      h.id = id;
    }
    used[id] = 1;
    var li = document.createElement('li');
    var a = document.createElement('a');
    a.href = '#' + id;
    a.innerHTML = label(h).innerHTML.trim();
    li.appendChild(a);
    return { h: h, li: li, a: a, top: h.tagName === 'H2' };
  });

  var box = document.createElement('nav');
  box.className = 'gbo';
  box.setAttribute('aria-label', '섹션 목차');
  var root = document.createElement('ol'), parent = null;
  items.forEach(function (it) {
    if (it.top || !parent) { root.appendChild(it.li); parent = it.top ? it : null; it.parent = null; return; }
    if (!parent.sub) { parent.sub = document.createElement('ol'); parent.li.appendChild(parent.sub); }
    parent.sub.appendChild(it.li);
    it.parent = parent;
  });
  box.appendChild(root);
  document.body.appendChild(box);

  var anchor = document.querySelector('h1') || heads[0];
  function place() {
    var vw = document.documentElement.clientWidth;
    var right = Math.max(anchor.getBoundingClientRect().right, heads[0].parentElement.getBoundingClientRect().right);
    var room = vw - right - 16;                       // 본문 오른쪽 끝에서 화면 끝(여백 16px)까지
    var gap = room >= GAP + MAXW ? GAP : GAP_MIN;     // 자리가 빠듯하면 본문과의 간격을 줄인다
    var left = Math.round(right + gap), w = Math.min(MAXW, room - gap);
    var on = w >= MINW;
    document.documentElement.classList.toggle('gbo-on', on);
    if (!on) return;
    box.style.left = left + 'px';
    box.style.width = w + 'px';
    var top = Math.max(TOP, Math.round(anchor.getBoundingClientRect().top));
    box.style.top = top + 'px';
    // 오른쪽 아래의 맨 위로·맨 아래로 버튼(note.js, 아래에서 91px까지) 위에서 목차가 끝나게 한다.
    box.style.maxHeight = Math.max(120, window.innerHeight - top - BOTTOM) + 'px';
  }

  var cur = -1;
  function spy() {
    var y = window.innerHeight * 0.3, k = 0;
    for (var i = 0; i < items.length; i++) {
      if (items[i].h.getBoundingClientRect().top <= y) k = i; else break;
    }
    // 맨 아래까지 내렸으면 마지막 절이 화면 위쪽에 닿지 못해도 마지막 절을 켠다.
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) k = items.length - 1;
    if (k === cur) return;
    if (cur >= 0) items[cur].a.classList.remove('on');
    items.forEach(function (it) { it.li.classList.remove('open'); });
    cur = k;
    var it = items[k];
    it.a.classList.add('on');
    (it.parent || it).li.classList.add('open');
    // 목차가 화면보다 길면 지금 항목이 보이게 목차 안쪽만 스크롤한다.
    if (box.scrollHeight > box.clientHeight) {
      var r = it.a.getBoundingClientRect(), b = box.getBoundingClientRect();
      if (r.top < b.top || r.bottom > b.bottom) box.scrollTop += r.top - b.top - box.clientHeight / 3;
    }
  }

  var queued = false;
  function update() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(function () { queued = false; place(); spy(); });
  }
  window.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
  // 그림·글꼴이 늦게 그려지며 높이가 바뀌어도 위치를 다시 잡는다.
  if (window.ResizeObserver) new ResizeObserver(update).observe(document.body);
  update();
})();
