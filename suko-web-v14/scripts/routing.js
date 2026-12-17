import {pages} from '../server/store.js';
const base=['',...pages];
const identities=['profile_id','username'];
const host={type:'host',value:'suko.social'};
const pathFor=p=>p===''?'/':'/'+p;
const webFiles=Object.fromEntries(base.map(p=>[pathFor(p),'/'+(p||'home')+'.html']));
export const config={
  $schema:'https://openapi.vercel.sh/vercel.json',
  framework:null,buildCommand:'npm run build',outputDirectory:'dist',installCommand:'npm ci --ignore-scripts --no-audit --no-fund',
  trailingSlash:false,
  headers:[
    {source:'/(.*)',headers:[{key:'X-Content-Type-Options',value:'nosniff'},{key:'Referrer-Policy',value:'strict-origin-when-cross-origin'},{key:'Permissions-Policy',value:'camera=(), microphone=(), geolocation=()'}]},
    ...['apple-app-site-association','assetlinks.json'].map(k=>({source:'/.well-known/'+k,headers:[{key:'Content-Type',value:'application/json'},{key:'Cache-Control',value:'public, max-age=300'}]})),
    {source:'/assets/:path*',headers:[{key:'Cache-Control',value:'public, max-age=3600, must-revalidate'}]}
  ],
  // Never apply a whole-domain redirect to verified app routes.
  redirects:base.map(p=>({source:pathFor(p),has:[host],...(p?{}:{missing:identities.map(key=>({type:'query',key}))}),destination:'https://www.suko.social'+pathFor(p),permanent:true})),
  rewrites:[
    ...identities.map(key=>({source:'/',has:[{type:'query',key}],destination:'/api/link?kind=legacy'})),
    ...Object.entries(webFiles).map(([source,destination])=>({source,destination})),
    ...['/get','/download','/get-app','/qr-download'].map(source=>({source,destination:'/api/go'+(source==='/qr-download'?'?qr=1':'')})),
    {source:'/campus/p',destination:'/api/pocket'},
    ...['profile','u','s','invite'].map(kind=>({source:'/'+kind+'/:value',destination:'/api/link?kind='+kind+'&value=:value'})),
    ...['preview','qr'].map(type=>({source:'/invite/:value/'+type+'.png',destination:'/api/link?kind=invite&value=:value&image='+type})),
    {source:'/s/resolve/:value',destination:'/api/link?kind=resolve&value=:value'},
    {source:'/s/:value/resolve',destination:'/api/link?kind=resolve&value=:value'}
  ]
};
export {webFiles};
