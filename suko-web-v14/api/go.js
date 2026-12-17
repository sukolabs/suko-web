import {storeDestination} from '../server/store.js';
export default function go(req,res){
  res.setHeader('Cache-Control','private, no-store');
  res.setHeader('Vary','User-Agent, Sec-CH-UA-Platform');
  res.setHeader('Referrer-Policy','no-referrer');
  if(!['GET','HEAD'].includes(req.method)){res.setHeader('Allow','GET, HEAD');res.writeHead(405);return res.end()}
  const q=req.query||{};
  const target=storeDestination(req.headers['user-agent'],req.headers['sec-ch-ua-platform'],q,q.qr==='1');
  res.writeHead(302,{Location:target});res.end();
}
