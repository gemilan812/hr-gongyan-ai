import {uid,type Person,type Team,type Entry,type Round} from './model.ts'
import {phases,marker} from './learning.ts'
import {authorOf,labels,record} from './records.ts'
export type Event={id:string,step:number,actor:string,name:string,owner?:string,forName?:string,action:string,at:number,ref?:string,detail?:string}
type Identity=Pick<Person,'id'|'name'>
export function logEvent(team:Team,actor:Identity,action:string,subject?:Identity,ref?:string,detail?:string,at=Date.now()){
  const list=team.journal??=[]
  if(action==='编辑研讨画布'&&list[0]?.actor===actor.id&&list[0]?.action===action&&list[0].step===team.step&&at-list[0].at<10000)return
  list.unshift({id:uid(),step:team.step,actor:actor.id,name:actor.name,action,at,owner:subject?.id,forName:subject?.name,ref,detail})
}
const changed=(a:unknown,b:unknown)=>JSON.stringify(a)!==JSON.stringify(b)
export function logChanges(before:Team,t:Team,actor:Identity,at=Date.now()){
  const r=t.rounds[t.step],old=before.rounds[t.step]
  const log=(s:string,person?:Identity,ref?:string,detail?:string)=>logEvent(t,actor,s,person,ref,detail,at)
  if(before.step!==t.step){log('切换至第 '+(t.step+1)+' 轮');return}
  if(t.subject!==before.subject)log('设置本组议题')
  if(changed([t.boards,t.metrics,t.supports,t.vision],[before.boards,before.metrics,before.supports,before.vision]))log('编辑研讨画布')
  if(changed(t.methods,before.methods))log('保存结论模板')
  if(changed(t.report,before.report)&&!t.report?.stale)log(t.report?.confirmed?'确认最终观点':'保存汇报草稿')
  if(changed(r.summary,old.summary)&&!r.summary?.stale)log(r.summary?.confirmed?'确认本轮小结':'保存小结草稿')
  if(changed(r.members,old.members)){
    for(const p of r.members)if(changed(p,old.members.find(x=>x.id===p.id)))log('登记或更新成员',undefined,p.id,p.name)
    for(const p of old.members)if(!r.members.some(x=>x.id===p.id))log('移除成员',undefined,p.id,p.name)
  }
  if(changed(r.plan,old.plan))log('调整行动学习流程')
  if(r.circle?.phase!==old.circle?.phase)log(r.circle?'进入'+phases[r.circle.phase][0]:'恢复自由讨论')
  if(old.entries.some(e=>e.sealed)&&r.circle?.phase!=='write')log('统一揭示静写卡')
  if(old.circle?.phase==='share'&&r.circle?.phase==='share'&&old.circle.floor!==r.circle.floor){
    const id=old.circle.floor,turn=id&&r.circle.turns?.[id]
    log(turn==='pass'?'分享完毕并交棒':turn==='skip'?'跳过分享':'调整分享顺序',undefined,id,r.circle.floor?'下一位 · '+r.members.find(x=>x.id===r.circle?.floor)?.name:'分享结束')
  }
  if(r.circle?.focus!==old.circle?.focus)log('调整讨论焦点',undefined,r.circle?.focus)
  if(changed(old.positions,r.positions))log('调整四象限位置')
  if(r.end!==old.end||r.remaining!==old.remaining)log('调整计时')
  if(changed(r.followUp,old.followUp)||r.q!==old.q)log('更新追问')
  const person=(id:string)=>r.members.find(p=>p.id===id)
  for(const e of r.entries){
    const prior=old.entries.find(x=>x.id===e.id)
    if(!prior){
      if(actor.id!==e.author){e.recordedBy=actor.id;e.recorderName=actor.name}
      log((e.sealed?'提交静写卡':e.clarification?'事实澄清':marker(e)||'发言')+' · '+labels(e),authorOf(r,e),e.id)
      continue
    }
    for(const id of e.votes)if(!prior.votes.includes(id))log('投票',person(id),e.id)
    for(const id of prior.votes)if(!e.votes.includes(id))log('撤票',person(id),e.id)
    if(prior.text!==e.text)log('修订发言',authorOf(r,e),e.id)
    if(prior.tag!==e.tag)log('调整分类',undefined,e.id,e.tag)
    if(prior.flag!==e.flag)log(e.flag?'标为待核':'解除待核',undefined,e.id)
  }
  for(const e of old.entries)if(!r.entries.some(x=>x.id===e.id))log(e.sealed?'撤回静写卡':'删除发言',authorOf(old,e),e.id)
  for(const m of r.matrices||[]){
    const prior=old.matrices?.find(x=>x.id===m.id)
    if(!prior){log('创建矩阵',undefined,m.id,m.title);continue}
    if(!changed(prior,m))continue
    if(m.version!==prior.version)log(m.choice&&m.choice!==prior.choice||m.reason!==prior.reason?'记录矩阵取舍':'编辑矩阵',undefined,m.id,m.title)
    for(const b of m.ballots)if(changed(b,prior.ballots.find(x=>x.id===b.id)))log('提交评分',b,m.id,m.title+' · '+b.values.map(row=>row.map(x=>x||'–').join('/')).join('，'))
    for(const b of prior.ballots)if(!m.ballots.some(x=>x.id===b.id))log('移除评分',b,m.id,m.title)
  }
  for(const m of old.matrices||[])if(!r.matrices?.some(x=>x.id===m.id))log('删除矩阵',undefined,m.id,m.title)
}
export function addReview(r:Round,e:Entry,value:string,person:Person){
  const review:Entry={id:uid(),time:Date.now(),phase:'review',...record({text:value},person),tag:'承诺复盘',votes:[],flag:false,replyTo:e.id}
  r.entries.unshift(review)
  return review
}
