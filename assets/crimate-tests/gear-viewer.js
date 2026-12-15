// Only selects pre-rendered media. Both views share the same encoded video frame.
const directory = new URL('./gear-backlash/', import.meta.url);
const video = document.querySelector('#gears');
const gap = document.querySelector('#gap');
const slider = document.querySelector('#frame');
const play = document.querySelector('#play');
const macro = document.querySelector('#macro');
const steps = [...document.querySelectorAll('[data-step]')];
const mediaURL = (g, suffix) => new URL('gap-' + g + suffix, directory).href;

async function initialize() {
  const response = await fetch(new URL('results.json', directory));
  if (!response.ok) throw new Error('results.json');
  const {fps, cases} = await response.json();
  let active, requested, generation = 0;
  for (const c of cases) gap.add(new Option(c.gap+'°', c.gap));
  function show(f) {
    slider.value = f;
    document.querySelector('#position').textContent = 'F' + f;
    document.querySelector('#phase').textContent = f < active.cue ? '접촉 전' : f === active.cue ? '첫 접촉' : '접촉 후';
    steps[0].disabled = f <= active.first;
    steps[1].disabled = f >= active.last;
  }
  function frameAt(time) {
    return Math.min(active.last, Math.max(active.first, active.first + Math.floor(time*fps + .0001)));
  }
  function seek(frame) {
    requested = Math.min(active.last,Math.max(active.first,frame));
    video.pause();
    show(requested);
    if (video.readyState >= 1) video.currentTime = (requested - active.first + .25)/fps;
  }
  function choose(value) {
    generation++;
    video.pause();
    active = cases.find(c => c.gap === Number(value));
    gap.value = active.gap;
    slider.min = active.first;
    slider.max = active.last;
    requested = active.cue;
    show(requested);
    video.poster = mediaURL(active.gap,'.webp');
    macro.src = mediaURL(active.gap,'-macro.webp');
    video.src = mediaURL(active.gap,'.mp4');
    video.load();
  }
  video.addEventListener('loadedmetadata', () => seek(requested));
  video.addEventListener('pause', () => { generation++; play.textContent = '구간 재생'; });
  video.addEventListener('ended', () => { show(active.last); play.textContent='구간 재생'; });
  video.addEventListener('playing', () => {
    play.textContent = '일시 정지';
    const current = ++generation;
    if (video.requestVideoFrameCallback) {
      const tick = (_, meta) => {
        if (current !== generation || video.paused) return;
        show(frameAt(meta.mediaTime));
        video.requestVideoFrameCallback(tick);
      };
      video.requestVideoFrameCallback(tick);
    }
  });
  video.addEventListener('timeupdate', () => {
    if (!video.requestVideoFrameCallback && !video.paused) show(frameAt(video.currentTime));
  });
  gap.addEventListener('change', () => choose(gap.value));
  slider.addEventListener('input', () => seek(Number(slider.value)));
  steps.forEach(b => b.addEventListener('click', () => seek(Number(slider.value)+Number(b.dataset.step))));
  document.querySelector('#contact').addEventListener('click', () => seek(active.cue));
  play.addEventListener('click', async () => {
    if (!video.paused) { video.pause(); return; }
    if (video.readyState < 1) return;
    seek(active.first);
    try { await video.play(); } catch { video.controls = true; }
  });
  video.controls = false;
  document.querySelector('#conditions').hidden = false;
  document.querySelector('#playback').hidden = false;
  choose(6);
}
initialize().catch(() => { video.controls = true; });
