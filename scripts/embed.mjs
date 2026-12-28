import fs from 'node:fs'
fs.mkdirSync("dist/server",{recursive:true})
const read=p=>fs.readFileSync(p,'utf8')
const source=read('worker/google.js')+'\n'+read('worker/admin.js')+'\n'+read('worker/index.js')
fs.writeFileSync('dist/server/index.js',source.replace('/*WORKSHOP*/""',()=>JSON.stringify(read('workshop.html'))).replace('/*ADMIN*/""',()=>JSON.stringify(read('admin.html'))))
