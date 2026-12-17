const header=$('header'), gallery=$('.gallery'), strip=$('.strip');
const inputs=$$('.select'), frames=$$('.frame'), count=frames.length;
const dots=$('.positions'), playback=$('.playback');
const actor=$('.profileArt'), portrait=$('.portrait'), profile=$('.profile');
const original=$('#avatar'), moment=$('#moment'), switcher=$('.switcher');
const disc=$('.disc'), plain=$('.plain'), scene=$('.scene'), mask=$('.reveal');
const identity=$('.identity'), title=$('.profileCopy'), sceneArt=mask.querySelector('img'), browse=$('.browse');
const mod=(x,n=count)=>((x%n)+n)%n;
const diff=(a,b)=>mod(a-b+count/2)-count/2;
const clamp=(x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x));
const mix=(a,b,t)=>a+(b-a)*t;
function ramp(x,a,b){const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
const ease=t=>1-(1-clamp(t))**3;
const now=()=>performance.now();
const cycle=5950;
let current=Math.max(0,inputs.findIndex(item=>item.checked));
let position=current, speed=0, glide, gesture, wheelEnd, wheeling=false;
let auto=!reduced.matches, elapsed=0, previous=now();
let firstAt=scrollY<50?now():-5000, focus=null, tiltX=0, tiltY=0;
let wake, raf=0, dirty=true, geom, lastY=0, suppress=0;
const cards=frames.map(el=>({
 el, print:el.querySelector('.print'),picture:el.querySelector('.picture'),
 art:el.querySelector('.art'),line:el.querySelector('.message'),reaction:el.querySelector('.reaction'),
 emoji:el.querySelector('.reaction img+img'),friend:el.querySelector('.friend')
}));
const toys=$$('.toy'), voice=$('.voice');
// Keep the preview layer until the full picture can be painted, including cache hits.
function loadPicture({picture,art}){
 const fail=()=>{picture.classList.add('unavailable');picture.setAttribute('aria-busy','false');requestDraw()};
 const show=async()=>{
  if(!art.naturalWidth){fail();return}
  try{await art.decode?.()}catch{if(!art.naturalWidth){fail();return}}
  picture.classList.remove('unavailable');
  picture.classList.add('ready');picture.setAttribute('aria-busy','false');
  if(picture===cards[current].picture){previous=now();requestDraw()}
 };
 picture.setAttribute('aria-busy','true');
 art.onload=show;art.onerror=fail;
 if(art.complete)show()
}
cards.forEach(loadPicture);
addEventListener('online',()=>{
 for(const {picture,art} of cards)if(picture.classList.contains('unavailable')){
  picture.classList.remove('unavailable');
  picture.setAttribute('aria-busy','true');
  art.src=art.getAttribute('src')
 }
});
// Two cutouts per story, taken from the local art sheet, outside the swipe area.
const margins=matchMedia('(min-width:880px) and (min-aspect-ratio:11/10)');
const details=$('.details'), edges=[[0,379,700,1051,1410,1774],[0,380,702,1050,1410,1774]];
const pairs=cards.map((_,i)=>{
 const pair=document.createElement('div');
 pair.className='propPair';pair.hidden=true;
 const parts=edges.map((row,n)=>{
  const part=document.createElement('span'),art=document.createElement('i');
  const start=row[i],width=row[i+1]-start;
  part.className=n?'prop right':'prop left';
  art.style.cssText='--width:'+width+';--scale:'+(177400/width)+'%;--x:'+(100*start/(1774-width))+'%;--y:'+(100*n)+'%';
  part.append(art);pair.append(part);return part
 });
 details.append(pair);return {pair,parts}
});
function drawDetails(age,phase){
 if(!margins.matches)return;
 const flat=reduced.matches;
 const appear=flat?1:ramp(age,1080,1940)*(1-ramp(phase,.015,.425));
 pairs.forEach(({pair,parts},i)=>{
  const offset=diff(i,position),d=Math.abs(offset);
  const weight=flat?Number(i===current):1-ramp(d,.04,.535);
  const opacity=appear*weight;
  pair.hidden=opacity<=.001;
  if(pair.hidden)return;
  pair.style.opacity=opacity;
  for(let side=0;side<2;side++){
   const sign=side===0?-1:1,travel=1-weight;
   const x=(sign*(22*(1-appear)+travel*10)+offset*48)+tiltX*1.8;
   const y=sign*(14*(1-appear)+32*travel+phase*105)+tiltY*2;
   parts[side].style.transform=flat?'none':'translate3d('+x+'%,'+y+'%,0) rotate('+(offset*39+sign*21*(1-appear))+'deg) scale('+(.76+.24*opacity)+')'
  }
 })
}
margins.addEventListener('change',relayout);
const storyFace=$('.storyFace'),typed=$('.told'),words=$('.words');
const people={
 ajay:{face:[33,24],name:'Ajay',line:'Saving you a seat for chai.',handle:'@ajaysuko',art:'@@chai.webp@@',desc:'Ajay saved a seat and a glass of chai for a friend.'},
 riya:{face:[33,25],name:'Riya',line:'Saved you the last slice.',handle:'@riya',art:'@@pizza.webp@@',desc:'Riya offers the last slice of pizza to a friend.'}
};
for(const {reaction,friend} of cards){
 const name=document.createElement('b');
 name.setAttribute('aria-hidden','true');name.textContent=friend.alt.split(' ')[0];
 reaction.append(name);
 reaction.title='See '+name.textContent+'’s Profile Moment'
}
for(const person of Object.values(people)){
 person.image=new Image();
 person.image.src=person.art;
 person.image.decode?.().catch(()=>{})
}
let personKey='', story=0, destination=0, storyMove, manualStory=false, landedAt=0, typingAt=0;
function matchFriend(){
 const friend=cards[current].friend;
 const key=friend.src.split('/').pop().split('.')[0];
 if(personKey===key)return;
 personKey=key;
 const person=people[key];
 plain.querySelector('img').src=friend.src;
 plain.querySelector('img').alt=person.name+'’s usual avatar';
 storyFace.src=friend.src;
 typed.textContent=person.name+' typed';
 words.textContent=person.line;
 words.removeAttribute('data-ink');
 sceneArt.onload=()=>{portrait.classList.remove('waiting');requestDraw()};
 sceneArt.onerror=()=>{portrait.classList.remove('waiting');actor.classList.add('missing');resetStory();requestDraw()};
 actor.classList.remove('missing');
 sceneArt.src=person.art;
 sceneArt.alt=person.desc;
 actor.querySelector('legend').textContent=person.name+'’s profile';
 identity.querySelector('b').textContent=person.name;
 identity.querySelector('span').textContent=person.handle;
 resetStory()
}
function resetStory(){
 story=destination=landedAt=typingAt=0;storyMove=null;manualStory=false;original.checked=true
}
function playbackState(state){
 auto=state&&!reduced.matches;
 const label=auto?'Pause slideshow':'Play slideshow';
 playback.title=label;
 playback.setAttribute('aria-label',label);
 playback.classList.toggle('stopped',!auto);

 previous=now();requestDraw()
}
function selectFrame(i,announce=false){
 current=mod(i);
 inputs[current].checked=true;
 cards.forEach(({el},k)=>{
  el.dataset.pos=diff(k,current);
  el.setAttribute('aria-hidden',String(k!==current))
 });
 matchFriend();
 $('#visit').textContent='See '+people[personKey].name+'’s Profile Moment';
 if(announce){
  const card=cards[current];
  $('#announcement').textContent=card.line.textContent+' '+card.friend.alt+'.'
 }
}
function requestDraw(){clearTimeout(wake);if(!raf)raf=requestAnimationFrame(draw)}
function measure(){
 const sr=strip.getBoundingClientRect(),pr=portrait.getBoundingClientRect(),br=profile.getBoundingClientRect();
 const w=frames[current].offsetWidth;
 const stacked=innerWidth<=700||innerWidth<=innerHeight;
 geom={w, stacked,phone:innerWidth<=700,
  startX:sr.left+sr.width/2+w*(innerWidth<=700?.255:.332),
  startY:sr.top+scrollY+sr.height*.84-w*(innerWidth<=700?.085:.077),
  endX:pr.x+pr.width/2,endY:pr.y+scrollY+pr.height/2,
  face:pr.width*.66,focusY:br.top+scrollY+Math.max(0,(br.height-innerHeight)/2),
  dockLeft:dots.getBoundingClientRect().left,stride:dots.querySelector('label').getBoundingClientRect().width};
 dirty=false
}
function relayout(){dirty=true;requestDraw()}
let raised=false;
function onScroll(){
 if((scrollY>20)!==raised){raised=scrollY>20;header.classList.toggle('raised',raised)}
 requestDraw()
}
addEventListener('resize',relayout,{passive:true});
addEventListener('scroll',onScroll,{passive:true});
document.fonts?.ready.then(relayout);
if(window.ResizeObserver){
 const sizeWatch=new ResizeObserver(relayout);
 [strip,portrait,$('.opening')].forEach(el=>sizeWatch.observe(el))
}
document.addEventListener('visibilitychange',()=>{previous=now();requestDraw()});

// One parameter controls the path, crop, message reveal and reaction. The
// derivative is kept when a touch or a second tap interrupts a glide.
function moveTo(index,source='manual',velocity=0){
 const hand=source!=='auto';
 if(hand){playbackState(false);firstAt=-5000}
 elapsed=0;
 const to=position+diff(index,position),delta=to-position;
 if(reduced.matches||Math.abs(delta)<.0005){
  position=to;speed=0;glide=null;selectFrame(Math.round(to),hand)
 }else{
  const duration=source==='auto'?1230:
   source==='release'?clamp(345+420*Math.abs(delta)-Math.abs(velocity)*44000,270,790):
   Math.min(1040,582+218*Math.abs(delta));
  const entry=source==='release'?velocity:speed;
  glide={start:now(),from:position,to,duration,entry:clamp(entry*duration/delta,-.24,2.25),hand}
 }
 requestDraw()
}
function stepTo(direction){
 const base=glide?glide.to:Math.round(position);
 moveTo(base+direction)
}
function glideAt(time){
 if(!glide)return;
 const {start,from,to,duration,entry,hand}=glide,t=clamp((time-start)/duration);
 const u=1-t;
 // Minimum-jerk motion, with a continuous velocity contribution at release.
 const f=t*t*t*(10+t*(6*t-15))+entry*t*u*u*u;
 position=mix(from,to,f);
 speed=(to-from)/duration*(30*t*t*u*u+entry*(u*u*u-3*t*u*u));
 if(t>=1){
  glide=null;position=mod(Math.round(to));speed=0;
  selectFrame(position,hand);elapsed=0
 }
}
function renderCard(card,p,age,phase){
 const {el,art,picture,line,reaction,emoji,friend,print}=card;
 const d=Math.abs(p);
 const resting=age>=2000&&phase===0&&tiltX===0&&tiltY===0&&!focus&&!gesture&&!glide;
 if(resting&&card.restAt===p&&d>.01)return;
 card.restAt=resting?p:null;
 const mobile=geom.phone, dir=Math.sign(p);
 const a=ramp(d,0,1),outer=ramp(d,1,1.85);
 const forming=1-ease((age-935-42*d)/1020);
 const tucked=ramp(phase,.12,.61);
 const fan=(1-forming)*(1-.98*tucked);
 // Clear the facing card before the two change places, then slip behind it.
 const pass=Math.sin(Math.PI*Math.min(1,d));
 const room=mobile?.176:geom.stacked?.279:.331;
 const dx=dir*(room*a+(.55-room*.5)*pass)*(1-.89*outer);
 const rise=(mobile?2:3.8)*a-3.1*pass+outer*6;
 const roll=dir*((mobile?9:12)*a+2.4*pass);
 const size=(1-.17*a-.072*pass-.19*outer)*(1-.23*forming)*(1-.22*tucked);
 const turn=dir*(13*pass+3*a);
 const focusWeight=1-a;
 const fade=1-ramp(d,1.34,1.65);
 const press=focus===card&&d>.4&&!gesture?1:0;
 const spreadY=rise*(1-.94*tucked)-tucked*4;
 el.style.transform='translate3d('+(100*dx*fan)+'%,'+spreadY+'%,0) perspective(1150px) rotateZ('+(roll*fan)+'deg) rotateY('+(turn*fan+tiltX*focusWeight)+'deg) rotateX('+tiltY*focusWeight+'deg) scale('+size+')';
 el.style.opacity=fade*ramp(age,0+d*820,175+d*865);
 if(age<1960){
  const emerge=ramp(age,649,1425);
  const inset=42.2*(1-emerge);
  el.style.clipPath=emerge<1?'inset('+inset+'% '+inset*.576+'% round 38px)':'none'
 }else if(el.style.clipPath!=='none')el.style.clipPath='none';
 el.style.zIndex=Math.round(100-30*d);
 el.style.pointerEvents=(fade<.2||phase>.38)?'none':'auto';
 if(d>1.15 && card.distant===true)return;
 card.distant=d>1.15;
 // One square crop for a focused Shot and a taller crop for the wings.
 const open=(1-ramp(d,.025,.74))*ramp(age,630,1450);
 const ink=(1-ramp(d,.13,.55))*ramp(age,965,1430);
 const pop=(1-ramp(d,.012,.235))*ramp(age,1380,1840);
 const reply=(1-ramp(d,.003,.108))*ramp(age,1580,1980);
 const zoom=Math.max(.817+.125*Math.abs(Math.sin(p*1.35)),mix(1.045,.819,open));
 picture.style.opacity=ramp(age,787,1180);
 picture.style.clipPath='inset(0 0 '+(18.7*open)+'% 0 round 8% / 6.5%)';
 art.style.transform='translate3d('+(-Math.sin(p*1.35)*6.2)+'%,'+(-9.35*open)+'%,0) scale('+zoom+')';
 line.style.opacity=ink;line.style.transform='translate3d(0,'+(36*(1-ink))+'%,0)';
 reaction.style.setProperty('--slip',1-ramp(phase,.025,.091));
 reaction.style.opacity=pop;
 reaction.style.pointerEvents=pop>.46&&phase<.055?'auto':'none';
 reaction.style.transform='translate3d('+(39*(1-pop))+'%,'+(23*(1-pop))+'%,0) scale('+(pop*.55+.45+.098*Math.sin(pop*Math.PI))+')';
 emoji.style.transform='scale('+(reply+.133*Math.sin(reply*Math.PI*1.35)*reply*(1-reply)*4)+') rotate('+(15*reply-12)+'deg)';
 emoji.style.opacity=reply*(1-ramp(phase,.025,.091));
 friend.style.opacity=1-ramp(phase,.055,.101);
 print.style.translate=press?(dir*5)+'% -2.4%':'0 0';
}
function animateChoices(age){
 const travel=mod(position+.5)-.5;
 for(let n=0;n<count;n++){
  const dist=Math.abs(diff(position,n));
  const selected=1-ramp(dist,.005,1);
  const enter=ease((age-1090-n*78)/595);
  const lift=selected*7+Math.sin(selected*Math.PI)*4;
  toys[n].style.opacity=enter;
  toys[n].style.transform='translateY('+(14*(1-enter)-lift)+'%) scale('+((.88+.34*selected)*(.65+.35*enter))+') rotate('+(Math.sin(selected*Math.PI)*(n%2?7:-7))+'deg)'
 }
 const x=clamp(travel,0,count-1);
 playback.style.transform='translateX('+(x*geom.stride)+'px)';
 playback.style.opacity=ramp(age,1510,2060)*(1-ramp(Math.abs(travel-x),0,.42))*(1-.87*Math.abs(Math.sin(Math.PI*travel)));
 voice.style.opacity=ramp(age,0,160)*(1-ramp(age,664,919))
}

// The little portrait on a Shot is the very same person seen in Profile Moments.
// Move that portrait into position as the user scrolls, without pinning the page.
function startStory(to,manual=true){
 if(to&&actor.classList.contains('missing')){
  original.checked=true;return
 }
 if(manual)manualStory=true;
 destination=to;
 const distance=Math.abs(story-to);
 if(reduced.matches||distance<.001){story=to;storyMove=null}
 else storyMove={from:story,to,start:now(),duration:(to?1570:1140)*Math.sqrt(distance)};
 moment.checked=!!to;original.checked=!to;
 requestDraw()
}
function drawStory(time,phase){
 const {startX,startY,endX,endY,face,w,stacked,phone}=geom;
 const flat=reduced.matches;
 const fly=flat?1:ramp(phase,.094,.745);
 const arc=Math.sin(Math.PI*fly);
 const size=mix((phone?.17:.154)*w/face,1,fly);
 const x=(startX-endX)*(1-fly)+arc*(stacked?-.075:.041)*innerWidth;
 const y=(startY-endY)*(1-fly)-arc*(stacked?.037:.062)*innerHeight;
 const moving=!flat&&phase<.695;
 actor.classList.toggle('flying',moving);
 if(phase<.21&&(landedAt||story>0||storyMove)) resetStory();
 // Someone can stop scrolling with the prompt visible before the portrait arrives.
 if(phase>=(stacked?.62:.49)&&!typingAt&&!flat)typingAt=time;
 if(phase<(stacked?.56:.34))typingAt=0;
 if(phase>=.744&&!landedAt&&!manualStory&&!flat)landedAt=time;
 if(phase<.69&&!manualStory&&story===0)landedAt=0;
 // The typed line finishes while the original avatar is still visible.
 const age=landedAt?time-landedAt:0;
 const fullLine=people[personKey].line;
 const showText=flat||manualStory||story>0?1:typingAt?clamp((time-typingAt-90)/1190):0;
 if(showText===1)words.removeAttribute('data-ink');
 else {
  const text=fullLine.slice(0,Math.floor(showText*fullLine.length));
  if(words.dataset.ink!==text)words.dataset.ink=text
 }
 const ready=sceneArt.complete&&sceneArt.naturalWidth>0;
 const waiting=phase>.7&&!ready&&!actor.classList.contains('missing');
 portrait.classList.toggle('waiting',waiting);
 if(ready&&landedAt&&age>1520&&!manualStory&&destination===0&&!gesture)startStory(1,false);
 if(storyMove){
  const fraction=clamp((time-storyMove.start)/storyMove.duration);
  story=mix(storyMove.from,storyMove.to,fraction);
  if(fraction===1)storyMove=null
 }
 const s=!ready?0:flat?destination:story*ramp(phase,.54,.745);
 const visible=flat?1:ramp(phase,.05,.091);
 // A single two-sided disc turns. At its edge we exchange the two faces.
 // Pull back from the second portrait to show the whole scene.
 const spin=ramp(s,.012,.50), back=spin>=.5, open=ramp(s,.29,.79);
 const lift=Math.sin(Math.PI*spin);
 const angle=180*(spin-(back?1:0));
 const sizeNow=size*(1+.043*lift);
 const base='translate3d('+x+'px,'+(y-lift*face*.046)+'px,0) perspective(1050px) rotateY('+angle+'deg) scale('+sizeNow+')';
 plain.style.transform=base;plain.style.opacity=back?0:visible;
 disc.style.transform=base+' scale('+(1+.13*open)+')';
 disc.style.opacity=visible*(1-ramp(s,.41,.7));
 scene.style.opacity=back?visible:0;
 scene.style.transform=base;
 const [fx,fy]=people[personKey].face;
 const zoom=1+.53*(1-open)-.018*Math.sin(open*Math.PI);
 sceneArt.style.transform='translate3d('+((50-fx)*(1-open)*zoom)+'%,'+((50-fy)*(1-open)*zoom)+'%,0) scale('+zoom+')';
 // Keep the moving crop above the name until the picture fits its final bounds.
 const radius=32.85+15.9*open+25*ramp(s,.745,.986);
 mask.style.clipPath='circle('+radius+'% at 50% 50%)';
 actor.style.setProperty('--thumbW',(99+50*s)+'px');
 actor.style.setProperty('--thumbX',(99*s)+'px');
 const welcome=flat?1:ramp(phase,stacked?.57:.345,stacked?.79:.7);
 const meta=flat?1:ramp(phase,.6,.818);
 title.style.opacity=welcome;title.style.transform='translateY('+(30*(1-welcome))+'px)';
 identity.style.opacity=meta;identity.style.transform='translateY('+(16*(1-meta))+'px)';
 switcher.style.opacity=meta;
 switcher.style.transform='translateY('+(22*(1-meta))+'px)';
 return !!storyMove || (!!typingAt&&showText<1) || (!!landedAt&&!manualStory&&!destination&&phase>.64&&(age<1550||ready))
}
let mouseX=0,mouseY=0;
function draw(time){
 raf=0;
 const resized=dirty;
 if(dirty)measure();
 const y=Math.max(0,scrollY), phase=clamp(y/geom.focusY);
 const delta=Math.max(0,time-previous);
 const dt=clamp(delta,0,55);
 previous=time;
 if(phase>.1&&firstAt>time-2100)firstAt=-5000;
 if(phase>.12&&glide){
  position=mod(Math.round(glide.hand?glide.to:position));glide=null;speed=0;selectFrame(position);elapsed=0
 }
 const active=auto&&phase<.05&&cards[current].art.complete&&!document.hidden&&!gesture&&!wheeling;
 if(glide)glideAt(time);
 else if(active){
  elapsed+=delta;
  if(elapsed>=cycle)moveTo(current+1,'auto')
 }
 const factor=1-Math.exp(-dt/104);
 tiltX=mix(tiltX,mouseX,factor);tiltY=mix(tiltY,mouseY,factor);
 const age=time-firstAt;
 const changingTilt=Math.abs(tiltX-mouseX)+Math.abs(tiltY-mouseY)>.016;
 if(!changingTilt){tiltX=mouseX;tiltY=mouseY}
 if(!reduced.matches&&(phase<.79||lastY<.79)){
  strip.style.opacity=1-ramp(phase,.37,.655);
  for(let i=0;i<count;i++)renderCard(cards[i],diff(i,position),age,phase);
  const showing=1-ramp(phase,.028,.19);
  browse.style.opacity=showing;
  browse.style.pointerEvents=showing<.5?'none':'auto';
  animateChoices(age)
 }
 if(phase<.6||lastY<.6||resized)drawDetails(age,phase);
 const pending=(resized||phase>0||lastY>0||storyMove||manualStory)&&drawStory(time,phase);
 lastY=phase;
 if(!document.hidden){
  if(pending||glide||age<2100||changingTilt)requestDraw();
  else if(active)wake=setTimeout(requestDraw,Math.max(1,cycle-elapsed))
 }
}
function resetTilt(){focus=null;mouseX=mouseY=0;requestDraw()}
function startGesture(e,kind){
 if(!e.isPrimary||e.button!==0||gesture)return;
 gesture={kind,element:e.currentTarget,id:e.pointerId,x:e.clientX,y:e.clientY,last:e.clientX,time:now(),velocity:0};
 suppress=0
}
function moveGesture(e){
 if(!gesture||e.pointerId!==gesture.id)return;
 const g=gesture,delta=e.clientX-g.x;
 if(!g.dragging){
  if(Math.max(Math.abs(delta),Math.abs(e.clientY-g.y))<6)return;
  if(Math.abs(e.clientY-g.y)>Math.abs(delta)){gesture=null;requestDraw();return}
  g.dragging=true;
  g.element.setPointerCapture(e.pointerId);
  if(g.kind==='profile'){
   storyMove=null;manualStory=true;g.from=story;
   g.width=g.element.getBoundingClientRect().width*.57
  }else{
   firstAt=-5000;glide=null;speed=0;playbackState(false);g.from=position;
   g.width=g.kind==='dots'?-geom.stride:geom.w*.94;
   strip.classList.add('dragging');resetTilt()
  }
 }
 if(g.kind==='profile'){
  story=clamp(g.from+delta/g.width)
 }else{
  position=g.kind==='dots'?clamp((e.clientX-geom.dockLeft)/geom.stride-.5,0,count-1):g.from-delta/g.width;
  const stamp=now(),dt=stamp-g.time;
  if(dt>=4){
   const velocity=clamp((g.last-e.clientX)/g.width/dt,-.009,.009);
   g.velocity=mix(g.velocity,velocity,1-Math.exp(-dt/33));
   g.time=stamp;g.last=e.clientX
  }
 }
 requestDraw()
}
function release(e){
 if(!gesture||(e.pointerId!=null&&gesture.id!==e.pointerId))return;
 const g=gesture;
 // Touch browsers transfer implicit capture from the tapped child to its track.
 if(e.type==='lostpointercapture'&&e.target!==g.element)return;
 gesture=null;requestDraw();
 if(!g.dragging)return;
 suppress=now()+320;
 if(g.kind==='profile'){startStory(story>=.5?1:0);return}
 strip.classList.remove('dragging');
 const v=e.type==='pointerup'?g.velocity*Math.exp(-(now()-g.time)/100):0;
 let aim=Math.round(position+clamp(v*121,-1.28,1.28));
 const travel=position-g.from, start=Math.round(g.from);
 if(g.kind==='strip'&&Math.abs(travel)<1.04)aim=clamp(aim,start-1,start+1);
 if(Math.abs(travel)>.178&&aim===start&&v*travel>=0)aim+=Math.sign(travel);
 if(g.kind==='dots')aim=Math.round(position);
 moveTo(aim,'release',v)
}
for(const [element,kind] of [[strip,'strip'],[dots,'dots'],[portrait,'profile'],[switcher,'profile']]){
 element.addEventListener('pointerdown',e=>startGesture(e,kind));
 element.addEventListener('click',e=>{
  if(e.detail&&now()<suppress){e.preventDefault();e.stopImmediatePropagation()}
 },true)
}
window.addEventListener('pointermove',moveGesture,{passive:true});
for(const event of ['pointerup','pointercancel','lostpointercapture','blur'])window.addEventListener(event,release);
strip.addEventListener('pointermove',e=>{
 if(gesture||e.pointerType!=='mouse'||reduced.matches)return;
 const card=cards.find(card=>card.el===e.target.closest('.frame'));
 focus=card;
 if(!card||card!==cards[current]||glide){mouseX=mouseY=0}
 else{
  const box=card.el.getBoundingClientRect();
  mouseX=7*((e.clientX-box.left)/box.width-.5);
  mouseY=-6*((e.clientY-box.top)/box.height-.5)
 }
 requestDraw()
});
strip.addEventListener('pointerleave',resetTilt);
strip.addEventListener('wheel',e=>{
 if(e.ctrlKey||e.metaKey||gesture||Math.abs(e.deltaX)<=Math.abs(e.deltaY)*1.25)return;
 e.preventDefault();
 if(reduced.matches){
  if(!wheeling)stepTo(Math.sign(e.deltaX));
  wheeling=true;clearTimeout(wheelEnd);wheelEnd=setTimeout(()=>wheeling=false,160);
  return
 }
 if(!wheeling){
  playbackState(false);resetTilt();glide=null;speed=0;wheeling=true;firstAt=-5000
 }
 position+=clamp(e.deltaX*(e.deltaMode===1?18:1)/geom.w,-.7,.7);requestDraw();
 clearTimeout(wheelEnd);
 wheelEnd=setTimeout(()=>{wheeling=false;moveTo(Math.round(position),'release')},105)
},{passive:false});
strip.addEventListener('click',e=>{
 const target=e.target.closest('.frame');
 if(!target)return;
 e.preventDefault();
 const i=frames.indexOf(target);
 if(i===mod(Math.round(position))&&e.target.closest('.reaction')){
  playbackState(false);
  glide=null;position=i;speed=0;elapsed=0;selectFrame(i);
  profile.scrollIntoView({behavior:reduced.matches?'instant':'smooth',block:'start'});
  return
 }
 if(i===current)stepTo(1);else moveTo(i)
});
$('#visit').onclick=e=>{
 e.preventDefault();playbackState(false);
 profile.scrollIntoView({behavior:reduced.matches?'instant':'smooth',block:'start'});
 profile.focus({preventScroll:true})
};
inputs.forEach((item,i)=>item.addEventListener('change',()=>{if(item.checked)moveTo(i)}));
dots.addEventListener('click',e=>{
 const index=toys.findIndex(toy=>toy.parentElement===e.target.closest('label'));
 if(index<0)return;
 e.preventDefault();
 if(index===current&&!glide){elapsed=0;playbackState(!auto)}
 else moveTo(index)
});
playback.onclick=()=>{if(!auto)elapsed=0;playbackState(!auto)};
gallery.addEventListener('focusin',e=>{if(e.target!==playback&&e.target.matches(':focus-visible'))playbackState(false)});
gallery.addEventListener('keydown',e=>{
 if(e.altKey||e.ctrlKey||e.metaKey||!['ArrowLeft','ArrowRight'].includes(e.key))return;
 e.preventDefault();
 const n=e.key==='ArrowLeft'?-1:1;
 stepTo(n);
 if(e.target.matches('.select'))inputs[mod(Math.round(glide?glide.to:position))].focus({preventScroll:true})
});
actor.addEventListener('change',()=>startStory(moment.checked?1:0));
actor.addEventListener('focusin',()=>{manualStory=true});
function configureMotion(){
 const motion=!reduced.matches;
 root.classList.add('enhanced');
 root.classList.toggle('gliding',motion);
 root.classList.toggle('inking',motion&&now()-firstAt<1500);
 for(const card of cards){card.reaction.querySelector('b').hidden=!motion;card.restAt=null;card.distant=false}
 if(!motion){
  strip.style.removeProperty('opacity');
  firstAt=-5000;position=current;glide=storyMove=null;story=destination;
  for(const {el,print,picture,art,reaction,emoji,line,friend} of cards){
   for(const item of [print,picture,art,reaction,emoji,line,friend])item.removeAttribute('style');
   for(const prop of ['transform','pointer-events','opacity','z-index','clip-path'])el.style.removeProperty(prop)
  }
  browse.removeAttribute('style')
 }
 if(!motion)for(const toy of toys)toy.removeAttribute('style');
 playbackState(motion);
 selectFrame(current);
 relayout()
}
configureMotion();
onScroll();
if(!reduced.matches&&scrollY<50){
 for(const [n,line] of $$('h1 span,.intro p').entries()){
  line.animate?.([{opacity:0,transform:'translateY(35%)',clipPath:'inset(0 -12% 91% -12%)'},{opacity:1,transform:'none',clipPath:'inset(-18% -12% -22% -12%)'}],{duration:n===2?760:910,easing:'cubic-bezier(.18,.81,.24,1)',delay:n*125,fill:'backwards'})
 }
 setTimeout(()=>root.classList.remove('inking'),2300)
}
reduced.addEventListener('change',configureMotion);

// Native disclosure keeps the logo usable before or without scripting.
const friendsMenu=header.querySelector('.bestFriends');
const friendsLogo=friendsMenu.querySelector('summary');
const endHint=()=>friendsMenu.classList.remove('hintFriends');
let usedLogo=false;
function tuckFriends(){
 if(friendsMenu.open)friendsMenu.open=false;
 endHint()
}
friendsMenu.addEventListener('toggle',()=>{usedLogo=true;endHint()});
friendsMenu.addEventListener('animationend',e=>{if(e.animationName==='peekOnce')endHint()});
document.addEventListener('click',e=>{if(!friendsMenu.contains(e.target))tuckFriends()});
document.addEventListener('focusin',e=>{if(!friendsMenu.contains(e.target)&&e.target.matches(':focus-visible'))tuckFriends()});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&friendsMenu.open){tuckFriends();friendsLogo.focus({preventScroll:true})}
});
addEventListener('scroll',tuckFriends,{passive:true});
if(!reduced.matches&&scrollY<20){
 setTimeout(()=>{
  if(!usedLogo&&!reduced.matches&&scrollY<20&&!document.hidden)friendsMenu.classList.add('hintFriends')
 },2500)
}
