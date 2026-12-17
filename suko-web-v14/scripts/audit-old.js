// Local inventory only. Do not evaluate old code or print any credentials.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const here=fs.realpathSync(fileURLToPath(new URL('../',import.meta.url)));
const old=fs.realpathSync(process.argv[2]||'..');
const skip=new Set(['node_modules','.git','coverage','.next','.cache','.turbo','.vercel','build','dist','out','vendor','target','.local','__MACOSX']);
const names=new Set(),list=new Set();
let files=0,skipped=0;
function inspect(folder){
 if(folder===here)return;
 for(const d of fs.readdirSync(folder,{withFileTypes:true})){
  if(skip.has(d.name)||d.isSymbolicLink())continue;
  const file=path.join(folder,d.name);
  if(d.isDirectory()){inspect(file);continue}
  if(!d.isFile())continue;
  if(/^\.env(?:\.|$)/.test(d.name)){skipped++;continue}
  const rel=path.relative(old,file);
  if(!/\.(?:[cm]?[jt]sx?|astro|svelte|vue|html?|php|py|rb|toml|ya?ml|json)$/i.test(file)&&!['apple-app-site-association','_redirects','_headers','CNAME','Dockerfile'].includes(d.name))continue;
  if(/(?:package-lock|composer\.lock|yarn\.lock|pnpm-lock|credentials|secrets?|private[-_]?key)/i.test(d.name)||fs.statSync(file).size>1e6){skipped++;continue}
  files++;
  const body=fs.readFileSync(file,'utf8');
  if(/(?:^|\/)(?:app|api|routes|functions|pages|\.well-known)\/|vercel|package\.json|middleware|rewrites?|redirects?|wrangler|vite\.config|next\.config|CNAME|Dockerfile/i.test(rel)||/mailto:|\/api\/|suko\.social|redirect\(|(?:fetch|axios)\s*\(|resend|nodemailer|formspree|play\.google\.com|apps\.apple\.com/i.test(body))list.add(rel);
  for(const [,key] of body.matchAll(/(?:process\.env|import\.meta\.env|Deno\.env\.get)\s*(?:\.|\[['"]|\(['"])([a-z_][\w]*)/ig))names.add(key)
 }
}
inspect(old);
console.log('Old website candidates (relative paths only)');
for(const f of [...list].sort())console.log(' -',JSON.stringify(f));
console.log('Referenced environment names:',[...names].sort().join(', ')||'none detected');
console.log(files,'text candidates scanned.',skipped,'sensitive, lock or oversized files skipped. Build folders and symlinks excluded.');
console.log('Manual review required. Compare old handlers, domains, redirects, infrastructure and deployment settings to the README. No configuration was copied.');
if(!list.size){console.error('No old website routes detected. Point this command at the actual extracted old source.');process.exitCode=1}
