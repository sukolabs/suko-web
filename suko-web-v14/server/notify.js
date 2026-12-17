// Optional email alert. Keep the user's message and contact details in the support queue.
export function notifier(env,request=fetch){
  if(!env.RESEND_API_KEY||!env.SUPPORT_FROM||!env.SUPPORT_TO)return null;
  return async id=>{
    const sent=await request('https://api.resend.com/emails',{
      method:'POST',signal:AbortSignal.timeout(3500),redirect:'error',
      headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':'support/'+id},
      body:JSON.stringify({from:env.SUPPORT_FROM,to:[env.SUPPORT_TO],subject:'New SUKO support request '+id.slice(0,8),
       text:'A new request is in the SUKO support queue. Open your private inbox to reply.\n\nReference '+id})
    });
    if(!sent.ok||!(await sent.json()).id)throw Error('Alert unavailable');
  };
}
