import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {randomUUID} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {makeServer,match} from '../scripts/dev.js';
import {build} from '../scripts/build.js';
import {apple,play,pages,storeDestination} from '../server/store.js';
import {appleDevice} from '../src/store-route.js';
import {associations} from '../server/associations.js';
import {handlerFor} from '../server/tickets.js';
import {notifier} from '../server/notify.js';
import support,{trustedOrigins} from '../api/support.js';
import {publicRoute,originFor} from '../api/link.js';

const workspace=fs.mkdtempSync(path.join(os.tmpdir(),'suko-web-test-'));
const demo={SUKO_IOS_APP_ID:'QA12345678.com.anonymous.suko',SUKO_ANDROID_SHA256:Array(32).fill('A1').join(':'),BACKEND_ORIGIN:'https://qa-only.run.app',CF_ORIGIN_SECRET:'private-header-fixture',CODESPACE_NAME:'test-space'};
let server,base,observed;
const call=(route,opts={})=>fetch(base+route,{redirect:'manual',...opts});
async function backend(url,opts){
 observed={url,...opts};
 if(url.endsWith('expired'))return new Response('',{status:410});
 if(url.endsWith('redirect'))return Response.redirect('https://example.org/');
 if(url.endsWith('denied'))return new Response('',{status:401});
 return new Response('fixture',{headers:{'Content-Type':opts.headers.Accept,'Content-Security-Policy':"script-src 'nonce-demo'",'Set-Cookie':'fixture=1'}});
}
before(async()=>{
 server=await makeServer({env:demo,request:backend,out:path.join(workspace,'dev')});
 server.app.listen(0,'127.0.0.1');await once(server.app,'listening');
 base='http://127.0.0.1:'+server.app.address().port;server.origins.add(base);
});
after(async()=>{
 if(server){await new Promise(r=>server.app.close(r));await server.db.close()}
 fs.rmSync(workspace,{recursive:true,force:true});
});
test('home, every legal and support page, anchors, JS syntax, local art and fonts',async()=>{
 const found=new Set();
 for(const r of ['/',...pages.map(p=>'/'+p)]){
  const res=await call(r);assert.equal(res.status,200,r);
  const html=await res.text();
  assert.match(html,/viewport-fit=cover/);assert.match(html,/prefers-reduced-motion/);
  assert.match(html,/noindex,nofollow/);assert.match(html,/href="\/get"/);
  assert.doesNotMatch(html,/@@|%%|private-header-fixture|Private draft|Review proposed updates/);
  for(const [,script] of html.matchAll(/<script>([\s\S]*?)<\/script>/g))assert.doesNotThrow(()=>new Function(script));
  for(const [,href] of html.matchAll(/href="(#[^"]+|\/[^"]*)"/g)){
   if(href.startsWith('#'))assert.ok(html.includes('id="'+href.slice(1)+'"'),r+' '+href);
   else found.add(href);
  }
  for(const [,asset] of html.matchAll(/(\/assets\/[\w.-]+)/g))found.add(asset);
  for(const slug of pages.filter(p=>p!=='terms/eula'))assert.ok(html.includes('href="/'+slug+'"'),slug);
  if(r==='/'){
   assert.equal((html.match(/<label class="frame"/g)||[]).length,5);
   assert.ok(html.includes('id="how-it-works"')&&html.includes('class="moreFriends">+2'));
   assert.match(html,/You tell it\. <i>SUKO draws it\./);
  }
  if(r==='/contact')assert.match(html,/data-delivery="ticket" data-local="true"/);
  if(r==='/terms')assert.match(html,/href="\/terms\/eula"/);
 }
 assert.ok(found.size>25);
 for(const dest of found){
  const response=await call(dest,{method:'HEAD'});assert.equal(response.status,dest==='/get'?302:200,dest)
 }
 for(const p of ['/privacy/review','/docs/policy-review-fragment.html','/.env.local','/db/schema.sql','/server/db.js','/unknown'])assert.equal((await call(p)).status,404);
});
test('public output excludes private review, secrets and server code',()=>{
 const out=path.join(workspace,'build');
 const result=build({env:{...demo,VERCEL_ENV:'production',SUPPORT_DATABASE_URL:'test-db-string-never-render'},out});
 assert.equal(result.production,true);assert.equal(Object.keys(result.association).length,2);
 for(const name of result.files)if(name.endsWith('.html')){
  const html=fs.readFileSync(path.join(out,name),'utf8');
  assert.doesNotMatch(html,/test-db-string-never-render|private-header-fixture|qa-only\.run\.app|Private draft|Local test only\. Use sample details\. Nothing will be sent to SUKO\.<\/p>/);
  if(name!=='404.html')assert.match(html,/index,follow/);
  if(name==='contact.html')assert.match(html,/data-delivery="ticket" data-local="false"/);
 }
 const draft=build({out,env:{}});
 assert.equal(draft.production,false);assert.equal(draft.tickets,false);
 assert.match(fs.readFileSync(path.join(out,'contact.html'),'utf8'),/data-delivery="email"/);
 assert.equal(fs.existsSync(path.join(out,'.well-known')),false);
});
test('device routing and QR campaign attribution do not expose an open redirect',async()=>{
 for(const ua of ['iPhone','iPad','Macintosh; Intel Mac OS X','iPod','visionOS','AppleTV','Android 15','Linux','Windows NT','CrOS','Android Macintosh']){
  const target=/Android|Windows|CrOS|Linux/i.test(ua)?play:apple;
  for(const p of ['/get','/download','/get-app']){
   const r=await call(p+'?url=https://example.org/',{headers:{'user-agent':ua}});
   assert.equal(r.status,302);assert.equal(r.headers.get('location'),target);
   assert.match(r.headers.get('cache-control'),/no-store/);assert.match(r.headers.get('vary'),/User-Agent/);
  }
 }
 assert.equal(appleDevice({platform:'MacIntel',maxTouchPoints:5}),true);
 assert.equal(storeDestination('','"macOS"'),apple);
 const ios=await call('/qr-download',{headers:{'user-agent':'iPhone'}});
 assert.equal(new URL(ios.headers.get('location')).searchParams.get('ct'),'pocket_shots');
 const android=await call('/qr-download?utm_campaign=campus',{headers:{'user-agent':'Android'}});
 const tracking=new URLSearchParams(new URL(android.headers.get('location')).searchParams.get('referrer'));
 assert.equal(tracking.get('utm_source'),'pocket_shots');assert.equal(tracking.get('utm_campaign'),'campus');
 const pocket=await call('/campus/p?native=1&ct=test&url=https://example.org');
 assert.equal(pocket.headers.get('location'),'https://api.suko.social/campus/p?native=1&ct=test');
});
test('apex canonicalizes only the marketing pages and preserves root profile links',()=>{
 const route=p=>match(new URL('https://suko.social'+p),'suko.social');
 for(const p of ['/','/privacy','/contact','/terms/eula'])assert.equal(route(p+'?ref=x').redirect,'https://www.suko.social'+p+'?ref=x');
 for(const p of ['/?username=example','/?profile_id='+randomUUID(),'/invite/abc','/profile/123','/s/xyz','/.well-known/assetlinks.json','/qr-download']){
  assert.equal(route(p).redirect,undefined,p)
 }
 assert.equal(route('/?username=test').searchParams.get('kind'),'legacy');
});
test('signed application identity files are generated from configured values only',async()=>{
 const ios=await call('/.well-known/apple-app-site-association');assert.equal(ios.status,200);
 const appleInfo=(await ios.json()).applinks.details[0];assert.equal(appleInfo.appIDs[0],demo.SUKO_IOS_APP_ID);
 assert.ok(appleInfo.components.some(c=>c['/']==='/invite/*'));
 const android=await call('/.well-known/assetlinks.json');assert.equal(android.status,200);
 assert.equal((await android.json())[0].target.sha256_cert_fingerprints[0],demo.SUKO_ANDROID_SHA256);
 assert.throws(()=>associations({SUKO_IOS_APP_ID:'example'}));assert.throws(()=>associations({SUKO_ANDROID_SHA256:'AA:FF'}));
});
test('profile, shared Shot, invite and image requests forward only selected parameters and headers',async()=>{
 const id=randomUUID(),token='t'.repeat(43);
 for(const [url,endpoint] of [['/u/test','/u/test'],['/profile/'+id,'/profile/'+id],['/?username=test&utm_source=x','/?username=test'],['/?profile_id='+id,'/?profile_id='+id],['/invite/'+token,'/club-invite/'+token],['/invite/'+token+'/qr.png','/club-invite/'+token+'/qr.png'],['/invite/'+token+'/preview.png','/club-invite/'+token+'/preview.png'],['/s/test','/s/test'],['/s/resolve/test','/s/resolve/test'],['/s/test/resolve','/s/resolve/test']]){
  const res=await call(url,{headers:{authorization:'test',cookie:'test'}});
  assert.equal(res.status,200,url);assert.equal(observed.url,demo.BACKEND_ORIGIN+endpoint);
  assert.equal(observed.headers['X-CF-Origin-Secret'],demo.CF_ORIGIN_SECRET);
  assert.ok(!observed.headers.authorization&&!observed.headers.cookie&&!res.headers.has('set-cookie'));
  assert.equal(res.headers.get('content-security-policy'),"script-src 'nonce-demo'");
  assert.match(res.headers.get('cache-control'),/no-store/);assert.equal(await res.text(),'fixture');
 }
 assert.equal(await (await call('/u/test',{method:'HEAD'})).text(),'');
});
test('invalid identifiers, duplicate inputs, expired and protected links fail safely',async()=>{
 for(const url of ['/u/0%2F..','/?username=test&username=test','/invite/bad','/profile/test','/s/!'])assert.equal((await call(url)).status,404,url);
 assert.equal((await call('/s/expired')).status,410);
 for(const p of ['/s/denied','/s/redirect']){
  const res=await call(p);assert.equal(res.status,503);assert.match(await res.text(),/Open in the app/);assert.equal(res.headers.get('location'),null);
 }
 assert.equal(publicRoute({kind:'u',value:'..'}),null);
 assert.equal(originFor({...demo,BACKEND_ORIGIN:'https://example.org'}),null);
 assert.equal(originFor({}),null);
});
const sample=(extra={})=>({name:'Test Example',subject:'Sample subject',email:'sample@example.org',message:'QA with a newline\nand Unicode ☕',requestId:randomUUID(),...extra});
const post=(data,origin=base,type='application/json')=>call('/api/support',{method:'POST',headers:{origin,'Content-Type':type},body:typeof data==='string'?data:JSON.stringify(data)});
test('form input, origin, MIME, method and size checks',async()=>{
 assert.equal((await call('/api/support')).status,405);
 assert.equal((await post(sample(),'https://unrelated.example')).status,403);
 assert.equal((await post(sample(),base,'text/plain')).status,415);
 assert.equal((await post('a'.repeat(32769))).status,413);
 for(const data of ['{',sample({name:' '}),sample({email:'invalid'}),sample({message:'x'.repeat(5001)}),sample({subject:'a\nb'}),sample({extra:'x'}),sample({requestId:'bad'})])assert.equal((await post(data)).status,400);
});
test('concurrent retries give one reference, and edits cannot overwrite a ticket',async()=>{
 const data=sample();
 const results=await Promise.all([post(data),post(data)]);assert.deepEqual(results.map(x=>x.status).sort(),[200,201]);
 const [a,b]=await Promise.all(results.map(r=>r.json()));assert.equal(a.accepted,true);assert.equal(a.ticketId,b.ticketId);
 assert.equal((await post({...data,message:'changed'})).status,409);
 const records=await server.db.query('SELECT * FROM suko_website_tickets WHERE ticket_id=$1',[a.ticketId]);
 assert.equal(records.rows.length,1);assert.equal(records.rows[0].message,data.message);
});
test('private Codespaces origin accepted and sixth request from one address throttled',async()=>{
 const origin='https://test-space-3000.app.github.dev';
 for(let i=0;i<5;i++)assert.equal((await post(sample({email:'limit@example.org'}),origin)).status,201);
 const sixth=await post(sample({email:'LIMIT@example.org'}),origin);
 assert.equal(sixth.status,429);assert.equal(sixth.headers.get('retry-after'),'900');
});
async function exercise(handler,origin='https://www.suko.social'){
 const result={setHeader(){},writeHead(s){this.status=s},end(b){this.body=JSON.parse(b)}};
 await handler({method:'POST',headers:{origin,'content-type':'application/json'},body:sample({email:'queue@example.org'})},result);return result
}
test('failed commit rolls back with no receipt and no email',async()=>{
 const calls=[];
 const fake=async()=>({async query(q){calls.push(q);if(q==='COMMIT')throw Error();return {rows:q.includes('count(')?[{n:0}]:[]}},release(){calls.push('released')}});
 const res=await exercise(handlerFor(fake,'https://www.suko.social',async()=>calls.push('email')));
 assert.equal(res.status,503);assert.equal(res.body.accepted,false);assert.deepEqual(calls.slice(-3),['COMMIT','ROLLBACK','released']);
});
test('email alerts contain only the reference and a failed notification keeps a saved ticket',async()=>{
 const id=randomUUID();let mail;
 const note=notifier({RESEND_API_KEY:'fixture',SUPPORT_FROM:'from@example.org',SUPPORT_TO:'to@example.org'},async(_,v)=>{mail=v;return Response.json({id:'test'})});
 await note(id);assert.ok(mail.body.includes(id));assert.doesNotMatch(mail.body,/Test Example|Sample subject|sample@example.org/);
 const connect=async()=>({query:(...args)=>server.db.query(...args),release(){}});
 const saved=await exercise(handlerFor(connect,'https://www.suko.social',async()=>{throw Error('alert offline')}));
 assert.equal(saved.status,201);
 const rows=await server.db.query('SELECT notification_sent_at FROM suko_website_tickets WHERE ticket_id=$1',[saved.body.ticketId]);
 assert.equal(rows.rows[0].notification_sent_at,null);
});
test('Vercel support origin list is explicit',async()=>{
 assert.ok(trustedOrigins({VERCEL_ENV:'production'}).has('https://www.suko.social'));
 assert.ok(!trustedOrigins({VERCEL_ENV:'preview'}).has('https://suko.social'));
 assert.ok(trustedOrigins({VERCEL_URL:'demo.example'}).has('https://demo.example'));
 assert.equal((await exercise(support,'disabled')).status,403);
});
