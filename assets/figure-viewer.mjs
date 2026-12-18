// The same dialog serves every article. Keep the original figure in the document
// so inline players, slide state and the reader's position survive zooming.
const clamp = (n, min, max) => Math.max(min, Math.min(n, max));

function mountPicture(picture, source) {
  // Enhanced GIFs have a transparent sizing image and a composited canvas.
  const surface = source.closest('picture')?.nextElementSibling;
  if (surface?.matches('canvas')) source = surface;
  let {width, height} = source.getBoundingClientRect();
  let animation, flow;
  if (source.localName === 'svg') {
    const vb = source.viewBox.baseVal;
    if (vb.width && vb.height) { width = vb.width; height = vb.height; }
    // Isolate <defs> IDs without rasterizing math or losing the article's fonts.
    const svg = source.cloneNode(true);
    svg.removeAttribute('tabindex');
    svg.removeAttribute('data-gbn-zoom');
    svg.setAttribute('width', '100%');
    svg.setAttribute('height', '100%');
    svg.style.display = 'block';
    picture.attachShadow({mode:'open'}).append(svg);
  } else if (source.localName === 'img') {
    const img = new Image();
    img.alt = '';
    img.src = source.currentSrc || source.src;
    if (source.naturalWidth) { width = source.naturalWidth; height = source.naturalHeight; }
    picture.append(img);
  } else if (source.localName === 'canvas' || source.localName === 'video') {
    // Keep the original player and mirror its current frame only while the dialog is open.
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    picture.append(canvas);
    function mirror() {
      const w = source.videoWidth || source.width, h = source.videoHeight || source.height;
      if (w && h && (source.localName !== 'video' || source.readyState >= 2)) {
        if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(source, 0, 0);
      }
      animation = requestAnimationFrame(mirror);
    }
    mirror();
  } else {
    // Keep the original line breaks of HTML flow diagrams.
    flow = source.cloneNode(true);
    flow.removeAttribute('tabindex');
    flow.removeAttribute('data-gbn-zoom');
    flow.style.width = width + 'px';
    picture.append(flow);
  }
  return {width, height, flow, stop: () => cancelAnimationFrame(animation)};
}

function openFigure(source, trigger) {
  if (document.querySelector('dialog.gbn-viewer')) return;
  if (!source.getClientRects().length) return;
  const dialog = document.createElement('dialog');
  dialog.className = 'gbn-viewer';
  dialog.setAttribute('aria-label', '그림 확대 보기');
  dialog.innerHTML = `
    <button type="button" class="gbn-close" title="닫기 (Esc)" aria-label="닫기" autofocus>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M6 18 18 6"/></svg>
    </button>
    <div class="gbn-view"><div class="gbn-picture"></div></div>
    <div class="gbn-zoom" role="group" aria-label="그림 배율">
      <button type="button" title="축소 (−)" aria-label="축소"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/></svg></button>
      <button type="button" title="화면에 맞추기 (0)" aria-label="화면에 맞추기">100%</button>
      <button type="button" title="확대 (+)" aria-label="확대"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M12 5v14"/></svg></button>
    </div>`;
  const view = dialog.querySelector('.gbn-view');
  const picture = dialog.querySelector('.gbn-picture');
  const [close, minus, fit, plus] = dialog.querySelectorAll('button');
  picture.setAttribute('role', 'img');
  picture.setAttribute('aria-label', source.getAttribute('alt') || source.closest('figure')?.querySelector('figcaption')?.textContent.trim() || '그림');
  const {width, height, flow, stop} = mountPicture(picture, source);
  let zoom = 1, x = 0, y = 0;
  const maxZoom = 8;
  function draw() {
    const vw = view.clientWidth, vh = view.clientHeight;
    const contentHeight = flow ? flow.offsetHeight : height;
    const scale = Math.min(vw / width, vh / contentHeight) * zoom;
    const w = width * scale, h = contentHeight * scale;
    const dx = Math.max(0, (w - vw) / 2), dy = Math.max(0, (h - vh) / 2);
    x = clamp(x, -dx, dx);
    y = clamp(y, -dy, dy);
    picture.style.width = w + 'px';
    picture.style.height = h + 'px';
    picture.style.transform = 'translate(' + ((vw - w) / 2 + x) + 'px,' + ((vh - h) / 2 + y) + 'px)';
    if (flow) flow.style.transform = 'scale(' + scale + ')';
    picture.classList.toggle('can-pan', zoom > 1);
    fit.textContent = Math.round(zoom * 100) + '%';
    minus.disabled = zoom === 1;
    plus.disabled = zoom === maxZoom;
  }
  // Preserve the point beneath the cursor or pinch midpoint as the scale changes.
  function scaleAt(next, from, to = from) {
    const r = view.getBoundingClientRect();
    const px = from ? from.x - r.left - r.width / 2 : 0;
    const py = from ? from.y - r.top - r.height / 2 : 0;
    next = clamp(next, 1, maxZoom);
    x = px + (x - px) * next / zoom + (to ? to.x - from.x : 0);
    y = py + (y - py) * next / zoom + (to ? to.y - from.y : 0);
    zoom = next;
    draw();
  }
  minus.onclick = () => scaleAt(zoom / 1.25);
  fit.onclick = () => scaleAt(1);
  plus.onclick = () => scaleAt(zoom * 1.25);
  close.onclick = () => dialog.close();
  picture.ondblclick = e => scaleAt(zoom > 1 ? 1 : 2, e);
  dialog.addEventListener('wheel', e => {
    e.preventDefault();
    const pixels = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? view.clientHeight : 1);
    scaleAt(zoom * Math.exp(-pixels * (e.ctrlKey ? .01 : .0025)), e);
  }, {passive:false});
  dialog.onkeydown = e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    switch (e.key) {
      case '+': case '=': plus.click(); break;
      case '-': minus.click(); break;
      case '0': fit.click(); break;
      case 'ArrowLeft': x += 60; draw(); break;
      case 'ArrowRight': x -= 60; draw(); break;
      case 'ArrowUp': y += 60; draw(); break;
      case 'ArrowDown': y -= 60; draw(); break;
      default: return;
    }
    e.preventDefault();
  };

  const pointers = new Map();
  function gesture() {
    const [a,b] = pointers.values();
    if (!b) return {x:a.x, y:a.y, distance:1};
    return {x:(a.x+b.x)/2, y:(a.y+b.y)/2, distance:Math.max(1, Math.hypot(a.x-b.x,a.y-b.y))};
  }
  let backdrop = false;
  dialog.onpointerdown = e => {
    backdrop = !pointers.size && (e.target === view || e.target === dialog);
    if (e.button !== 0 || !view.contains(e.target) || pointers.size >= 2) return;
    pointers.set(e.pointerId, e);
    e.target.setPointerCapture(e.pointerId);
  };
  view.onpointermove = e => {
    if (!pointers.has(e.pointerId)) return;
    const before = gesture();
    pointers.set(e.pointerId, e);
    const after = gesture();
    if (pointers.size > 1 || (!backdrop && zoom > 1)) {
      scaleAt(zoom * after.distance / before.distance, before, after);
    }
  };
  view.onpointerup = view.onpointercancel = view.onlostpointercapture = e => pointers.delete(e.pointerId);
  dialog.onclick = e => {
    if (backdrop && (e.target === view || e.target === dialog)) dialog.close();
  };
  const observer = new ResizeObserver(draw);
  dialog.onclose = () => {
    observer.disconnect();
    stop();
    dialog.remove();
    trigger.focus({preventScroll:true});
  };
  document.body.append(dialog);
  dialog.showModal();
  draw();
  observer.observe(view);
  if (flow) observer.observe(flow);
}

function enable(source, label) {
  const link = source.closest('a');
  if (link && !link.matches('.vins-still')) return;
  const trigger = link || source;
  if (trigger.hasAttribute('data-gbn-zoom')) return;
  trigger.setAttribute('data-gbn-zoom', '');
  trigger.setAttribute('aria-haspopup', 'dialog');
  if (!link) {
    trigger.setAttribute('role', 'button');
    trigger.setAttribute('tabindex', '0');
    const name = label || source.getAttribute('alt') || source.closest('figure')?.querySelector('figcaption')?.textContent.trim() || source.getAttribute('aria-label');
    trigger.setAttribute('aria-label', name ? name + ' 확대 보기' : '그림 확대 보기');
    trigger.addEventListener('keydown', e => {
      if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
        e.preventDefault();
        openFigure(source, trigger);
      }
    });
  }
  trigger.addEventListener('click', e => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || e.button) return;
    e.preventDefault();
    openFigure(source, trigger);
  });
}

for (const source of document.querySelectorAll('figure > svg, figure img, figure canvas:not([aria-hidden]), figure > .flow, figure video:not([controls]), .top-wrap canvas[role=img]')) {
  enable(source);
}

// Same-origin Crimate frames may mount or replace the scene after load.
// Only the painted canvas opens the viewer. Sliders and other overlay controls keep their events.
for (const frame of document.querySelectorAll('figure iframe, #ct-lesson')) {
  let observer;
  function bind() {
    observer?.disconnect();
    const doc = frame.contentDocument;
    if (!doc?.body || doc.URL === 'about:blank') return;
    function scan() {
      const canvas = doc.querySelector('.stage > canvas:not([data-gbn-zoom])');
      if (canvas) {
        canvas.style.cursor = 'zoom-in';
        enable(canvas, frame.title);
      }
    }
    scan();
    observer = new MutationObserver(scan);
    observer.observe(doc.body, {subtree:true, childList:true});
  }
  frame.addEventListener('load', bind);
  bind();
}
