// GET checks only. Does not follow off-site redirects or submit anything.
import {apple,play,pages} from '../server/store.js';
import {associations} from '../server/associations.js';
import assert from 'node:assert/strict';
const target=process.argv[2];
if(!target)throw Error('Usage: npm run smoke -- https://your-tested-host');
const url=new URL(target);
const local=['localhost','127.0.0.1'].includes(url.hostname);
if((url.protocol!=='https:'&&!(local&&url.protocol==='http:'))||url.username||url.password||url.search||url.hash||url.pathname!=='/')throw Error('Supply a single HTTPS origin');
const apex=url.hostname==='suko.social';
const expected=associations(process.env);
let failed=0;
async function run(name,check){
 try{await check();console.log('PASS',name)}
 catch(e){failed++;console.error('FAIL',name,e.message.slice(0,180))}
}
async function get(route,status=200,agent='SUKO-Web-Release-Check'){
 const res=await fetch(new URL(route,url),{redirect:'manual',headers:{'User-Agent':agent},signal:AbortSignal.timeout(12000)});
 if(res.status!==status)throw Error('Expected HTTP '+status+', received '+res.status+(res.status===401?' (deployment protection may require a signed-in browser)':''));
 return res;
}
for(const path of ['/'].concat(pages.map(p=>'/'+p)))await run(path,async()=>{
 const r=await get(path,apex?308:200);
 if(apex){assert.equal(r.headers.get('location'),'https://www.suko.social'+path);return}
 const html=await r.text();
 assert.ok(html.includes('aria-label="Get SUKO"')&&html.includes('href="/get"'),'Missing the new install control');
 assert.ok(!html.includes('Private draft for review'),'Review draft exposed');
 if(path==='/contact'){
  assert.ok(html.includes('data-delivery="ticket"'),'Email fallback active. Check DB configuration and redeploy');
  assert.ok(html.includes('data-local="'+local+'"'),'Wrong delivery mode');
 }
 if(!local&&url.hostname==='www.suko.social')assert.ok(html.includes('content="index,follow"'),'Indexing is disabled');
});
for(const [path,ua,store] of [['/get','iPhone',apple],['/download','Android',play],['/get-app','Macintosh',apple],['/qr-download','iPad',apple],['/qr-download','Android',play]]){
 await run(path+' '+ua,async()=>{
  const r=await get(path,302,ua),to=new URL(r.headers.get('location'));
  assert.equal(to.host+to.pathname,new URL(store).host+new URL(store).pathname);
  if(store===play)assert.equal(to.searchParams.get('id'),'com.anonymous.suko');
  if(path==='/qr-download')assert.ok(store===apple?to.searchParams.get('ct')==='pocket_shots':to.searchParams.get('referrer')?.includes('pocket_shots'));
 });
}
await run('Support accepts POST only',()=>get('/api/support',405));
for(const filename of ['apple-app-site-association','assetlinks.json']){
 await run(filename,async()=>{
  const r=await get('/.well-known/'+filename);
  assert.ok(r.headers.get('content-type')?.startsWith('application/json'),'Expected application/json with no redirect');
  const doc=await r.json();
  if(filename==='assetlinks.json')assert.ok(doc.some(row=>row.target?.package_name==='com.anonymous.suko'&&row.target.sha256_cert_fingerprints.length));
  else assert.ok(doc.applinks.details.some(row=>row.appIDs?.some(i=>i.endsWith('.com.anonymous.suko'))));
  if(expected[filename])assert.deepEqual(doc,expected[filename],'Release details differ from configured local identity. Compare manually.');
  else console.warn('Format only. Compare the signed release identity separately.');
 })
}
if(failed){process.exitCode=1;console.error(failed,'checks failed or blocked. Investigate before changing the domain.')}
else console.log('Read-only checks passed. Verify support delivery and real app links manually.');
