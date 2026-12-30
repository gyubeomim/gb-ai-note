// A right press on an equation, wherever a page draws it, offers its LaTeX: to look at and to copy.
// One plain file for Studio's post editor, the figure player, exported posts and gb-ai-note
// (its copy is assets/formula-menu.mjs), so it needs nothing but the page it runs in.
const KOREAN = { show: 'LaTeX 보기', copy: 'LaTeX 복사', copied: '복사했습니다', failed: 'Ctrl+C로 복사하세요', close: '닫기' };
const NEAR = 5;

/** The TeX a typeset equation came from: MathJax keeps it on the drawing, KaTeX beside it. */
function texOf(box) {
  return box.dataset.tex ?? box.querySelector('[data-mml-node="math"][data-latex]')?.getAttribute('data-latex')
    ?? box.querySelector('annotation[encoding="application/x-tex"]')?.textContent ?? undefined;
}
/** The smallest box that holds the point, a little room around each counted in. */
function boxAt(boxes, x, y, near) {
  let found, least = Infinity;
  for (const box of boxes) {
    if (x < box.x - near || x > box.x + box.width + near || y < box.y - near || y > box.y + box.height + near) continue;
    const size = box.width * box.height;
    if (size < least) { least = size; found = box; }
  }
  return found?.tex;
}
function drawnBoxes(svg) {
  return Array.from(svg.querySelectorAll('[data-mml-node="math"][data-latex]'), math => {
    const { x, y, width, height } = math.getBoundingClientRect();
    return { x, y, width, height, tex: math.getAttribute('data-latex') };
  });
}

/** A picture painted on a canvas says itself which equation lies at a point of it, in parts of its width and height. */
export function tellFormulas(canvas, at) { canvas.formulaAt = at; }

// An SVG file shown as an image: the page cannot see into it, so its equations are measured once from the file.
const pictures = new Map();
function readPicture(address) {
  if (pictures.has(address)) return;
  pictures.set(address, undefined);
  fetch(address).then(reply => reply.ok ? reply.text() : '').then(text => {
    if (!text.includes('data-latex')) return;
    const svg = new DOMParser().parseFromString(text, 'image/svg+xml').documentElement;
    if (svg.localName !== 'svg') return;
    const holder = document.createElement('div');
    holder.style.cssText = 'position:absolute;left:-9999px;top:0;width:1000px;visibility:hidden';
    svg.removeAttribute('height');
    svg.setAttribute('width', '1000');
    holder.attachShadow({ mode: 'open' }).append(document.importNode(svg, true));
    document.body.append(holder);
    const drawn = holder.shadowRoot.firstElementChild, all = drawn.getBoundingClientRect();
    pictures.set(address, drawnBoxes(drawn).map(box => ({ tex: box.tex, x: (box.x - all.x) / all.width, y: (box.y - all.y) / all.height,
      width: box.width / all.width, height: box.height / all.height })));
    holder.remove();
  }).catch(() => { /* The browser's own menu stays. */ });
}
const svgFile = element => element.localName === 'img' && /\.svg(?:[?#]|$)/i.test(element.currentSrc || element.src)
  && new URL(element.currentSrc || element.src, location.href).origin === location.origin;

/** The TeX of the equation this element draws at the point, if any. */
function formulaIn(element, x, y) {
  const box = element.closest?.('mjx-container,.katex');
  if (box) return texOf(box);
  let svg = element.closest?.('svg');
  for (let outer = svg; outer; outer = outer.parentElement?.closest('svg')) svg = outer;
  if (svg) return boxAt(drawnBoxes(svg), x, y, NEAR);
  const { left, top, width, height } = element.getBoundingClientRect();
  if (!width || !height) return;
  const across = (x - left) / width, down = (y - top) / height;
  if (typeof element.formulaAt === 'function') return element.formulaAt(across, down);
  if (svgFile(element)) return boxAt(pictures.get(element.currentSrc || element.src) ?? [], across, down, NEAR / width);
}
function formulaUnder(event) {
  const { clientX: x, clientY: y } = event;
  const pressed = event.composedPath()[0];
  const root = pressed instanceof Node ? pressed.getRootNode() : document;
  // Controls laid over a figure take the press: what lies under them counts as well.
  const under = [pressed, ...(root.elementsFromPoint?.(x, y) ?? [])].filter(element => element instanceof Element);
  // A viewer that is dragged and zoomed keeps its picture out of the pointer's way, inside the box that is pressed.
  const inside = under.flatMap(element => [...element.children].filter(child => child.localName === 'canvas' || child.localName === 'img'));
  for (const element of [...under, ...inside]) {
    const tex = formulaIn(element, x, y);
    // A page copied out of a blog has its spaces as &nbsp;.
    if (tex) return tex.replace(/\u00a0/g, ' ').trim();
  }
}

async function copyText(text, field) {
  try { await navigator.clipboard.writeText(text); return true; }
  catch {
    // No clipboard of that kind on plain http or inside a sandboxed frame.
    field.value = text;
    field.focus();
    field.select();
    try { return document.execCommand('copy'); } catch { return false; }
  }
}

const STYLE = `:host{all:initial;position:fixed;inset:0;z-index:2147483000;pointer-events:none;
--paper:#fff;--ink:#1b2636;--soft:#6a7687;--line:#dfe3e9;--over:#edf5f1;--field:#f6f8fa;--lead:#0e8060}
:host([data-dark]){--paper:#1f252e;--ink:#e8ecf2;--soft:#9aa6b6;--line:#3a4350;--over:#2a3a36;--field:#171c23;--lead:#5fd3a8}
*{box-sizing:border-box}
.panel{position:absolute;pointer-events:auto;padding:4px;border:1px solid var(--line);border-radius:8px;background:var(--paper);color:var(--ink);
box-shadow:0 8px 28px rgba(16,24,40,.18);font:14px/1.4 Pretendard,"Noto Sans KR",system-ui,sans-serif}
button{display:block;min-height:36px;padding:0 14px;border:0;border-radius:4px;background:none;color:inherit;font:inherit;text-align:left;cursor:pointer;white-space:nowrap}
button:hover,button:focus-visible{background:var(--over);outline:none}
.menu{min-width:150px}.menu button{width:100%}
.view{width:min(620px,calc(100vw - 16px));padding:10px}
textarea{display:block;width:100%;height:120px;max-height:calc(100vh - 80px);padding:10px 12px;border:1px solid var(--line);border-radius:4px;background:var(--field);color:var(--ink);
font:13px/1.6 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;resize:vertical;white-space:pre-wrap;overflow-wrap:anywhere;tab-size:2}
textarea:focus-visible{outline:2px solid var(--lead);outline-offset:-1px}
.row{display:flex;align-items:center;gap:6px;margin-top:8px}
.row span{flex:1;color:var(--soft);font-size:13px}
.row .lead{background:var(--lead);color:var(--paper)}
.hidden{position:absolute;width:1px;height:1px;padding:0;border:0;opacity:0}`;

let close;
/** The menu for one equation, at the point pressed. */
export function openFormulaMenu(tex, x, y, { labels, over } = {}) {
  close?.();
  const words = { ...KOREAN, ...labels }, back = document.activeElement;
  const host = document.createElement('div');
  host.dataset.formulaMenu = '';
  const { theme, crimateTheme } = document.documentElement.dataset;
  host.toggleAttribute('data-dark', (crimateTheme ?? theme) === 'dark');
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = '<style></style><div class="panel"></div>';
  root.firstElementChild.textContent = STYLE;
  const panel = root.lastElementChild;
  // What is outside an open dialog cannot be pressed.
  (over?.closest('dialog[open]') ?? document.fullscreenElement ?? document.body).append(host);
  // A viewer the menu opened over would take its presses for a drag of the picture.
  for (const type of ['pointerdown', 'mousedown', 'touchstart', 'click', 'dblclick', 'wheel', 'contextmenu']) host.addEventListener(type, event => event.stopPropagation());
  const place = () => {
    const { width, height } = panel.getBoundingClientRect(), { innerWidth: w, innerHeight: h } = window;
    panel.style.left = Math.max(8, Math.min(x, w - width - 8)) + 'px';
    panel.style.top = Math.max(8, y + height + 8 > h && y - height >= 8 ? y - height : Math.min(y, h - height - 8)) + 'px';
  };
  const button = (label, name, press) => {
    const item = document.createElement('button');
    item.type = 'button';
    item.textContent = label;
    item.dataset.formula = name;
    item.onclick = press;
    return item;
  };
  const field = () => {
    const area = document.createElement('textarea');
    area.readOnly = true;
    area.spellcheck = false;
    area.value = tex;
    return area;
  };
  const show = () => {
    panel.className = 'panel view';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', 'LaTeX');
    const area = field(), row = document.createElement('div'), said = document.createElement('span');
    area.setAttribute('aria-label', 'LaTeX');
    row.className = 'row';
    said.setAttribute('role', 'status');
    const copy = button(words.copy, 'copy', async () => { said.textContent = await copyText(tex, area) ? words.copied : words.failed; });
    copy.className = 'lead';
    row.append(said, copy, button(words.close, 'close', () => close?.()));
    panel.replaceChildren(area, row);
    area.style.height = '0';
    area.style.height = Math.max(64, Math.min(area.scrollHeight + 2, innerHeight * .5, 320)) + 'px';
    place();
    area.focus();
    area.select();
  };
  const menu = () => {
    panel.className = 'panel menu';
    panel.setAttribute('role', 'menu');
    const items = [button(words.show, 'show', show), button(words.copy, 'copy', async () => {
      const area = field();
      area.className = 'hidden';
      panel.append(area);
      const copied = await copyText(tex, area);
      if (!copied) { show(); return; }
      area.remove();
      items[1].textContent = words.copied;
      setTimeout(() => { if (host.isConnected && panel.classList.contains('menu')) close?.(); }, 900);
    })];
    for (const item of items) item.setAttribute('role', 'menuitem');
    panel.replaceChildren(...items);
    place();
    items[0].focus({ preventScroll: true });
  };
  const away = event => { if (!event.composedPath().includes(host)) close?.(); };
  const scrolled = event => { if (panel.classList.contains('menu') && event.target !== host) close?.(); };
  // The page's own shortcuts stay out of it: its keys would move a slide or edit a block.
  const key = event => {
    if (event.key === 'Escape') { event.preventDefault(); event.stopImmediatePropagation(); close?.(); return; }
    if (!event.composedPath().includes(host)) return;
    event.stopPropagation();
    const items = [...panel.querySelectorAll('[role=menuitem]')];
    if (!items.length || !['ArrowDown', 'ArrowUp'].includes(event.key)) return;
    event.preventDefault();
    const at = items.indexOf(root.activeElement);
    items[(at + (event.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length].focus();
  };
  const leave = () => close?.();
  window.addEventListener('pointerdown', away, true);
  window.addEventListener('scroll', scrolled, true);
  window.addEventListener('keydown', key, true);
  window.addEventListener('resize', leave);
  close = () => {
    close = undefined;
    window.removeEventListener('pointerdown', away, true);
    window.removeEventListener('scroll', scrolled, true);
    window.removeEventListener('keydown', key, true);
    window.removeEventListener('resize', leave);
    const held = root.activeElement;
    host.remove();
    if (held && back instanceof HTMLElement && back.isConnected) back.focus({ preventScroll: true });
  };
  menu();
}

/** Every equation inside `root` gets the menu. `pictures`: SVG files shown as images as well (only a page whose
 * files are its own). With Shift, or on selected text, the browser's own menu opens. */
export function listenForFormulaMenu(root, { labels, pictures: files = false } = {}) {
  const press = event => {
    if (event.defaultPrevented || event.shiftKey) return;
    const target = event.composedPath()[0], chosen = getSelection();
    if (chosen && !chosen.isCollapsed && target instanceof Node && chosen.containsNode(target, true)) return;
    const tex = formulaUnder(event);
    if (!tex) return;
    event.preventDefault();
    event.stopPropagation();
    openFormulaMenu(tex, event.clientX, event.clientY, { labels, over: event.target instanceof Element ? event.target : undefined });
  };
  const reach = event => { const at = event.composedPath()[0]; if (at instanceof Element && svgFile(at)) readPicture(at.currentSrc || at.src); };
  root.addEventListener('contextmenu', press, true);
  if (files) for (const type of ['pointerover', 'pointerdown']) root.addEventListener(type, reach, { capture: true, passive: true });
  return () => {
    root.removeEventListener('contextmenu', press, true);
    for (const type of ['pointerover', 'pointerdown']) root.removeEventListener(type, reach, true);
  };
}
