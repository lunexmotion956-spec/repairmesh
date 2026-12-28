import {copyDatabase} from './backup.mjs'
import {DatabaseSync} from 'node:sqlite'
import {preview} from './local.mjs'
import {once} from 'node:events'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import assert from 'node:assert/strict'
const dir=mkdtempSync(join(tmpdir(),'repairmesh-'))
const password=crypto.randomUUID()
let code
try {
  for(const mode of ['register','login']) {
    const server=preview(join(dir,'test.sqlite')).listen(0,'127.0.0.1')
    await once(server,'listening')
    try {
      const url='http://127.0.0.1:'+server.address().port
      const headers={'X-RepairMesh':'1','Content-Type':'application/json',Origin:url}
      const username='tester@example.test'
      const body=mode==='register'?{shop:'Demo',email:username,login:'tester',password,confirmPassword:password}:{login:username,password}
      const response=await fetch(url+'/api/auth/'+mode,{method:'POST',headers,body:JSON.stringify(body)})
      assert.equal(response.status,200)
      const user=await response.json()
      if(mode==='register')code=user.code
      else assert.equal(user.code,code)
      headers.Cookie=response.headers.get('set-cookie').split(';')[0]
      const shop=await fetch(url+'/api/shop',{headers})
      assert.equal((await shop.json()).code,code)
      assert.equal((await fetch(url+'/admin',{headers})).status,403)
      assert.equal((await fetch(url+'/api/logout',{method:'POST',headers})).status,200)
      assert.equal((await fetch(url+'/api/shop',{headers})).status,401)
    } finally {
      server.close()
      await once(server,'close')
    }
  }
  const source=join(dir,'test.sqlite'),copy=join(dir,'copy.sqlite'),restored=join(dir,'restored.sqlite')
  const original=new DatabaseSync(source)
  original.prepare('INSERT INTO sessions VALUES(?,?,?)').run('test',code,9999999999)
  original.prepare('INSERT INTO tracking(code,ticket,proof,expires) VALUES(?,?,?,?)').run(code,1,'fixture',9999999999)
  original.close()
  await copyDatabase(source,copy)
  await assert.rejects(copyDatabase(source,copy),{code:'EEXIST'})
  await copyDatabase(copy,restored)
  const check=new DatabaseSync(restored,{readOnly:true})
  assert.equal(check.prepare('SELECT code FROM shops').get().code,code)
  assert.equal(check.prepare('SELECT count(*) AS n FROM sessions').get().n,0)
  assert.equal(check.prepare('SELECT count(*) AS n FROM tracking').get().n,0)
  check.close()
  console.log('PASS SQLite copy, overwrite prevention, restore and cleared sessions')
  console.log('PASS local HTTP registration, cookies, restart, email login, admin isolation and logout')
} finally {rmSync(dir,{recursive:true,force:true})}
