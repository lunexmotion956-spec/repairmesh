import {DatabaseSync,backup} from 'node:sqlite'
import {openSync,closeSync,unlinkSync} from 'node:fs'
import {pathToFileURL} from 'node:url'

export async function copyDatabase(source,destination){
  const input=new DatabaseSync(source,{readOnly:true})
  let created=false
  try {
    input.prepare('SELECT code,workspace FROM shops LIMIT 0').all()
    closeSync(openSync(destination,'wx',0o600))
    created=true
    await backup(input,destination)
    const copy=new DatabaseSync(destination)
    try {
      copy.exec('BEGIN; DELETE FROM sessions; DELETE FROM tracking; DELETE FROM google_challenges; COMMIT')
      if(copy.prepare('PRAGMA integrity_check').get().integrity_check!=='ok')
        throw Error('Integrity check failed')
    } finally {copy.close()}
  } catch(error){
    if(created)unlinkSync(destination)
    throw error
  } finally {input.close()}
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const [, ,source,destination]=process.argv
  if(!source||!destination)throw Error('Provide source and new destination SQLite paths')
  await copyDatabase(source,destination)
  console.log('Database copied and integrity checked. Keep this file private.')
}
