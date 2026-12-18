import { createAnimationBar, observePlaybackVisibility, siteAutoplay } from './crimate/animationBar.mjs';
import { GifReader } from './vendor/omggif-reader.mjs';

function addBar(media, actions, controls) {
  if (!controls) return () => {};
  const host = document.createElement('div');
  media.before(host);
  return createAnimationBar(host, actions);
}

function controlVideo(video, controls) {
  const preference = siteAutoplay();
  let visible = false, wanted = preference.enabled();
  video.autoplay = false;
  video.playsInline = true;
  video.controls = false;
  video.loop = true;
  if (wanted) video.muted = true;
  function schedule() {
    if (!visible || !wanted) { video.pause(); return; }
    video.play().catch(error => {
      if (error.name !== 'AbortError' && visible) { wanted = false; sync(); }
    });
  }
  const update = addBar(video, {
    toggle() { wanted = video.paused; schedule(); sync(); },
    seek(ms) { wanted = false; video.pause(); video.currentTime = ms / 1000; sync(); },
    rate(value) { video.playbackRate = value; }
  }, controls);
  function sync() {
    const duration = Number.isFinite(video.duration) ? video.duration : 0;
    update({frame: video.currentTime * 1000, start: 0, end: Math.round(duration * 1000),
      fps: 1000, playing: !video.paused && !video.ended, rate: video.playbackRate});
  }
  for (const event of ['play','pause','ended','timeupdate','seeked','ratechange','durationchange']) video.addEventListener(event, sync);
  preference.subscribe(enabled => {
    wanted = enabled;
    if (enabled) video.muted = true;
    schedule(); sync();
  });
  observePlaybackVisibility(video, shown => { visible = shown; schedule(); });
  video.pause();
  sync();
}

// Only substitute an export of the exact same animation. A revised GIF keeps
// its own frames until a matching vector version is available.
const gifSources = new WeakMap();
const vectorFiles = new Map([
  ['268d47bd1d066b8548820d7cc9ea703f98a0aeaf95a28edd08b2d4ab61c279b4', 'cov-17c056b844281a81.svg'],
  ['fa8a30201f53069aa188011c989f2dc52fe478fa7cc1ffb2a006b33009ffe91f', 'densify-dfa771d8fa0587e4.svg'],
  ['8e9cdfdcbedd5ac5b13dc084e8e85bf4c679fab8590fd787f9bff5fc30e34c16', 'tiles-a5d897531165aeb4.svg'],
  ['f608cd78f185b8d839d523febe8567c31e312fef29eb8df2f2bac53928a38a94', 'submap-9b278ebd807ba27e.svg'],
  ['f19695e85aa2e8274ddca51b1119b2d627a316f0cd21a36821a6284375bd00f9', 'loopopt-573753e56a89b3f4.svg']
]);

export async function mountGifVector(canvas, picture) {
  const source = gifSources.get(canvas);
  if (!source || !crypto.subtle) return;
  source.key ??= crypto.subtle.digest('SHA-256', source.bytes).then(digest =>
    Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join(''));
  const file = vectorFiles.get(await source.key);
  if (!file || !picture.isConnected) return;
  const object = document.createElement('object');
  object.type = 'image/svg+xml';
  object.data = new URL('./crimate/media/' + file, import.meta.url);
  object.tabIndex = -1;
  object.setAttribute('aria-hidden', 'true');
  object.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;visibility:hidden;pointer-events:none';
  let svg, last = -1;
  object.onload = () => {
    const root = object.contentDocument?.documentElement;
    if (!root?.pauseAnimations) return;
    root.pauseAnimations();
    svg = root;
    draw(); // A paused figure may not receive another animation tick.
  };
  picture.append(object);
  function draw() {
    const {frame} = source;
    if (frame < 0) return false;
    if (!svg) {
      // The article and dialog may finish loading their SVGs at different times.
      source.drawRaster();
      return false;
    }
    if (last !== frame) {
      // The 30 fps exports use discrete frames. Follow the GIF clock
      // through its rounded delays, seeks, pauses, speed changes and loops.
      svg.setCurrentTime((frame + 0.5) / 30);
      object.style.visibility = 'visible';
      last = frame;
    }
    return true;
  }
  return draw;
}

async function controlGif(img, controls) {
  const response = await fetch(img.currentSrc || img.src);
  if (!response.ok) return;
  const bytes = new Uint8Array(await response.arrayBuffer());
  const reader = new GifReader(bytes);
  if (reader.numFrames() < 2) return;
  // Keep the compressed source and a single composited image. Delta frames can
  // depend on earlier disposal operations, including when scrubbing backwards.
  const frames = Array.from({length: reader.numFrames()}, (_, i) => reader.frameInfo(i));
  let duration = 0;
  const ends = frames.map(f => duration += f.delay < 2 ? 100 : f.delay * 10);
  const canvas = document.createElement('canvas');
  canvas.width = reader.width; canvas.height = reader.height;
  const ctx = canvas.getContext('2d');
  let image;
  let drawn = -1, previous, drawInline;
  const source = {bytes, frame: -1, drawRaster};
  gifSources.set(canvas, source);
  function paint(ms) {
    let target = ends.findIndex(end => ms < end);
    if (target < 0) target = ends.length - 1;
    if (target === source.frame) return;
    source.frame = target;
    if (drawInline) drawInline();
    else drawRaster();
  }
  // Decode pixels only while a view needs the GIF fallback.
  function drawRaster() {
    const target = source.frame;
    if (target === drawn) return;
    image ??= ctx.createImageData(reader.width, reader.height);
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
  // Select an inert sizing image: the browser must not run a second, hidden GIF
  // decoder underneath the canvas. Keep the original src, alt and image styles.
  const existing = img.parentElement?.tagName === 'PICTURE' ? img.parentElement : null;
  const picture = existing ?? document.createElement('picture');
  const spacer = document.createElement('source');
  spacer.srcset = 'data:image/svg+xml,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="' + reader.width + '" height="' + reader.height + '"/>');
  // Wrapping the image breaks the article's direct-child sizing rule.
  if (img.matches('figure.af > img')) {
    Object.assign(img.style, {display:'block', width:'100%', height:'auto'});
  }
  (existing ?? img).before(surface);
  if (!existing) picture.append(img);
  picture.prepend(spacer);
  surface.append(picture, canvas);
  canvas.setAttribute('aria-hidden','true');
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:contain;pointer-events:none';
  img.style.opacity = '0';
  let time = 0, last = 0, rate = 1, visible = false, raf = 0;
  const preference = siteAutoplay();
  let playing = preference.enabled();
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
    if (visible) paint(time);
    update({frame: Math.round(time), start: 0, end: duration, fps: 1000, playing, rate});
  }
  function tick(now) {
    raf = 0; advance(now); sync(); schedule();
  }
  function schedule() {
    if (playing && visible) { if (!raf) raf = requestAnimationFrame(tick); }
    else { cancelAnimationFrame(raf); raf = 0; last = 0; }
  }
  const update = addBar(surface, {
    toggle() { playing = !playing; if (playing && time >= duration) { time = 0; repeats = 0; } sync(); schedule(); },
    seek(ms) { playing = false; time = ms; sync(); schedule(); },
    rate(value) { if (playing && last) advance(performance.now()); rate = value; sync(); schedule(); }
  }, controls);
  sync();
  preference.subscribe(enabled => {
    playing = enabled;
    if (enabled && time >= duration) { time = 0; repeats = 0; }
    sync(); schedule();
  });
  let requested = false;
  observePlaybackVisibility(surface, shown => {
    visible = shown;
    if (shown) {
      sync();
      if (!requested) {
        requested = true;
        mountGifVector(canvas, surface)
          .then(draw => { drawInline = draw; }).catch(() => { /* Keep the GIF canvas. */ });
      }
    }
    schedule();
  });
}

export function enhanceAnimations(media) {
  for (const item of media) {
    const controls = !item.closest('[data-crimate-controls="hidden"]');
    if (item instanceof HTMLVideoElement) {
      controlVideo(item, controls);
    } else if (/^data:image\/gif[;,]|\.gif(?:[?#]|$)/i.test(item.currentSrc || item.src)) {
      // An inaccessible or corrupt source keeps the browser's original image.
      controlGif(item, controls).catch(() => {});
    }
  }
}
