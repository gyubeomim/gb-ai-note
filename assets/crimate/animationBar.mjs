// Shared by the standalone player and inline blog media. The host owns the clock.
export function createAnimationBar(host, actions, links = {}) {
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `<style>
    :host{display:block;min-width:0;color:#27394a;font:500 13px/1.3 Pretendard,system-ui,sans-serif}
    *{box-sizing:border-box} .row{display:flex;align-items:center;justify-content:flex-end;gap:6px;min-height:32px;padding:2px 4px}
    button,select,.action{font:inherit;color:inherit;cursor:pointer;background:#fff;border:1px solid #aebbc5;border-radius:6px;height:28px}
    button,.action{display:grid;place-items:center;flex:none;width:30px;padding:3px}
    .links{display:flex;gap:4px;border-inline-start:1px solid #c5cfd6;padding-inline-start:5px} svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round}
    .action:hover,button:hover,button[aria-expanded=true]{background:#e9f1f5} :focus-visible{outline:2px solid #146d90;outline-offset:1px}
    .panel{display:flex;align-items:center;gap:6px;max-width:30rem;min-width:0;flex:1;color:#24394a;background:#f5f8fa;border-radius:7px;padding:2px 4px}
    [hidden]{display:none!important} input{accent-color:#246981;flex:1;min-width:24px;width:5em;margin:0}
    output{font-variant-numeric:tabular-nums;white-space:nowrap} select{padding:0 2px}
    @media(max-width:440px){.panel:has(.links:not([hidden])) .total{display:none}}
    @media(max-width:300px){.row,.panel{gap:2px}.total{display:none}}
  </style><div class="row"><div id="panel" class="panel" role="group" aria-label="애니메이션 재생 설정" hidden>
    <button type="button" id="play"></button><input type="range" min="0" max="0" step="1" value="0" aria-label="재생 위치">
    <output aria-live="off"><span id="time"></span><span class="total"></span></output>
    <select aria-label="재생 속도">${[0.25,0.5,1,1.5,2].map(n => '<option value="'+n+'"'+(n===1?' selected':'')+'>'+n+'×</option>').join('')}</select>
    <span class="links" hidden>
      <a class="action" id="large" aria-label="그림 크게 열기" title="그림 크게 열기" target="_blank" rel="noopener" hidden>
        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 8V3h5m4 0h5v5m0 4v5h-5m-4 0H3v-5"/></svg>
      </a><a class="action" id="source" aria-label="Crimate 원본 다운로드" title="Crimate 원본 다운로드" download hidden>
        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 2v10m-4-4 4 4 4-4M3 13v4h14v-4"/></svg>
      </a>
    </span>
  </div><button type="button" id="toggle" title="재생 설정" aria-label="재생 설정" aria-expanded="false" aria-controls="panel">
    <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M2 6h4m5 0h7M2 14h8m5 0h3"/><circle cx="8.5" cy="6" r="2.5"/><circle cx="12.5" cy="14" r="2.5"/></svg>
  </button></div>`;
  const toggle = root.querySelector('#toggle'), panel = root.querySelector('#panel');
  const play = root.querySelector('#play'), slider = root.querySelector('input'), speed = root.querySelector('select');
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
  let lastPlaying;
  return function update({frame, start, end, fps, playing, rate}) {
    if (lastPlaying !== playing) {
      const label = playing ? '일시 정지' : '재생';
      play.title = label; play.setAttribute('aria-label', label);
      play.textContent = playing ? 'Ⅱ' : '▶';
      lastPlaying = playing;
    }
    slider.min = String(start); slider.max = String(end); slider.value = String(Math.round(frame));
    const elapsed = ((frame-start)/fps).toFixed(1)+'초';
    slider.setAttribute('aria-valuetext', elapsed);
    time.textContent = elapsed; total.textContent = ' / '+((end-start)/fps).toFixed(1)+'초';
    speed.value = String(rate);
  };
}
