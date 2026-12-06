const menu=document.getElementById('menu'),links=document.getElementById('links');const setMenuLabel=o=>{if(window.__ksfcGetMenuLabel){menu.textContent=window.__ksfcGetMenuLabel(o)}else{menu.textContent=o?'CLOSE ×':'MENU ☰'}};menu.addEventListener('click',()=>{let o=links.classList.toggle('open');menu.setAttribute('aria-expanded',String(o));setMenuLabel(o)});links.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>{links.classList.remove('open');menu.setAttribute('aria-expanded','false');setMenuLabel(false)}));document.addEventListener('ksfc:lang-applied',()=>setMenuLabel(links.classList.contains('open')));document.getElementById('year').textContent=new Date().getFullYear();

(()=>{
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const box=document.querySelector('.crestbox'),hero=document.querySelector('.hero');
if(box){
 const img=box.querySelector('img'),w=document.createElement('div');
 w.className='crest-wrap';img.parentNode.insertBefore(w,img);w.appendChild(img);
 const sh=document.createElement('div');sh.className='crest-shine';
 sh.style.setProperty('--m','url("'+img.src+'")');w.appendChild(sh);
 if(!reduce){
  for(let i=0;i<14;i++){const p=document.createElement('span');p.className='spark';
   p.style.cssText='left:'+(12+Math.random()*76)+'%;--d:'+(5+Math.random()*5)+'s;--t:'+(Math.random()*6)+'s;--x:'+((Math.random()-.5)*90)+'px';box.appendChild(p)}
  hero.addEventListener('pointermove',e=>{const r=box.getBoundingClientRect();
   const x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;
   w.style.transform='rotateY('+(x*16)+'deg) rotateX('+(-y*16)+'deg)'});
  hero.addEventListener('pointerleave',()=>{w.style.transform=''});
 }
}

document.querySelectorAll('.product').forEach(c=>{if(reduce)return;
 c.addEventListener('pointermove',e=>{const r=c.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;
  c.style.setProperty('--px',x-.5);c.style.setProperty('--py',y-.5);c.style.setProperty('--mx',x*100+'%');c.style.setProperty('--my',y*100+'%')});
 c.addEventListener('pointerleave',()=>{c.style.setProperty('--px',0);c.style.setProperty('--py',0)})});
const t=document.querySelector('.ticker');
if(t&&!reduce){const h=t.innerHTML;t.innerHTML='<div class="tk">'+h+' ✦ '+h+' ✦ '+h+' ✦ '+h+' ✦ </div>'}
})();

/* Club identity: gentle scroll reveal (skipped for reduced motion / old browsers) */
(()=>{const els=document.querySelectorAll('[data-reveal]');
if(!els.length||!('IntersectionObserver' in window)||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
document.documentElement.classList.add('reveal-on');
const show=el=>{el.classList.add('is-in');io.unobserve(el)};
const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting)show(e.target)}),{rootMargin:'0px 0px -8% 0px',threshold:.12});
els.forEach(el=>io.observe(el));
/* Jumps (End key, anchor links, fast flicks) can skip past blocks: show anything at or above the viewport */
let raf=0;const sweep=()=>{raf=0;let left=0;els.forEach(el=>{if(el.classList.contains('is-in'))return;if(el.getBoundingClientRect().top<innerHeight*.92)show(el);else left++});
 if(!left){removeEventListener('scroll',onScroll);removeEventListener('hashchange',sweep)}};
const onScroll=()=>{if(!raf)raf=requestAnimationFrame(sweep)};
addEventListener('scroll',onScroll,{passive:true});addEventListener('hashchange',sweep);addEventListener('load',sweep);
addEventListener('beforeprint',()=>els.forEach(show))})();

/* Old single-page links such as index.html#kits -> real pages */
(()=>{const m={club:'club',matches:'matches',owners:'owners',history:'history',contact:'contact'};
const h=location.hash.slice(1);if(m[h]&&/(^|\/)(index\.html)?$/.test(location.pathname))location.replace(m[h]+'.html')})();
