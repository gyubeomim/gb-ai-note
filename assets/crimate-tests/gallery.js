// Only one additional player is mounted, regardless of the collection size.
const root=document.querySelector('.ct-lab');
const list=root.querySelector('.ct-list');
const lessons=[...list.querySelectorAll('a[data-case]')];
const select=root.querySelector('.ct-mobile');
const frame=root.querySelector('#ct-lesson');
const caption=root.querySelector('.ct-note');
const tools=root.querySelector('.ct-tools');
const [open,source]=tools.querySelectorAll('a');
const counter=root.querySelector('output');
const search=root.querySelector('.ct-picker input[type=search]');
const title=root.querySelector('#experiments');
const cases=new Map(lessons.map(a=>[a.dataset.case,a]));
const order=root.querySelector('.ct-order');
const log=root.querySelector('#ct-log'),toggle=root.querySelector('.ct-log-toggle');
const nameOf=item=>item.querySelector('.ct-name').textContent;
const dayOf=item=>item.dataset.added.slice(0,10).replaceAll('-','.');
const isNew=item=>!!item.querySelector('.ct-new');
let current;

function arrange(){
  const recent=order.value==='recent';
  lessons.sort((a,b)=>(recent ? b.dataset.added.localeCompare(a.dataset.added) : 0) ||
    Number(a.dataset.rank)-Number(b.dataset.rank));
  list.replaceChildren();
  select.replaceChildren();
  let group;
  for(const item of lessons){
    const label=recent?dayOf(item):item.dataset.topic;
    if(group?.label!==label){
      const heading=document.createElement('div');
      heading.className='ct-category';
      heading.textContent=label;
      list.append(heading);
      group=document.createElement('optgroup');
      group.label=label;
      select.append(group);
    }
    list.append(item);
    group.append(new Option((isNew(item)?'NEW · ':'')+nameOf(item),item.dataset.case));
  }
  list.scrollTop=0;
  filter();
  if(current)markSelection();
}
function markSelection(){
  select.value=current.dataset.case;
  counter.textContent=(lessons.indexOf(current)+1)+' / '+lessons.length;
  const delta=current.getBoundingClientRect().top-list.getBoundingClientRect().top;
  if(delta<0 || delta+current.offsetHeight>list.clientHeight)list.scrollTop+=delta-list.clientHeight/3;
}
order.addEventListener('change',arrange);
const additions=log.querySelector('.ct-additions');
for(const item of lessons.filter(isNew)){
  const time=log.querySelector('.ct-added');
  time.dateTime=item.dataset.added.slice(0,10);
  time.textContent=dayOf(item);
  const link=document.createElement('a');
  link.href=item.hash;
  link.textContent=nameOf(item);
  if(additions.childNodes.length)additions.append(' · ');
  additions.append(link);
}
toggle.addEventListener('click',()=>{
  log.hidden=!log.hidden;
  toggle.setAttribute('aria-expanded',String(!log.hidden));
});
log.addEventListener('click',e=>{
  const link=e.target.closest('a');
  if(!link||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
  const item=cases.get(link.hash.slice(1));
  if(!item)return;
  e.preventDefault();
  toggle.click();
  choose(item);
});
function filter() {
  const query=search.value.trim().toLowerCase().replace(/\s/g,'');
  let any=false;
  for(const item of lessons){
    item.hidden=!(nameOf(item)+item.dataset.topic+item.dataset.case).toLowerCase().replace(/\s/g,'').includes(query);
    if(!item.hidden)any=true;
  }
  for(const category of list.querySelectorAll('.ct-category')){
    let link=category.nextElementSibling;
    while(link?.matches('a[hidden]'))link=link.nextElementSibling;
    category.hidden=!link?.matches('a');
  }
  root.querySelector('.ct-empty').hidden=any;
}
function show(item) {
  if(!item || current===item)return;
  current?.removeAttribute('aria-current');
  current=item;
  item.setAttribute('aria-current','true');
  if(item.hidden){search.value='';filter();}
  const {file,rev,size,slides,note}=item.dataset;
  const [w,h]=size.split(' ').map(Number);
  const url=new URL('lessons/'+file+'.html',document.baseURI);
  url.searchParams.set('source',file+'.crim');
  url.searchParams.set('v',rev);
  open.href=url.href;
  source.href=new URL(file+'.crim?v='+rev,url).href;
  url.searchParams.set('view','figure');
  tools.open=false;tools.hidden=true;
  frame.title=nameOf(item);
  frame.dataset.slides=slides;
  frame.style.aspectRatio=w+'/'+h;
  // A new browsing context leaves one entry per experiment in the outer history.
  observer?.disconnect();stageObserver?.disconnect();
  const parent=frame.parentElement;
  frame.remove();
  frame.src=url.href;
  parent.prepend(frame);
  markSelection();
  caption.textContent=note;
  resize();
}
// Read the toolbar and readouts directly. At fractional zoom, subtracting
// rounded iframe and viewport heights can make the next frame choose the
// opposite height even when playback is paused (566 -> 567 -> 566).
function fitPlayer(player,defaultRatio){
  const doc=player.contentDocument;
  const viewport=doc?.querySelector('.viewport');
  const stage=viewport?.querySelector('.stage');
  const ratio=Number.parseFloat(stage?.style.aspectRatio)||defaultRatio;
  const width=player.getBoundingClientRect().width;
  if(!width)return;
  let controls=Number(player.dataset.slides)>1?48:0;
  if(viewport){
    controls=0;
    for(const child of viewport.parentElement.children){
      if(child!==viewport)controls+=child.getBoundingClientRect().height;
    }
  }
  // Keep the baseline allowance for narrow, scrollable slide layouts.
  const extra=viewport?.style.overflowY==='auto'?5:0;
  const height=Math.ceil(width/ratio+controls)+extra+'px';
  if(player.style.height!==height)player.style.height=height;
}
function resize(){
  const [w,h]=current.dataset.size.split(' ').map(Number);
  fitPlayer(frame,w/h);
}
const companion=root.querySelector('#horn-other');
if(companion){
  const fitCompanion=()=>fitPlayer(companion,1);
  const sizes=new ResizeObserver(fitCompanion);
  const mounted=new MutationObserver(watchCompanion);
  function watchCompanion(){
    const viewport=companion.contentDocument?.querySelector('.viewport');
    if(!viewport)return;
    mounted.disconnect();
    sizes.observe(companion);
    sizes.observe(viewport);
    fitCompanion();
  }
  companion.addEventListener('load',()=>{
    sizes.disconnect();
    mounted.disconnect();
    const doc=companion.contentDocument;
    if(!doc || doc.URL==='about:blank')return;
    // The lesson can mount after load when the fonts are still downloading.
    mounted.observe(doc.body,{childList:true,subtree:true});
    watchCompanion();
  });
}
function choose(item){
  if(current===item)return;
  history.pushState(null,'','#'+item.dataset.case);
  show(item);
  if(title.getBoundingClientRect().top<0)title.scrollIntoView({block:'start'});
}
function restore(){
  const target=location.hash.slice(1);
  if(cases.has(target))show(cases.get(target));
  else if(!target||!current)show(lessons[0]);
}
let observer,stageObserver;
frame.addEventListener('load',()=>{
  observer?.disconnect();
  const doc=frame.contentDocument;
  if(!doc || doc.URL==='about:blank')return;
  // Text in the transparent hit targets of older lessons can wrap outside
  // the picture on phones. The printed label lives on the canvas.
  const style=doc.createElement('style');
  style.textContent='.stage button[data-interaction-control]{overflow:hidden;white-space:nowrap}';
  doc.head.append(style);
  // Animated lessons own their toolbar. Give stills the same two file actions.
  let watched;
  const update=()=>{
    const stage=doc.querySelector('.stage');
    tools.hidden=!!doc.querySelector('.animation-bar')||!stage;
    if(tools.hidden)tools.open=false;
    if(stage && watched!==stage){
      watched=stage;
      stageObserver?.disconnect();
      stageObserver=new ResizeObserver(()=>requestAnimationFrame(resize));
      stageObserver.observe(stage);
      stageObserver.observe(doc.querySelector('.viewport'));
      observer.disconnect();
      observer.observe(doc.querySelector('main'),{childList:true});
    }
    resize();
  };
  observer=new MutationObserver(update);
  observer.observe(doc.body,{childList:true,subtree:true});
  update();
});
root.addEventListener('keydown',e=>{if(e.key==='Escape')tools.open=false;});
document.addEventListener('pointerdown',e=>{if(!tools.contains(e.target))tools.open=false;});
list.addEventListener('click',e=>{
  const item=e.target.closest('a[data-case]');
  if(!item||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
  e.preventDefault();choose(item);
});
search.addEventListener('input',filter);
search.addEventListener('keydown',e=>{
  if(e.key==='Enter'){
    const target=lessons.find(a=>!a.hidden);
    if(target){choose(target);target.focus({preventScroll:true});}
  }
});
for(const button of root.querySelectorAll('[data-offset]')){
  button.addEventListener('click',()=>{
    const visible=lessons.filter(a=>!a.hidden);
    if(!visible.length)return;
    const i=visible.indexOf(current),offset=Number(button.dataset.offset);
    choose(visible[i<0?0:(i+offset+visible.length)%visible.length]);
  });
}
select.addEventListener('change',()=>choose(cases.get(select.value)));
window.addEventListener('hashchange',restore);
arrange();
restore();
new ResizeObserver(resize).observe(root);
