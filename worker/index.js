const html=/*WORKSHOP*/""
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin','Cross-Origin-Opener-Policy':'same-origin-allow-popups'}
const reply=(value,status=200,cookie)=>Response.json(value,{status,headers:cookie?{...headers,'Set-Cookie':cookie}:headers})
const fail=(detail,status=400)=>reply({detail},status)
const uuid=()=>crypto.randomUUID().replaceAll('-','')
const bytes=s=>new TextEncoder().encode(s)
const hex=buf=>Array.from(new Uint8Array(buf),v=>v.toString(16).padStart(2,'0')).join('')
async function hash(password,salt){
 const key=await crypto.subtle.importKey('raw',bytes(password),'PBKDF2',false,['deriveBits'])
 return hex(await crypto.subtle.deriveBits({name:'PBKDF2',salt:bytes(salt),iterations:100000,hash:'SHA-256'},key,256))
}
const view=s=>({code:s.code,passwordAccount:!s.google_sub,version:s.version,data:JSON.parse(s.workspace)})
const text=x=>typeof x==='string'&&x.length<=5000
const int=x=>Number.isSafeInteger(x)&&x>=0&&x<=1e9
function valid(w){
 return w && (w.lastTicket===undefined||int(w.lastTicket)) && text(w.shop)&&w.shop.trim()&&w.shop.length<=80&&
 ['jobs','parts','partners','guides'].every(k=>Array.isArray(w[k]))&&
 w.parts.every(p=>p&&text(p.name)&&text(p.supplier)&&int(p.stock)&&int(p.low))&&
 w.partners.every(p=>p&&text(p.name)&&text(p.skill)&&text(p.contact))&&
 w.guides.every(p=>p&&text(p.name)&&text(p.notes))&&
 w.jobs.every(j=>j&&['phone','customer','tech','device','issue','part','partner','referral'].every(k=>text(j[k]))&&
 ['Received','In repair','Waiting for part','Ready','Delivered','Cancelled'].includes(j.status)&&
 ['Pending','Approved','Declined'].includes(j.approval)&&
 /^\d{4}-\d\d-\d\d$/.test(j.opened)&&(!j.closed||/^\d{4}-\d\d-\d\d$/.test(j.closed))&&
 [j.id,j.qty,j.fee,j.paid,j.days].every(int)&&j.id>0&&j.days<=3650&&j.paid<=j.fee&&
 (j.status!=='Delivered'||j.paid===j.fee)&&(j.status!=='Cancelled'||!j.paid&&!j.qty))&&new Set(w.jobs.map(j=>j.id)).size===w.jobs.length
}
const adminPage=/*ADMIN*/""
const trackingPage=`<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="no-referrer"><title>Repair status · RepairMesh</title>
<style>
body{background:#eff5f5;color:#13273c;font:16px/1.55 system-ui;margin:0}
main{margin:10vh auto;padding:20px;max-width:460px}
section{margin-top:18px;padding:28px;background:white;border:1px solid #dae5e6;border-radius:18px}
b{color:#006759}h1{line-height:1.2;margin:8px 0 16px}small{display:block;color:#56667a;font-size:14px}
button{background:#007767;border:none;border-radius:10px;padding:12px 20px;color:white;font:inherit;margin-top:24px;cursor:pointer}
</style><main><b>RepairMesh</b><section aria-live="polite"><small id="number">Repair status</small>
<h1 id="stage">Checking repair…</h1><p id="note"></p><small id="checked"></small>
<button id="refresh">Refresh status</button></section><p>Keep this link private.</p></main>
<script>
const key=location.hash.slice(1)
const el=id=>document.getElementById(id)
async function lookup(){
 el('refresh').disabled=true
 try{
  const response=await fetch('/api/track',{method:'POST',headers:{'Content-Type':'application/json','X-RepairMesh':'1'},body:JSON.stringify({key})})
  if(!response.ok)throw Error()
  const data=await response.json()
  el('number').textContent='Repair #'+data.ticket
  el('stage').textContent=data.status
  el('note').textContent=data.next
  el('checked').textContent='Checked '+new Date().toLocaleString()
 }catch{
  el('number').textContent='Repair status'
  el('stage').textContent='Status unavailable'
  el('note').textContent='Check your connection or ask the workshop for a new link.'
  el('checked').textContent=''
 }finally{el('refresh').disabled=false}
}
el('refresh').onclick=lookup
lookup()
</script></html>`
const nextSteps={
 'Received':'The workshop has received your device.',
 'In repair':'Your repair is in progress.',
 'Waiting for part':'Work will continue when the part is available.',
 'Ready':'Contact the workshop to arrange pickup.',
 'Delivered':'Your device has been handed back.',
 'Cancelled':'This repair has been cancelled.'
}
async function handle(req,env){
 const {DB}=env
 const sql=(q,...args)=>args.length?DB.prepare(q).bind(...args):DB.prepare(q)
 if(['/admin','/api/admin','/api/owner'].includes(new URL(req.url).pathname)){
  if(!await isOwner(req,env,sql))return fail('Owner access required',403)
  if(new URL(req.url).pathname==='/admin')return new Response(adminPage,{headers:{...headers,'Content-Type':'text/html; charset=utf-8','X-Frame-Options':'DENY'}})
  if(new URL(req.url).pathname==='/api/owner')return reply({owner:true})
 }

 const url=new URL(req.url),path=url.pathname,method=req.method
 if(path==='/track'&&method==='GET')return new Response(trackingPage,{headers:{...headers,'Content-Type':'text/html; charset=utf-8','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex','X-Frame-Options':'DENY'}})
 if(['/','/register','/login'].includes(path)&&['GET','HEAD'].includes(method))return new Response(html,{headers:{...headers,'Content-Type':'text/html; charset=utf-8'}})
 if(!path.startsWith('/api/'))return fail('Not found',404)
 if(req.headers.get('X-RepairMesh')!=='1')return fail('Invalid request',403)

 const raw=await req.text()
 if(bytes(raw).length>90000)return fail('Pilot workspace size exceeded. Export records first.',413)
 let body
 try{body=raw?JSON.parse(raw):{}}catch{return fail("Invalid JSON")}
 if(!body||typeof body!=='object')return fail('Invalid form')
 const now=Math.floor(Date.now()/1000)
 const session=req.headers.get('cookie')?.match(/(?:^|;\s*)__Host-repairmesh=([a-f0-9]{64})(?:;|$)/)?.[1]||''
 const token=async value=>hex(await crypto.subtle.digest('SHA-256',bytes(value)))
 if(path==='/api/track'&&method==='POST'){
  const unavailable=()=>fail('Status unavailable',404)
  if(typeof body.key!=='string'||!/^[a-f0-9]{64}$/.test(body.key))return unavailable()
  const row=await sql(`SELECT ticket,workspace FROM tracking JOIN shops USING(code)
   WHERE proof=? AND expires>? AND status='Active'`,await token(body.key),now).first()
  if(!row)return unavailable()
  const job=JSON.parse(row.workspace).jobs.find(j=>j.id===row.ticket)
  if(!job||!Object.hasOwn(nextSteps,job.status))return unavailable()
  return reply({ticket:job.id,status:job.status,next:nextSteps[job.status]})
 }
 const portal=env.REPAIR_PORTAL_URL&&env.REPAIR_SYNC_KEY
 async function syncPortal(code){
  if(!portal)return {}
  const channel=await token(env.REPAIR_SYNC_KEY+':'+code)
  const [counter,shop,links]=await DB.batch([
   sql('UPDATE shops SET feed_revision=feed_revision+1,feed_pending=1 WHERE code=? AND (feed_pending=1 OR EXISTS(SELECT 1 FROM tracking WHERE code=? AND shared=1)) RETURNING feed_revision',code,code),
   sql('SELECT workspace,status FROM shops WHERE code=?',code),
   sql('SELECT proof,ticket,expires FROM tracking WHERE code=? AND shared=1 AND expires>?',code,now)
  ])
  const revision=counter.results[0]?.feed_revision
  if(!revision)return {channel}
  const current=shop.results[0]
  const stages=new Map(JSON.parse(current.workspace).jobs.map(j=>[j.id,j.status]))
  const entries=current.status==='Active'?links.results.filter(r=>stages.has(r.ticket)).map(r=>({...r,status:stages.get(r.ticket)})):[]
  try{
   const response=await fetch(env.REPAIR_PORTAL_URL+'/sync',{method:'POST',redirect:'error',signal:AbortSignal.timeout(6500),
    headers:{'Content-Type':'application/json',Authorization:'Bearer '+env.REPAIR_SYNC_KEY},body:JSON.stringify({channel,revision,entries})})
   if(!response.ok||(await response.json()).revision!==revision)throw Error()
   await sql('UPDATE shops SET feed_pending=0 WHERE code=? AND feed_revision=?',code,revision).run()
   return {channel}
  }catch{return {pending:true}}
 }
 if(path==='/api/admin'){
  const result=await manage(DB,sql,method,body,now,env.GOOGLE_WEB_CLIENT_ID)
  if(result.ok&&method==='POST'&&body.action==='status'&&(await syncPortal(body.code)).pending)
   return fail('Shop status saved. Tracking update pending. Retry this action.',503)
  return result
 }
 const cookie=value=>'__Host-repairmesh='+value+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age='+(value?28800:0)
 if(method==='GET'&&path==='/api/auth/google-config'){
  const client=await webClient(sql,env)
  if(!client)return reply({enabled:false})
  const nonce=uuid()
  await DB.batch([sql('DELETE FROM google_challenges WHERE expires<=?',now),sql('INSERT INTO google_challenges VALUES(?,?)',nonce,now+600)])
  return reply({enabled:true,client,nonce},200,'__Host-rmg='+nonce+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=600')
 }
 const bucket=String(Math.floor(now/300))
 async function limited(key,max){
  const rate=await sql('INSERT INTO attempts VALUES(?,1) ON CONFLICT(bucket) DO UPDATE SET total=total+1 RETURNING total',bucket+key).first()
  return rate.total>max
 }
 if(method==='POST'&&path==='/api/auth/recover'){
  const {login,recovery,password,confirmPassword}=body
  if(!text(password)||password.length<12||password.length>120||password!==confirmPassword)return fail('Use matching passwords of 12 to 120 characters.')
  if(!text(login)||!text(recovery)||!/^[a-f0-9]{32}$/i.test(recovery))return fail('Check your login and recovery code.',401)
  if(await limited(':reset',30))return fail('Try again in five minutes.',429)
  const name=login.toLowerCase(),proof=await token(recovery.toLowerCase())
  const shop=await sql("SELECT code FROM shops WHERE (login=? OR email=?) AND recovery_hash=? AND google_sub IS NULL AND status='Active'",name,name,proof).first()
  if(!shop)return fail('Check your login and recovery code.',401)
  const salt=uuid(),digest=await hash(password,salt)
  const [changed]=await DB.batch([
   sql("UPDATE shops SET salt=?,digest=?,recovery_hash=NULL WHERE code=? AND recovery_hash=? AND status='Active' AND google_sub IS NULL RETURNING code",salt,digest,shop.code,proof),
   sql('DELETE FROM sessions WHERE code=? AND EXISTS(SELECT 1 FROM shops WHERE code=? AND salt=?)',shop.code,shop.code,salt)
  ])
  return changed.results.length?reply({ok:true},200,cookie('')):fail('Check your login and recovery code.',401)
 }
 if(method==='POST'&&['/api/auth/register','/api/auth/login','/api/auth/google'].includes(path)){
  const {login,password,shop}=body,google=path.endsWith('google')
  const register=path.endsWith('register')||(google&&body.register===true)
  if(register&&(!text(shop)||!shop.trim()||shop.length>80))return fail('Enter your shop name')
  if(!google){
   if(!text(login)||(!/^[-a-z0-9_.]{3,40}$/i.test(login)&&(register||!emailOK(login)))||!text(password)||password.length<12||password.length>120)return fail('Check login and password')
   if(register&&(!emailOK(body.email)||body.email!==body.email.trim()))return fail('Enter a valid email address')
   if(register&&body.confirmPassword!==password)return fail('Passwords do not match')
  }
  if(await limited('',30))return fail('Please try again in five minutes',429)
  const identity=google?await googleIdentity(req,sql,body.credential,now,env):null
  if(google&&!identity)return fail('Google verification failed. Reopen the form and try again.',401)
  const email=identity?.email||(register?body.email.toLowerCase():null)
  const name=google?'google_'+uuid():login.toLowerCase()
  let s=google?await sql('SELECT * FROM shops WHERE google_sub=?',identity.sub).first():
    await sql('SELECT * FROM shops WHERE login=? OR email=?',name,name).first()
  const salt=s?.salt||uuid(),digest=google?'google-only':await hash(password,salt)
  if(google&&!register&&!s)return fail('No linked Google shop. Choose Register shop or use your original password.',401)
  if(register){
   const policy=(await sql('SELECT registration FROM control WHERE singleton=1').first())?.registration||'Open'
   if(policy==='Closed')return fail('Registration paused by the owner',403)
   if(s)return fail('Account already registered. Please sign in.',409)
   s={google_sub:identity?.sub,code:uuid().slice(0,12),version:0,workspace:JSON.stringify({shop:shop.trim(),jobs:[],partners:[],guides:[],parts:[]})}
   const added=await sql('INSERT OR IGNORE INTO shops(code,login,salt,digest,workspace,status,email,google_sub) VALUES(?,?,?,?,?,?,?,?)',s.code,name,salt,digest,s.workspace,policy==='Open'?'Active':'Pending',email,identity?.sub||null).run()
   if(!added.meta.changes)return fail('Email or login already used. Sign in with the original method.',409)
   if(policy!=='Open')return fail('Registration received. Sign in after owner approval.',403)
  }else if(!s||(!google&&(s.google_sub||s.digest!==digest)))return fail('Invalid login',401)
  if(s.status&&s.status!=='Active')return fail(s.status==='Pending'?'Waiting for approval':'Shop suspended',403)
  const sid=uuid()+uuid()
  const [,issued]=await DB.batch([
   sql('DELETE FROM sessions WHERE expires<=? OR token=?',now,await token(session)),
   sql("INSERT INTO sessions SELECT ?,code,? FROM shops WHERE code=? AND digest=? AND status='Active' RETURNING code",await token(sid),now+28800,s.code,digest),
   sql('DELETE FROM attempts WHERE CAST(bucket AS INTEGER)<?',Number(bucket))
  ])
  if(!issued.results.length)return fail('Sign in again',401)
  return reply(view(s),200,cookie(sid))
 }
 if(path==='/api/logout'&&method==='POST'){
  await sql('DELETE FROM sessions WHERE token=?',await token(session)).run()
  return reply({},200,cookie(''))
 }
 if(!session)return fail('Sign in again',401)
 const s=await sql('SELECT shops.* FROM shops JOIN sessions USING(code) WHERE token=? AND expires>? AND shops.status=?',await token(session),now,'Active').first()
 if(!s)return fail('Sign in again',401)
 if(path==='/api/shop'&&method==='GET')return reply({...view(s),publicTracking:!!portal,pending:!!s.feed_pending})
 if(req.headers.get('X-Shop')!==s.code)return fail('Account changed. Reload.',409)
 if(path==='/api/recovery'&&method==='POST'){
  if(s.google_sub)return fail('Use Google account recovery.',403)
  if(await limited(':issue:'+s.code,5))return fail('Try again in five minutes.',429)
  if(!text(body.password)||body.password.length>120||await hash(body.password,s.salt)!==s.digest)return fail('Check your current password.',401)
  const recovery=uuid()
  const result=await sql("UPDATE shops SET recovery_hash=? WHERE code=? AND digest=? AND status='Active'",await token(recovery),s.code,s.digest).run()
  return result.meta.changes?reply({recovery}):fail('Sign in again',401)
 }
 if(path==='/api/tracking'&&method==='POST'){
  if(body.action==='retry')return reply(await syncPortal(s.code))
  const {ticket,action,version}=body
  if(!int(ticket)||!['issue','revoke'].includes(action))return fail('Invalid tracking request')
  if(action==='revoke'){
   await DB.batch([
    sql('UPDATE shops SET feed_pending=1 WHERE code=? AND EXISTS(SELECT 1 FROM tracking WHERE code=? AND ticket=? AND shared=1)',s.code,s.code,ticket),
    sql('DELETE FROM tracking WHERE code=? AND ticket=?',s.code,ticket)
   ])
   return reply({ok:true,pending:!!(await syncPortal(s.code)).pending})
  }
  if(version!==s.version||!view(s).data.jobs.some(j=>j.id===ticket))return fail('Reload the repair before sharing.',409)
  const key=uuid()+uuid(),expires=now+7*86400
  const result=await sql(`INSERT OR REPLACE INTO tracking(code,ticket,proof,expires,shared)
   SELECT code,?,?,?,? FROM shops WHERE code=? AND version=? AND digest=? AND status='Active'`,
   ticket,await token(key),expires,portal?1:0,s.code,version,s.digest).run()
  if(!result.meta.changes)return fail('Reload the repair before sharing.',409)
  const sync=await syncPortal(s.code)
  if(sync.pending)return reply({pending:true})
  return reply({key,expires,url:portal?env.REPAIR_PORTAL_URL+'/#'+sync.channel+'.'+key:undefined})
 }
 const highest=w=>Math.max(w.lastTicket||0,...w.jobs.map(j=>j.id))
 async function save(workspace,expected,restore=false){
  const stale=()=>fail('Another edit was saved. Reload and reapply.',409)
  if(expected!==s.version)return stale()
  if(bytes(workspace).length>90000)return fail('Workspace too large to restore.',413)
  // Do not carry a customer's link across a restore or a change of identity.
  const updated=new Map(JSON.parse(workspace).jobs.map(j=>[j.id,j]))
  const changed=view(s).data.jobs.filter(j=>{
   const next=updated.get(j.id)
   return !next||['customer','phone','device'].some(k=>j[k]!==next[k])
  }).map(j=>j.id)
  const revoke=sql(`DELETE FROM tracking WHERE code=? AND
   (?=1 OR expires<=? OR ticket IN (SELECT value FROM json_each(?))) AND
   EXISTS(SELECT 1 FROM shops WHERE code=? AND version=? AND digest=? AND status='Active')`,
   s.code,restore?1:0,now,JSON.stringify(changed),s.code,expected,s.digest)
  const [,,,saved]=await DB.batch([
   sql('UPDATE shops SET feed_pending=1 WHERE code=? AND version=? AND EXISTS(SELECT 1 FROM tracking WHERE code=? AND shared=1)',s.code,expected,s.code),
   revoke,
   sql("INSERT INTO snapshots SELECT code,version,workspace,? FROM shops WHERE code=? AND version=? AND digest=? AND status='Active'",now,s.code,expected,s.digest),
   sql("UPDATE shops SET workspace=?,version=version+1 WHERE code=? AND version=? AND digest=? AND status='Active' RETURNING version",workspace,s.code,expected,s.digest),
   sql('DELETE FROM snapshots WHERE code=? AND version<(SELECT version-10 FROM shops WHERE code=?)',s.code,s.code)
  ])
  if(!saved.results.length)return stale()
  return reply({version:expected+1,pending:!!(await syncPortal(s.code)).pending})
 }
 if(path==='/api/shop'&&method==='PUT'){
  if(!valid(body)||highest(body)<highest(view(s).data))return fail('Check your ticket and inventory values.')
  return save(raw,url.searchParams.has('version')?Number(url.searchParams.get('version')):null)
 }
 if(path==='/api/backups'&&method==='GET'){
  const rows=await sql('SELECT version,created,workspace FROM snapshots WHERE code=? ORDER BY version DESC LIMIT 10',s.code).all()
  return reply(rows.results.map(({version,created,workspace})=>{
   const w=JSON.parse(workspace)
   return {version,created,repairs:w.jobs.length,parts:w.parts.length,partners:w.partners.length,guides:w.guides.length}
  }))
 }
 if(path==='/api/backups/restore'&&method==='POST'){
  if(!int(body.version)||!int(body.expected))return fail('Choose a revision.')
  const row=await sql('SELECT workspace FROM snapshots WHERE code=? AND version=?',s.code,body.version).first()
  if(!row)return fail('Backup unavailable.',404)
  const w=JSON.parse(row.workspace)
  if(!valid(w))return fail('Invalid backup.')
  if(highest(w)<highest(view(s).data))w.lastTicket=highest(view(s).data)
  return save(JSON.stringify(w),body.expected,true)
 }
 if(path==='/api/network'&&method==='GET'){
  return reply((await sql('SELECT * FROM requests WHERE sender=? OR recipient=? ORDER BY rowid DESC',s.code,s.code).all()).results)
 }
 if(path==='/api/network'&&method==='POST'){
  const {recipient,ticket,category}=body
  if(!['Display','Battery','Board repair','Other'].includes(category)||recipient===s.code||!text(recipient)||
     !view(s).data.jobs.some(j=>j.id===ticket&&!['Cancelled','Delivered'].includes(j.status)))return fail('Check referral details')
  const added=await sql("INSERT OR IGNORE INTO requests SELECT ?,?,code,?,?,'Pending',? FROM shops WHERE status='Active' AND code=?",uuid(),s.code,ticket,category,now,recipient).run()
  return added.meta.changes?reply({ok:true}):fail('Check partner code or existing referral',409)
 }
 const hit=path.match(/^\/api\/network\/([a-f0-9]{32})\/(Accepted|Declined|Returned|Withdrawn)$/)
 if(hit&&method==='POST'){
  const [,id,action]=hit,role=action==='Withdrawn'?'sender':'recipient'
  const result=await sql('UPDATE requests SET stage=? WHERE id=? AND '+role+'=? AND stage=?',action,id,s.code,action==='Returned'?'Accepted':'Pending').run()
  return result.meta.changes?reply({ok:true}):fail('Request unavailable',409)
 }
 return fail('Not found',404)
}
export default {async fetch(req,env){try{return await handle(req,env)}catch(e){console.error(e.name);return fail('Could not complete request. Please retry.',500)}}}
