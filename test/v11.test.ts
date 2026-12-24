import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,statSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createMeeting} from '../lan.mjs'
import {makeServer} from '../server.mjs'
import {privateFile} from '../credentials.mjs'
import {makeSession} from '../src/model.ts'
import {applyMatrix,stats,stamp} from '../src/matrix.ts'
import {logEvent} from '../src/journal.ts'
import {reconcile} from '../src/sync.ts'
import {anonymous} from '../src/io.ts'
const design={title:'选择试点',mode:'score',rows:['甲方案','乙方案'],cols:['价值','可行性'],weights:[3,1],notes:[['减少等待',''],['','']],scale:5,include:true}
function setup(){
 const s=makeSession('v1.1 验收'),hub=createMeeting()
 hub.open(s,true)
 const {id,codes}=hub.info()
 const users=['讨论者甲','记录者乙','催化者丙'].map((name,i)=>hub.joinGroup({code:codes[0],name,role:['行动学习讨论组员','记录员','催化师'][i]},'192.168.0.8'))
 const send=(i,data)=>hub.action({...data,step:0,token:users[i].token})
 const get=()=>hub.sync({id}).session.teams[0]
 const phase=p=>send(0,{kind:'manage',op:'phase',data:{phase:p,reveal:true}})
 return {send,get,users,phase,hub}
}
test('proxy text, adoption history, per-member votes, changes, and append-only reviews retain both identities',()=>{
 const {send,get,users,phase}=setup()
 const [a,b,c]=users
 const post=send(1,{kind:'send',forMember:a.me,history:[{kind:'raw',text:'未采用的原话'},{kind:'polish',text:'采用意见'}],nonce:'one',text:'采用意见'})
 const id=post.entries[0].id
 const vote=(i,support)=>send(i,{kind:'vote',entry:id,forMember:a.me,support})
 vote(1,true);vote(2,true);vote(1,false)
 const e=get().rounds[0].entries[0]
 assert.equal(e.author,a.me);assert.equal(e.recordedBy,b.me);assert.equal(e.recorderName,'记录者乙')
 assert.equal(e.history[1].kind,'polish')
 assert.deepEqual(e.votes,[c.me])
 assert.equal(get().journal.find(x=>x.action==='撤票').actor,b.me)
 assert.equal(get().journal.find(x=>x.action.includes('润色')).owner,a.me)
 phase('commit')
 const pledge=send(1,{kind:'send',text:'确认执行',nonce:'two',phase:'commit',pledge:{due:'2027-02-02',proof:'回执'}}).entries[0]
 for(const i of [0,2])send(i,{kind:'manage',op:'review',data:{id:pledge.id,review:'复盘'+i}})
 assert.deepEqual(get().rounds[0].entries.filter(x=>x.replyTo===pledge.id).map(x=>x.author),[c.me,a.me])
 assert.doesNotMatch(JSON.stringify(anonymous(get().rounds)),/讨论者甲|记录者乙|催化者丙|未采用的原话/)
})
test('write privacy and withdrawal, turn hand-off, question link and factual replies',()=>{
 const {send,get,users,phase,hub}=setup()
 phase('write')
 const post=send(0,{kind:'send',phase:'write',text:'未揭示测试',nonce:'private'})
 const id=post.entries[0].id
 assert.doesNotMatch(JSON.stringify(hub.state(users[1].token)),/未揭示测试/)
 assert.throws(()=>send(1,{kind:'activity',phase:'write',data:{op:'withdraw',id}}))
 send(0,{kind:'activity',phase:'write',data:{op:'withdraw',id}})
 assert.equal(get().rounds[0].entries.length,0)
 phase('share')
 for(const [i,user] of users.entries())send(i,{kind:'activity',phase:'share',data:{op:'pass',id:user.me}})
 assert.equal(get().rounds[0].circle.floor,undefined)
 assert.throws(()=>send(0,{kind:'send',text:'越过交棒',phase:'share',nonce:'bad'}))
 phase('ask')
 const q=send(0,{kind:'send',phase:'ask',text:'有几份记录？',nonce:'q'}).entries[0]
 send(1,{kind:'activity',phase:'ask',data:{op:'clarify',id:q.id,text:'找到两份'}})
 assert.equal(get().rounds[0].entries[0].replyTo,q.id)
 assert.equal(get().rounds[0].entries[0].author,users[1].me)
})
test('matrix scoring keeps each ballot, ignores blank cells, handles ties and stale decisions, reports anonymously',()=>{
 const {send,get,users,hub}=setup()
 const matrix=(i,data)=>send(i,{kind:'matrix',forMember:users[2].me,data})
 matrix(0,{op:'design',design})
 const current=()=>get().rounds[0].matrices[0]
 const id=current().id
 const rate=(i,values)=>matrix(i,{op:'score',id,version:1,values})
 rate(0,[[4,2],[3,0]]);rate(1,[[2,4],[3,0]])
 assert.equal(stats(current()).rows[0].score,3)
 assert.equal(stats(current()).rows[1].score,null)
 rate(0,[[4,2],[3,3]])
 assert.match(stats(current()).headline,/并列/)
 rate(0,[[5,2],[3,3]])
 assert.equal(stats(current()).rows[0].score,3.38)
 assert.deepEqual(new Set(current().ballots.map(b=>b.id)),new Set(users.slice(0,2).map(u=>u.me)))
 assert.throws(()=>rate(1,[[6,2],[3,3]]))
 assert.throws(()=>matrix(0,{op:'design',id,version:1,design:{...design,cols:['成本','价值']}}))
 matrix(1,{op:'decide',id,version:1,choice:'甲',reason:'考虑交期',stamp:stamp(current())})
 assert.throws(()=>rate(0,[[5,5],[1,1]]),/更新/)
 send(0,{kind:'submit'})
 const after=matrix(2,{op:'score',id,version:2,values:[[5,5],[1,1]]})
 assert.equal(after.submitted.status,'提交后有修改')
 assert.ok(current().stale)
 const payload=hub.assist({token:users[0].token,task:'report'})
 assert.ok(payload.rounds[0].matrices[0].needsReview)
 assert.doesNotMatch(JSON.stringify(payload),/讨论者甲|记录者乙|催化者丙/)
})
test('host and phone simultaneous scoring and conflicting canvas edits retain drafts and journal',()=>{
 const base=makeSession('冲突测试'),team=base.teams[0],r=team.rounds[0]
 const [a,b]=['本机','手机'].map((name,color)=>({name,id:String(color),color,role:'记录员'}));r.members=[a,b]
 applyMatrix(r,{op:'design',design},a)
 const local=structuredClone(base),remote=structuredClone(base)
 for(const [s,p] of [[local,a],[remote,b]]){
   const t=s.teams[0]
   applyMatrix(t.rounds[0],{op:'score',id:r.matrices[0].id,version:1,values:[[3,2],[2,1]]},p)
   t.vision=p.name+'愿景'
   logEvent(t,p,'编辑研讨画布')
 }
 const result=reconcile(base,local,remote).teams[0]
 assert.equal(result.rounds[0].matrices[0].ballots.length,2)
 assert.equal(result.vision,'手机愿景')
 assert.ok(result.journal.some(x=>x.action.includes('待核')&&x.detail.includes('本机愿景')))
})
test('key persists across server restarts, stays out of meeting files, survives format, and clears explicitly',async()=>{
 const directory=mkdtempSync(join(tmpdir(),'gongyan-key-test-'))
 const secret='temporary-test-placeholder'
 function server(){
   const handler=makeServer('',fetch,{directory,credentials:privateFile(join(directory,'keys'))}).listeners('request')[0]
   return async(url,body)=>{
     let out
     const host='127.0.0.1:4317'
     await handler({socket:{localPort:4317},method:body?'POST':'GET',url,headers:{host,origin:'http://'+host,'content-type':'application/json'},setEncoding(){},async *[Symbol.asyncIterator](){yield JSON.stringify(body)}},
      {setHeader(){},writeHead(s){assert.equal(s,200)},end(d){assert.ok(!d.includes(secret));out=JSON.parse(d)}})
     return out
   }
 }
 await server()('/api/key',{key:secret})
 assert.equal(statSync(join(directory,'keys','deepseek.key')).mode&0o777,0o600)
 const next=server()
 assert.equal((await next('/api/key/status')).source,'saved')
 const {id,rev}=await next('/api/project/load',{})
 await next('/api/project/reset',{id,rev,confirm:'格式化'})
 assert.ok(!readFileSync(join(directory,'project.json'),'utf8').includes(secret))
 assert.equal((await server()('/api/status')).connected,true)
 await next('/api/key',{key:''})
 assert.equal((await server()('/api/status')).connected,false)
})

test('AI report uses high effort and published matrix references only, no key or internal reasoning in output',{skip:process.env.GONGYAN_LAN_TEST!=='1'},async()=>{
 const {interfaces}=await import('../lan.mjs')
 const {once}=await import('node:events')
 const ip=interfaces()[0].ip
 const app=makeServer('temporary-key-only',async(_,opts)=>{
   const body=JSON.parse(opts.body)
   assert.equal(body.reasoning_effort,'high')
   assert.equal(body.thinking.type,'enabled')
   const input=JSON.parse(body.messages[1].content)
   assert.doesNotMatch(body.messages[1].content,/记录者乙|未揭示测试/)
   const ref=input.rounds[0].matrices[0].ref
   const parsed={view:'候选方向',actions:[],questions:[],points:['错误索引 [R5-FFFFFF]'],basis:[['试点','参考 ['+ref+']','条件待核','回访']]}
   return Response.json({choices:[{message:{reasoning_content:'private-ignored',content:JSON.stringify(parsed)}}]})
 })
 app.listen(0,'127.0.0.1');await once(app,'listening')
 const port=app.address().port,host='http://127.0.0.1:'+port,guest='http://'+ip+':'+port
 const post=async(url,path,body)=>{
   const res=await fetch(url+'/api/'+path,{method:'POST',body:JSON.stringify(body),headers:{origin:url,'Content-Type':'application/json'}})
   assert.ok(res.ok)
   return res.json()
 }
 try{
   const session=makeSession('模拟报告')
   const r=session.teams[0].rounds[0]
   applyMatrix(r,{op:'design',design})
   const {live}=await post(host,'lan/open',{ip,session,ai:true})
   const {token}=await post(guest,'join',{code:live.codes[0],name:'记录者乙'})
   const result=await post(guest,'writing',{task:'report',token})
   assert.match(result.basis[0][1],/M1-/)
   assert.match(result.points[0],/索引待核/)
   assert.doesNotMatch(JSON.stringify(result),/private-ignored|temporary-key-only/)
 }finally{app.closeAllConnections();app.close()}
})
