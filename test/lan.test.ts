import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createMeeting,privateIP} from '../lan.mjs'
import {makeSession,navigate,localSummary} from '../src/model.ts'
import {sharedSession,reconcile} from '../src/sync.ts'
import {mkdtempSync, readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'

function setup(){
  const s=makeSession('验收会议')
  s.group=6
  s.teams[6].rounds[0].draft='主持稿'
  s.teams[6].rounds[0].original='未发原文'
  const base=sharedSession(s)
  const hub=createMeeting()
  hub.open(base,false)
  const info=hub.info()
  const enter=(name:string,g=6)=>hub.joinGroup({name,code:info.codes[g]},'192.168.1.3')
  const send=(token:string,text:string,nonce=text)=>hub.action({token,kind:'send',text,nonce,step:0})
  return {s,base,hub,info,enter,send}
}
test('detect only private IPv4 for the guest listener',()=>{
  for(const a of ['192.168.1.2','10.12.4.50','172.16.1.1','172.31.255.1'])assert.equal(privateIP(a),true)
  for(const a of ['127.0.0.1','0.0.0.0','172.32.1.1','192.168.50.999','example.org'])assert.equal(privateIP(a),false)
})
test('codes isolate groups, separate drafts and ballots from guest responses',()=>{
  const {base,hub,enter,send,info}=setup()
  assert.equal(new Set(info.codes).size,8)
  assert.doesNotMatch(JSON.stringify(base),/主持稿|未发原文/)
  const a=enter('测试甲'),b=enter('测试乙'),c=enter('测试丙',7)
  const first=send(a.token,'一次告知材料')
  const msg=first.entries[0]
  assert.equal(msg.author,a.me)
  assert.equal(send(a.token,'一次告知材料').entries.length,1)
  hub.action({kind:'vote',entry:msg.id,support:true,step:0,token:b.token})
  const state=hub.state(a.token)
  assert.equal(state.entries[0].count,1)
  assert.equal(state.entries[0].voted,false)
  assert.equal('votes' in state.entries[0],false)
  assert.equal(state.members.length,2)
  assert.deepEqual(hub.state(c.token).entries,[])
  assert.throws(()=>enter('测试甲'),/已有设备/)
  hub.release(info.id,6,a.me)
  assert.throws(()=>hub.state(a.token),/失效/)
  assert.equal(enter('测试甲').me,a.me)
  assert.throws(()=>hub.assist({token:b.token,task:'guide',text:''}),/未开放/)
  hub.settings(info.id,true)
  assert.equal(hub.assist({token:b.token,task:'guide',text:''}).topic,'优质服务')
  assert.equal(hub.assist({token:b.token,task:'report',text:''}).topic,'优质服务')
})
test('simultaneous guest arrival and host navigation keep posts, votes and private drafts',()=>{
  const {s,base,hub,info,enter,send}=setup()
  const a=enter('甲'),b=enter('乙')
  const x=send(a.token,'协作意见')
  send(b.token,'补充意见')
  hub.action({kind:'vote',entry:x.entries[0].id,support:true,step:0,token:b.token})
  navigate(s.teams[6],1)
  const conflict=hub.sync({id:info.id,version:info.version,session:sharedSession(s)})
  assert.equal(conflict.accepted,false)
  const merged=reconcile(base,s,conflict.session)
  assert.equal(merged.group,6)
  assert.equal(merged.teams[6].rounds[0].draft,'主持稿')
  assert.equal(merged.teams[6].rounds[0].entries.length,2)
  assert.equal(merged.teams[6].rounds[1].members.length,2)
  assert.equal(hub.sync({id:info.id,version:conflict.live.version,session:sharedSession(merged)}).accepted,true)
  assert.equal(hub.state(a.token).step,1)
  assert.throws(()=>send(a.token,'迟到意见'),/切换轮次/)
})
test('host and member votes survive a shared revision, two-vote limit, confirmed summaries only',()=>{
  const {hub,info,enter,send}=setup()
  const a=enter('甲'),b=enter('乙')
  const ids=['一','二','三'].map(x=>send(a.token,x).entries[0].id)
  const vote=(entry:string,support=true)=>hub.action({kind:'vote',entry,support,step:0,token:b.token})
  const start=hub.sync({id:info.id})
  const host=structuredClone(start.session)
  host.teams[6].rounds[0].entries.find(e=>e.id===ids[0]).votes.push(a.me)
  vote(ids[0]);vote(ids[1])
  assert.throws(()=>vote(ids[2]),/两票/)
  vote(ids[1],false);vote(ids[2])
  const conflict=hub.sync({id:info.id})
  const merged=reconcile(start.session,host,conflict.session)
  const r=merged.teams[6].rounds[0]
  assert.equal(r.entries.find(e=>e.id===ids[0]).votes.length,2)
  r.summary=localSummary(r.entries)
  r.entries[0].original='隐藏内容'
  hub.sync({id:info.id,version:conflict.live.version,session:merged})
  assert.equal(hub.state(b.token).summary,null)
  assert.doesNotMatch(JSON.stringify(hub.state(b.token)),/隐藏内容/)
  const next=structuredClone(merged)
  next.teams[6].rounds[0].summary.confirmed=true
  hub.sync({id:info.id,version:hub.info().version,session:next})
  assert.equal(hub.state(b.token).summary,r.summary.view)
  send(a.token,'变化')
  assert.equal(hub.state(b.token).summary,null)
})
test('persist host data but never restore old invitation codes or device access',()=>{
  const directory=mkdtempSync(join(tmpdir(),'gongyan-test-'))
  const hub=createMeeting({directory})
  hub.open(makeSession('测试'),false)
  const info=hub.info()
  const p=hub.joinGroup({name:'测试',code:info.codes[0]},'192.168.1.2')
  hub.action({kind:'send',token:p.token,text:'保留',step:0,nonce:'a'})
  hub.finish(info.id)
  assert.throws(()=>hub.state(p.token),/失效/)
  const data=readFileSync(join(directory,'last-session.json'),'utf8')
  assert.equal(data.includes(p.token),false)
  assert.equal(data.includes(info.codes[0]),false)
  const restart=createMeeting({directory})
  assert.equal(restart.info(),null)
  assert.equal(restart.readLast().teams[0].rounds[0].entries[0].text,'保留')
})
