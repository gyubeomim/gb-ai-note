import { createAnimationBar } from './crimate/animationBar.mjs';
import { GifReader } from './vendor/omggif-reader.mjs';

function addBar(media, actions) {
  const host = document.createElement('div');
  media.before(host);
  return createAnimationBar(host, actions);
}

function controlVideo(video) {
  const update = addBar(video, {
    toggle: () => video.paused ? video.play().catch(() => {}) : video.pause(),
    seek: ms => { video.pause(); video.currentTime = ms / 1000; },
    rate: value => { video.playbackRate = value; }
  });
  video.controls = false;
  function sync() {
    update({frame: video.currentTime * 1000, start: 0, end: Math.round(video.duration * 1000),
      fps: 1000, playing: !video.paused && !video.ended, rate: video.playbackRate});
  }
  for (const event of ['play','pause','ended','timeupdate','seeked','ratechange','durationchange']) video.addEventListener(event, sync);
  sync();
}

async function controlGif(img) {
  const response = await fetch(img.currentSrc || img.src);
  if (!response.ok) return;
  const reader = new GifReader(new Uint8Array(await response.arrayBuffer()));
  if (reader.numFrames() < 2) return;
  // Keep the compressed source and a single composited image. Delta frames can
  // depend on earlier disposal operations, including when scrubbing backwards.
  const frames = Array.from({length: reader.numFrames()}, (_, i) => reader.frameInfo(i));
  let duration = 0;
  const ends = frames.map(f => duration += f.delay < 2 ? 100 : f.delay * 10);
  const canvas = document.createElement('canvas');
  canvas.width = reader.width; canvas.height = reader.height;
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(reader.width, reader.height);
  let drawn = -1, previous;
  function paint(ms) {
    let target = ends.findIndex(end => ms < end);
    if (target < 0) target = ends.length - 1;
    if (target === drawn) return;
    if (target < drawn) { drawn = -1; previous = undefined; image.data.fill(0); }
    while (drawn < target) {
      const last = frames[drawn];
      if (last?.disposal === 2) {
        for (let y = last.y; y < last.y + last.height; y++) {
          const offset = 4 * (y * reader.width + last.x);
          image.data.fill(0, offset, offset + last.width * 4);
        }
      } else if (last?.disposal === 3 && previous) image.data.set(previous);
      drawn++;
      previous = frames[drawn].disposal === 3 ? image.data.slice() : undefined;
      reader.decodeAndBlitFrameRGBA(drawn, image.data);
    }
    ctx.putImageData(image, 0, 0);
  }
  // Preserve the original image's accessible name, dimensions and responsive layout.
  const surface = document.createElement('div');
  surface.style.cssText = 'position:relative;min-width:0';
  img.before(surface); surface.append(img, canvas);
  canvas.setAttribute('aria-hidden','true');
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:contain;pointer-events:none';
  img.style.opacity = '0';
  let time = 0, last = 0, rate = 1, visible = false, raf = 0;
  let playing = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const loops = reader.loopCount();
  let repeats = 0;
  function advance(now) {
    if (!last) last = now;
    time += (now-last)*rate; last = now;
    if (time >= duration) {
      repeats += Math.floor(time / duration);
      if (loops !== 0 && repeats > (loops ?? 0)) { time = duration; playing = false; }
      else time %= duration;
    }
  }
  function sync() {
    paint(time);
    update({frame: Math.round(time), start: 0, end: duration, fps: 1000, playing, rate});
  }
  function tick(now) {
    raf = 0; advance(now); sync(); schedule();
  }
  function schedule() {
    if (playing && visible && !document.hidden) { if (!raf) raf = requestAnimationFrame(tick); }
    else { cancelAnimationFrame(raf); raf = 0; last = 0; }
  }
  const update = addBar(surface, {
    toggle() { playing = !playing; if (playing && time >= duration) { time = 0; repeats = 0; } sync(); schedule(); },
    seek(ms) { playing = false; time = ms; sync(); schedule(); },
    rate(value) { if (playing && last) advance(performance.now()); rate = value; sync(); schedule(); }
  });
  sync();
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; schedule(); }).observe(surface);
  document.addEventListener('visibilitychange', schedule);
}

export function enhanceAnimations(media) {
  for (const item of media) {
    if (item.closest('[data-crimate-controls="hidden"]')) {
      if (item instanceof HTMLVideoElement) item.controls = false;
      continue;
    }
    if (item instanceof HTMLVideoElement) {
      const ready = () => { if (Number.isFinite(item.duration) && item.duration > 0) controlVideo(item); };
      if (item.readyState >= 1) ready();
      else item.addEventListener('loadedmetadata', ready, {once:true});
    } else if (/^data:image\/gif[;,]|\.gif(?:[?#]|$)/i.test(item.currentSrc || item.src)) {
      // An inaccessible or corrupt source keeps the browser's original image.
      controlGif(item).catch(() => {});
    }
  }
}
