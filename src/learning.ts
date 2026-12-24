import type {Round,Entry,Person} from './model.ts'
export const phases={
  write:['静默写卡','独立写一个事实或想法，一张卡说一件事。收齐后由催化师统一揭示。'],
  share:['轮流分享','每人简短说明自己的卡片，催化师最后发言。先倾听，暂缓评价。'],
  ask:['只提问不评价','每次只问一个开放问题，以问号结尾。先弄清事实和假设，暂缓评价或给建议。'],
  vote:['归类投票','将相近卡片归类，每人每轮可支持两条。高票方向还需对照证据核实。'],
  commit:['行动承诺','用第一人称写下自己愿意落实的动作，约定复盘日期和验收证据。'],
  review:['复盘','回看原先的判断、实际结果和差异。写下这次学到了什么，以及下一步的调整。']
}
export type Phase=keyof typeof phases
export type Circle={turns?:Record<string,"pass"|"skip">,phase:Phase,floor?:string,focus?:string}
export type Commitment={due:string,proof:string,review?:string}
export function turnOrder(r:Round){
  return [...r.members].sort((a,b)=>Number(['组长','催化师'].includes(a.role))-Number(['组长','催化师'].includes(b.role)))
}
export function nextPhase(r:Round,phase?:Phase){
  if(phase!=='write')for(const e of r.entries)delete e.sealed
  if(phase!=='ask')delete r.followUp
  if(!phase){delete r.circle;return}
  if(phase===r.circle?.phase)return
  r.circle={focus:r.circle?.focus,phase,floor:phase==='share'?turnOrder(r)[0]?.id:undefined}
}
export function blocked(r:Pick<Round,'circle'>,id:string){
  return r.circle?.phase==='share'&&r.circle.floor!==id
}
export const canVote=(r:Pick<Round,'circle'>)=>!r.circle||r.circle.phase==='vote'
export function marker(e:Pick<Entry,'phase'|'sealed'>){
  return e.sealed?'未揭示':e.phase==='write'?'静写卡':e.phase?phases[e.phase][0]:''
}
export function axes(group:number){
  return group===6?['发生频次','感受强度']:group===7?['影响程度','紧迫性']:group<2?['目标贡献','突破难度']:group<4?['目标贡献','可复制性']:['客户价值','经营贡献']
}
export function quadrants(group:number){
  const [x,y]=axes(group)
  return [x+'高 · '+y+'高',x+'低 · '+y+'高',x+'高 · '+y+'低',x+'低 · '+y+'低']
}
export function phaseData(r:Round,commitment?:Commitment):Partial<Entry>{
  const phase=r.circle?.phase
  if(!phase)return {}
  return {phase,...(phase==='write'?{sealed:true}:{}),...(phase==='commit'?{commitment}:{}),
    ...(phase==='ask'&&r.circle?.focus?{replyTo:r.circle.focus}:{})}
}
export function spotlight(r:Pick<Round,'entries'|'circle'|'members'>){
  return r.entries.find(e=>!e.sealed&&e.id===r.circle?.focus)
}
export function stageCue(c:Circle,members:Person[]){
  if(c.phase==='share'&&!c.floor)return members.length?'本轮分享已结束，可点名补讲或切换环节。':'请先添加本轮成员。'
  if(c.phase==='share'&&c.floor)return '轮到 '+(members.find(p=>p.id===c.floor)?.name||'下一位')+' 分享。其他成员请先倾听。'
  return phases[c.phase][1]
}

export const isQuestion=(text:string)=>/^[^？?。！!]+[？?]$/.test(text.trim())&&
  !/(你怎么连|你难道|太差|愚蠢|荒唐|这种错误|你根本|明显不对|你就不能)/.test(text)
export const questionHint='请用一个开放问题了解事实，以问号结尾，暂缓评价。'
export function nextInPlan(r:Round){
  const plan=r.plan||[]
  if(!r.circle)return plan[0]
  return plan[plan.indexOf(r.circle.phase)+1]
}
