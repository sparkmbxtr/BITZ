import {testRegistry} from './monitor-registry-fixture.mjs'
import {routeLab} from '../worker/lab.mjs'
import {routeMonitorAuth,monitorIdentity,manageLogins} from '../worker/nucleosome-auth.mjs'
import {randomUUID,createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import test from 'node:test'
const origin='https://spark.bioengineering.workers.dev'
test('Lab guest isolation, owner, installation and revocation',async()=>{
 const password=randomUUID(),guest=randomUUID(),data=new Map(),storage={readExtraMonitorAccess:async()=>null,hasLab:async id=>data.has(id),readLab:async id=>data.get(id),installLab:async(id,bytes)=>data.set(id,bytes)}
 const env={MONITOR_LOGINS:testRegistry(),CONTEXT_LOG:{getByName:()=>storage},LAB_PASSWORD:guest,DASHBOARD_SESSION_SECRET:randomUUID(),NUCLEOSOME_PASSWORD_HASH:createHash('sha256').update(password).digest('hex')}
 const req=(path,cookie='',body,from=origin)=>new Request(origin+path,{method:body?'POST':'GET',headers:{cookie,origin:from,...(body instanceof FormData?{'Content-Length':'300000'}:{}),...(typeof body==='string'?{'Content-Type':'application/json'}:{})},body})
 const login=async pw=>routeMonitorAuth(req('/api/nucleosome-auth','',new URLSearchParams({password:pw})),env)
 const session=r=>r.headers.get('set-cookie').split(';')[0]
 const lab=(path='',...args)=>routeLab(req('/lab'+path,...args),env)
 const list=async cookie=>(await (await manageLogins(req('/api/nucleosome-logins',cookie),env)).json()).rows
 const revoke=async(cookie,target)=>manageLogins(req('/api/nucleosome-logins',cookie,JSON.stringify({password,target})),env)
 assert.equal(await routeLab(new Request('https://bitz.bioengineering.workers.dev/lab'),env),null)
 assert.equal((await lab('/model.glb')).status,401)
 assert.match(await (await lab()).text(),/view=lab/)
 assert.equal((await login(randomUUID())).headers.get('set-cookie'),null)
 const owner=session(await login(password))
 assert.equal((await lab('',owner)).headers.get('location'),'/lab/owner')
 const packet=new FormData()
 packet.set('package',new Blob(['invalid']),'package.lab')
 assert.equal((await lab('/install',owner,packet)).status,400)
 const file=process.env.LAB_TEST_PACKAGE
 if(file){
  packet.set('package',new Blob([readFileSync(file)]),'package.lab')
  assert.equal((await lab('/install',owner,packet,'https://wrong.test')).status,403)
  assert.equal((await lab('/install',owner,packet)).status,303)
  assert.equal((await login(password)).headers.get('location'),'/lab')
  assert.equal(Buffer.from(await (await lab('/model.glb',owner)).arrayBuffer()).toString('ascii',0,4),'glTF')
 }
 if(!file)storage.hasLab=async()=>true
 const gate=async label=>{
  const page=await (await lab()).text()
  assert(page.includes('placeholder="Access Status: '+label+'"'))
  assert.equal(page.split('Access Status:').length,2)
  assert.doesNotMatch(page,/Reset [0-9]|Guest access|UTC|lab\/status|Interactive architectural model/)
 }
 await gate('Restricted')
 const a=await login(guest),c=session(a),second=session(await login(guest))
 assert.equal(a.headers.get('location'),'/lab')
 assert.match(a.headers.get('set-cookie'),/HttpOnly; Secure;.*Max-Age=28800/)
 assert.equal(await monitorIdentity(req('/',c),env),null)
 if(file){const page=await lab('',c);assert.match(page.headers.get('cache-control'),/no-store/);assert.match(await page.text(),/Interactive architectural model/)}
 for(const path of ['/owner','/model.glb','/model.json','/src/app.js'])assert.equal((await lab(path,c)).status,403)
 assert.equal((await lab('/install',c,packet)).status,403)
 assert.equal((await revoke(c,'others')).status,401)
 const id=(await (await lab('/session',c)).json()).id
 assert.equal((await list(owner)).filter(r=>r.kind==='lab').length,2)
 assert.equal((await revoke(owner,id)).status,200)
 assert.equal((await lab('/session',c)).status,401)
 assert.equal((await lab('/session',second)).status,200)
 assert.equal((await revoke(owner,'lab-guests')).status,200)
 assert.equal((await lab('/session',second)).status,401)
 assert.equal((await lab('/session',owner)).status,200)
 const old=session(await login(guest)),form=epoch=>new URLSearchParams({epoch})
 assert.equal((await lab('/stop',old,form(0))).status,403)
 assert.equal((await lab('/stop',owner,form(0),'https://wrong.test')).status,403)
 assert.equal((await lab('/stop',owner,form(0))).status,303)
 await gate('PAGE REMOVED')
 assert.equal((await lab('/session',old)).status,401)
 assert.equal((await lab('/session',owner)).status,403)
 assert.equal((await lab('/model.glb',owner)).status,403)
 assert.equal((await login(guest)).headers.get('set-cookie'),null)
 assert.match(await (await lab('',owner)).text(),/Reopen for me only/)
 assert((await monitorIdentity(req('/',owner),env)).owner)
 assert.equal((await lab('/private',owner,form(0))).status,409)
 assert.equal((await lab('/private',owner,form(1))).status,303)
 await gate('PAGE REMOVED')
 assert.equal((await lab('/open',owner,form(1))).status,409)
 env.LAB_PASSWORD=guest.toUpperCase()
 assert.equal((await lab('/open',owner,form(1))).status,409)
 env.LAB_PASSWORD=randomUUID()
 assert.equal((await login(env.LAB_PASSWORD)).headers.get('set-cookie'),null)
 assert.equal((await lab('/open',owner,form(1))).status,303)
 await gate('Restricted')
 assert.equal((await lab('/session',old)).status,401)
 assert.equal((await login(guest)).headers.get('set-cookie'),null)
 assert.equal((await lab('/session',session(await login(env.LAB_PASSWORD)))).status,200)
 for(let i=0;i<8;i++)await login(randomUUID())
 assert.equal((await login(guest)).status,429)
 assert.equal((await lab('/logout',owner,new URLSearchParams())).status,303)
 assert.equal((await lab('/session',owner)).status,401)
})
