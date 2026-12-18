// Scope the choice to this published site, including lessons in its subdirectory.
let preference;
export function siteAutoplay() {
  if (preference) return preference;
  const noteScript = document.querySelector('script[src$="assets/note.js"]');
  const inLessons = document.getElementById('lesson-data') && /\/lessons\/[^/]*$/.test(location.pathname);
  const site = noteScript ? new URL('../', noteScript.src) : new URL(inLessons ? '../' : '.', location.href);
  const key = 'crimate.autoplay:' + site.pathname;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const listeners = new Set();
  let choice = null;
  try { choice = localStorage.getItem(key); } catch { /* A session-only choice still works. */ }
  const enabled = () => choice === 'on' || (choice !== 'off' && !motion.matches);
  let previous = enabled();
  function notify() {
    const next = enabled();
    if (previous === next) return;
    previous = next;
    for (const listener of listeners) listener(next);
  }
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) {
      try { choice = localStorage.getItem(key); } catch { return; }
      notify();
    }
  });
  motion.addEventListener('change', notify);
  preference = {
    enabled,
    set(value) {
      choice = value ? 'on' : 'off';
      try { localStorage.setItem(key, choice); } catch { /* Storage may be disabled. */ }
      notify();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    }
  };
  return preference;
}

// Shared by the standalone player and inline blog media. The host owns the clock.
export function createAnimationBar(host, actions, links = {}) {
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `<style>
    :host{display:block;container-type:inline-size;min-width:0;color:#27394a;font:500 12px/1.25 Pretendard,system-ui,sans-serif}
    *{box-sizing:border-box}
    .row,.panel,.links{display:flex;flex-flow:row nowrap;align-items:center}
    .row{gap:4px;min-height:30.4px;padding:2px 4px}
    #quick{margin-inline-start:4px}
    .panel{flex:1 1 0;min-width:0;gap:6px;padding:2px 4px;border-radius:6px;background:#f5f8fa}
    button,select,.action{flex:none;height:22.4px;margin:0;border:1px solid #aebbc5;border-radius:5px;background:white;color:inherit;font:inherit;cursor:pointer}
    button,.action{display:grid;place-items:center;width:24px;padding:0}
    svg{width:12.8px;height:12.8px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round}
    #play svg,#quick svg{fill:currentColor;stroke:none}
    #auto{width:auto;display:flex;align-items:center;justify-content:center;gap:3px;padding:0 4px;font-size:11px;white-space:nowrap}
    #auto::before{content:"";width:6px;height:6px;border-radius:50%;border:1px solid #6c7881}
    #auto[aria-checked=true]::before{background:#246981;border-color:#246981}
    .links{flex:none;gap:3px;border-inline-start:1px solid #c5cfd6;padding-inline-start:4px}
    .action:hover,button:hover,button[aria-expanded=true]{background:#e9f1f5}
    :focus-visible{outline:2px solid #146d90;outline-offset:1px}
    [hidden]{display:none!important}
    input{flex:1 1 0;width:0;min-width:0;margin:0;accent-color:#246981;cursor:pointer}
    output{flex:none;white-space:nowrap;font-variant-numeric:tabular-nums}
    .rate{position:relative;display:flex;flex:none}
    .rate::after{content:"";position:absolute;right:5px;top:8px;width:4px;height:4px;border:solid currentColor;border-width:0 1px 1px 0;transform:rotate(45deg);pointer-events:none}
    select{appearance:none;width:43px;padding:0 11px 0 4px;font-size:11px}
    @container(max-width:360px){.panel{gap:4px}.total{display:none}}
    @container(max-width:335px){output{display:none}.panel,.row{gap:2px}.links{gap:2px;padding-inline-start:3px}#auto{gap:2px;padding-inline:2px}}
    @container(max-width:265px){output{display:none}.row,.panel{gap:2px}}
  </style><div class="row">
  <button type="button" id="toggle" title="재생 설정" aria-label="재생 설정" aria-expanded="false" aria-controls="panel">
    <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M2 6h4m5 0h7M2 14h8m5 0h3"/><circle cx="8.5" cy="6" r="2.5"/><circle cx="12.5" cy="14" r="2.5"/></svg>
  </button><button type="button" id="quick" aria-label="애니메이션 재생" title="애니메이션 재생" hidden>
    <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2l9 6-9 6z"/></svg>
  </button><div id="panel" class="panel" role="group" aria-label="애니메이션 재생 설정" hidden>
    <button type="button" id="play"><svg viewBox="0 0 16 16" aria-hidden="true"><path/></svg></button><input type="range" min="0" max="0" step="1" value="0" aria-label="재생 위치">
    <output aria-live="off"><span id="time"></span><span class="total"></span></output>
    <span class="rate"><select aria-label="재생 속도">${[0.25,0.5,1,1.5,2].map(n => '<option value="'+n+'"'+(n===1?' selected':'')+'>'+n+'×</option>').join('')}</select></span>
    <button type="button" id="auto" role="switch" aria-label="이 사이트에서 자동 재생" title="이 사이트에서 자동 재생" aria-checked="false">자동</button>
    <span class="links" hidden>
      <a class="action" id="large" aria-label="그림 크게 열기" title="그림 크게 열기" target="_blank" rel="noopener" hidden>
        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 8V3h5m4 0h5v5m0 4v5h-5m-4 0H3v-5"/></svg>
      </a><a class="action" id="source" aria-label="Crimate 원본 다운로드" title="Crimate 원본 다운로드" download hidden>
        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 2v10m-4-4 4 4 4-4M3 13v4h14v-4"/></svg>
      </a>
    </span>
  </div></div>`;
  const toggle = root.querySelector('#toggle'), panel = root.querySelector('#panel');
  const play = root.querySelector('#play'), slider = root.querySelector('input'), speed = root.querySelector('select');
  const quick = root.querySelector('#quick'), auto = root.querySelector('#auto');
  const policy = siteAutoplay();
  let lastPlaying;
  function syncButtons() {
    quick.hidden = !panel.hidden;
    auto.setAttribute('aria-checked', String(policy.enabled()));
  }
  auto.onclick = () => { policy.set(!policy.enabled()); syncButtons(); };
  quick.onclick = () => actions.toggle();
  const time = root.querySelector('#time'), total = root.querySelector('.total');
  for (const id of ['large', 'source']) {
    if (!links[id]) continue;
    const link = root.getElementById(id);
    link.href = links[id];
    link.hidden = false;
    link.parentElement.hidden = false;
  }
  function expand(open) {
    panel.hidden = !open;
    syncButtons();
    toggle.setAttribute('aria-expanded', String(open));
    if (open) play.focus();
    else toggle.focus();
  }
  toggle.onclick = () => expand(panel.hidden);
  root.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !panel.hidden) { event.preventDefault(); expand(false); }
  });
  play.onclick = () => actions.toggle();
  slider.oninput = () => actions.seek(Number(slider.value));
  speed.onchange = () => actions.rate(Number(speed.value));
  return function update({frame, start, end, fps, playing, rate}) {
    if (lastPlaying !== playing) {
      const label = playing ? '일시 정지' : '재생';
      for (const button of [quick, play]) {
        button.title = button === quick ? '애니메이션 ' + label : label;
        button.setAttribute('aria-label', button.title);
        button.querySelector('path').setAttribute('d', playing ? 'M3 2h4v12H3zM9 2h4v12H9z' : 'M4 2l9 6-9 6z');
      }
      lastPlaying = playing;
      syncButtons();
    }
    if (!panel.hidden && auto.getAttribute('aria-checked') !== String(policy.enabled())) syncButtons();
    slider.min = String(start); slider.max = String(end); slider.value = String(Math.round(frame));
    const elapsed = ((frame-start)/fps).toFixed(1)+'초';
    slider.setAttribute('aria-valuetext', elapsed);
    time.textContent = elapsed; total.textContent = ' / '+((end-start)/fps).toFixed(1)+'초';
    speed.value = String(rate);
  };
}

// With an implicit root, the intersection is also clipped by ancestor iframe viewports.
export function observePlaybackVisibility(element, changed) {
  let intersects = false, visible = false;
  function sync() {
    const next = intersects && !document.hidden;
    if (next !== visible) { visible = next; changed(next); }
  }
  const observer = new IntersectionObserver(([entry]) => {
    intersects = entry.isIntersecting && entry.intersectionRatio > 0;
    sync();
  }, { threshold: [0, 0.001] });
  observer.observe(element);
  document.addEventListener('visibilitychange', sync);
  return () => { observer.disconnect(); document.removeEventListener('visibilitychange', sync); };
}
