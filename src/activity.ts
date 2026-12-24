import {uid,type Team,type Round,type Person,type Entry} from './model.ts'
import {record} from './records.ts'
import {turnOrder,type Phase} from './learning.ts'

export type ActivityOp=
 | {op:'withdraw'|'pass'|'skip',id:string}
 | {op:'group',id:string,tag:string,previous?:string}
 | {op:'clarify',id:string,text:string}
 | {op:'review',id:string,expected:string,actual:string,gap:string,next:string}
export const released=(r:Round)=>r.entries.filter(e=>!e.sealed)
export const pledges=(team:Team)=>team.rounds.flatMap(r=>released(r).filter(e=>e.commitment))
export const reviews=(team:Team,id:string)=>team.rounds.flatMap(r=>released(r).filter(e=>e.phase==='review'&&e.replyTo===id))
const text=(s:string,n=400)=>typeof s==='string'&&!!s.trim()&&s.length<=n
export function applyActivity(t:Team,phase:Phase,a:ActivityOp,person?:Person,recorder?:string,now=Date.now()){
  const r=t.rounds[t.step],c=r.circle
  if(!person)throw Error('请先选择发言人')
  if(!c||c.phase!==phase)throw Error('活动已切换，请核对后操作')
  const target=r.entries.find(e=>e.id===a.id)
  const add=(value:string,tag:string,replyTo?:string)=>{
    const e:Entry={id:uid(),time:now,phase,...record({text:value},person),votes:[],flag:false,tag,replyTo}
    if(recorder&&recorder!==person.id)e.recordedBy=recorder
    r.entries.unshift(e)
    return e
  }
  if(phase==='write'&&a.op==='withdraw'&&target?.sealed&&target.author===person.id){
    r.entries=r.entries.filter(e=>e!==target)
    return
  }
  if(phase==='share'&&(a.op==='pass'||a.op==='skip')&&a.id===c.floor&&a.id){
    if(a.op==='pass'&&a.id!==person.id)throw Error('请由当前分享人交棒，或选择跳过')
    c.turns={...c.turns,[a.id]:a.op}
    c.floor=turnOrder(r).find(p=>!c.turns?.[p.id])?.id
    return
  }
  if(phase==='vote'&&a.op==='group'&&target&&!target.sealed&&text(a.tag,32)){
    target.tag=a.tag.trim()
    return
  }
  if(phase==='ask'&&a.op==='clarify'&&target?.phase==='ask'&&!target.sealed&&!target.clarification&&text(a.text,600)){
    const e=add(a.text.trim(),'事实澄清',target.id)
    e.clarification=true
    return e
  }
  if(phase==='review'&&a.op==='review'&&[a.actual,a.gap,a.next].every(s=>text(s))){
    const source=pledges(t).find(e=>e.id===a.id)
    if(a.id&&!source||!source&&!text(a.expected))throw Error('请选一项承诺或补充预期目标')
    const value=['预期　'+(source?.text.slice(0,600)||a.expected.trim()),'实际　'+a.actual.trim(),'差距与经验　'+a.gap.trim(),'下次调整　'+a.next.trim()].join('\n')
    return add(value,'行动复盘',source?.id)
  }
  throw Error('请检查所选记录、内容和当前环节')
}
