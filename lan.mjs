import {logChanges,logEvent} from './src/journal.ts'
import {applyActivity} from './src/activity.ts'
import {applyMatrix} from './src/matrix.ts'
import {capture,submissionState} from './src/submission.ts'
import {manage,visibleTeam} from './staff.mjs'
import {anonymous} from './src/io.ts'
import {isQuestion,questionHint,phaseData,canVote,blocked} from './src/learning.ts'
import {record,versions,authorOf} from './src/records.ts'
import {networkInterfaces} from 'node:os'
import {randomBytes, randomUUID} from 'node:crypto'
import {mkdirSync, readFileSync, renameSync, writeFileSync, existsSync, unlinkSync} from 'node:fs'
import {dirname, join} from 'node:path'
import {isIPv4} from 'node:net'
import {classify, topicOf, invalidate} from './src/model.ts'

export class Problem extends Error{
  constructor(status,message){super(message);this.status=status}
}
const requireValue=(ok,message='参数无效',status=400)=>{if(!ok)throw new Problem(status,message)}
export function privateIP(ip){
  return isIPv4(ip)&&/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip)
}
export function interfaces(){
  return Object.entries(networkInterfaces()).flatMap(([name,addrs])=>
    (addrs||[]).filter(a=>!a.internal&&privateIP(a.address)).map(a=>({name,ip:a.address}))
  ).sort((a,b)=>Number(!/^en\d+$/.test(a.name))-Number(!/^en\d+$/.test(b.name)))
}
const passcode=()=>randomBytes(5).toString('hex').toUpperCase()
const isText=(x,max)=>typeof x==='string' && !!x.trim() && x.length<=max
export const validSession=s=>s&&isText(s.id,100)&&isText(s.name,120)&&Number.isInteger(s.group)&&s.group>=0&&s.group<8&&
  Array.isArray(s.teams)&&s.teams.length===8&&s.teams.every(t=>
    t&&Number.isInteger(t.step)&&t.step>=0&&Array.isArray(t.rounds)&&t.step<t.rounds.length&&t.rounds.length<=5&&
    Array.isArray(t.boards)&&t.boards.length===3&&t.rounds.every(r=>r&&Array.isArray(r.members)&&Array.isArray(r.entries)&&
      r.members.every(m=>m&&isText(m.name,32)&&isText(m.id,100))&&
      r.entries.every(e=>e&&Array.isArray(e.votes)&&isText(e.id,100)&&typeof e.text==='string'&&r.members.some(m=>m.id===e.author))))

// The service only keeps one explicitly shared meeting. Access codes and device
// tickets live in memory and are renewed on every new invitation cycle.
export function createMeeting({directory,now=Date.now,onPublish}={}){
  const path=directory&&join(directory,'last-session.json')
  let active=null
  const visitors=new Map(), attempts=new Map()
  const persist=(session)=>{
    if(!path)return
    try{
      mkdirSync(dirname(path),{recursive:true,mode:0o700})
      writeFileSync(path+'.tmp',JSON.stringify(session),{mode:0o600})
      renameSync(path+'.tmp',path)
    }catch{throw new Problem(507,'无法保存会议，请检查主机存储空间和目录权限')}
  }
  function readLast(){
    if(!path||!existsSync(path))return null
    try{
      const last=JSON.parse(readFileSync(path,'utf8'))
      return validSession(last)?last:null
    }catch{return null}
  }
  function publish(session,submitted=false){
    requireValue(validSession(session),'会议数据不完整，未应用更新')
    if(active.session){
      if(!submitted)session.receipts=active.session.receipts
      session.teams.forEach((team,g)=>{
        const prior=active.session.teams[g]
        team.revision=prior.revision||0
        const material=t=>JSON.stringify([t.subject,t.boards,t.metrics,t.supports,t.vision,t.methods,t.report,t.rounds.map(r=>[r.entries,r.summary,r.members,r.positions,r.matrices,r.circle?.turns])])
        if(material(team)!==material(prior))team.revision++
      })
    }

    requireValue(JSON.stringify(session).length<12000000,'会议容量已满，请另开会议',413)
    persist(session)
    onPublish?.(session,active.session)
    active.session=session
    active.version++
  }
  function open(session,ai){
    requireValue(!active,'已有会议共享中，请先结束原会议',409)
    requireValue(validSession(session),'请选择有效会议')
    active={id:randomUUID(),version:0,codes:session.teams.map(passcode),ai:!!ai}
    try{publish(session)}catch(e){active=null;throw e}
  }
  function check(id){
    requireValue(active&&active.id===id,'共享已结束或已更换会议',410)
  }
  function info(){
    if(!active)return null
    return {id:active.id,version:active.version,sessionId:active.session.id,name:active.session.name,
      codes:active.codes,ai:active.ai,online:active.codes.map((_,g)=>
        [...visitors.values()].filter(v=>v.group===g&&now()-v.seen<12000).length)}
  }
  function sync(input){
    check(input.id)
    let accepted=false,updated=false
    if(input.session&&input.version===active.version){
      requireValue(input.session.id===active.session.id,'会议不匹配')
      const offered=JSON.stringify(input.session)
      publish(input.session)
      accepted=true;updated=offered!==JSON.stringify(input.session)
    }
    return {accepted,live:info(),session:input.version!==active.version&&(!accepted||updated)?active.session:undefined}
  }
  function finish(id){
    check(id)
    const session=active.session
    visitors.clear()
    attempts.clear()
    active=null
    return session
  }
  function rate(key,limit,ms){
    const a=attempts.get(key)
    if(!a||a.until<=now()){
      if(attempts.size>=4096)for(const [k,v] of attempts)if(v.until<=now())attempts.delete(k)
      attempts.set(key,{count:1,until:now()+ms})
    }else requireValue(++a.count<=limit,'操作过于频繁，请稍后重试',429)
  }
  function access(token){
    const v=visitors.get(token)
    requireValue(active&&v,'入会凭证已失效，请重新加入',401)
    v.seen=now()
    const t=active.session.teams[v.group]
    return {v,t,r:t.rounds[t.step]}
  }
  function state(token,version){
    const {v,t,r}=access(token)
    const base={version:active.version,serverTime:now(),ai:active.ai}
    if(version===active.version)return base
    // Only the originating device receives its own adopted history.
    const receipt=active.session.receipts?.[v.group]
    return {...base,submitted:receipt?{by:receipt.by,when:receipt.when,status:submissionState(t,receipt)}:null,role:v.role,desk:visibleTeam(t,v),sessionId:active.session.id,group:v.group,step:t.step,name:active.session.name,me:v.member,
      members:r.members.map(({id,name,role,color})=>({id,name,role,color})),
      circle:r.circle?{phase:r.circle.phase,floor:r.circle.floor,focus:r.circle.focus}:undefined,
      sealedCount:r.entries.filter(e=>e.sealed).length,
      entries:r.entries.filter(e=>!e.sealed||e.author===v.member&&v.sent.has(e.id)).map(e=>{
        const {id,author,time,text,tag,votes,flag}=e
        const p=authorOf(r,e)
        return {id,author,time,text,tag,flag,recordedBy:e.recordedBy,recorderName:e.recorderName,phase:e.phase,clarification:e.clarification,sealed:e.sealed,replyTo:e.replyTo,commitment:e.commitment,authorName:p.name,authorRole:p.role,
          sources:[...new Set(versions(e).map(x=>x.kind))],
          ...(author===v.member&&v.sent.has(id)?{history:versions(e)}:{}),
          count:votes.length,voted:votes.includes(v.member)}
      }),
      q:r.q,followUp:r.followUp,remaining:r.remaining,end:r.end,summary:r.summary?.confirmed?r.summary.view:null,
      report:t.report?.confirmed?t.report.view:null}
  }
  function joinGroup(input,ip){
    requireValue(active,'主持人尚未开启共享，请稍后再试',409)
    const code=String(input.code).trim().toUpperCase()
    const role=input.role||'行动学习讨论组员'
    requireValue(['记录员','催化师','行动学习讨论组员'].includes(role),'请选择参会角色')
    const group=active.codes.indexOf(code)
    if(group<0){rate('join:'+ip,12,60000);throw new Problem(403,'入会码不正确或已过期')}
    requireValue(isText(input.name,16)&&!/[\x00-\x1f]/.test(input.name),'请输入 1 至 16 个字符的姓名')
    const name=input.name.trim()
    requireValue(name!=='主持人','请填写个人姓名')
    const team=active.session.teams[group]
    const r=team.rounds[team.step]
    let member=r.members.find(m=>m.name===name)
    if(member){
      requireValue(!member.id.startsWith('local-host'),'此姓名为主持人保留，请更换显示名称',409)
      requireValue(![...visitors.values()].some(v=>v.group===group&&v.member===member.id),
        '这个姓名已有设备加入，请用原设备重连或在姓名后加部门',409)
      if(member.role!==role){
        const copy=structuredClone(active.session)
        const edited=copy.teams[group].rounds[team.step].members.find(m=>m.id===member.id)
        edited.role=role;publish(copy)
      }
    }else{
      requireValue(r.members.length<100,'本组人数已满',409)
      member={name,id:randomUUID(),role,color:r.members.length%7}
      const copy=structuredClone(active.session)
      const joined=copy.teams[group].rounds[team.step]
      joined.members.push(member)
      if(joined.circle?.phase==='share'&&!joined.circle.floor)joined.circle.floor=member.id
      publish(copy)
    }
    const entered=structuredClone(active.session)
    logEvent(entered.teams[group],{id:member.id,name},'加入研讨',undefined,undefined,role,now())
    publish(entered)
    const token=randomBytes(32).toString('base64url')
    visitors.set(token,{member:member.id,role,group,sent:new Set(),seen:now()})
    return {token,...state(token)}
  }
  function action(input){
    const {v,t,r}=access(input.token)
    requireValue(t.step===input.step,'主持人已切换轮次，请核对后再发送',409)
    requireValue(r.members.some(m=>m.id===v.member)||input.kind==='manage','你不在本轮名单内，请联系主持人',403)
    rate('act:'+v.member,30,10000)
    const session=structuredClone(active.session),team=session.teams[v.group],round=team.rounds[t.step]
    const actor=r.members.find(m=>m.id===v.member)
    requireValue(actor,'本轮尚未登记你的身份，请先加入本轮',403)
    requireValue(!input.seenName||input.seenName===actor.name,'登记姓名已变化，请先核对身份',409)
    if(input.kind==='manage'&&input.control!==undefined&&['plan','phase','focus','floor','question'].includes(input.op)){
      requireValue(input.control===JSON.stringify([r.plan,r.circle,r.followUp]),'其他人刚调整了流程，请核对后重试',409)
    }
    const commit=()=>{logChanges(t,team,actor,now());publish(session)}
    if(input.kind==='submit'){
      requireValue(input.revision===undefined||input.revision===(t.revision||0),'提交前内容已变化，请重新核对',409)
      requireValue(!team.rounds.some(rr=>rr.entries.some(e=>e.sealed)),'请先统一揭示静写卡')
      const person=r.members.find(m=>m.id===v.member)
      requireValue(person,'请先加入本轮')
      logEvent(team,actor,'提交本组成果',undefined,undefined,undefined,now())
      session.receipts={...session.receipts,[v.group]:capture(team,person.name,now())}
      publish(session,true)
      return state(input.token)
    }
    if(input.kind==='manage'){
      if(['board','digest','method'].includes(input.op)||input.revision!==undefined&&['subject','tag','position','review'].includes(input.op))requireValue((input.revision||0)===(t.revision||0),'研讨内容已更新，请先关闭后重新核对',409)
      manage(team,v,input,now)
      commit();return state(input.token)
    }
    if(input.kind==='matrix'||input.kind==='activity'){
      const author=input.kind==='matrix'?v.member:input.forMember||v.member
      const who=round.members.find(m=>m.id===author)
      requireValue(who&&input.data&&typeof input.data.op==='string','请核对成员与操作')
      if(input.kind==='activity'&&input.data.op==='group')requireValue(!input.data.previous||r.entries.find(e=>e.id===input.data.id)?.tag===input.data.previous,'分类已更新，请核对后重试',409)
      let added
      try{
        if(input.kind==='matrix')applyMatrix(round,input.data,who)
        else{
          if(input.data.op==='withdraw')requireValue(author===v.member&&v.sent.has(input.data.id),'只能撤回本设备本人提交的卡片')
          added=applyActivity(team,input.phase,input.data,who,v.member,now())
        }
      }catch(e){throw new Problem(400,e instanceof TypeError?'请核对提交内容':e.message)}
      invalidate(team,round)
      commit()
      if(added)v.sent.add(added.id)
      return state(input.token)
    }
    if(input.kind==='send'){
      const author=input.forMember||v.member
      requireValue(r.members.some(m=>m.id===author),'发言人不在本轮名单内')
      requireValue(isText(input.text,2000)&&isText(input.nonce,80),'发言请控制在 1 至 2000 字')
      if(r.entries.some(e=>e.author===author&&e.nonce===input.nonce))return state(input.token)
      requireValue((input.phase||undefined)===r.circle?.phase,'讨论环节已切换，请核对后发送',409)
      if(r.circle?.phase==='ask'){
        requireValue(isQuestion(input.text),questionHint)
        if(input.replyTo)requireValue(r.entries.some(e=>e.id===input.replyTo&&!e.sealed),'所选观点已变化')
      }
      requireValue(!blocked(r,author),'请等待催化师邀请分享',409)
      let commitment
      if(r.circle?.phase==='commit'){
        const p=input.pledge
        requireValue(p&&isText(p.proof,150)&&isText(p.due,10)&&/^\d{4}-\d{2}-\d{2}$/.test(p.due),'请填写复盘日期和验收依据')
        commitment={due:p.due,proof:p.proof.trim()}
      }
      const text=input.text.trim()
      const history=input.history||[]
      requireValue(Array.isArray(history)&&history.length<=60&&history.every(h=>h&&['raw','polish','local','ocr','guide','edit'].includes(h.kind)&&isText(h.text,2000)),'版本过多或过长，请分条发言')
      const person=r.members.find(m=>m.id===author)
      requireValue(!input.displayName||person.name===input.displayName,'姓名已变更，请核对后重新发送',409)
      const details=record({text,history:history.map(h=>({kind:h.kind,text:h.text.trim()}))},person)
      round.entries.unshift({id:randomUUID(),time:now(),...details,...(author!==v.member?{recordedBy:v.member}:{}),...phaseData(r,commitment),...(r.circle?.phase==='ask'&&input.replyTo?{replyTo:input.replyTo}:{}),nonce:input.nonce,
        tag:classify(topicOf(v.group),text),votes:[],flag:false})
    }else if(input.kind==='vote'){
      const e=round.entries.find(x=>x.id===input.entry)
      requireValue(canVote(r)&&!e?.sealed,'请在归类投票环节操作',409)
      requireValue(e&&typeof input.support==='boolean','没有找到这条发言',404)
      if(e.votes.includes(v.member)===input.support)return state(input.token)
      if(input.support){
        requireValue(round.entries.filter(x=>x.votes.includes(v.member)).length<2,'每轮最多两票，可先撤回一票',409)
        e.votes.push(v.member)
      }else e.votes=e.votes.filter(x=>x!==v.member)
    }else throw new Problem(400,'不支持的操作')
    invalidate(team,round)
    commit()
    if(input.kind==='send')v.sent.add(round.entries[0].id)
    return state(input.token)
  }
  function trace(v,r,action,forMember){
    const actor=r.members.find(m=>m.id===v.member)
    const subject=forMember&&r.members.find(m=>m.id===forMember)
    const session=structuredClone(active.session)
    logEvent(session.teams[v.group],actor,action,subject||undefined,undefined,undefined,now())
    publish(session)
  }
  function assist(input){
    const {v,r,t}=access(input.token)
    requireValue(input.step===undefined||input.step===t.step,'当前轮次已切换',409)
    requireValue(active.ai&&r.members.some(m=>m.id===v.member),'主持人未开放成员 AI',403)
    const facilitation=['summary','report','board','followup','method'].includes(input.task)
    requireValue(facilitation||['polish','guide','compose'].includes(input.task)&&typeof input.text==='string'&&input.text.length<=2000,'无效的写作请求')
    rate('ai:'+v.member,6,60000)
    rate('total-ai',60,60000)
    const topic=topicOf(v.group)
    trace(v,r,'请求 AI · '+({polish:'润色',compose:'整理表达',guide:'引导',board:'提取画布',summary:'小结',report:'报告',followup:'追问',method:'模板'})[input.task],input.forMember)
    if(facilitation){
      const all=['report','board','method'].includes(input.task)
      return {subject:t.subject,methods:t.methods,topic:topic.name,stage:topic.stages[t.step],round:t.step+1,activity:r.circle?.phase,prompt:topic.questions[t.step],
        method:input.method,focus:r.entries.find(e=>!e.sealed&&e.id===r.circle?.focus)?.text,
        rounds:anonymous(all?t.rounds:[r],all,all?0:t.step),format:topic.report,headings:topic.form,
        boards:all?t.boards:undefined,vision:t.vision,metrics:t.metrics,supports:t.supports}
    }
    return {subject:t.subject,topic:topic.name,stage:topic.stages[t.step],round:t.step+1,activity:r.circle?.phase,prompt:topic.questions[t.step],text:input.text,
      answers:input.task==='compose'?JSON.stringify(input.answers||[]).slice(0,1600):undefined}
  }
  function allowRecognition(input){
    const {v,r,t}=access(input.token)
    requireValue(input.step===t.step&&r.members.some(m=>m.id===v.member),'请在当前轮次重新识别',409)
    rate('ocr:'+v.member,6,60000)
    rate('total-ocr',45,60000)
    trace(v,r,'请求图片识别',input.forMember)
  }
  return {readLast,open,info,sync,finish,joinGroup,state,action,assist,allowRecognition,
    clear(){
      if(active)finish(active.id)
      if(path)for(const file of [path,path+'.tmp'])if(existsSync(file))unlinkSync(file)
    },
    leave(token){
      if(active&&visitors.has(token)){
        const {v,r}=access(token), actor=r.members.find(m=>m.id===v.member)
        if(actor){const s=structuredClone(active.session);logEvent(s.teams[v.group],actor,'离开研讨',undefined,undefined,undefined,now());publish(s)}
      }
      visitors.delete(token)
    },
    settings(id,ai){check(id);active.ai=!!ai;active.version++},
    release(id,group,member){
      check(id)
      for(const [token,v] of visitors)if(v.group===group&&v.member===member)visitors.delete(token)
    }}
}
