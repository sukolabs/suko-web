import http from 'node:http';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {build} from './build.js';
import {config} from './routing.js';
import go from '../api/go.js';
import pocket from '../api/pocket.js';
import {linkHandler} from '../api/link.js';
import {handlerFor} from '../server/tickets.js';
import {PGlite} from '@electric-sql/pglite';

const root=fileURLToPath(new URL('../',import.meta.url));
const mime={'.html':'text/html; charset=utf-8','.svg':'image/svg+xml','.webp':'image/webp','.woff':'font/woff','.woff2':'font/woff2','.txt':'text/plain; charset=utf-8','.xml':'application/xml','.json':'application/json'};
export function match(url,host){
  const q=url.searchParams;
  const condition=c=>c.type==='host'?host===c.value:q.has(c.key);
  for(const rule of [...config.redirects,...config.rewrites]){
    const params={};
    const keys=rule.source.split('/');
    const segs=url.pathname.split('/');
    if(keys.length!==segs.length||!keys.every((k,i)=>{
      if(!k.startsWith(':'))return k===segs[i];
      if(!segs[i])return false;
      params[k.slice(1)]=segs[i];return true;
    }))continue;
    if(!rule.has?.every(condition)&&rule.has)continue;
    if(rule.missing?.some(condition))continue;
    if(rule.permanent)return {redirect:rule.destination+url.search};
    const dest=new URL(rule.destination.replace(/:value\b/g,()=>params.value),'http://localhost');
    for(const k of new Set(q.keys()))if(!dest.searchParams.has(k))for(const v of q.getAll(k))dest.searchParams.append(k,v);
    return dest;
  }
  return url;
}
export async function makeServer({env=process.env,out=path.join(root,'.local','dev'),port=3000,request=fetch}={}){
  const buildInfo=build({env,out,local:true});
  const db=new PGlite();
  await db.exec(fs.readFileSync(path.join(root,'db/schema.sql'),'utf8'));
  // PGlite is single-session. Serialize each whole transaction for local tests.
  let tail=Promise.resolve();
  async function connect(){
    const prior=tail;let unlock;
    tail=new Promise(resolve=>unlock=resolve);
    await prior;
    return {query:(...params)=>db.query(...params),release:unlock};
  }
  const links=linkHandler(env,request);
  const origins=new Set(['http://127.0.0.1:'+port,'http://localhost:'+port]);
  if(env.CODESPACE_NAME)origins.add('https://'+env.CODESPACE_NAME+'-'+port+'.'+(env.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN||'app.github.dev'));
  // A forwarded local preview can have a different port than the Node process.
  if(!env.CODESPACE_NAME)origins.add('http://127.0.0.1:4173');
  if(env.DEV_SITE_ORIGIN)origins.add(new URL(env.DEV_SITE_ORIGIN).origin);
  const app=http.createServer(async(req,res)=>{
    try{
      if(!req.url.startsWith('/')||req.url.startsWith('//')||req.url.includes('\\')){res.writeHead(400);return res.end()}
      const url=new URL(req.url,'http://localhost');
      if(url.pathname!=='/'&&url.pathname.endsWith('/')){
        res.writeHead(308,{Location:url.pathname.replace(/\/+$/,'')+url.search});return res.end()
      }
      const dest=match(url,req.headers.host);
      if(dest.redirect){res.writeHead(308,{Location:dest.redirect});return res.end()}
      const q=dest.searchParams;
      req.query=Object.fromEntries(Array.from(new Set(q.keys()),k=>[k,q.getAll(k).length>1?q.getAll(k):q.get(k)]));
      const route=dest.pathname;
      if(route==='/api/support'){
        const origin=req.headers.origin;
        if(req.method==='POST'&&!origins.has(origin)){res.writeHead(403);return res.end()}
        return await handlerFor(connect,origin)(req,res)
      }
      if(route==='/api/go')return go(req,res);
      if(route==='/api/pocket')return pocket(req,res);
      if(route==='/api/link')return await links(req,res);
      if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);return res.end()}
      const name=route.slice(1);
      const found=buildInfo.files.includes(name);
      const filename=found?name:'404.html';
      const data=fs.readFileSync(path.join(out,filename));
      res.writeHead(found?200:404,{'Content-Type':mime[path.extname(filename)]||'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
      res.end(req.method==='HEAD'?undefined:data);
    }catch{if(!res.headersSent)res.writeHead(500);res.end()}
  });
  return {app,db,origins};
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  const port=Number(process.env.PORT||3000);
  const {app,db,origins}=await makeServer({port});
  app.listen(port,process.env.CODESPACES==='true'?'0.0.0.0':'127.0.0.1',()=>{
    console.log('SUKO • local test inbox only. No external email or production writes.');
    console.log('Open http://localhost:'+port);
    if(process.env.CODESPACE_NAME)console.log('Private Codespaces URL: '+[...origins].at(-1));
    console.log('Press Ctrl+C to stop. Restart after changing source.');
  });
  for(const sig of ['SIGINT','SIGTERM'])process.once(sig,()=>app.close(async()=>{await db.close();process.exit(0)}));
}
