import test from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID, generateKeyPairSync, sign} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {routeLab} from '../worker/lab.mjs'
import {allowedLabRelease} from '../worker/lab-release.mjs'
import {LAB_RELEASE} from '../worker/nucleosome-auth.mjs'
import {testRegistry} from './monitor-registry-fixture.mjs'

const now=Math.floor(Date.now()/1000)
const repository='sparkmbxtr/transformation-lab'
const ref='refs/heads/main'
const claims={iss:'https://token.actions.githubusercontent.com',aud:'spark-lab-release-'+LAB_RELEASE,
 repository,repository_id:'1508411169',repository_owner_id:'324419950',repository_visibility:'private',
 ref,ref_type:'branch',workflow_ref:repository+'/.github/workflows/release.yml@'+ref,
 runner_environment:'github-hosted',event_name:'push',iat:now,exp:now+300,nbf:now}
test('Only the intended private lab workflow can publish the pinned package',()=>{
 assert.ok(allowedLabRelease(claims))
 assert.ok(allowedLabRelease({...claims,event_name:'workflow_dispatch'}))
 for(const [field,value] of Object.entries({repository:'another',repository_id:'0',repository_owner_id:'0',repository_visibility:'public',
 ref:'refs/heads/other',ref_type:'tag',iss:'wrong',aud:'other',workflow_ref:'wrong',job_workflow_ref:'wrong',
 event_name:'pull_request',runner_environment:'self-hosted',exp:now-5,iat:now+120,nbf:now+120}))
   assert.equal(allowedLabRelease({...claims,[field]:value}),false,field)
})
test('Signed publish, size and digest pin, no cross-host or browser access, retry and private storage',async t=>{
 const store=new Map()
 let writes=0
 const storage={hasLab:async id=>store.has(id), installLab:async(id,data)=>{store.set(id,data);writes++}}
 const env={MONITOR_LOGINS:testRegistry(),CONTEXT_LOG:{getByName:()=>storage},DASHBOARD_SESSION_SECRET:randomUUID()}
 const url='https://spark.bioengineering.workers.dev/lab/releases'
 const {publicKey,privateKey}=generateKeyPairSync('rsa',{modulusLength:2048})
 const kid=randomUUID()
 const enc=o=>Buffer.from(JSON.stringify(o)).toString('base64url')
 const part=enc({alg:'RS256',kid})+'.'+enc(claims)
 const token=part+'.'+sign('sha256',Buffer.from(part),privateKey).toString('base64url')
 t.mock.method(globalThis,'fetch',async target=>{
   assert.equal(target,'https://token.actions.githubusercontent.com/.well-known/jwks')
   return Response.json({keys:[{...publicKey.export({format:'jwk'}),kid,use:'sig'}]})
 })
 const req=(body='fake',extra={},host=url)=>routeLab(new Request(host,{method:'POST',headers:{authorization:'Bearer '+token,
  'content-length':String(body.length),'content-type':'application/octet-stream',...extra},body}),env)
 assert.equal(await req('fake',{},url.replace('spark.','bitz.')),null)
 assert.equal((await routeLab(new Request(url),env)).status,405)
 assert.equal((await req('a',{authorization:''})).status,401)
 assert.equal((await req('a',{origin:new URL(url).origin})).status,403)
 assert.equal((await req('a',{cookie:'x=y'})).status,403)
 assert.equal((await req('a',{'content-length':'900001'})).status,413)
 assert.equal((await req('abc',{'content-length':'1'})).status,413)
 assert.equal((await req('a',{'content-length':'2'})).status,400)
 assert.equal((await req()).status,409)
 assert.equal(writes,0)
 if(process.env.LAB_TEST_PACKAGE){
   const data=readFileSync(process.env.LAB_TEST_PACKAGE)
   for(let i=0;i<2;i++){
     const reply=await req(data)
     assert.equal(reply.status,200)
     assert.deepEqual(await reply.json(),{installed:LAB_RELEASE})
   }
   assert.deepEqual(Buffer.from(store.get(LAB_RELEASE)),data)
   assert.equal(writes,1)
   assert.equal((await routeLab(new Request(new URL('/lab/model.glb',url)),env)).status,401)
 }
})
