import {basis} from './matrix.ts'
import {invalidate,type Session,type Round,type Team,type Entry} from './model.ts'

const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b)

// Do not send private working drafts or the host's current speaker selection.
export function sharedSession(session:Session):Session{
  const copy=structuredClone(session)
  for(const team of copy.teams)for(const r of team.rounds){
    r.speaker=''
    r.draft=''
    delete r.drafts
    delete r.original
    delete r.tag
  }
  copy.group=0
  delete copy.lastGroups
  return copy
}
function mergeList<T extends {id:string}>(before:T[],local:T[],remote:T[],merge:(b:T,l:T,r:T)=>T){
  const b=new Map(before.map(x=>[x.id,x]))
  const l=new Map(local.map(x=>[x.id,x]))
  const result:T[]=[]
  for(const item of remote){
    const base=b.get(item.id),edit=l.get(item.id)
    if(!base)result.push(item)
    else if(edit)result.push(merge(base,edit,item))
  }
  const received=new Set(remote.map(x=>x.id))
  for(const item of local)if(!b.has(item.id)&&!received.has(item.id))result.push(item)
  return result
}
type Conflict=(label:string,draft:unknown)=>void
const conflict=(b:unknown,l:unknown,r:unknown)=>!same(b,l)&&!same(b,r)&&!same(l,r)
function mergeEntry(b:Entry,l:Entry,r:Entry){
  const votes=[...new Set([...r.votes.filter(v=>!b.votes.includes(v)||l.votes.includes(v)),...l.votes.filter(v=>!b.votes.includes(v))])]
  const out={...r,votes}
  for(const key of ['text','original','history','flag','tag','commitment'] as const)
    if(!same(b[key],l[key])&&!conflict(b[key],l[key],r[key]))Object.assign(out,{[key]:l[key]})
  return out
}
function mergeRound(b:Round,l:Round,r:Round,keep:Conflict){
  const out={...r}
  for(const key of ['q','remaining','end'] as const)if(b[key]!==l[key])out[key]=l[key]
  for(const key of ['plan','positions','circle','followUp','summary'] as const){
    if(conflict(b[key],l[key],r[key]))keep(key==='summary'?'小结':'现场流程',l[key])
    else if(!same(b[key],l[key]))Object.assign(out,{[key]:l[key]})
  }
  if(!same(b.matrices,l.matrices)){
    const local=[...(l.matrices||[])]
    for(const m of b.matrices||[]){
      const incoming=r.matrices?.find(x=>x.id===m.id)
      const draft=local.find(x=>x.id===m.id)
      if(!conflict(m,draft,incoming))continue
      if(!draft&&incoming){keep('删除矩阵',m.title);local.push(incoming)}
      else if(!incoming&&draft)keep('已删除矩阵的改动',draft)
    }
    out.matrices=mergeList(b.matrices||[],local,r.matrices||[],(base,edit,received)=>{
      if(same(base,edit))return received
      if(same(base,received)||same(edit,received))return edit
      if(edit.version!==base.version&&received.version!==base.version||[edit,received].some(m=>basis(m)!==basis(base))){
        keep('矩阵修改',edit)
        return received
      }
      const updated=edit.version!==base.version?edit:received
      const ballots=mergeList(base.ballots,edit.ballots,received.ballots,(x,y,z)=>same(x,y)?z:y)
      return {...updated,ballots,stale:updated.stale||Boolean(updated.choice&&!same(updated.ballots,ballots))}
    })
  }
  const localEntries=[...l.entries]
  for(const e of b.entries){
    const incoming=r.entries.find(x=>x.id===e.id),draft=l.entries.find(x=>x.id===e.id)
    if(!draft&&incoming&&!same(e,incoming)){localEntries.push(incoming);keep('删除已有更新的发言',e.id)}
    if(incoming&&draft&&conflict(e.tag,draft.tag,incoming.tag))keep('分类',draft.tag)
  }
  out.entries=mergeList(b.entries,localEntries,r.entries,mergeEntry).sort((x,y)=>y.time-x.time)
  if(out.circle?.phase!=='write')for(const e of out.entries)delete e.sealed
  out.members=mergeList(b.members,l.members,r.members,(x,y,z)=>same(x,y)?z:y)
  const needed=new Set(out.entries.flatMap(e=>[e.author,...e.votes]))
  for(const m of r.members)if(needed.has(m.id)&&!out.members.some(x=>x.id===m.id))out.members.push(m)
  return out
}
function mergeTeam(before:Team,local:Team,remote:Team){
  const team=structuredClone(remote)
  team.journal=mergeList(before.journal||[],local.journal||[],remote.journal||[],(x,y,z)=>z).sort((a,b)=>b.at-a.at)
  if(!team.journal.length)delete team.journal
  const keep:Conflict=(label,draft)=>{
    const event=local.journal?.find(x=>!before.journal?.some(y=>x.id===y.id)&&!remote.journal?.some(y=>x.id===y.id))
    if(!event)return
    const id='conflict-'+event.id+'-'+label
    if(!team.journal?.some(x=>x.id===id))(team.journal??=[]).unshift({...event,id,action:'并发修改待核 · '+label,detail:JSON.stringify(draft)??'未执行删除'})
  }
  const names={step:'轮次',boards:'画布',vision:'愿景',metrics:'指标',supports:'保障',methods:'结论模板',subject:'议题',report:'报告'}
  for(const key of ['step','boards','vision','metrics','supports','methods','subject','report'] as const){
    if(conflict(before[key],local[key],remote[key]))keep(names[key],local[key])
    else if(!same(local[key],before[key]))Object.assign(team,{[key]:structuredClone(local[key])})
  }
  local.rounds.forEach((l,i)=>{
    const b=before.rounds[i],r=remote.rounds[i]
    if(!r){
      team.rounds[i]=structuredClone(l)
      // A participant may join while the host is moving into a new round.
      for(const m of team.rounds[i-1]?.members||[]){
        if(!l.members.some(x=>x.id===m.id))team.rounds[i].members.push(m)
      }
    }else if(b&&!same(l,b)){
      const merged=team.rounds[i]=mergeRound(b,l,r,keep)
      if(!same(merged.matrices,r.matrices)||!same(merged.matrices,l.matrices)||!same(merged.entries,r.entries)||!same(merged.entries,l.entries))invalidate(team,merged)
    }
  })
  if(!same(before.report,local.report)&&!same(remote.rounds.map(x=>x.entries),before.rounds.map(x=>x.entries)))invalidate(team)
  return team
}

// Reapply unsent host changes over the latest server revision. The server only
// accepts a host write when its revision matches, so simultaneous guest posts survive.
export function reconcile(base:Session|null,current:Session,received:Session){
  const local=sharedSession(current)
  const out=structuredClone(received)
  out.group=current.group
  out.lastGroups=current.lastGroups
  out.teams.forEach((remote,g)=>{
    const l=local.teams[g],b=base?.teams[g]
    const team=out.teams[g]=b&&!same(l,b)?mergeTeam(b,l,remote):remote
    team.rounds.forEach((r,i)=>{
      const privateRound=current.teams[g].rounds[i]
      r.speaker=r.members.find(m=>m.id===privateRound?.speaker)?.id||''
      r.drafts=privateRound?.drafts
      r.draft=privateRound?.draft||''
      r.original=privateRound?.original
      r.tag=privateRound?.tag
    })
  })
  return out
}
