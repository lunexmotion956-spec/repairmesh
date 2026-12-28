import { createServer } from 'node:http'
import { DatabaseSync } from 'node:sqlite'
import { mkdirSync, readFileSync, readdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import worker from '../dist/server/index.js'

// Adapt the D1 operations used by RepairMesh to a single local SQLite connection.
function database(file) {
  const db = new DatabaseSync(file)
  function atomic(fn) {
    db.exec('BEGIN IMMEDIATE')
    try {
      const result = fn()
      db.exec('COMMIT')
      return result
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
  }
  db.exec('CREATE TABLE IF NOT EXISTS local_migrations(name TEXT PRIMARY KEY)')
  atomic(() => {
    for (const name of readdirSync('drizzle').filter(n=>n.endsWith('.sql')).sort()) {
      if (db.prepare('SELECT name FROM local_migrations WHERE name=?').get(name)) continue
      db.exec(readFileSync('drizzle/'+name,'utf8'))
      db.prepare('INSERT INTO local_migrations VALUES(?)').run(name)
    }
  })
  return {
    prepare(query) {
      const stmt = db.prepare(query)
      const bind = (...args) => ({
        first: () => stmt.get(...args),
        run: () => ({meta:stmt.run(...args)}),
        all: () => ({results:stmt.all(...args)})
      })
      return {...bind(),bind}
    },
    batch: rows => atomic(()=>rows.map(row=>row.all())),
    close: () => db.close()
  }
}

export function preview(file) {
  const DB = database(file)
  const server = createServer(async (req,res) => {
    try {
      const host='127.0.0.1:'+server.address().port
      const origin='http://'+host
      if (req.headers.host!==host || (req.headers.origin && req.headers.origin!==origin) ||
          !req.url.startsWith('/') || req.url.startsWith('//')) {
        res.writeHead(403).end()
        return
      }
      const chunks=[]
      let size=0
      for await (const chunk of req) {
        size+=chunk.length
        if (size>90000) return res.writeHead(413).end()
        chunks.push(chunk)
      }
      // No client-supplied identity headers reach the owner checks.
      const headers = new Headers()
      for(const key of ['cookie','content-type','x-repairmesh','x-shop']) {
        if(req.headers[key])headers.set(key,key==='cookie'?req.headers[key].replace(/(^|; *)dev-repairmesh=/g,'$1__Host-repairmesh='):req.headers[key])
      }
      const request=new Request(origin+req.url,{method:req.method,headers,
        body:size?Buffer.concat(chunks):undefined})
      const result=await worker.fetch(request,{DB})
      result.headers.forEach((value,key)=>{
        if(key==='set-cookie') value=value.replace(/^__Host-/,'dev-').replace('; Secure;',';')
        res.setHeader(key,value)
      })
      res.writeHead(result.status)
      res.end(Buffer.from(await result.arrayBuffer()))
    } catch {
      res.writeHead(500).end('Local preview failed')
    }
  })
  server.on('close',()=>DB.close())
  return server
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  mkdirSync('data',{recursive:true})
  preview('data/workshop.sqlite').listen(8787,'127.0.0.1',()=>{
    console.log('Open http://127.0.0.1:8787/register in a browser. Use fictional shop data.')
  })
}
