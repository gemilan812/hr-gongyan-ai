import test from 'node:test'
import assert from 'node:assert/strict'
import {classify,makeSession,initial,upgradeWorkspace,minutes,topicOf,topics,localSummary,invalidate,navigate,localPolish,tally} from '../src/model.ts'
import {anonymous} from '../src/io.ts'
import {validate,makeServer} from '../server.mjs'

function populatedTeam(){
  const t=makeSession('测试').teams[0]
  const r=t.rounds[0]
  for(const [i,text] of ['建议复核工商业用气。','建议调研园区。','建议跟踪毛利。'].entries()){
    const id='id-'+i
    r.members.push({id,name:'成员'+i,role:'组员',color:i})
    r.entries.push({id:'entry-'+i,author:id,text,time:1,tag:topics[0].tags[i],votes:[],flag:false})
  }
  r.speaker=r.members[0].id
  return t
}

test('empty first launch preserves the round menu and full clock',()=>{
  const store=initial()
  assert.equal(store.host,'')
  assert.deepEqual(topicOf(0).stages,['开场破题','愿景目标','必赢之仗','年度行动','成果共创'])
  assert.deepEqual(minutes,[10,35,30,20,25])
  for(const team of store.sessions[0].teams){
    minutes.forEach((m,i)=>{
      navigate(team,i)
      const r=team.rounds[i]
      assert.deepEqual([r.speaker,r.entries,r.members,r.remaining],['',[],[],m*60])
    })
  }
})

test('old demo migration removes only prefilled identities and sample messages once',()=>{
  const store=initial()
  const old=store.sessions[0]
  old.demo=true
  store.host=''
  const r=old.teams[0].rounds[0]
  r.remaining=382
  r.members.push({id:'seed',name:'旧版示例'+1,role:'组长',color:0})
  r.speaker='seed'
  r.entries.push({id:'seed-entry',author:'seed',text:'建议优先稳住现有工商业大客户。定期走访重点企业，提前了解扩产和复产计划，把潜在的用气需求转化为实际增量。',time:0,tag:'存量挖潜',flag:false,votes:[]})
  navigate(old.teams[0],1)
  const next=old.teams[0].rounds[1]
  next.members.push({id:'real',name:'自建成员',role:'组员',color:1})
  next.entries.push({id:'note',author:'real',text:'保留发言',time:2,tag:'其他',flag:false,votes:['seed']})
  const own=makeSession('自建会议')
  own.teams[0]=populatedTeam()
  store.sessions.push(structuredClone(own))
  upgradeWorkspace(store)
  assert.equal(store.host,'')
  assert.deepEqual([r.members,r.entries,r.remaining,r.speaker],[[],[],600,''])
  assert.equal(next.members.length,1)
  assert.equal(next.speaker,'real')
  assert.deepEqual(next.entries[0].votes,[])
  assert.equal(next.entries[0].text,'保留发言')
  assert.deepEqual(store.sessions[1],own)
  const migrated=structuredClone(store)
  assert.deepEqual(upgradeWorkspace(store),migrated)
})

test('5 topics cover 8 independent groups and a 120 minute agenda',()=>{
  const session=makeSession('新会议')
  assert.equal(topics.length,5)
  assert.equal(minutes.reduce((x,y)=>x+y,0),120)
  assert.equal(session.teams.length,8)
  session.teams.forEach((t,i)=>{
    assert.equal(t.rounds[0].members.length,0)
    assert.equal(topicOf(i).questions.length,5)
    assert.deepEqual(topicOf(i).form.map(h=>h.length),[5,5,5])
  })
  session.teams[0].boards[0].push(['a','b','c','d'])
  assert.equal(session.teams[1].boards[0].length,0)
})
test('a new round copies members, not their previous votes or edits',()=>{
  const team=populatedTeam()
  navigate(team,1)
  assert.equal(team.rounds[1].entries.length,0)
  assert.equal(team.rounds[1].remaining,35*60)
  team.rounds[1].members[0].name='已调整'
  navigate(team,0)
  assert.notEqual(team.rounds[0].members[0].name,'已调整')
  assert.equal(team.rounds[0].entries.length,3)
})
test('drafts preserve views and mark disputed statements and changed sources',()=>{
  const team=populatedTeam()
  const r=team.rounds[0]
  assert.equal(tally(r.entries).length,3)
  const d=localSummary(r.entries)
  assert.match(d.view,/工商业.*园区.*毛利/)
  r.entries[0].flag=true
  r.summary=localSummary(r.entries)
  assert.equal(r.summary.questions[0],r.entries[0].text)
  assert.ok(!r.summary.view.includes('工商业'))
  r.summary.confirmed=true
  team.report={...d,confirmed:true}
  invalidate(team,r)
  assert.ok(r.summary.stale&&team.report.stale)
  assert.ok(!team.report.confirmed&&!r.summary.confirmed)
  assert.equal(classify(topics[0],'老客户复产有望带来存量增长'),'存量挖潜')
  assert.equal(localPolish('嗯，我觉得要核实 1200 万方'),'我的看法是，要核实 1200 万方。')
})
test('member metadata stays local',()=>{
  const team=populatedTeam()
  const payload=JSON.stringify(anonymous(team.rounds))
  for(const person of team.rounds[0].members){
    assert.equal(payload.includes(person.id),false)
    assert.equal(payload.includes(person.name),false)
  }
})
test('AI output contract rejects incomplete responses',()=>{
  assert.equal(validate('summary',{view:'only'}),false)
  assert.equal(validate('polish',{text:' '}),false)
  assert.equal(validate('compose',{text:'意见'}),true)
  assert.equal(validate('guide',{items:Array(3).fill({question:'问题',options:['甲','乙','丙']})}),true)
  assert.equal(validate('board',{boards:[[],[],[['缺少字段']]]}),false)
  assert.equal(validate('report',{view:'结论',points:['主张'],questions:[],actions:[]}),true)
})
test('model adapter with a mock transport uses the requested model and hides the key',async()=>{
  const mock=async(url,options)=>{
    assert.equal(url,'https://api.deepseek.com/chat/completions')
    assert.equal(options.headers.Authorization,'Bearer placeholder')
    const body=JSON.parse(options.body)
    assert.equal(body.model,'deepseek-flash')
    assert.equal(body.response_format.type,'json_object')
    return Response.json({choices:[{message:{content:'{"text":"已润色"}'}}]})
  }
  const server=makeServer('',mock)
  const handler=server.listeners('request')[0]
  const host='127.0.0.1:4317'
  const call=async(url,body,origin='http://'+host)=>{
    let status,out
    const req={socket:{localPort:4317},method:body?'POST':'GET',headers:{host,origin,'content-type':'application/json'},url,setEncoding(){},async *[Symbol.asyncIterator](){yield JSON.stringify(body)}}
    await handler(req,{setHeader(){},writeHead(code){status=code},end(data){out=JSON.parse(data)}})
    return {status,out}
  }
  const task={task:'polish',data:{text:'发言'}}
  assert.equal((await call('/api/assist',task)).status,403)
  assert.equal((await call('/api/key',{key:'placeholder'})).status,200)
  assert.deepEqual((await call('/api/status')).out,{connected:true})
  assert.equal((await call('/api/assist',task)).status,403)
  assert.equal((await call('/api/key',{key:''})).out.connected,false)
})

import {service} from '../src/service.ts'
test('rehearsals require six distinct names supplied by the operator',()=>{
  const store=initial()
  assert.throws(()=>service(store,[]))
  assert.throws(()=>service(store,Array(6).fill('  ')))
  assert.throws(()=>service(store,Array(6).fill('重复')))
  assert.equal(store.sessions.length,1)
  const input=Array.from({length:6},(_,i)=>'测试代号'+i)
  const t=service(store,input).sessions[1].teams[6]
  assert.equal(t.rounds.length,5)
  for(const r of t.rounds)assert.deepEqual(r.members.map(m=>m.name),input)
  assert.equal(t.rounds.flatMap(r=>r.entries).length,30)
  assert.ok(t.report.confirmed)
})
