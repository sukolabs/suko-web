import {connect} from '../server/db.js';
import {notifier} from '../server/notify.js';
import {handlerFor} from '../server/tickets.js';

export function trustedOrigins(env){
  const hosts=[env.VERCEL_URL,env.VERCEL_BRANCH_URL].filter(Boolean);
  if(env.VERCEL_ENV==='production')hosts.push('suko.social','www.suko.social');
  if(env.VERCEL_ENV==='production'&&env.VERCEL_PROJECT_PRODUCTION_URL)hosts.push(env.VERCEL_PROJECT_PRODUCTION_URL);
  const other=(env.SUPPORT_SITE_ORIGIN||'').split(',').map(s=>s.trim()).filter(Boolean);
  return new Set([...hosts.map(h=>'https://'+h),...other]);
}
export default async function support(req,res){
  const allowed=trustedOrigins(process.env);
  const origin=req.headers.origin;
  if(req.method==='POST'&&(!origin||!allowed.has(origin))){
    res.writeHead(403,{'Cache-Control':'no-store','Content-Type':'application/json'});
    return res.end('{"accepted":false}');
  }
  const available=process.env.SUPPORT_DATABASE_URL?connect:null;
  return handlerFor(available,origin,notifier(process.env))(req,res);
}
