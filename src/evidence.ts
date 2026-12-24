import type {Digest,Round} from './model.ts'
import {matrixPoints,stats} from './matrix.ts'
import {refFor} from './io.ts'
export const evidenceLabels=['判断或候选方向','发言与评分依据','反例或待核点','验证办法与行动']
export function withEvidence(d:Digest,rounds:Round[],start=0){
  const matrices=matrixPoints(rounds)
  const all=rounds.flatMap((r,i)=>r.entries.filter(e=>!e.sealed).map(e=>({e,ref:refFor(start+i,e.id)})))
  const basis:string[][]=[]
  rounds.forEach((r,i)=>r.matrices?.filter(m=>m.include).forEach(m=>{
    const s=stats(m)
    const gaps=s.rows.flatMap(row=>row.cells.filter(c=>c.gap>=m.scale*.4).map(c=>row.label+' · '+c.col+' 分差 '+c.gap))
    basis.push([m.choice&&!m.stale?m.choice:'候选 · '+m.title,'[M'+(start+i+1)+'-'+m.id.slice(0,6).toUpperCase()+'] '+s.headline+'，'+m.ballots.length+' 人评分',
      m.stale?'评分变化，原决定待复核':gaps.join('、')||'请核对评分依据与覆盖人数',m.choice&&!m.stale?m.reason||'待核':'请先记录小组取舍'])
  }))
  for(const {e,ref} of all.sort((a,b)=>b.e.votes.length-a.e.votes.length)){
    if(basis.length>=5)break
    if(e.flag||e.phase==='ask'||/[？?]/.test(e.text))continue
    const question=all.find(x=>x.e.replyTo===e.id&&x.e.phase==='ask')
    basis.push([e.commitment?'行动承诺':e.tag+' · 讨论方向','['+ref+'] '+e.text+'（'+e.votes.length+' 票）',
      question?'['+question.ref+'] '+question.e.text:'待核对有无反例',e.commitment?e.commitment.due+' · '+e.commitment.proof:'待小组补充验证办法'])
  }
  if(!basis.length)for(const row of d.actions.slice(0,3))basis.push([row[0],row[1],'待核对责任与期限',row[3]])
  d.basis=basis
  if(matrices.length){
    d.points=[...matrices,...d.points]
    if(!all.length)d.view=matrices.join('\n')
  }
  return d
}
