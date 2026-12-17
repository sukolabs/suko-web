import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {apple,play,pages} from '../server/store.js';
import {associations} from '../server/associations.js';
import {config,webFiles} from './routing.js';

const root=fileURLToPath(new URL('../',import.meta.url));
const read=file=>fs.readFileSync(path.join(root,'src',file),'utf8');
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const links={privacy:'Privacy Policy',terms:'Terms & Conditions','community-guidelines':'Community Guidelines','child-safety':'Child Safety','delete-account':'Delete Account',contact:'Contact Support'};
const logo='<img class="mark day" src="@@SukoIcon.svg@@" alt="SUKO"><img class="mark dark" src="@@SukoIcon-dark.svg@@" alt="SUKO">';
function inline(s){
  let value=esc(s).replaceAll('|','<br>').replace(/(?:ajay|grievance)@suko\.social/g,'<a href="mailto:$&">$&</a>');
  for(const [title,key] of [['Privacy Policy','privacy'],['Community Guidelines','community-guidelines'],['Terms of Service','terms']]){
    value=value.replaceAll(title,`<a href="/${key}">${title}</a>`);
  }
  return value.replace(/^(\d\.\d [^.]{1,45}\.) /,'<strong>$1</strong> ');
}
function legal(key){
  const [title,...lines]=read('pages/'+key+'.txt').trimEnd().split(/\r?\n/);
  const offset=title.includes(' & ')?title.indexOf(' & '):title.lastIndexOf(' ');
  let intro=`<h1>${esc(title.slice(0,offset))} <em>${esc(title.slice(offset+1))}</em></h1>`;
  if(['terms','eula'].includes(key)){
    intro+='<nav aria-label="Legal documents" class="documents">'+[['terms','/terms','Terms &amp; Conditions'],['eula','/terms/eula','EULA']].map(([id,href,text])=>`<a href="${href}"${key===id?' aria-current="page"':''}>${text}</a>`).join('')+'</nav>';
  }
  if(lines[0]?.startsWith('~'))intro+='<p class="date">'+inline(lines.shift().slice(1))+'</p>';
  let body='',toc='',group='';
  const close=()=>{if(group)body+=group==='table'?'</tbody></table>':'</'+group+'>';group=''};
  for(const line of lines){
    const next=line.startsWith('- ')?'ul':line.startsWith('+ ')?'ol':line.startsWith('| ')?'table':'';
    if(next!==group){
      close();group=next;
      if(group)body+=group==='table'?'<table aria-label="Data Retention"><tbody>':'<'+group+'>';
    }
    if(group==='table'){
      const [label,value]=line.slice(2).split('|');
      body+=`<tr><th scope="row">${inline(label)}</th><td>${inline(value)}</td></tr>`;
    }else if(group)body+='<li>'+inline(line.slice(2))+'</li>';
    else if(line.startsWith('# ')){
      const label=line.slice(2),short=label.replace(/^(\d+\. |Option \d+: )/,'');
      const id=short.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
      body+=`<h2 tabindex="-1" id="${id}">${esc(label)}</h2>`;
      toc+=`<a href="#${id}">${esc(short)}</a>`;
    }else if(line.startsWith('## '))body+='<h3>'+inline(line.slice(3))+'</h3>';
    else if(line)body+='<p>'+inline(line)+'</p>';
  }
  close();
  body=body.replace(new RegExp('<a href="/'+key+'">([^<]+)</a>','g'),'$1');
  const nav='<nav aria-label="Sections">'+toc+'</nav>';
  const main=`<main class="reading"><div class="mast">${intro}</div>
    <div class="readingGrid"><aside class="contents"><strong>On this page</strong>${nav}</aside>
    <details class="jump"><summary>On this page</summary>${nav}</details><article>${body}</article></div>
    <div class="tail"><a href="#home">Back to top</a><a href="/contact">Contact Support</a></div></main>`;
  return {title,main};
}
export function build({env=process.env,out=path.join(root,'dist'),local=false}={}){
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(root,'vercel.json'))),config,'Update vercel.json to match scripts/routing.js');
  const association=associations(env);
  const production=!local&&env.VERCEL_ENV==='production';
  const tickets=local||Boolean(env.SUPPORT_DATABASE_URL);
  const domain='https://www.suko.social';
  const generated=new Map();
  const assets=new Set();
  let template=read('index.template');
  // /get is the native one-tap fallback when scripts are disabled.
  const shared={LOGO:logo,APPLE:esc(apple),PLAY:esc(play),STORES:read('stores.html').replaceAll('%%PLAY%%',esc(play)).replaceAll('%%APPLE%%',esc(apple)),
    ROUTE:read('store-route.js').replace('export function','function'),
    LICENSE:['fraunces','manrope','caveat','headline'].map(k=>read('assets/'+k+'-OFL.txt')).join('\n')};
  const styles=read('styles.css'),common=read('common.js');
  function page(route,markup,css,js,title){
    const nav=Object.entries(links).map(([k,label])=>`<a href="/${k}"${route.split('/')[1]===k?' aria-current="page"':''}>${esc(label)}</a>`).join('');
    const vars={...shared,LEGAL:'<nav class="legal" aria-label="Support and legal">'+nav+'</nav>',CSS:styles+'\n'+css,JS:common+'\n'+js};
    const canonical=domain+route;
    const seo=`<meta name="robots" content="${production?'index,follow':'noindex,nofollow'}">
<link rel="canonical" href="${canonical}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="SUKO">
<meta property="og:title" content="${esc(title)}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="${domain}/assets/fries.webp">
<meta name="twitter:card" content="summary_large_image">`;
    const html=markup.replace('<meta name="robots" content="noindex,nofollow">',seo)
      .replace(/%%([A-Z]+)%%/g,(_,k)=>{assert(Object.hasOwn(vars,k),k);return vars[k]})
      .replace(/@@([\w.-]+)@@/g,(_,name)=>{assets.add(name);return '/assets/'+name});
    assert(!/@@|%%|privacy\/review|Review proposed|Private draft|Tap the logo in the app/.test(html));
    generated.set(webFiles[route].slice(1),html);
  }
  page('/',template,read('home.css'),read('enhance.js'),'SUKO — Every moment deserves a shot.');
  const head=template.split('<main>')[0]
    .replace('@@Headline.woff@@" as="font" type="font/woff"','@@Italic.woff2@@" as="font" type="font/woff2"')
    .replace(/<link rel="preload" [^>]+as="image">\n/g,'').replace(/<meta name="description".*?>/,'')
    .replace(/<details class="bestFriends">.*?<\/details>/s,'<div class="homeLinks"><a href="/" class="wordmark" aria-label="SUKO home">%%LOGO%%</a><a class="returnHome" href="/">Back to Home</a></div>')
    .replace('<body id="home">','<body id="home" class="subpage">');
  const foot=template.slice(template.indexOf('<footer')).replace('href="#home" aria-label="Back to top"','href="/" aria-label="SUKO homepage"');
  for(const route of pages){
    const pageData=route==='contact'?{title:'Contact Support',main:read('pages/contact.html')
      .replace('%%MODE%%',tickets?'ticket':'email').replace('%%LOCAL%%',local?'true':'false')}:legal(route.split('/').at(-1));
    const title=pageData.title+' · SUKO';
    const markup=head.replace(/<title>.*?<\/title>/,'<title>'+esc(title)+'</title>')+pageData.main+foot;
    page('/'+route,markup,read('pages/page.css'),read('pages/page.js'),title);
  }
  for(const a of assets)generated.set('assets/'+a,fs.readFileSync(path.join(root,'src/assets',a)));
  for(const [file,body] of Object.entries(association))generated.set('.well-known/'+file,JSON.stringify(body));
  generated.set('robots.txt',production?'User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /invite/\nSitemap: '+domain+'/sitemap.xml\n':'User-agent: *\nDisallow: /\n');
  generated.set('sitemap.xml','<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+Object.keys(webFiles).map(r=>'<url><loc>'+domain+r+'</loc></url>').join('')+'</urlset>');
  generated.set('404.html','<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Page not found · SUKO</title><style>body{font:1.12rem system-ui;background:#f5f2ef;color:#201f21;text-align:center;margin:20vh 7%}a{color:#765c9a}</style><h1>Page not found</h1><a href="/">Back to SUKO</a></html>');
  fs.rmSync(out,{recursive:true,force:true});
  for(const [name,contents] of generated){
    const dest=path.join(out,name);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,contents);
  }
  return {files:[...generated.keys()],association,tickets,production};
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  const result=build();
  console.log('SUKO •',result.files.length,'files. Indexing:',result.production,'Ticket delivery configured:',result.tickets,'Association files:',Object.keys(result.association).length);
  if(!result.tickets)console.warn('No support database. This build uses email drafts.');
  if(Object.keys(result.association).length!==2)console.warn('Missing release identities. Verify app links before moving domains.');
}
