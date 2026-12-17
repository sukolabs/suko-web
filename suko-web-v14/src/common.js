'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const root=document.documentElement, reduced=matchMedia('(prefers-reduced-motion:reduce)');
function play(el,frames,ms=550,curve='cubic-bezier(.18,.89,.26,1)'){
 if(!reduced.matches && el.animate)el.animate(frames,{duration:ms,easing:curve})
}
const mode=$('.mode');
function labelMode(){
 const next=root.dataset.theme==='light'?'dark':'light';
 mode.setAttribute('aria-label','Switch to '+next+' mode');
 $('meta[name="theme-color"]').content=next==='dark'?'#F5F2EF':'#18191C'
}
function swapTheme(){
 root.dataset.theme=root.dataset.theme==='light'?'dark':'light';
 try{localStorage.setItem('sukoSky',root.dataset.theme)}catch{}
 labelMode();play(mode,[{transform:'rotate(-60deg) scale(.55)'},{transform:'none'}],440)
}
let switching;
mode.onclick=()=>{
 if(switching){switching.skipTransition();switching=null}
 if(reduced.matches || !document.startViewTransition || !CSS.supports('selector(::view-transition-new(root))')){
  root.classList.add('changing');swapTheme();
  requestAnimationFrame(()=>requestAnimationFrame(()=>root.classList.remove('changing')));
  return
 }
 const {x,y,width,height}=mode.getBoundingClientRect();
 const mx=x+width/2,my=y+height/2;
 root.style.setProperty('--mx',mx+'px');
 root.style.setProperty('--my',my+'px');
 root.style.setProperty('--reach',Math.ceil(Math.hypot(Math.max(mx,innerWidth-mx),Math.max(my,innerHeight-my)))+'px');
 root.classList.add('changing');
 const transition=document.startViewTransition(swapTheme);
 switching=transition;
 transition.finished.finally(()=>{
  if(switching===transition){switching=null;root.classList.remove('changing')}
 })
};
labelMode();
