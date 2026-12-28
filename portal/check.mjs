import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import worker from './worker/index.js'
const db=new DatabaseSync(':memory:')
db.exec(readFileSync('drizzle/0000_status.sql','utf8'))
const env={REPAIR_SYNC_KEY:crypto.randomUUID(),DB:{prepare:q=>({bind:(...args)=>({run:()=>db.prepare(q).run(...args),first:()=>db.prepare(q).get(...args)})})}}
const post=(path,data,auth=false)=>worker.fetch(new Request('https://example.test/'+path,{method:'POST',headers:auth?{Authorization:'Bearer '+env.REPAIR_SYNC_KEY}:{},body:JSON.stringify(data)}),env)
const key='a'.repeat(64),channel='b'.repeat(64)
const proof=Buffer.from(await crypto.subtle.digest('SHA-256',Buffer.from(key))).toString('hex')
const data={channel,revision:1,entries:[{ticket:1,status:'Ready',expires:Date.now()/1000|0,proof,customer:'private'}]}
data.entries[0].expires+=900
assert.equal((await post('sync',data)).status,404)
assert.equal((await post('sync',data,true)).status,200)
assert(!db.prepare('SELECT entries FROM feeds').get().entries.includes('private'))
assert.deepEqual(Object.keys(await (await post('status',{key,channel})).json()),['ticket','status','next'])
assert.equal((await post('status',{key:channel,channel})).status,404)
await post('sync',{...data,revision:3,entries:[]},true)
await post('sync',data,true)
assert.equal((await post('status',{key,channel})).status,404)
data.entries[0].expires=1
await post('sync',{...data,revision:4},true)
assert.equal((await post('status',{key,channel})).status,404)
new Function((await (await worker.fetch(new Request('https://example.test/'),env)).text()).split('<script>')[1].split('</script>')[0])
console.log('PASS status privacy, authorization, expiry, stale sync and revocation')
