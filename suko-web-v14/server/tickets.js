import {randomUUID} from 'node:crypto';
const required={name:100,email:254,subject:180,message:5000};
function validate(body){
 if(!body||typeof body!=='object'||Object.keys(body).length!==5||
    typeof body.requestId!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(body.requestId))return;
 const clean={requestId:body.requestId};
 for(const [field,max] of Object.entries(required)){
  const str=body[field];
  if(typeof str!=='string'||!str.trim()||str.length>max||str.includes('\0'))return;
  if(field!=='message'&&/[\r\n]/.test(str))return;
  clean[field]=str.trim()
 }
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean.email))return;
 return clean
}
export function handlerFor(connect,origin,notify=null){
 return async (req,res)=>{
  res.setHeader('Cache-Control','no-store');
  const reply=(status,payload={accepted:false})=>(res.writeHead(status,{"Content-Type":"application/json"}),res.end(JSON.stringify(payload)));
  if(req.method!=='POST'){res.setHeader('Allow','POST');return reply(405)}
  if(!origin||!connect)return reply(503);
  if(req.headers.origin!==origin)return reply(403);
  if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))return reply(415);
  if(Number(req.headers['content-length'])>32768)return reply(413);
  let raw;
  try{
   raw=req.body;
   if(raw===undefined){
    const chunks=[];let total=0;
    for await(const chunk of req){
     total+=chunk.length;
     if(total>32768)return reply(413);
     chunks.push(chunk)
    }
    raw=Buffer.concat(chunks).toString('utf8')
   }
   if(Buffer.isBuffer(raw))raw=raw.toString('utf8');
   if(Buffer.byteLength(typeof raw==='string'?raw:JSON.stringify(raw))>32768)return reply(413);
  }catch{return reply(400)}
  if(typeof raw==='string'){try{raw=JSON.parse(raw)}catch{return reply(400)}}
  const data=validate(raw);
  if(!data)return reply(400);
  const {requestId,name,email,subject,message}=data;
  let db,discard=false;
  try{
   db=await connect();
   await db.query('BEGIN');
   // Serialize simultaneous retries of the same request and submissions per email.
   await db.query('SELECT pg_advisory_xact_lock(101,hashtext($1))',[requestId.toLowerCase()]);
   await db.query('SELECT pg_advisory_xact_lock(102,hashtext(lower($1)))',[email]);
   const prior=await db.query('SELECT ticket_id,name,email,subject,message FROM suko_website_tickets WHERE request_id=$1',[requestId]);
   if(prior.rows.length){
    const row=prior.rows[0];
    await db.query('COMMIT');
    if(Object.keys(required).some(k=>row[k]!==data[k])) return reply(409);
    return reply(200,{accepted:true,ticketId:row.ticket_id})
   }
   const recent=await db.query("SELECT count(*)::int AS n FROM suko_website_tickets WHERE lower(email)=lower($1) AND submitted_at > now() - interval '15 minutes'",[email]);
   if(recent.rows[0].n>=5){await db.query('ROLLBACK');res.setHeader('Retry-After','900');return reply(429)}
   const ticketId=randomUUID();
   await db.query('INSERT INTO suko_website_tickets (ticket_id,request_id,name,email,subject,message) VALUES ($1,$2,$3,$4,$5,$6)',[ticketId,requestId,name,email,subject,message]);
   await db.query('COMMIT');
   // Receipt means the transaction committed, irrespective of email delivery.
   if(notify)try{
    await notify(ticketId);
    await db.query("UPDATE suko_website_tickets SET notification_sent_at=now() WHERE ticket_id=$1",[ticketId])
   }catch{console.warn('Ticket saved. Notification pending. Check the private queue.')}
   return reply(201,{accepted:true,ticketId})
  }catch{
   if(db)try{await db.query('ROLLBACK')}catch{discard=true}
   return reply(503)
  }finally{db?.release(discard)}
 }
}
