import {useState} from 'react'
import {type Team} from './model.ts'
import {download,refFor} from './io.ts'
export function Journal({team}:{team:Team}){
  const [filter,set]=useState(''),list=team.journal||[]
  const people=new Map<string,string>()
  for(const x of list){people.set(x.actor,x.name);if(x.owner&&x.forName)people.set(x.owner,x.forName)}
  const events=list.filter(x=>!filter||x.actor===filter||x.owner===filter)
  return <div className="journal">
    <label>查看成员的操作<select value={filter} onChange={e=>set(e.target.value)}><option value="">全部成员</option>
      {[...people].map(([id,name])=><option key={id} value={id}>{name} · {id.slice(-5)}</option>)}</select></label>
    <button className="textbtn" onClick={()=>download('本组操作记录.json',JSON.stringify(events,null,2),'application/json')}>导出当前记录</button>
    <p className="hint">共 {events.length} 条。记录提交时的姓名，代记同时保留两人。仅显示 v1.1 起的操作。</p>
    {events.map(x=>{
      const e=team.rounds[x.step]?.entries.find(e=>e.id===x.ref&&!e.sealed)
      return <article key={x.id}><div className="row wrap"><b>{x.name}{x.owner&&x.owner!==x.actor?' 代 '+x.forName:''}</b><span>{x.action}</span><small className="push">第 {x.step+1} 轮 · {new Date(x.at).toLocaleString('zh-CN')}</small></div>
        {x.detail&&<p>{x.detail}</p>}{e&&<p>{refFor(x.step,e.id)}　{e.text}</p>}</article>
    })}
  </div>
}
