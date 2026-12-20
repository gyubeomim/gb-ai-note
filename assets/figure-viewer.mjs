// The same dialog serves every article. Keep the original figure in the document
// so inline players, slide state and the reader's position survive zooming.
const clamp = (n, min, max) => Math.max(min, Math.min(n, max));

function playbackFor(source) {
  // A video that follows a Crimate player (data-follow) is driven by that player's controls.
  if (source.matches('video[data-follow]')) {
    const frame = document.querySelector('#' + CSS.escape(source.dataset.follow) + ' iframe');
    try { return frame?.contentDocument?.querySelector('.animation-bar > div') || null; } catch { return null; }
  }
  // The lesson canvas is inside its own document.
  if (source.matches('.stage > canvas')) {
    return source.ownerDocument.querySelector('.animation-bar > div');
  }
  // In the optimization demo only the rendered views and overhead plot change.
  if (source.matches('.render canvas, .top-wrap canvas')) {
    return source.closest('.lab')?.querySelector('.controls:has(#play):has(#step)');
  }
  if (!source.matches('img, video')) return;
  const media = source.closest('picture')?.parentElement || source;
  const host = media.previousElementSibling;
  return host?.shadowRoot?.getElementById('play') ? host : null;
}

function mountPlayback(dialog, source) {
  const bar = playbackFor(source);
  if (!bar) return;
  const play = (bar.shadowRoot || bar).querySelector('#play');
  if (!play) return;
  // Borrow the live controls, including the player's event handlers and timebase.
  // Reserve their inline height so the canvas doesn't resize or scroll out of view.
  const slot = bar.ownerDocument.createElement('div');
  slot.style.height = bar.getBoundingClientRect().height + 'px';
  const toggle = bar.shadowRoot?.getElementById('toggle');
  const expanded = toggle?.getAttribute('aria-expanded');
  bar.replaceWith(slot);
  if (expanded === 'false') toggle.click();
  const dock = document.createElement('div');
  dock.className = 'gbn-playback';
  // Use the full row height for seeking without changing the inline player.
  const seek = bar.shadowRoot?.querySelector('input[type=range]');
  const align = seek?.style.alignSelf;
  if (seek) seek.style.alignSelf = 'stretch';
  dock.append(bar);
  dialog.append(dock);
  dock.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      dialog.close();
    }
  }, true);
  // At a zoom limit the focused button becomes disabled and focus falls back to body.
  function onSpace(e) {
    if (e.key !== ' ' || e.defaultPrevented || e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target.closest('[data-interaction-control]')) return;
    if (!dialog.open || (e.target !== document.body && !dialog.contains(e.target))) return;
    e.preventDefault();
    if (!e.repeat) play.click();
  }
  document.addEventListener('keydown', onSpace);
  return {
    toggle() { play.click(); },
    place(view, w, h) {
      const left = Math.max(0, (view.clientWidth - w) / 2);
      const top = Math.max(0, (view.clientHeight - h) / 2);
      dock.style.left = view.offsetLeft + left + 'px';
      dock.style.top = view.offsetTop + top + 'px';
      dock.style.maxWidth = Math.min(view.clientWidth - left, clamp(w, 270, 540)) + 'px';
    },
    restore() {
      document.removeEventListener('keydown', onSpace);
      if (seek) seek.style.alignSelf = align;
      bar.remove();
      if (toggle && toggle.getAttribute('aria-expanded') !== expanded) toggle.click();
      slot.replaceWith(bar);
    }
  };
}

// Crimate repaints the scene when its stage changes size. Counter-scale the CSS
// box so the original lesson stays in place and keeps its responsive layout.
function enlargeLesson(canvas, width, height) {
  const stage = canvas.parentElement;
  const original = {width: stage.style.width, zoom: stage.style.zoom};
  const ratio = width / height;
  const limit = Math.min(4096, 4096 * ratio, Math.sqrt(6291456 * ratio));
  let current = 0;
  return {
    resize(w) {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      const pixels = Math.min(limit, Math.ceil(w * Math.max(1.5, dpr) / 128) * 128);
      const next = Math.max(width, Math.ceil(pixels / dpr));
      if (next === current) return;
      current = next;
      stage.style.width = next + 'px';
      stage.style.zoom = width / next;
    },
    restore() { Object.assign(stage.style, original); }
  };
}

// The canvas paints the timeline, but Crimate handles hits on a separate layer.
// Keep its percentage geometry so the targets follow the picture through pan and zoom.
// React listens inside the iframe, so send actions to the original controls there.
function mountLessonControls(picture, canvas) {
  const layer = canvas.parentElement.querySelector('[data-interaction-control-layer]');
  if (!layer) return;
  const proxies = new Map();
  function syncControls() {
    for (const [control, proxy] of proxies) {
      if (layer.contains(control)) continue;
      proxy.remove();
      proxies.delete(control);
    }
    for (const control of layer.querySelectorAll(':scope > :is(button,input[type=range])[data-interaction-control]')) {
      if (proxies.has(control)) continue;
      const proxy = document.importNode(control, false);
      if (control.localName === 'button') {
        proxy.onclick = () => control.click();
      } else {
        proxy.oninput = () => {
          control.value = proxy.value;
          control.dispatchEvent(new Event('input', {bubbles:true}));
        };
      }
      proxies.set(control, proxy);
      picture.append(proxy);
    }
    picture.setAttribute('role', proxies.size ? 'group' : 'img');
  }
  syncControls();
  // Chapters and their buttons can change during playback. Keep focus and
  // ongoing drags intact by updating the existing targets in place.
  const observer = new MutationObserver(records => {
    if (records.some(r => r.type === 'childList')) syncControls();
    for (const {target, attributeName: name} of records) {
      const proxy = proxies.get(target);
      if (!proxy || !name) continue;
      if (name === 'value') proxy.value = target.value;
      else if (target.hasAttribute(name)) proxy.setAttribute(name, target.getAttribute(name));
      else proxy.removeAttribute(name);
    }
  });
  observer.observe(layer, {subtree:true, childList:true, attributes:true});
  return observer;
}

function mountPicture(picture, source) {
  // Enhanced GIFs have a transparent sizing image and a composited canvas.
  const surface = source.closest('picture')?.nextElementSibling;
  if (surface?.matches('canvas')) source = surface;
  let {width, height} = source.getBoundingClientRect();
  let animation, flow, lesson, controls;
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
    if (source.matches('.stage > canvas')) lesson = enlargeLesson(source, width, height);
    if (surface === source) { width = source.width; height = source.height; }
    // Keep the original player and mirror its current frame only while the dialog is open.
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    picture.append(canvas);
    if (lesson) controls = mountLessonControls(picture, source);
    let drawVector;
    if (surface === source) {
      import('./animation-media.mjs').then(module => module.mountGifVector(source, picture))
        .then(draw => { drawVector = draw; }).catch(() => { /* Keep mirroring the GIF. */ });
    }
    function mirror() {
      animation = requestAnimationFrame(mirror);
      if (drawVector?.()) return;
      const w = source.videoWidth || source.width, h = source.videoHeight || source.height;
      if (w && h && (source.localName !== 'video' || source.readyState >= 2)) {
        if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(source, 0, 0);
      }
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
  return {width, height, flow, resize: lesson?.resize, stop() {
    cancelAnimationFrame(animation);
    controls?.disconnect();
    lesson?.restore();
  }};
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
  let media = mountPicture(picture, source);
  let playback = mountPlayback(dialog, source);
  let zoom = 1, x = 0, y = 0;
  const maxZoom = 8;
  function draw() {
    const {width, height, flow} = media;
    const vw = view.clientWidth, vh = view.clientHeight;
    const contentHeight = flow ? flow.offsetHeight : height;
    const scale = Math.min(vw / width, vh / contentHeight) * zoom;
    const w = width * scale, h = contentHeight * scale;
    media.resize?.(w);
    playback?.place(view, w, h);
    const dx = Math.max(0, (w - vw) / 2), dy = Math.max(0, (h - vh) / 2);
    x = clamp(x, -dx, dx);
    y = clamp(y, -dy, dy);
    picture.style.width = w + 'px';
    picture.style.height = h + 'px';
    picture.style.transform = 'translate(' + ((vw - w) / 2 + x) + 'px,' + ((vh - h) / 2 + y) + 'px)';
    if (flow) flow.style.transform = 'scale(' + scale + ')';
    picture.classList.toggle('can-pan', zoom > 1);
    picture.classList.toggle('can-play', !!playback);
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
  // A click on an animated picture plays or pauses it, like Space. Wait out a
  // double click, which zooms, and ignore the click that ends a pan or a pinch.
  let tap, start, moved = false;
  const down = new Set();
  picture.addEventListener('pointerdown', e => {
    down.add(e.pointerId);
    if (down.size === 1) { start = e; moved = false; } else moved = true;
  });
  picture.addEventListener('pointermove', e => {
    if (down.has(e.pointerId) && Math.hypot(e.clientX - start.clientX, e.clientY - start.clientY) > 6) moved = true;
  });
  for (const type of ['pointerup', 'pointercancel']) picture.addEventListener(type, e => down.delete(e.pointerId));
  picture.addEventListener('click', e => {
    clearTimeout(tap);
    if (!playback || moved || e.detail > 1 || e.target.closest('[data-interaction-control]')) return;
    tap = setTimeout(() => playback?.toggle(), 250);
  });
  picture.ondblclick = e => {
    clearTimeout(tap);
    if (!e.target.closest('[data-interaction-control]')) scaleAt(zoom > 1 ? 1 : 2, e);
  };
  dialog.addEventListener('wheel', e => {
    if (e.target.closest('.gbn-playback')) return;
    e.preventDefault();
    const pixels = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? view.clientHeight : 1);
    scaleAt(zoom * Math.exp(-pixels * (e.ctrlKey ? .01 : .0025)), e);
  }, {passive:false});
  dialog.onkeydown = e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest('.gbn-playback, input[data-interaction-control]')) return;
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
    if (e.button !== 0 || !view.contains(e.target) || pointers.size >= 2 || e.target.closest('[data-interaction-control]')) return;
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
  // The reader can open a GIF before its decoder and controls finish loading.
  let pending;
  if (!playback && source.localName === 'img' && /^data:image\/gif[;,]|\.gif(?:[?#]|$)/i.test(source.currentSrc || source.src)) {
    pending = new MutationObserver(() => {
      playback = mountPlayback(dialog, source);
      if (!playback) return;
      pending.disconnect();
      picture.replaceChildren();
      media = mountPicture(picture, source);
      draw();
    });
    pending.observe(source.closest('figure'), {childList:true, subtree:true});
  }
  dialog.onclose = () => {
    clearTimeout(tap);
    observer.disconnect();
    pending?.disconnect();
    media.stop();
    playback?.restore();
    dialog.remove();
    trigger.focus({preventScroll:true});
  };
  document.body.append(dialog);
  dialog.showModal();
  draw();
  observer.observe(view);
  if (media.flow) observer.observe(media.flow);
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
