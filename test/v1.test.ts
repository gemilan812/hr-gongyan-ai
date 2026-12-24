import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {createProject} from '../project.mjs'
import {createMeeting} from '../lan.mjs'
import {makeSession,navigate} from '../src/model.ts'
import {adopt,record,versions,revise,labels,putDraft,getDraft,authorOf} from '../src/records.ts'
import {nextPhase,nextInPlan,turnOrder} from '../src/learning.ts'
import {sharedSession,reconcile} from '../src/sync.ts'
import {anonymous} from '../src/io.ts'
import {systemPrompt} from '../prompts.mjs'
import {validate} from '../server.mjs'
import {recognize} from '../ocr.mjs'
test('version chain, author snapshot, private per-round drafts and no originals in AI payload',()=>{
  const s=makeSession('测试'),t=s.teams[6],r=t.rounds[0]
  const a={id:'a',name:'发言甲',color:0,role:'组员'},b={...a,id:'b',name:'发言乙'}
  r.members=[a,b]
  const one=adopt({text:'最初一句'},'polish','自己改过','云端润色稿')
  const two=adopt(one,'guide','已采用')
  putDraft(r,'a',two);putDraft(r,'b',{text:'第二人单独记录'})
  assert.equal(getDraft(r,'a').text,'已采用')
  assert.doesNotMatch(JSON.stringify(sharedSession(s)),/最初一句|第二人单独记录/)
  const e={id:'ff0123',...record(two,a),time:0,tag:'主题',votes:[],flag:false}
  r.entries.push(e);revise(e,'最终文案')
  a.name='改名'
  assert.equal(authorOf(r,e).name,'发言甲')
  assert.deepEqual(versions(e).map(v=>v.text),['最初一句','云端润色稿','自己改过','已采用','最终文案'])
  assert.match(labels(e),/AI 润色/)
  assert.doesNotMatch(JSON.stringify(anonymous([r])),/最初一句|改名|发言甲|云端润色稿/)
  navigate(t,1)
  assert.equal(getDraft(t.rounds[1],'a').text,'')
  assert.equal(getDraft(r,'b').text,'第二人单独记录')
})
test('every activity is optional, arbitrary order, single activity and leader-last turns',()=>{
  const s=makeSession('测试'),r=s.teams[0].rounds[0]
  r.members=['组长','组员','记录员'].map((role,i)=>({role,id:''+i,name:'代号'+i,color:i}))
  assert.equal(nextInPlan(r),undefined)
  assert.equal(turnOrder(r).at(-1)?.role,'组长')
  r.plan=['review','write','vote']
  nextPhase(r,nextInPlan(r));assert.equal(r.circle.phase,'review')
  nextPhase(r,nextInPlan(r));assert.equal(r.circle.phase,'write')
  nextPhase(r,nextInPlan(r));assert.equal(r.circle.phase,'vote')
  nextPhase(r,nextInPlan(r));assert.equal(r.circle,undefined)
  r.plan=['share'];nextPhase(r,'share');assert.equal(r.circle.floor,'1');assert.equal(nextInPlan(r),undefined)
})
test('sealed cards, turn control, questions, voting, commitments and private versions on LAN',()=>{
  const hub=createMeeting()
  hub.open(makeSession('测试'),false)
  const {id,codes}=hub.info()
  const [a,b]=['测试甲','测试乙'].map(name=>hub.joinGroup({code:codes[0],name},'192.168.1.2'))
  const phase=p=>{
    const {live,session}=hub.sync({id});const copy=structuredClone(session)
    nextPhase(copy.teams[0].rounds[0],p)
    hub.sync({id,session:copy,version:live.version})
  }
  let n=0
  const send=(p,text,user=a,extra={})=>hub.action({token:user.token,step:0,kind:'send',text,phase:p,nonce:String(++n),...extra})
  phase('write')
  const own=send('write','正式卡片',a,{author:b.me,authorName:'冒名',history:[{kind:'raw',text:'私有内容'},{kind:'polish',text:'正式卡片'}]})
  assert.equal(own.entries[0].authorName,'测试甲')
  assert.equal(own.entries[0].history[0].text,'私有内容')
  assert.equal(hub.state(b.token).entries.length,0)
  assert.equal(hub.state(b.token).sealedCount,1)
  phase('share')
  assert.doesNotMatch(JSON.stringify(hub.state(b.token)),/私有内容/)
  assert.equal(hub.state(b.token).entries[0].text,'正式卡片')
  assert.throws(()=>send('share','轮到别人',b),/等待/)
  phase('ask')
  assert.throws(()=>send('ask','我不同意。'),/开放问题/)
  send('ask','能用什么资料核实？')
  const vote=()=>hub.action({token:b.token,step:0,kind:'vote',entry:own.entries[0].id,support:true})
  assert.throws(vote,/投票环节/)
  phase('vote');vote()
  phase('commit');assert.throws(()=>send('commit','承诺'),/复盘日期/)
  const pledged=send('commit','核实两份资料',b,{pledge:{due:'2027-01-03',proof:'会议记录'}})
  assert.equal(pledged.entries[0].commitment.due,'2027-01-03')
  phase('review');send('review','两份资料中一份需确认')
  phase(undefined);send(undefined,'自由讨论')
})
test('saved data survives server restart including guest posts after host tab closes, reset invalidates stale writes',()=>{
  const directory=mkdtempSync(join(tmpdir(),'hr-save-'))
  const p=createProject(directory)
  const input=structuredClone(p.read())
  input.store.host='测试主持'
  const s=input.store.sessions[0]
  putDraft(s.teams[0].rounds[0],'x',{text:'单机草稿'})
  p.save(input,null)
  const hub=createMeeting({directory,onPublish:p.shared})
  hub.open(sharedSession(s),false)
  const a=hub.joinGroup({code:hub.info().codes[0],name:'临时甲'},'192.168.1.2')
  hub.action({token:a.token,step:0,kind:'send',text:'成员观点',nonce:'abc'})
  const reopened=createProject(directory)
  const latest=reopened.read(),round=latest.store.sessions[0].teams[0].rounds[0]
  assert.equal(round.entries[0].text,'成员观点')
  assert.equal(round.drafts.x.text,'单机草稿')
  assert.throws(()=>reopened.reset({...latest,confirm:'no'}))
  reopened.reset({...latest,confirm:'格式化'});hub.clear()
  assert.throws(()=>hub.state(a.token))
  assert.throws(()=>reopened.save(latest,null))
  assert.equal(hub.readLast(),null)
  assert.doesNotMatch(JSON.stringify(createProject(directory).read()),/单机草稿|临时甲|测试主持|成员观点/)
})
test('topic-specific prompt contracts and local image parsing',async()=>{
  assert.match(systemPrompt('report',{topic:'优质服务',round:5}),/客户旅程/)
  assert.match(systemPrompt('polish',{activity:'ask',topic:'安全管理',round:2}),/只提问不评价/)
  assert.equal(validate('board',{boards:[[],[],[]],metrics:[['少列']]}),false)
  assert.equal(validate('followup',{question:'如何验证？',hint:'查台账'}),true)
  await assert.rejects(()=>recognize('bm90LWltYWdl'))
})
test('real macOS Vision reads a Chinese project screenshot',{skip:process.env.GONGYAN_LAN_TEST!=='1'||process.platform!=='darwin'},async()=>{
  const res=await recognize(readFileSync('docs/chat.png').toString('base64'))
  assert.match(res.text,/研讨画布/)
})
import {inviteNumber,parseInvite} from '../src/invitations.ts'
import {submissionState} from '../src/submission.ts'
test('eight independent devices submit and revise their own group with identical tools for every role',()=>{
  const hub=createMeeting(),s=makeSession('测试八组')
  hub.open(s,true)
  const {codes,id}=hub.info()
  const clients=codes.map((code,i)=>{
    const full=inviteNumber('http://192.168.0.20:4319/',code)
    assert.equal(parseInvite(full).code,code)
    assert.equal(parseInvite('#join='+full).url,'http://192.168.0.20:4319/')
    const p=hub.joinGroup({code,name:'代号'+i,role:['记录员','催化师','行动学习讨论组员'][i%3]},'192.168.0.'+(i+5))
    const run=data=>hub.action({step:0,token:p.token,...data})
    run({kind:'manage',op:'phase',data:{phase:'ask'}})
    run({kind:'send',text:'如何核实第'+i+'项事实？',nonce:'only',phase:'ask'})
    run({kind:'manage',op:'phase',data:{}})
    run({kind:'manage',op:'digest',revision:hub.state(p.token).desk.revision,data:{final:true,digest:{view:'第'+i+'项',confirmed:true,points:[],questions:[],actions:[]}}})
    assert.equal(hub.assist({task:'report',token:p.token}).rounds[0].opinions.length,1)
    const res=run({kind:'submit'})
    assert.equal(res.submitted.status,'已提交')
    return {p,run}
  })
  const all=hub.sync({id}).session
  assert.equal(Object.keys(all.receipts).length,8)
  clients.forEach(({p,run},g)=>{
    const own=hub.state(p.token)
    assert.equal(own.entries.length,1)
    assert.equal(own.entries[0].text,'如何核实第'+g+'项事实？')
    assert.equal(own.desk.report.view,'第'+g+'项')
    assert.equal(all.receipts[g].snapshot.report.view,own.desk.report.view)
    assert.equal('receipts' in own,false)
  })
  const extra=clients[4].run({kind:'send',text:'新增意见',nonce:'again'})
  assert.equal(extra.submitted.status,'提交后有修改')
  assert.equal(all.receipts[4].snapshot.rounds[0].entries.length,1)
  clients[4].run({kind:'submit'})
  assert.equal(hub.sync({id}).session.receipts[4].snapshot.rounds[0].entries.length,2)
})
