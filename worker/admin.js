async function isOwner(req,env,sql){
 if(env.TRUST_HOST_IDENTITY!=="yes")return false
 const id=req.headers.get('oai-authenticated-user-id')
 if(!id)return false
 let row=await sql('SELECT owner_id FROM control WHERE singleton=1').first()
 if(!row){
  const email=req.headers.get('oai-authenticated-user-email')?.trim().toLowerCase()
  if(!email||!env.RM_OWNER_EMAIL||email!==env.RM_OWNER_EMAIL)return false
  await sql('INSERT OR IGNORE INTO control(singleton,owner_id) VALUES(1,?)',id).run()
  row=await sql('SELECT owner_id FROM control WHERE singleton=1').first()
 }
 return row?.owner_id===id
}
async function manage(DB,sql,method,body,now,defaultClient){
 if(method==='GET'){
  const [shops,referrals,activity,settings]=await DB.batch([
   sql(`SELECT code, login, status,plan,json_extract(workspace,'$.shop') AS name,
    json_array_length(workspace,'$.jobs') AS jobs,
    (SELECT count(*) FROM sessions WHERE sessions.code=shops.code AND expires>?) AS sessions
    FROM shops ORDER BY rowid DESC`,now),
   sql("SELECT stage,count(*) AS total FROM requests GROUP BY stage"),
   sql('SELECT happened,subject,action,value FROM audit ORDER BY id DESC LIMIT 50'),
   sql('SELECT registration,google_client FROM control WHERE singleton=1')])
  return reply({shops:shops.results,referrals:referrals.results,activity:activity.results,googleClient:settings.results[0].google_client||defaultClient||'',registration:settings.results[0].registration})
 }
 if(method!=='POST')return fail('Method not allowed',405)
 const {action,value,code}=body
 const commands=[]
 if(action==='google'){
  if(!text(value)||value.length>200||!/^\d+-[a-z0-9_-]+\.apps\.googleusercontent\.com$/i.test(value))return fail('Enter the public Web client ID only')
  commands.push(sql('UPDATE control SET google_client=? WHERE singleton=1',value))
 }else if(action==='registration'&&['Open','Approval required','Closed'].includes(value)){
  commands.push(sql('UPDATE control SET registration=? WHERE singleton=1',value))
 }else{
  if(!text(code)||!await sql('SELECT code FROM shops WHERE code=?',code).first())return fail('Unknown shop')
  if(action==='status'&&['Pending','Active','Suspended'].includes(value)){
   commands.push(sql('UPDATE shops SET status=? WHERE code=?',value,code))
   if(value!=='Active')commands.push(sql('DELETE FROM sessions WHERE code=?',code))
  }else if(action==='plan'&&['Free','Trial','Pro'].includes(value)){
   commands.push(sql('UPDATE shops SET plan=? WHERE code=?',value,code))
  }else if(action==='sessions'&&value==='Revoked'){
   commands.push(sql('DELETE FROM sessions WHERE code=?',code))
  }else return fail('Invalid action')
 }
 commands.push(sql('INSERT INTO audit(happened,subject,action,value) VALUES(?,?,?,?)',now,['registration','google'].includes(action)?'Platform':code,action,value))
 await DB.batch(commands)
 return reply({ok:true})
}
