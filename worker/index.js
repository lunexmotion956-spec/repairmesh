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
const view=s=>({code:s.code,version:s.version,data:JSON.parse(s.workspace)})
const text=x=>typeof x==='string'&&x.length<=5000
const int=x=>Number.isSafeInteger(x)&&x>=0&&x<=1e9
function valid(w){
 return text(w.shop)&&w.shop.trim()&&w.shop.length<=80&&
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
async function handle(req,env){
 const {DB}=env
 const sql=(q,...args)=>args.length?DB.prepare(q).bind(...args):DB.prepare(q)
 if(['/admin','/api/admin','/api/owner'].includes(new URL(req.url).pathname)){
  if(!await isOwner(req,env,sql))return fail('Owner access required',403)
  if(new URL(req.url).pathname==='/admin')return new Response(adminPage,{headers:{...headers,'Content-Type':'text/html; charset=utf-8','X-Frame-Options':'DENY'}})
  if(new URL(req.url).pathname==='/api/owner')return reply({owner:true})
 }

 const url=new URL(req.url),path=url.pathname,method=req.method
 if(['/','/register','/login'].includes(path)&&['GET','HEAD'].includes(method))return new Response(html,{headers:{...headers,'Content-Type':'text/html; charset=utf-8'}})
 if(!path.startsWith('/api/'))return fail('Not found',404)
 if(req.headers.get('X-RepairMesh')!=='1')return fail('Invalid request',403)

 const raw=await req.text()
 if(bytes(raw).length>90000)return fail('Pilot workspace size exceeded. Export records first.',413)
 const body=raw?JSON.parse(raw):{}
 if(!body||typeof body!=='object')return fail('Invalid form')
 const now=Math.floor(Date.now()/1000)
 if(path==='/api/admin')return manage(DB,sql,method,body,now,env.GOOGLE_WEB_CLIENT_ID)
 const session=req.headers.get('cookie')?.match(/(?:^|;\s*)__Host-repairmesh=([a-f0-9]{64})(?:;|$)/)?.[1]||''
 const token=async value=>hex(await crypto.subtle.digest('SHA-256',bytes(value)))
 const cookie=value=>'__Host-repairmesh='+value+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age='+(value?28800:0)
 if(method==='GET'&&path==='/api/auth/google-config'){
  const client=await webClient(sql,env)
  if(!client)return reply({enabled:false})
  const nonce=uuid()
  await DB.batch([sql('DELETE FROM google_challenges WHERE expires<=?',now),sql('INSERT INTO google_challenges VALUES(?,?)',nonce,now+600)])
  return reply({enabled:true,client,nonce},200,'__Host-rmg='+nonce+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=600')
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
  const bucket=Math.floor(now/300)
  const rate=await sql('INSERT INTO attempts VALUES(?,1) ON CONFLICT(bucket) DO UPDATE SET total=total+1 RETURNING total',String(bucket)).first()
  if(rate.total>30)return fail('Please try again in five minutes',429)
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
   s={code:uuid().slice(0,12),version:0,workspace:JSON.stringify({shop:shop.trim(),jobs:[],partners:[],guides:[],parts:[]})}
   const added=await sql('INSERT OR IGNORE INTO shops(code,login,salt,digest,workspace,status,email,google_sub) VALUES(?,?,?,?,?,?,?,?)',s.code,name,salt,digest,s.workspace,policy==='Open'?'Active':'Pending',email,identity?.sub||null).run()
   if(!added.meta.changes)return fail('Email or login already used. Sign in with the original method.',409)
   if(policy!=='Open')return fail('Registration received. Sign in after owner approval.',403)
  }else if(!s||(!google&&(s.google_sub||s.digest!==digest)))return fail('Invalid login',401)
  if(s.status&&s.status!=='Active')return fail(s.status==='Pending'?'Waiting for approval':'Shop suspended',403)
  const sid=uuid()+uuid()
  await DB.batch([sql('DELETE FROM sessions WHERE expires<=? OR token=?',now,await token(session)),sql('INSERT INTO sessions VALUES(?,?,?)',await token(sid),s.code,now+28800),sql('DELETE FROM attempts WHERE bucket<>?',String(bucket))])
  return reply(view(s),200,cookie(sid))
 }
 if(path==='/api/logout'&&method==='POST'){
  await sql('DELETE FROM sessions WHERE token=?',await token(session)).run()
  return reply({},200,cookie(''))
 }
 if(!session)return fail('Sign in again',401)
 const s=await sql('SELECT shops.* FROM shops JOIN sessions USING(code) WHERE token=? AND expires>? AND shops.status=?',await token(session),now,'Active').first()
 if(!s)return fail('Sign in again',401)
 if(path==='/api/shop'&&method==='GET')return reply(view(s))
 if(req.headers.get('X-Shop')!==s.code)return fail('Account changed. Reload.',409)
 if(path==='/api/shop'&&method==='PUT'){
  if(!valid(body))return fail('Check your ticket and inventory values.')
  const saved=await sql('UPDATE shops SET workspace=?,version=version+1 WHERE code=? AND version=?',raw,s.code,url.searchParams.get('version')).run()
  return saved.meta.changes?reply({version:s.version+1}):fail('Another edit was saved. Reload and reapply.',409)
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
