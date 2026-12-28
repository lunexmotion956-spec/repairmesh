import {DatabaseSync} from 'node:sqlite'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import worker from './dist/server/index.js'
const db=new DatabaseSync(':memory:')
db.exec(fs.readFileSync('drizzle/0000_workshops.sql','utf8'))
db.exec(fs.readFileSync('drizzle/0001_admin.sql','utf8'))
db.exec(fs.readFileSync('drizzle/0002_identity.sql','utf8'))
db.exec(fs.readFileSync('drizzle/0003_recovery.sql','utf8'))
db.exec(fs.readFileSync('drizzle/0004_tracking.sql','utf8'))
db.exec(fs.readFileSync('drizzle/0005_feeds.sql','utf8'))
const DB={prepare(q){let s=db.prepare(q);function bind(...args){return{first:()=>s.get(...args),run:()=>({meta:s.run(...args)}),all:()=>({results:s.all(...args)})}}return {...bind(),bind}},batch:rows=>rows.map(x=>x.all())}
function client(env={}){
 let cookie='',code=''
 return async(path,method='GET',data,status=200)=>{
 const res=await worker.fetch(new Request('https://test/api/'+path,{method,headers:{cookie,'X-RepairMesh':'1','X-Shop':code},body:JSON.stringify(data)}),{DB,...env})
 const body=await res.json()
 assert.equal(res.status,status,JSON.stringify(body))
 if(res.headers.has('set-cookie'))cookie=res.headers.get('set-cookie').split(';')[0]
 if(body.code)code=body.code
 return body
 }}
const a=client(),b=client(),c=client()
const creds={login:'first',password:crypto.randomUUID(),shop:'Trial'}
creds.email='first@example.test'
creds.confirmPassword=creds.password
await a('auth/register','POST',{...creds,email:'bad'},400)
await a('auth/register','POST',{...creds,confirmPassword:'mismatch'},400)
const s=await a('auth/register','POST',creds)
const t=await b('auth/register','POST',{...creds,login:'second',email:'second@example.test'})
await c('auth/register','POST',{...creds,login:'third',email:'third@example.test'})
s.data.jobs.push({id:1,device:'Panel',issue:'Dark',opened:'2026-12-28',closed:'',phone:'',partner:'',tech:'',part:'',referral:'',customer:'Example',status:'Received',approval:'Pending',fee:20,paid:0,qty:0,days:0})
await a('shop?version=0','PUT',s.data)
await a('shop?version=0','PUT',s.data,409)
await a('network','POST',{recipient:t.code,ticket:1,category:'Display'})
assert.deepEqual(await c('network'),[])
const [ref]=await b('network')
assert(!JSON.stringify(ref).includes('Example'))
await c('network/'+ref.id+'/Accepted','POST',undefined,409)
await b('network/'+ref.id+'/Accepted','POST')
assert.equal((await a('network'))[0].stage,'Accepted')
await a('logout','POST')
await a('shop','GET',undefined,401)
assert.deepEqual((await a('auth/login','POST',creds)).data,s.data)
const html=await (await worker.fetch(new Request('https://test/'),{DB})).text()
assert(html.includes('RepairMesh Cloud'))
new Function(html.split('<script>')[1].split('</script>')[0])
console.log('Passed cloud API and HTML smoke tests')
const owner={'oai-authenticated-user-id':'site-owner','oai-authenticated-user-email':'owner@example.test'}
const other={'oai-authenticated-user-id':'another','oai-authenticated-user-email':'another@example.test'}
const admin=async (who,body,status=200,path='/api/admin')=>{
 const result=await worker.fetch(new Request('https://test'+path,{method:body?'POST':'GET',headers:{...who,'X-RepairMesh':'1'},body:body?JSON.stringify(body):undefined}),{DB,TRUST_HOST_IDENTITY:'yes',RM_OWNER_EMAIL:'owner@example.test'})
 assert.equal(result.status,status)
 return path==='/admin'?result.text():result.json()
}
await admin({},null,403)
await admin(other,null,403,'/admin')
await admin(other,{action:'status',code:s.code,value:'Suspended'},403)
await a('admin','GET',undefined,403)
const panel=await admin(owner,null,200,'/admin')
new Function(panel.split('<script>')[1].split('</script>')[0])
await admin({...owner,'oai-authenticated-user-id':'another'},null,403)
const snapshot=await admin(owner)
assert.equal(snapshot.shops.length,3)
assert(!JSON.stringify(snapshot).includes('Example'))
assert(!JSON.stringify(snapshot).includes('digest'))
await admin(owner,{action:'plan',code:s.code,value:'Pro'})
await admin(owner,{action:'sessions',code:s.code,value:'Revoked'})
await a('shop','GET',undefined,401)
await a('auth/login','POST',creds)
await admin(owner,{action:'status',code:s.code,value:'Suspended'})
await a('shop','GET',undefined,401)
await a('auth/login','POST',creds,403)
await admin(owner,{action:'status',code:s.code,value:'Active'})
await a('auth/login','POST',creds)
await admin(owner,{action:'registration',value:'Closed'})
const d=client(),creds4={...creds,login:'shop4',email:'four@example.test'}
await d('auth/register','POST',creds4,403)
await admin(owner,{action:'registration',value:'Approval required'})
await d('auth/register','POST',creds4,403)
await d('auth/login','POST',creds4,403)
const queue=await admin(owner)
const pending=queue.shops.find(x=>x.status==='Pending')
assert.equal(queue.shops.find(x=>x.code===s.code).plan,'Pro')
assert.equal(queue.activity.length,6)
await admin(owner,{action:'status',code:pending.code,value:'Active'})
await d('auth/login','POST',creds4)
console.log('PASS owner identity binding, shop role denial, privacy, plans, revocation, suspension, registration policy, approval and audit history')
await admin(owner,{action:'registration',value:'Open'})
const g=client()
await g('auth/register','POST',{...creds,login:'duplicate',email:'FIRST@EXAMPLE.TEST'},409)
await g('auth/login','POST',{login:'FIRST@example.test',password:creds.password})
await g('logout','POST')
assert.equal((await g('auth/google-config')).enabled,false)
const gid='1234567890-fixture.apps.googleusercontent.com'
await admin(other,{action:'google',value:gid},403)
await admin(owner,{action:'google',value:'invalid'},400)
const configured=client({GOOGLE_WEB_CLIENT_ID:gid})
assert.equal((await configured('auth/google-config')).client,gid)
const fixture=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify'])
const key=await crypto.subtle.exportKey('jwk',fixture.publicKey)
const saved=globalThis.fetch
globalThis.fetch=async url=>{
 assert.equal(url,'https://www.googleapis.com/oauth2/v3/certs')
 return Response.json({keys:[{...key,kid:'fixture',use:'sig'}]})
}
const encode=o=>Buffer.from(JSON.stringify(o)).toString('base64url')
async function identity(extra={}){
 const cfg=await configured('auth/google-config')
 const now=Math.floor(Date.now()/1000)
 const unsigned=encode({alg:'RS256',kid:'fixture'})+'.'+encode({sub:'test-shop',email:'google@example.test',email_verified:true,nonce:cfg.nonce,aud:gid,iss:'https://accounts.google.com',iat:now,exp:now+600,...extra})
 const signature=await crypto.subtle.sign('RSASSA-PKCS1-v1_5',fixture.privateKey,Buffer.from(unsigned))
 return {credential:unsigned+'.'+Buffer.from(signature).toString('base64url'),shop:'Google pilot',register:true}
}
for(const extra of [{aud:'wrong'},{email_verified:false},{nonce:'wrong'},{exp:1}])await configured('auth/google','POST',await identity(extra),401)
await configured('auth/google','POST',await identity({email:creds.email}),409)
const googleShop=await configured('auth/google','POST',await identity())
await configured('logout','POST')
assert.equal((await configured('auth/google','POST',{...await identity(),register:false})).code,googleShop.code)
await admin(owner,{action:'google',value:gid})
assert.equal((await g('auth/google-config')).client,gid)
globalThis.fetch=saved
console.log('PASS email registration, confirmation, duplicate protection, email login and signed Google fixtures')
for(const path of ['/register','/login']){
 const page=await worker.fetch(new Request('https://test'+path),{DB})
 assert.equal(page.status,200)
 const source=(await page.text()).split('<script>')[1].split('</script>')[0]
 const start=source.slice(source.indexOf('function authPage('),source.indexOf('function signOut()'))
 const els={},get=k=>els[k]??={hidden:false,clientWidth:330,addEventListener(type,fn){this[type]=fn},setCustomValidity(){},querySelector(){return {}}}
 const form=get('#access')
 form.elements={shop:get('shop'),password:{},confirmPassword:{}}
 get('shop').value=''
 const settings={},calls=[]
 const gis={initialize(o){settings.init=o},renderButton(m,o){settings.btn=o}}
 const browser={google:{accounts:{id:gis}}}
 const doc={head:{append(s){s.onload()}},createElement:()=>({})}
 const storage={getItem(){return ''},removeItem(){}}
 const apiMock=async(route,payload,body)=>{calls.push([route,body]);return route==='auth/google-config'?{enabled:true,client:gid,nonce:'preview'}:{code:'test'}}
 const init=new Function('$','document','window','sessionStorage','location','api','tr','field','setTimeout',start+';return authPage')
 const register=path==='/register'
 init(get,doc,browser,storage,{replace(){}},apiMock,s=>s,()=>'',()=>{})(register)
 await new Promise(resolve=>setImmediate(resolve))
 if(register){
  assert.equal(settings.btn,undefined)
  get('shop').value='Example Workshop'
  get('shop').input()
 }
 assert.equal(settings.btn.text,register?'signup_with':'signin_with')
 settings.btn.click_listener()
 assert.match(get('#progress').textContent,/Google window/)
 settings.init.callback({credential:'fixture'})
 assert.equal(calls[1][0],'auth/google')
 assert.equal(calls[1][1].register,register)
}
console.log('PASS registration and login routes, shop name gating and simulated Google click callbacks')

db.exec('DELETE FROM attempts')
await configured('recovery','POST',creds,403)
await client()('recovery','POST',creds,401)
await a('recovery','POST',{password:crypto.randomUUID()},401)
const secondSession=client()
await secondSession('auth/login','POST',creds)
const oldCode=await a('recovery','POST',creds)
const fresh=await a('recovery','POST',creds)
assert.match(fresh.recovery,/^[a-f0-9]{32}$/)
assert.notEqual(db.prepare('SELECT recovery_hash FROM shops WHERE code=?').get(s.code).recovery_hash,fresh.recovery)
const newPassword=crypto.randomUUID()
const reset={login:creds.email,...fresh,password:newPassword,confirmPassword:newPassword}
const recover=client()
await recover('auth/recover','POST',{...reset,...oldCode},401)
await recover('auth/recover','POST',{...reset,login:'second'},401)
await recover('auth/recover','POST',{...reset,confirmPassword:'wrong'},400)
await recover('auth/recover','POST',reset)
await a('shop','GET',undefined,401)
await secondSession('shop','GET',undefined,401)
await recover('auth/recover','POST',reset,401)
await a('auth/login','POST',creds,401)
await a('auth/login','POST',{...creds,password:newPassword})
await b('shop')
console.log('PASS code rotation, Google exclusion, password reset, session revocation and replay protection')
assert.equal((await a('backups')).length,1)
assert.deepEqual(await b('backups'),[])
await b('backups/restore','POST',{version:0,expected:0},404)
await a('backups/restore','POST',{version:0,expected:0},409)
await a('backups/restore','POST',{version:0,expected:1})
const restored=await a('shop')
assert.equal(restored.data.jobs.length,0)
assert.equal(restored.data.lastTicket,1)
assert.equal((await a('network')).length,1)
const revisions=await a('backups')
assert.equal(revisions[0].repairs,1)
assert(!JSON.stringify(revisions).includes('Example'))
await a('backups/restore','POST',{version:1,expected:2})
assert.deepEqual((await a('shop')).data,s.data)
for(let n=3;n<15;n++)await a('shop?version='+n,'PUT',{...s.data,shop:'Trial '+n})
assert.deepEqual((await a('backups')).map(r=>r.version),[14,13,12,11,10,9,8,7,6,5])
assert.equal(db.prepare('SELECT count(*) AS n FROM snapshots WHERE code=?').get(s.code).n,10)
console.log('PASS isolated snapshots, stale restore protection, undo and ten-revision retention')

const visitor=client()
const trackingRequest={action:'issue',ticket:1,version:15}
await visitor('tracking','POST',trackingRequest,401)
await b('tracking','POST',{...trackingRequest,version:0},409)
await a('tracking','POST',{...trackingRequest,version:14},409)
const issueLink=version=>a('tracking','POST',{...trackingRequest,version})
const link1=await issueLink(15)
assert.match(link1.key,/^[a-f0-9]{64}$/)
assert.equal((await visitor('track','POST',link1)).status,'Received')
await visitor('track','POST',{key:'1'},404)
const link2=await issueLink(15)
await visitor('track','POST',link1,404)
const ready=structuredClone(s.data)
ready.jobs[0].status='Ready'
ready.jobs[0].approval='Approved'
await a('shop?version=15','PUT',ready)
assert.deepEqual(await visitor('track','POST',link2),{ticket:1,status:'Ready',next:'Contact the workshop to arrange pickup.'})
await b('tracking','POST',{action:'revoke',ticket:1})
assert.equal((await visitor('track','POST',link2)).status,'Ready')
await a('tracking','POST',{action:'revoke',ticket:1})
await visitor('track','POST',link2,404)
const link3=await issueLink(16)
db.prepare('UPDATE tracking SET expires=0').run()
await visitor('track','POST',link3,404)
const link4=await issueLink(16)
ready.jobs[0].phone='000'
await a('shop?version=16','PUT',ready)
await visitor('track','POST',link4,404)
const link5=await issueLink(17)
await a('backups/restore','POST',{version:16,expected:17})
await visitor('track','POST',link5,404)
const trackingResponse=await worker.fetch(new Request('https://test/track'),{DB})
assert.equal(trackingResponse.status,200)
assert.match(trackingResponse.headers.get('cache-control'),/no-store/)
new Function((await trackingResponse.text()).split('<script>')[1].split('</script>')[0])
const markup=fs.readFileSync('workshop.html','utf8')
const uiScript=markup.split('<script>')[1].split('</script>')[0]
new Function(uiScript)
let output=''
const invoiceRecord={...ready.jobs[0],customer:'<Client>',fee:12599,paid:5000}
const actions=new Function('db','show','account','hosted',uiScript.slice(uiScript.indexOf('const esc='),uiScript.indexOf('const states='))+
 uiScript.slice(uiScript.indexOf('function invoice('),uiScript.indexOf('function slip('))+';return {invoice,shareRepair}')(
 {shop:'Workshop & Co',jobs:[invoiceRecord]},(_,v)=>output=v,false,false)
actions.invoice(0)
assert.match(output,/₹75.99/)
assert.match(output,/&lt;Client&gt;/)
assert.match(output,/window.print/)
actions.shareRepair(0)
assert.match(output,/wa.me/)
assert(!output.includes('Client')&&!output.includes('Panel')&&!output.includes('₹'))
invoiceRecord.status='Cancelled'
output=''
actions.invoice(0)
assert.equal(output,'')
console.log('PASS live tracking isolation, expiry, rotation, revocation, invoice balance and WhatsApp privacy')

const dashboard=new Function('sum','states',uiScript.slice(uiScript.indexOf('function lowParts('),uiScript.indexOf('function alerts('))+';return {lowParts,report}')((rows,fn)=>rows.reduce((n,r)=>n+fn(r),0),['Ready','Delivered','Cancelled'])
const jobSample={status:'Ready',opened:'2026-12-22',approval:'Approved',paid:100,fee:350}
const metrics=dashboard.report([jobSample,{...jobSample,status:'Cancelled'},{...jobSample,opened:'2026-12-21'},
 {...jobSample,approval:'Pending'},{...jobSample,status:'Delivered',closed:'2026-12-24',paid:350}],7,'2026-12-28')
assert.deepEqual([metrics.count,metrics.paid,metrics.due,metrics.average],[4,550,250,'2.0'])
assert.equal(dashboard.report([],30,'2026-12-28').average,'—')
assert.deepEqual(dashboard.lowParts([{stock:3,low:3},{stock:4,low:3},{stock:0,low:0}]).map(p=>p.index),[2,0])
console.log('PASS reporting window, payment totals, approved balance, turnaround and stock thresholds')

// Run the two Workers with independent databases and only the normal HTTP contract.
const remote=(await import('./portal/worker/index.js')).default
const remoteDb=new DatabaseSync(':memory:')
remoteDb.exec(fs.readFileSync('portal/drizzle/0000_status.sql','utf8'))
const syncEnv={REPAIR_SYNC_KEY:crypto.randomUUID(),REPAIR_PORTAL_URL:'https://status.example.test'}
const remoteEnv={...syncEnv,DB:{prepare:q=>({bind:(...args)=>({run:()=>remoteDb.prepare(q).run(...args),first:()=>remoteDb.prepare(q).get(...args)})})}}
const connected=client(syncEnv)
await connected('auth/login','POST',{...creds,password:newPassword})
const send=(url,init)=>{
 assert.equal(url,syncEnv.REPAIR_PORTAL_URL+'/sync')
 assert(!init.body.includes('Example')&&!init.body.includes('Panel'))
 return remote.fetch(new Request(url,init),remoteEnv)
}
try{
 globalThis.fetch=send
 const publicLink=await connected('tracking','POST',{...trackingRequest,version:18})
 const [channel,key]=new URL(publicLink.url).hash.slice(1).split('.')
 const readStatus=()=>remote.fetch(new Request(syncEnv.REPAIR_PORTAL_URL+'/status',{method:'POST',body:JSON.stringify({key,channel})}),remoteEnv)
 assert.equal((await (await readStatus()).json()).status,'Ready')
 const changedJob=(await connected('shop')).data
 changedJob.jobs[0].status='In repair'
 await connected('shop?version=18','PUT',changedJob)
 assert.equal((await (await readStatus()).json()).status,'In repair')
 globalThis.fetch=async()=>{throw Error('Offline')}
 assert((await connected('tracking','POST',{action:'revoke',ticket:1})).pending)
 assert((await connected('shop')).pending)
 globalThis.fetch=send
 await connected('tracking','POST',{action:'retry'})
 assert.equal((await readStatus()).status,404)
 assert.equal((await connected('shop')).pending,false)
}finally{globalThis.fetch=saved;remoteDb.close()}
console.log('PASS public portal integration, private data exclusion, live edits and offline revoke retry')

const controls={}
const lookupControl=id=>controls[id]??={value:'',style:{},selectedIndex:0}
const desk=new Function('$','account',uiScript.slice(uiScript.indexOf('const esc='),uiScript.indexOf('function securitySettings('))+
 ';db=demo();return {go,toggleLow,db,render}',)(lookupControl,null)
desk.go(7)
assert.match(controls['#list'].innerHTML,/Repair performance/)
assert.match(controls['#alerts'].innerHTML,/Review low stock/)
desk.toggleLow()
assert.match(controls['#list'].innerHTML,/A54 display/)
assert.doesNotMatch(controls['#list'].innerHTML,/USB-C port/)
desk.db.parts[1].stock=3
desk.render()
assert.equal(controls['#alerts'].innerHTML,'')
desk.go(0)
assert.match(controls['#list'].innerHTML,/Pavilion/)
console.log('PASS dashboard rendering, stock drilldown, restocking and desk navigation')
