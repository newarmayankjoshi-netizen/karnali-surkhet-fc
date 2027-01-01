/* Seasonal video in the homepage banner, in place of the crest. It is silent and loops.
   It doesn't start by itself for visitors who prefer reduced motion or are saving data. */
(()=>{
const box=document.querySelector('.hero-video');if(!box)return;
const video=box.querySelector('video'),btn=box.querySelector('button');
const label=()=>{
 const ne=document.documentElement.lang==='ne';
 video.setAttribute('aria-label',ne?video.dataset.labelNe:video.dataset.labelEn);
 btn.textContent=video.paused?'▶':'❚❚';
 btn.setAttribute('aria-label',video.paused?(ne?'भिडियो चलाउनुहोस्':'Play video'):(ne?'भिडियो रोक्नुहोस्':'Pause video'));
};
const play=()=>{const p=video.play();if(p)p.catch(label)};
video.muted=true;
btn.hidden=false;
btn.addEventListener('click',()=>{if(video.paused)play();else video.pause()});
['play','pause'].forEach(e=>video.addEventListener(e,label));
document.addEventListener('ksfc:lang-applied',label);
label();
const saving=navigator.connection&&navigator.connection.saveData;
if(!saving&&!matchMedia('(prefers-reduced-motion: reduce)').matches)play();
})();
