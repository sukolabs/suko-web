import {isIP} from 'node:net';
import {storeDestination} from '../server/store.js';

const handle=/^@?[a-z0-9_.]{1,64}$/i;
const uuid=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
const shot=/^[a-zA-Z0-9_-]{1,256}$/;
const invite=/^[a-zA-Z0-9_-]{43}$/;
const valid=(x,regex)=>typeof x==='string'&&regex.test(x)&&x!=='.'&&x!=='..';
export function publicRoute(q){
  const {kind,value,image}=q;
  if(kind==='legacy'){
    const id=q.profile_id,name=q.username;
    if(id!==undefined&&!valid(id,uuid)||name!==undefined&&!valid(name,handle)||(!id&&!name))return null;
    const params=new URLSearchParams();
    if(id)params.append('profile_id',id);
    if(name)params.append('username',name);
    return {path:'/?'+params,scheme:id?'profile/'+id:'u/'+name.replace(/^@/,'')};
  }
  if(kind==='profile'&&valid(value,uuid))return {path:'/profile/'+value,scheme:'profile/'+value};
  if(kind==='u'&&valid(value,handle))return {path:'/u/'+value,scheme:'u/'+value.replace(/^@/,'')};
  if(kind==='s'&&valid(value,shot))return {path:'/s/'+value,scheme:'s/'+value};
  if(kind==='resolve'&&valid(value,shot))return {path:'/s/resolve/'+value,type:'json'};
  if(kind==='invite'&&valid(value,invite)){
    if(image!==undefined&&!['qr','preview'].includes(image))return null;
    return {path:'/club-invite/'+value+(image?'/'+image+'.png':''),type:image?'png':'html',scheme:'invite/'+value};
  }
  return null;
}
export function originFor(env){
  if(!env.BACKEND_ORIGIN||!env.CF_ORIGIN_SECRET)return null;
  try{
    const u=new URL(env.BACKEND_ORIGIN);
    return u.protocol==='https:'&&u.hostname.endsWith('.run.app')&&!u.port&&!u.username&&!u.password&&u.pathname==='/'&&!u.search&&!u.hash?u.origin:null;
  }catch{return null}
}
function fallback(req,res,route){
  if(!route.scheme||route.type==='png'){res.writeHead(503);return res.end()}
  const store=storeDestination(req.headers['user-agent'],req.headers['sec-ch-ua-platform']);
  res.writeHead(503,{'Content-Type':'text/html; charset=utf-8','Retry-After':'30','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'"});
  res.end(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Open SUKO</title>
<style>body{font:1rem system-ui;text-align:center;margin:20vh auto;width:min(90%,390px);background:#f5f2ef;color:#201f21}h1{font:700 2.5rem Georgia,serif}a{display:block;color:#634180;padding:15px}a:first-of-type{margin-top:30px;background:#201f21;color:white;border-radius:1rem;text-decoration:none}</style>
<h1>Open in SUKO</h1><p>The web preview is temporarily unavailable. Try the app or come back in a moment.</p>
<a href="suko://${route.scheme}">Open in the app</a><a href="${store.replaceAll('&','&amp;')}">Get SUKO</a></html>`);
}
export function linkHandler(env,request=fetch){
 return async (req,res)=>{
  res.setHeader('Cache-Control','private, no-store');
  res.setHeader('X-Robots-Tag','noindex, nofollow');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('X-Content-Type-Options','nosniff');
  if(!['GET','HEAD'].includes(req.method)){res.writeHead(405,{Allow:'GET, HEAD'});return res.end()}
  if(req.url.length>4096){res.writeHead(414);return res.end()}
  const route=publicRoute(req.query||{});
  if(!route){res.writeHead(404);return res.end('Link not found')}
  const origin=originFor(env);
  if(!origin)return fallback(req,res,route);
  const headers={'X-CF-Origin-Secret':env.CF_ORIGIN_SECRET,'User-Agent':(req.headers['user-agent']||'SUKO').slice(0,400),
    Accept:route.type==='png'?'image/png':route.type==='json'?'application/json':'text/html'};
  // Only use the address supplied by the hosting platform. No incoming cookies or auth are forwarded.
  const ip=req.headers['x-vercel-forwarded-for']?.split(',')[0].trim();
  if(env.VERCEL&&req.query.kind==='invite'&&env.SUKO_INVITE_PROXY_SECRET?.length>=32&&ip&&isIP(ip)){
    headers['X-Suko-Invite-Client-IP']=ip;
    headers['X-Suko-Invite-Proxy-Key']=env.SUKO_INVITE_PROXY_SECRET;
  }
  try{
    const upstream=await request(origin+route.path,{headers,method:req.method,redirect:'manual',signal:AbortSignal.timeout(8000)});
    if([404,410,451,429].includes(upstream.status)){
      res.writeHead(upstream.status,{'Content-Type':'text/plain; charset=utf-8'});
      return res.end(upstream.status===429?'Please try again later.':'This SUKO link is unavailable.');
    }
    if(upstream.status!==200||upstream.headers.get('content-type')?.split(';')[0].trim()!==headers.Accept)throw Error('Unexpected public response');
    const contents=Buffer.from(await upstream.arrayBuffer());
    if(contents.length>4000000)throw Error('Response too large');
    res.setHeader('Content-Type',upstream.headers.get('content-type'));
    const csp=upstream.headers.get('content-security-policy');
    if(csp)res.setHeader('Content-Security-Policy',csp);
    res.writeHead(200);res.end(req.method==='HEAD'?undefined:contents);
  }catch{return fallback(req,res,route)}
 };
}
export default linkHandler(process.env);
