root.classList.add('enhanced');
const topbar=$('header');
const sections=$$('article h2');
const shortcuts=$$('.contents a');
const menu=$('.jump');
function positionPage(){
 topbar.classList.toggle('raised',scrollY>18);
 if(menu?.open){
  const space=Math.max(125,innerHeight-menu.getBoundingClientRect().bottom-14);
  menu.style.setProperty('--space',space+'px')
 }
 if(!sections.length)return;
 const past=sections.filter(h=>h.getBoundingClientRect().top<=innerHeight*.34);
 const current=past.at(-1);
 for(const link of shortcuts){
   if(link.hash==='#'+current?.id){
     if(!link.hasAttribute('aria-current')){
       link.setAttribute('aria-current','location');
       const list=link.parentElement,y=link.offsetTop-list.scrollTop;
       if(y<0||y+link.offsetHeight>list.clientHeight)list.scrollTop+=y-list.clientHeight*.36
     }
   }else link.removeAttribute('aria-current')
 }
}
addEventListener('scroll',positionPage,{passive:true});
addEventListener('pageshow',positionPage);
addEventListener('resize',positionPage);
positionPage();
if(menu){
 menu.addEventListener('toggle',()=>{
  if(!menu.open)return;
  if(innerHeight-menu.getBoundingClientRect().bottom<260)menu.scrollIntoView({block:'start',behavior:reduced.matches?'instant':'smooth'});
  positionPage()
 });
 document.addEventListener('click',e=>{
  if(menu.open&&(!menu.contains(e.target)||e.target.closest('a')))menu.open=false
 });
 document.addEventListener('keydown',e=>{
  if(menu.open&&e.key==='Escape'){menu.open=false;menu.querySelector('summary').focus()}
 })
}
const letter=$('#letter');
if(letter){
 const review=$('#review'),draft=$('#draft'), line=$('#line'), feedback=$('#feedback'),compose=$('#compose');
 const ticketMode=letter.dataset.delivery==='ticket'&&location.protocol!=='file:'&&!!globalThis.crypto?.randomUUID;
 const local=letter.dataset.local==='true';
 const deliver=$('#deliver');
 let pending=false,requestId,submitted;
 if(ticketMode){
  letter.querySelector('.hint').textContent=local?'Local test only. Use sample details. Nothing will be sent to SUKO.':'Review your request before submitting it to SUKO.';
  $('#review .hint').textContent=local?'Test inbox on this development server':'For SUKO Support';
  if(local)deliver.textContent='Save test request';
  compose.hidden=true;deliver.hidden=false
 }
 letter.hidden=false;
 const reveal=(el)=>{el.focus({preventScroll:true});el.scrollIntoView({block:'nearest',behavior:reduced.matches?'instant':'smooth'})};
 letter.oninput=e=>e.target.setCustomValidity('');
 letter.onsubmit=e=>{
  e.preventDefault();
  const data=new FormData(letter);
  for(const [name,value] of data){
   if(!value.trim()){
    const field=letter.elements.namedItem(name);
    field.setCustomValidity('Please enter your '+name+'.');field.reportValidity();return
   }
  }
  const value=k=>data.get(k).trim();
  const subject=value('subject');
  const body=value('message')+'\n\n'+value('name')+'\n'+value('email');
  line.textContent=subject;
  draft.textContent=body;
  const link='mailto:ajay@suko.social?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body.replace(/\r?\n/g,'\r\n'));
  const long=link.length>1900;
  compose.href=long?'mailto:ajay@suko.social':link;
  $('#sendNote').textContent=long?'For a long message, copy it first and paste it into your email app.':'Send the draft in your email app to reach SUKO.';
  feedback.textContent=long?'Copy the message before opening your email app.':'';
  if(ticketMode){
   const payload=Object.fromEntries(['name','email','subject','message'].map(k=>[k,value(k)]));
   if(JSON.stringify(payload)!==JSON.stringify(submitted))requestId=crypto.randomUUID();
   submitted=payload;
   compose.hidden=true;
   feedback.textContent='';
   $('#sendNote').textContent=local?'This sample clears when the local server stops.':'You’ll get a reference number once your request is saved.'
  }
  letter.hidden=true;review.hidden=false;reveal($('#reviewTitle'))
 };
 deliver.onclick=async()=>{
  if(pending||!ticketMode||!submitted)return;
  compose.hidden=true;
  pending=true;deliver.disabled=true;$('#edit').disabled=true;
  feedback.textContent='';deliver.textContent='Submitting…';
  const controller=new AbortController(),deadline=setTimeout(()=>controller.abort(),24500);
  try{
   const response=await fetch('/api/support',{method:'POST',headers:{'Content-Type':'application/json'},signal:controller.signal,credentials:'same-origin',redirect:'error',body:JSON.stringify({...submitted,requestId})});
   const result=await response.json().catch(()=>({}));
   if(response.ok&&result.accepted===true&&/^[a-f0-9-]{36}$/i.test(result.ticketId)){
    review.hidden=true;letter.reset();submitted=null;requestId=null;
    line.textContent=draft.textContent='';compose.href='mailto:ajay@suko.social';
    const receipt=$('#received');receipt.hidden=false;
    receipt.querySelector('p').textContent=local?'Saved to the local test inbox. No email was sent. Test reference '+result.ticketId:'Your support reference is '+result.ticketId+'. Keep it for follow-up.';
    if(local)receipt.querySelector('h2').textContent='Test request saved';
    reveal(receipt.querySelector('h2'))
   }else if(response.status===429)feedback.textContent='Please wait before trying again. Your message is still here.';
   else if(response.status===400)feedback.textContent='Please review your details, including the email address.';
   else if(local)feedback.textContent='Local test server returned HTTP '+response.status+'. Your message is still here.';
   else throw Error('No receipt')
  }catch{
   feedback.textContent='We couldn’t confirm receipt. Your message is still here. Retry or copy it and send by email.';
   if(!local)compose.hidden=false
  }finally{
   clearTimeout(deadline);deliver.disabled=false;$('#edit').disabled=false;pending=false;deliver.textContent=local?'Save test request':'Submit request'
  }
 };
 $('#edit').onclick=()=>{review.hidden=true;letter.hidden=false;reveal(letter.elements.namedItem('message'));compose.href='mailto:ajay@suko.social'};
 $('#copy').onclick=async()=>{
  try{
   await navigator.clipboard.writeText(line.textContent+'\n\n'+draft.textContent);
   feedback.textContent='Message copied.'
  }catch{
   const range=document.createRange();range.setStartBefore(line);range.setEndAfter(draft);
   const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);
   feedback.textContent='Your message is selected. Choose Copy to save it.'
  }
 }
}
