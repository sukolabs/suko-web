import {associations} from '../server/associations.js';
import {originFor} from '../api/link.js';
const env=process.env;
function check(label,valid,required=true){
  console.log(valid?'PASS':required?'MISSING OR INVALID':'OPTIONAL', label);
  if(required&&!valid)process.exitCode=1;
}
function url(s){try{return new URL(s)}catch{return null}}
const db=url(env.SUPPORT_DATABASE_URL);
check('SUPPORT_DATABASE_URL for TLS PostgreSQL',db&&['postgres:','postgresql:'].includes(db.protocol)&&db.hostname&&db.searchParams.get('sslmode')==='verify-full');
check('BACKEND_ORIGIN and CF_ORIGIN_SECRET',!!originFor(env));
for(const k of ['SUKO_IOS_APP_ID','SUKO_ANDROID_SHA256']){
 let valid=false;
 try{valid=Object.keys(associations({[k]:env[k]})).length===1}catch{}
 check(k,valid);
}
check('SUKO_INVITE_PROXY_SECRET (match the backend when enabled)',env.SUKO_INVITE_PROXY_SECRET?.length>=32,!!env.SUKO_INVITE_PROXY_SECRET);
check('CAMPUS_APPLE_PROVIDER_TOKEN',/^\d{1,18}$/.test(env.CAMPUS_APPLE_PROVIDER_TOKEN||''),!!env.CAMPUS_APPLE_PROVIDER_TOKEN);
const alerts=['RESEND_API_KEY','SUPPORT_FROM','SUPPORT_TO'].map(k=>env[k]?.trim());
check('Resend alert configuration',alerts.every(Boolean),alerts.some(Boolean));
if(env.SUPPORT_SITE_ORIGIN)check('Additional support origins',env.SUPPORT_SITE_ORIGIN.split(',').map(v=>v.trim()).every(s=>url(s)?.protocol==='https:'&&url(s).origin===s));
console.log('Format checks only. Verify credentials, signing identities, permissions, backend links and a saved receipt in staging.');
