const emailOK=s=>typeof s==='string'&&s.length<=120&&/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(s)
const decode=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))
const parse64=s=>JSON.parse(new TextDecoder().decode(decode(s)))
async function webClient(sql,env){
 return (await sql('SELECT google_client FROM control WHERE singleton=1').first())?.google_client||env.GOOGLE_WEB_CLIENT_ID
}
async function googleIdentity(req,sql,credential,now,env){
 try{
  const client=await webClient(sql,env)
  if(!client||!text(credential))return null
  const nonce=req.headers.get('cookie')?.match(/(?:^|;\s*)__Host-rmg=([a-f0-9]{32})(?:;|$)/)?.[1]
  const parts=credential.split('.')
  if(!nonce||parts.length!==3)return null
  const [h,p,sig]=parts,header=parse64(h),claims=parse64(p)
  if(header.alg!=='RS256'||typeof header.kid!=='string'||claims.nonce!==nonce||
     claims.aud!==client||!['accounts.google.com','https://accounts.google.com'].includes(claims.iss)||
     !Number.isInteger(claims.exp)||claims.exp<=now||!Number.isInteger(claims.iat)||claims.iat>now+60||
     !claims.sub||!text(claims.sub)||claims.email_verified!==true||!emailOK(claims.email))return null
  const res=await fetch('https://www.googleapis.com/oauth2/v3/certs',{redirect:'error'})
  if(!res.ok)return null
  const key=(await res.json()).keys.find(k=>k.kid===header.kid&&k.kty==='RSA'&&k.use==='sig')
  if(!key)return null
  const pub=await crypto.subtle.importKey('jwk',key,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify'])
  if(!await crypto.subtle.verify('RSASSA-PKCS1-v1_5',pub,decode(sig),bytes(h+'.'+p)))return null
  const used=await sql('DELETE FROM google_challenges WHERE nonce=? AND expires>?',nonce,now).run()
  return used.meta.changes?{sub:claims.sub,email:claims.email.toLowerCase()}:null
 }catch{return null}
}
