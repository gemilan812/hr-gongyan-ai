import {useState} from 'react'
import {ArrowRight,Check,UsersRound,Sparkles,ThumbsUp} from 'lucide-react'
import {type Entry,type Round,type Topic} from './model.ts'
import {authorOf} from './records.ts'
import {phases,turnOrder,quadrants,stageCue,marker,nextInPlan,type Phase,type Commitment} from './learning.ts'

export function PromiseFields({value,change}:{value:Commitment,change:(d:Commitment)=>void}){
  return <div className="promise-fields">
    <input aria-label="复盘日期" title="复盘日期" type="date" value={value.due} onChange={e=>change({...value,due:e.target.value})}/>
    <input aria-label="验收证据" placeholder="验收证据或成功标准" value={value.proof} maxLength={150} onChange={e=>change({...value,proof:e.target.value})}/>
  </div>
}
export function CardNote({item}:{item:Pick<Entry,'clarification'|'phase'|'sealed'|'commitment'>}){
  if(!item.phase)return null
  return <div className="card-note">{item.clarification?'事实澄清':marker(item)}{item.commitment&&<> · {item.commitment.due} 复盘<br/>验收依据　{item.commitment.proof}{item.commitment.review&&<><br/>复盘记录　{item.commitment.review}</>}</>}</div>
}

export function Workshop({r,group,topic,step,change,start,matrix,done,assist,online,select,vote,speaker,sealedCount}:{sealedCount?:number,
  r:Round,group:number,topic:Topic,step:number,change:(fn:(rr:Round)=>void)=>void,
  matrix:()=>void,start:(phase?:Phase,clear?:boolean)=>void,done:()=>void,assist:(focus?:Entry)=>void,online:boolean,select:(m:string)=>void,vote:(e:Entry)=>void,speaker?:string
}){
  const c=r.circle,people=turnOrder(r)
  const visible=r.entries.filter(e=>!e.sealed)
  const hidden=sealedCount??(r.entries.length-visible.length)
  const list=[...visible].sort((a,b)=>b.votes.length-a.votes.length)
  const names=quadrants(group)
  const [tab,set]=useState<'tag'|'matrix'>('tag')
  const sections=tab==='tag'?[...new Set(list.map(e=>e.tag))]:[...names,'待定位']
  const suggested=[['write','share'],['write','share','vote'],['ask','vote'],['commit'],['review']][step]
  const plan=r.plan||[],keys=Object.keys(phases) as Phase[]
  const next=nextInPlan(r)
  const [pending,confirm]=useState<{target?:Phase,clear?:boolean}>()
  function move(target?:Phase,clear=false){
    if(c?.phase==='write'&&target!=='write'&&hidden){confirm({target,clear});return}
    start(target,clear)
  }
  const assigned=r.members.map(m=>m.role)
  return <div className="facilitate">
    <div className="flow-intro">
      <b>第 {step+1} 轮 · {topic.stages[step]}</b>
      <p>{topic.questions[step][1]}</p>
      <small>本轮建议　{suggested.map(p=>phases[p as Phase][0]).join(' → ')}　·　可按现场需要切换</small>
    </div>
    <div className="role-row">{['催化师','记录员','行动学习讨论组员'].map(role=><span key={role} className={assigned.includes(role)?'has-role':''}>{role}　{people.filter(x=>x.role===role).map(x=>x.name).join('、')||'待安排'}</span>)}</div>
    <div className="row wrap"><b>本轮流程</b><button className="outline" onClick={matrix}>评分矩阵</button><small className="muted">按点击顺序任选，可留空</small>
      <button className="textbtn push" onClick={()=>change(rr=>rr.plan=keys)}>全选</button>
      <button className="textbtn" onClick={()=>move(undefined,true)}>不选，直接自由讨论</button>
    </div>
    <div className="phase-picker">{keys.map(p=><button key={p} aria-pressed={plan.includes(p)} className={plan.includes(p)?'chosen':''}
      onClick={()=>change(rr=>rr.plan=plan.includes(p)?plan.filter(k=>k!==p):[...plan,p])}><small>{plan.includes(p)?'第 '+(plan.indexOf(p)+1)+' 步':'＋'}</small>{phases[p][0]}</button>)}</div>
    {!!plan.length&&<div className="steps-chosen row wrap">{plan.map((p,i)=><button key={p} className={'choice '+(c?.phase===p?'chosen':'')} onClick={()=>move(p)}>{i+1} · {phases[p][0]}</button>)}</div>}
    {pending&&<div className="reveal-confirm"><b>统一揭示本轮收到的 {hidden} 张静写卡？</b>
      <p>揭示后，组内成员都能看到发表稿和姓名。随后进入{pending.target?phases[pending.target][0]:'自由讨论'}。</p>
      <div className="row wrap"><button className="outline" onClick={()=>confirm(undefined)}>继续静写</button>
        <button className="primary" onClick={()=>{start(pending.target,pending.clear);confirm(undefined)}}>确认揭示并切换</button></div>
    </div>}
    {c?<div className="phase-detail"><b>{stageCue(c,r.members)}</b>
      {c.phase==='write'&&<div className="row wrap"><p>已收到 {hidden} 张卡片。建议静写 2 分钟。</p>
        </div>}
      {c.phase==='share'&&<div className="row wrap">{people.map(m=><button key={m.id} className={'choice '+(c.floor===m.id?'chosen':'')} onClick={()=>select(m.id)}>{m.name}{m.role==='催化师'?' · 催化师':''}</button>)}
        {people.length>0&&<button className="textbtn" onClick={()=>{const next=people.find(x=>!c.turns?.[x.id]&&x.id!==c.floor);if(next)select(next.id)}}>换人补讲<ArrowRight/></button>}</div>}
      {c.phase==='ask'&&<button className="textbtn" onClick={()=>assist(list.find(e=>e.id===c.focus))}><Sparkles/>{online?'AI 建议追问':'生成现场追问'}</button>}
    </div>:<p className="hint">当前为自由讨论。点击「开始所选流程」或上方步骤进入环节，成员端同步显示任务。</p>}
    {!!list.length&&<>
      <div className="row wrap wall-switch"><h3>观点墙</h3>
        <button className={'choice push '+(tab==='tag'?'chosen':'')} onClick={()=>set('tag')}>按主题归类</button>
        <button className={'choice '+(tab==='matrix'?'chosen':'')} onClick={()=>set('matrix')}>四象限分区</button>
      </div>
      {tab==='matrix'&&<p className="hint">按小组讨论结果将卡片放入四格。自定义行列与打分请点上方「评分矩阵」。矩阵用于研讨排序，不能代替专业判断。</p>}
      <div className="wall">{sections.map((section,i)=><div key={section}>
        <b>{section}</b>
        {list.filter(e=>tab==='tag'?e.tag===section:(r.positions?.[e.id]??4)===i).map(e=><article key={e.id}>
          <div className="row wrap"><strong>{authorOf(r,e).name}</strong>
            {c&&<button className="textbtn" onClick={()=>change(rr=>{rr.circle!.focus=c.focus===e.id?undefined:e.id})}>{c.focus===e.id?<><Check/>当前焦点</>:'设为焦点'}</button>}
            <button className="push" disabled={!!c&&c.phase!=='vote'} onClick={()=>vote(e)}><ThumbsUp/>{e.votes.length}{e.votes.includes(speaker||'')?' · 已投':''}</button>
          </div>
          <p>{e.text}</p>
          {tab==='matrix'?<select aria-label="矩阵位置" value={r.positions?.[e.id]??4} onChange={event=>{
            const position=Number(event.target.value)
            change(rr=>{rr.positions={...rr.positions,[e.id]:position}})
          }}>{sections.map((x,j)=><option key={x} value={j}>{x}</option>)}</select>:
          <select aria-label="卡片分类" value={e.tag} onChange={event=>{const tag=event.target.value;change(rr=>{rr.entries.find(x=>x.id===e.id)!.tag=tag})}}>
            {[...new Set([...topic.tags,e.tag,'其他观点'])].map(x=><option key={x}>{x}</option>)}</select>}
        </article>)}
      </div>)}</div>
    </>}
    <footer className="wrap">{c&&<button className="textbtn" onClick={()=>move()}>结束并自由讨论</button>}
      {c&&<button className="primary" onClick={done}>参与本环节</button>}
      {next&&<button className="primary" onClick={()=>move(next)}>{c?'下一环节 · '+phases[next][0]:'开始所选流程'}<ArrowRight/></button>}
      <button className="outline" onClick={done}><UsersRound/>返回群聊</button></footer>
  </div>
}
