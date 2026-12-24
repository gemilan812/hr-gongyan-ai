import {evidenceLabels} from './evidence.ts'
import {useEffect,useRef, useState, type ReactNode} from 'react'
import {Check, Plus, X, Trash2, Sparkles, RotateCw, PencilLine, CircleAlert, FileCheck2} from 'lucide-react'
import {type Person, type Topic, type Team, type Round, type Digest, tally, roles,uid,groupNames} from './model.ts'

export function Modal({title,children,close,wide=false}:{title:string,children:ReactNode,close:()=>void,wide?:boolean}){
  const ref=useRef<HTMLDialogElement>(null)
  useEffect(()=>{const el=ref.current!;el.showModal();return()=>el.close()},[])
  return <dialog className={wide?'wide':''} ref={ref} onCancel={e=>{e.preventDefault();close()}} aria-label={title}
    onMouseDown={e=>{if(e.target===ref.current)close()}}>
    <div className="dialog-inner"><header><h2>{title}</h2><button aria-label="关闭" className="icon" onClick={close}><X/></button></header>
    {children}</div>
  </dialog>
}
export function Avatar({person,size=34}:{person:Person,size?:number}){
  return <span className={'avatar color'+person.color%7} style={{width:size,height:size,fontSize:Math.round(size*.42)}}>{person.name.slice(0,1)}</span>
}
export function People({round,onSave,remove}:{round:Round,onSave:(p:Person)=>void,remove:(id:string)=>void}){
  const blank={id:'',name:'',role:roles[0],color:round.members.length}
  const [p,set]=useState(blank)
  const [err,error]=useState('')
  function save(){
    if(!p.name.trim())return error('请输入成员姓名')
    if(round.members.some(x=>x.name===p.name.trim()&&x.id!==p.id))return error('本轮已有同名成员，请用部门或岗位区分。')
    onSave({...p,id:p.id||uid(),name:p.name.trim()})
    set({...blank,color:blank.color+(p.id?0:1)});error('')
  }
  return <>
    <p className="muted hint">每轮独立管理名单。新一轮默认沿用上一轮成员，已发言或已投票的成员会保留。</p>
    <form className="row add-form" onSubmit={e=>{e.preventDefault();save()}}>
      <input autoFocus value={p.name} onChange={e=>set({...p,name:e.target.value})} placeholder="成员姓名" maxLength={16}/>
      <select value={p.role} onChange={e=>set({...p,role:e.target.value})}>{roles.map(r=><option key={r}>{r}</option>)}</select>
      <button className="primary">{p.id?<Check/>:<Plus/>}{p.id?'保存':'添加'}</button>
    </form>
    {p.id&&<button className="textbtn" onClick={()=>set(blank)}>取消修改</button>}
    {err&&<div className="error">{err}</div>}
    <div className="people-list">{round.members.map(m=><div key={m.id} className="row">
      <Avatar person={m} size={30}/><b>{m.name}</b><span className="muted">{m.role}</span>
      <button className="icon push" onClick={()=>set(m)} disabled={m.id.startsWith('local-host')} title={'编辑'+m.name}><PencilLine/></button>
      <button className="icon" title={'移除'+m.name} disabled={m.id.startsWith('local-host')||round.matrices?.some(x=>x.ballots.some(b=>b.id===m.id))||round.entries.some(e=>e.author===m.id||e.votes.includes(m.id))} onClick={()=>{remove(m.id);set(blank)}}><Trash2/></button>
    </div>)}</div>
  </>
}
export type GuideItem={question:string,options:string[]}
export function Guide({items,original,compose}:{items:GuideItem[],original:string,compose:(answers:string[][])=>void}){
  const [selected,set]=useState<string[]>(items.map(()=>''))
  const select=(i:number,x:string)=>set(selected.map((s,j)=>j===i?x:s))
  return <>
    <p className="muted hint">{original?'原话「'+original+'」':'从下面选一个角度开始，也可以补充自己的想法。'}</p>
    {items.map((item,i)=><div key={i} className="guide">
      <b>{i+1}. {item.question}</b>
      <div className="row wrap">{item.options.map(x=><button className={'choice '+(selected[i]===x?'chosen':'')} key={x} onClick={()=>select(i,selected[i]===x?'':x)}>{x}</button>)}</div>
      <input value={item.options.includes(selected[i])?'':selected[i]} placeholder="也可以自己填写…" maxLength={220} onChange={e=>select(i,e.target.value)}/>
    </div>)}
    <footer><button className="primary" disabled={!selected.some(x=>x.trim())} onClick={()=>compose(items.flatMap((x,i)=>selected[i].trim()?[[x.question,selected[i].trim()]]:[]))}><Sparkles/>生成个人观点</button></footer>
  </>
}
export function Distribution({rounds}:{rounds:Round[]}){
  const entries=rounds.flatMap(r=>r.entries)
  const data=tally(entries)
  if(!data.length)return null
  return <section className="distribution">
    <h3>观点分布 <span className="muted">共 {entries.length} 条发言</span></h3>
    {data.map(([tag,n],i)=><div className="bar-row" key={tag}><span>{tag}</span>
      <div><div style={{width:n/entries.length*100+'%',background:['#7457ed','#48b6ad','#eaa456','#739df0','#b69bf1'][i%5]}}/></div>
      <b>{Math.round(n/entries.length*100)}%</b><small>{n} 条</small>
    </div>)}
  </section>
}
export function DigestEditor({digest,save,final,canConfirm=true}:{digest:Digest,save:(d:Digest)=>void,final:boolean,canConfirm?:boolean}){
  const [d,set]=useState(()=>structuredClone(digest))
  return <>
    <div className="row"><span className="label">{d.source}</span><span className="muted">请核对依据，保留不同意见。</span></div>
    <label>综合观点<textarea rows={4} value={d.view} onChange={e=>set({...d,view:e.target.value})}/></label>
    {(['points','questions'] as const).map((k,i)=><label key={k}>{i?'分歧与待核事项':'关键方向'}<small>每行一项</small><textarea rows={3} value={d[k].join('\n')} onChange={e=>set({...d,[k]:e.target.value.split('\n')})}/></label>)}
    <h3>结论依据链</h3><p className="hint">检查每项判断引用的发言或矩阵，补上分歧和可验证的行动。</p>
    <TableEdit headings={evidenceLabels} rows={d.basis||[]} change={basis=>set({...d,basis})}/>
    {final&&d.diagram&&<><h3>成果图内容</h3><TableEdit headings={['方向与问题','原因或举措','改善举措或目标','衡量标准或阶段成果']} rows={d.diagram} change={diagram=>set({...d,diagram})}/></>}
    <h3>行动清单</h3>
    <TableEdit headings={['重点工作','关键举措','责任接口','评价指标']} rows={d.actions} change={actions=>set({...d,actions})}/>
    <footer><button className="outline" disabled={!d.view.trim()} onClick={()=>save({...d,confirmed:false,stale:false})}>保存草稿</button>
      {canConfirm&&<button className="primary" disabled={!d.view.trim()} onClick={()=>save({...d,confirmed:true,stale:false})}><Check/>确认{final?'最终观点':'本轮小结'}</button>}</footer>
  </>
}
export function TableEdit({headings,rows,change}:{headings:string[],rows:string[][],change:(data:string[][])=>void}){
  return <div className="table-editor"><div className="table-wrap"><table><thead><tr>{headings.map(h=><th key={h}>{h}</th>)}<th/></tr></thead>
    <tbody>{rows.map((row,i)=><tr key={i}>{row.map((v,j)=><td key={j}><textarea rows={3} aria-label={headings[j]+(i+1)} placeholder="点击填写" value={v} onChange={e=>{
      const updated=structuredClone(rows);updated[i][j]=e.target.value;change(updated)
    }}/></td>)}<td><button title="删除行" className="icon" onClick={()=>change(rows.filter((_,n)=>n!==i))}><Trash2/></button></td></tr>)}</tbody>
  </table></div>
    <button className="textbtn add-row" onClick={()=>change([...rows,headings.map(()=>'')])}><Plus/>添加一行</button>
  </div>
}
export function DataTable({headings,rows}:{headings:string[],rows:string[][]}){
  return <div className="table-wrap"><table><thead><tr>{headings.map(x=><th key={x}>{x}</th>)}</tr></thead>
    <tbody>{rows.map((r,i)=><tr key={i}>{r.map((v,j)=><td key={j}>{v||'待核'}</td>)}</tr>)}</tbody></table></div>
}
