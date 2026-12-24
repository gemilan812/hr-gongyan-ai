import {addReview} from './src/journal.ts'
import {randomUUID} from 'node:crypto'
import {navigate,minutes,timeLeft,topicOf,invalidate} from './src/model.ts'
import {phases,nextPhase} from './src/learning.ts'
import {versions} from './src/records.ts'
import {methods} from './src/methods.ts'
import {Problem} from './lan.mjs'

const ensure=(v,message='操作无效')=>{if(!v)throw new Problem(400,message)}
const validText=(s,n=5000)=>typeof s==='string'&&s.length<=n
const strings=arr=>Array.isArray(arr)&&arr.length<=120&&arr.every(x=>validText(x))
const table=(rows,n=4)=>Array.isArray(rows)&&rows.length<=150&&rows.every(r=>strings(r)&&r.length===n)
export function visibleTeam(t,v){
  const copy=structuredClone(t)
  for(const r of copy.rounds){
    delete r.drafts;delete r.original;delete r.tag;r.draft='';r.speaker=''
    r.entries=r.entries.filter(e=>!e.sealed).map(e=>{
      delete e.nonce
      e.sources=[...new Set(versions(e).map(x=>x.kind))]
      if(e.author!==v.member||!v.sent.has(e.id)){delete e.original;delete e.history}
      e.votes=e.votes.map((id,i)=>id===v.member?id:'vote-'+i)
      return e
    })
  }
  return copy
}
export function manage(team,v,input,now){
  const r=team.rounds[team.step],a=input.data||{}
  const present=id=>r.members.some(m=>m.id===id)
  const find=id=>r.entries.find(e=>e.id===id&&!e.sealed)
  switch(input.op){
    case 'round':{
      ensure(Number.isInteger(a.step)&&a.step>=0&&a.step<5)
      ensure(!r.entries.some(e=>e.sealed),'请先统一揭示静写卡')
      navigate(team,a.step)
      const target=team.rounds[a.step]
      for(const m of r.members)if(!target.members.some(p=>p.id===m.id||p.name===m.name))target.members.push({...m})
      return
    }
    case 'subject':
      ensure(validText(a.subject,100));team.subject=a.subject.trim();invalidate(team);return
    case 'clock':
      if(a.reset){r.end=0;r.remaining=minutes[team.step]*60}
      else if(r.end){r.remaining=timeLeft(r);r.end=0}
      else r.end=now()+(r.remaining||minutes[team.step]*60)*1000
      return
    case 'phase':
      ensure(a.phase===undefined||Object.hasOwn(phases,a.phase))
      if(r.entries.some(e=>e.sealed)&&a.phase!=='write'){
        ensure(a.reveal,'请确认揭示本轮静写卡')
        invalidate(team,r)
      }
      if(a.clear)delete r.plan
      nextPhase(r,a.phase);return
    case 'plan':
      ensure(Array.isArray(a.plan)&&a.plan.length<=6&&a.plan.every(k=>Object.hasOwn(phases,k)))
      r.plan=[...new Set(a.plan)];return
    case 'floor':
      ensure(r.circle?.phase==='share'&&present(a.id))
      r.circle.floor=a.id;if(r.circle.turns)delete r.circle.turns[a.id];return
    case 'focus':
      ensure(r.circle&&(!a.id||find(a.id)))
      r.circle.focus=a.id;return
    case 'question':
      ensure(r.circle?.phase==='ask'&&validText(a.q,500)&&a.q.trim()&&validText(a.hint,500))
      r.followUp=[a.q,a.hint];return
    case 'flag':
      ensure(find(a.id));find(a.id).flag=!find(a.id).flag;invalidate(team,r);return
    case 'tag':
      ensure(find(a.id)&&[...topicOf(v.group).tags,'其他观点'].includes(a.tag))
      find(a.id).tag=a.tag;invalidate(team,r);return
    case 'position':
      ensure(find(a.id)&&Number.isInteger(a.pos)&&a.pos>=0&&a.pos<=4)
      r.positions={...r.positions,[a.id]:a.pos};invalidate(team,r);return
    case 'add':
      ensure(validText(a.name,16)&&a.name.trim()&&r.members.length<100&&!r.members.some(m=>m.name===a.name.trim()),'请填写不重复的姓名')
      r.members.push({name:a.name.trim(),role:'行动学习讨论组员',color:r.members.length%7,id:randomUUID()})
      if(r.circle?.phase==='share'&&!r.circle.floor)r.circle.floor=r.members.at(-1).id
      return
    case 'method':{
      ensure(Object.hasOwn(methods,a.key)&&strings(a.values)&&a.values.length===methods[a.key].fields.length)
      team.methods={...team.methods,[a.key]:a.values};invalidate(team);return
    }
    case 'board':
      ensure(Array.isArray(a.boards)&&a.boards.length===3&&a.boards.every(rows=>table(rows))&&table(a.metrics||[],6)&&strings(a.supports||[])&&validText(a.vision||''))
      team.boards=a.boards;team.metrics=a.metrics;team.supports=a.supports;team.vision=a.vision
      invalidate(team);return
    case 'review':{
      const e=team.rounds.flatMap(rr=>rr.entries).find(e=>e.id===a.id)
      ensure(e?.commitment&&validText(a.review)&&a.review.trim())
      addReview(r,e,a.review.trim(),r.members.find(m=>m.id===v.member));invalidate(team,r);return
    }
    case 'digest':{
      const d=a.digest
      ensure(d&&validText(d.view,20000)&&d.view.trim()&&strings(d.points)&&strings(d.questions)&&table(d.actions)&&(!d.diagram||table(d.diagram))&&(!d.basis||table(d.basis)))
      const digest={basis:d.basis,view:d.view,points:d.points,questions:d.questions,actions:d.actions,diagram:d.diagram,
        source:v.role+'整理',confirmed:!!d.confirmed,stale:false}
      if(a.final)team.report=digest
      else{r.summary=digest;invalidate(team)}
      return
    }
    default:throw new Problem(400,'不支持的操作')
  }
}
