// The campus service owns attribution. A redirect keeps its cookies on its own host.
export default function pocket(req,res){
  res.setHeader('Cache-Control','no-store');res.setHeader('Referrer-Policy','no-referrer');
  if(!['GET','HEAD'].includes(req.method)){res.writeHead(405,{Allow:'GET, HEAD'});return res.end()}
  const dest=new URL('https://api.suko.social/campus/p');
  for(const [name,val] of Object.entries(req.query||{})){
    if(/^(native|ct|referrer|utm_(source|content|campaign|term|medium))$/.test(name)&&typeof val==='string'&&val.length<513)dest.searchParams.append(name,val);
  }
  res.writeHead(302,{Location:dest.href});res.end();
}
