const headers={'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','X-Robots-Tag':'noindex'}
const reply=(data,status=200)=>Response.json(data,{status,headers})
const missing=()=>reply({error:'Unavailable'},404)
const hex=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value)
const next={
 'Received':'The workshop has your device. Wait for an assessment.',
 'In repair':'Work is underway. Check again before travelling to the workshop.',
 'Waiting for part':'Work will resume when the part arrives.',
 'Ready':'Contact the workshop to arrange pickup.',
 'Delivered':'Your device has been handed back.',
 'Cancelled':'Contact the workshop if you have questions about this cancellation.'
}
async function digest(value){
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))
 return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')
}
async function handle(req,{DB,REPAIR_SYNC_KEY}){
 const path=new URL(req.url).pathname
 if(req.method==='GET'&&path==='/')return new Response(page,{headers:{...headers,'Content-Type':'text/html; charset=utf-8'}})
 if(req.method!=='POST'||!['/sync','/status'].includes(path))return missing()
 if(path==='/sync'&&(!REPAIR_SYNC_KEY||req.headers.get('Authorization')!=='Bearer '+REPAIR_SYNC_KEY))return missing()
 const raw=await req.text()
 if(raw.length>(path==='/sync'?150000:300))return missing()
 let body
 try{body=JSON.parse(raw)}catch{return missing()}
 if(!hex(body?.channel))return missing()
 const {channel,revision,entries,key}=body
 if(path==='/sync'){
  if(!Number.isSafeInteger(revision)||revision<1||!Array.isArray(entries))return missing()
  const clean=[]
  for(const r of entries){
   if(!hex(r?.proof)||!Number.isSafeInteger(r.ticket)||r.ticket<=0||typeof r.status!=='string'||!Object.hasOwn(next,r.status)||!Number.isSafeInteger(r.expires))return missing()
   clean.push({proof:r.proof,ticket:r.ticket,status:r.status,expires:r.expires})
  }
  await DB.prepare('INSERT INTO feeds VALUES(?,?,?) ON CONFLICT(channel) DO UPDATE SET revision=excluded.revision,entries=excluded.entries WHERE feeds.revision<excluded.revision').bind(channel,revision,JSON.stringify(clean)).run()
  return reply({revision})
 }
 if(!hex(key))return missing()
 const row=await DB.prepare('SELECT entries FROM feeds WHERE channel=?').bind(channel).first()
 if(!row)return missing()
 const proof=await digest(key)
 const job=JSON.parse(row.entries).find(r=>r.proof===proof&&r.expires>Date.now()/1000)
 return job?reply({ticket:job.ticket,status:job.status,next:next[job.status]}):missing()
}
export default {async fetch(req,env){try{return await handle(req,env)}catch{return reply({error:'Try again'},503)}}}
const page=`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>RepairMesh · Track your repair</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f0f5f6;color:#132c40;font:16px/1.55 system-ui,sans-serif}
header{background:#132c40;color:white}header div,main{max-width:610px;margin:auto;padding:22px}
header div{display:flex;gap:12px;align-items:center;font-size:22px;font-weight:750;letter-spacing:-.7px}
main{margin-top:clamp(10px,7vh,85px)}section{background:white;border:1px solid #dae6e6;box-shadow:0 10px 40px #16324b08;border-radius:20px;padding:clamp(20px,5vw,38px)}
strong{color:#007265;font-size:14px;letter-spacing:1px;text-transform:uppercase}
h1{font-size:clamp(28px,6vw,38px);line-height:1.12;letter-spacing:-1.2px;margin:14px 0}
p,footer{color:#4e6574}footer{margin:20px 4px;font-size:14px}
button,input{font:inherit;border:1px solid #b7caca;border-radius:10px;padding:13px;width:100%}input{margin:7px 0 14px}
button{background:#007567;color:white;font-weight:650;border:none;cursor:pointer}button:disabled{opacity:.65}
small{display:block;margin:14px 0;color:#4e6574;font-size:14px}
</style>
<header><div><svg width="34" height="34" viewBox="0 0 36 36" fill="none" stroke="#63dfbf" stroke-width="3"><path d="M6 10l12 7 12-7M6 10v15l12 7 12-7V10L18 3zM18 17v15M6 10l12 7 12-7"/></svg>RepairMesh</div></header>
<main><section aria-live="polite"><strong id="label">Customer tracking</strong><h1 id="title">Track your repair</h1>
<p id="info">Open the private link from your workshop or paste it below. You don’t need an account.</p>
<form id="form"><label>Repair link<input required id="link" autocomplete="off" placeholder="Paste the full link"></label><button>Check status</button></form>
<small id="time"></small><button hidden id="refresh">Refresh status</button></section>
<footer>Keep your link private. It expires after seven days. Ask your workshop for a replacement if needed.</footer></main>
<script>
const el=id=>document.getElementById(id)
let token=location.hash.slice(1)
async function lookup(){
 el('form').hidden=true
 el('refresh').disabled=true
 el('title').textContent='Checking repair…'
 el('time').textContent=el('info').textContent=''
 try{
  if(!/^[a-f0-9]{64}[.][a-f0-9]{64}$/.test(token))throw Error()
  const [channel,key]=token.split('.')
  const res=await fetch('/status',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({channel,key})})
  if(!res.ok)throw Error()
  const data=await res.json()
  el('label').textContent='Repair #'+data.ticket
  el('title').textContent=data.status
  el('info').textContent=data.next
  el('time').textContent='Checked '+new Date().toLocaleString()
  el('refresh').hidden=false
 }catch{
  el('label').textContent='Customer tracking'
  el('title').textContent='Status unavailable'
  el('info').textContent='Check your connection and link, or request a new link from the workshop.'
  el('form').hidden=false
  el('refresh').hidden=!token
 }finally{el('refresh').disabled=false}
}
el('form').onsubmit=e=>{e.preventDefault();token=el('link').value.trim().split('#').pop();el('link').value='';lookup()}
el('refresh').onclick=lookup
window.onhashchange=()=>{token=location.hash.slice(1);lookup()}
if(token)lookup()
</script></html>`
