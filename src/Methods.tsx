import {useState} from 'react'
import {Sparkles,Save} from 'lucide-react'
import {methods,extract,type Method} from './methods.ts'
import type {Team} from './model.ts'
export function MethodEditor({team,save,generate}:{team:Team,save:(key:Method,values:string[])=>void,generate?:(key:Method)=>Promise<string[]>}){
  const [prior]=useState(JSON.stringify(team.methods))
  const [k,choose]=useState<Method>('decision')
  const [values,set]=useState<Record<string,string[]>>(team.methods||{})
  const [waiting,wait]=useState(false),[error,alert]=useState('')
  const [proposal,propose]=useState<string[]>()
  const def=methods[k],list=def.fields.map((_,i)=>values[k]?.[i]||'')
  async function draft(){
    alert('');wait(true)
    try{
      const data=generate?await generate(k):extract(team,k)
      if(!data.some(x=>x.trim()&&x.trim()!=='待核'))return alert('未找到对应材料，请先记录发言或手工填写。')
      propose(data)
    }catch(e){alert((e as Error).message)}finally{wait(false)}
  }
  return <div className="method-editor">
    <div className="row wrap">{(Object.keys(methods) as Method[]).map(key=><button key={key} disabled={waiting} className={'choice '+(k===key?'chosen':'')} onClick={()=>{choose(key);propose(undefined);alert('')}}>{methods[key].name}{team.methods?.[key]?.some(Boolean)?' ✓':''}</button>)}</div>
    <p className="hint">{def.hint}</p>
    <button className="textbtn" disabled={waiting} onClick={draft}><Sparkles/>{waiting?'正在整理…':generate?'AI 根据发言起草':'从现场记录提取'}</button>
    {error&&<p className="error">{error}</p>}
    {proposal&&<div className="quote">{proposal.map((v,i)=><p key={i}><b>{def.fields[i]}</b>　{v||'待核'}</p>)}
      <button className="textbtn" onClick={()=>{set({...values,[k]:list.map((x,i)=>x.trim()?x:proposal[i])});propose(undefined)}}>仅填入空白项</button>
    </div>}
    {def.fields.map((title,i)=><label key={title}>{i+1}　{title}<textarea maxLength={5000} rows={2} value={list[i]} onChange={e=>set({...values,[k]:list.map((x,j)=>j===i?e.target.value:x)})}/></label>)}
    <footer><small>仅保存当前模板，内容将进入报告。</small><button className="primary" disabled={waiting} onClick={()=>JSON.stringify(team.methods)!==prior?alert('有其他成员保存了模板，请先复制自己的修改，重新打开核对。'):save(k,list)}><Save/>保存本模板</button></footer>
  </div>
}
