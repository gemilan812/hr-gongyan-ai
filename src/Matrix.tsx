import {useRef,useState} from 'react'
import {Table2,Plus,Check,PenLine} from 'lucide-react'
import {type Team,type Round,type Person} from './model.ts'
import {type MatrixOp,type Matrix,type Design,stats,range,basis,sizes,stamp} from './matrix.ts'
import {released} from './activity.ts'
import './participation.css'

const preset=(grid=false):Design=>({
  title:grid?'影响与投入分区':'方案优先级评分',mode:grid?'grid':'score',
  rows:grid?['高影响','低影响']:['方案一','方案二','方案三'],cols:grid?['低投入','高投入']:['客户价值','可行性','紧迫性'],
  notes:grid?[['优先试行','分步规划'],['有余力再做','暂缓']]:range(3).map(()=>['','','']),
  weights:grid?[1,1]:[4,3,3],scale:5,include:true
})
function resize(d:Design,n:number,k:number):Design{
  const cols=range(k).map(j=>d.cols[j]??'标准'+(j+1))
  return {...d,cols,weights:cols.map((_,j)=>d.weights[j]??1),rows:range(n).map(i=>d.rows[i]??'方案'+(i+1)),
    notes:range(n).map(i=>cols.map((_,j)=>d.notes[i]?.[j]??''))}
}
const display=(n:number|null)=>n===null?'待评':n.toFixed(2)
const tip=(m:Design)=>m.mode==='score'?'分数越高越好。各格取已评分成员的平均分，乘对应权重后相加，再除以权重总和。缺项的行暂不排名。':'横纵轴定义分区，在格内写入事项。各格单独取平均分，分数越高表示越应优先讨论。'
export function MatrixView({m,stage}:{m:Matrix,stage?:string}){
  const {rows,order,headline}=stats(m)
  const score=m.mode==='score'
  return <section className="mx-result">
    <div className="mx-title"><span>{stage||'现场结果'}　/　{m.ballots.length} 人评分 · {m.scale} 分制</span><h3>{m.title}</h3></div>
    <div className="mx-head">{headline}</div>
    <div className="mx-detail">
      {score&&order.map((row,i)=><div className="mx-rank" key={row.i}>
        <span>{order.findIndex(o=>o.score===row.score)+1}　{row.label}</span>
        <div><i style={{width:row.score!/m.scale*100+'%'}}/></div><b>{display(row.score)}</b>
      </div>)}
      {range(Math.ceil(m.cols.length/4)).map(block=>{
        const ids=range(m.cols.length).slice(block*4,block*4+4)
        return <div key={block} className="mx-scroll"><table><thead><tr><th>{score?'方案 / 权重':'分区'}</th>{ids.map(j=><th key={j}>{m.cols[j]}{score&&<small>　×{m.weights[j]}</small>}</th>)}{score&&<th>综合分</th>}</tr></thead>
          <tbody>{rows.map(row=><tr key={row.i}><th>{row.label}</th>{ids.map(j=>{
            const c=row.cells[j]
            return <td key={j} style={{backgroundColor:'rgba(26,157,140,'+(c.mean||0)/m.scale*.18+')'}}>
              {c.text&&<div>{c.text}</div>}<b>{display(c.mean)}</b>{!!c.n&&<small> / {c.n}人</small>}
              {c.gap>=m.scale*.4&&<small className="mx-gap">分差 {c.gap}，建议追问</small>}</td>
          })}{score&&<td><b>{display(row.score)}</b></td>}</tr>)}</tbody></table></div>
      })}
      <small>{tip(m)} 空格不作零分。{m.cols.length>4?'宽表每四列分段展示，综合分按全部列计算。':''}</small>
    </div>
    {m.choice&&<div className="mx-choice"><b>{m.stale?'评分有变 · 取舍待复核':'小组取舍'}　{m.choice}</b><p>{m.reason}</p><small>{m.by} 记录</small></div>}
  </section>
}
export function MatrixResults({team}:{team:Team}){
  const matrices=team.rounds.flatMap((r,i)=>(r.matrices||[]).filter(m=>m.include).map(m=><MatrixView key={m.id} m={m} stage={'第 '+(i+1)+' 轮 · M'+(i+1)+'-'+m.id.slice(0,6).toUpperCase()}/>))
  return matrices.length?<div className="mx-series">{matrices}</div>:null
}
type Props={r:Round,person?:Person,apply:(a:MatrixOp)=>Promise<void>}
export function MatrixStudio({r,person,apply}:Props){
  const anchor=useRef<HTMLFieldSetElement>(null)
  const top=()=>requestAnimationFrame(()=>anchor.current?.closest('dialog')?.scrollTo(0,0))
  const list=r.matrices||[]
  const [id,pick]=useState(list[0]?.id||''),[page,go]=useState(list.length?'result':'design')
  const [d,set]=useState<Design>(preset),[base,edit]=useState<Matrix>(),[values,rate]=useState<number[][]>([])
  const [choice,choose]=useState(''),[reason,note]=useState(''),[busy,wait]=useState(false),[error,fail]=useState('')
  const m=list.find(x=>x.id===id)||list.at(-1)
  const grid=d.mode==='grid',n=d.rows.length,k=d.cols.length
  const change=(fn:(x:Design)=>void)=>{const a=structuredClone(d);fn(a);set(a)}
  function open(page:string,item?:Matrix){
    top();edit(item);pick(item?.id||'');go(page);fail('')
    set(item?structuredClone(item):preset())
    if(item){
      choose(item.choice||'');note(item.reason||'')
      rate(item.ballots.find(b=>b.id===person?.id)?.values||item.rows.map(()=>item.cols.map(()=>0)))
    }
  }
  async function submit(a:MatrixOp){
    wait(true);fail('')
    try{await apply(a);pick(a.op==='delete'?'':a.id||'');go('result');top()}
    catch(e){fail((e as Error).message)}finally{wait(false)}
  }
  function save(){
    const reset=!!base?.ballots.length&&basis(base)!==basis(d)
    if(reset&&!window.confirm('行列、格内文字或分制改变将清空这张矩阵的评分和取舍。确认重新评分？'))return
    void submit({op:'design',id:base?.id,version:base?.version,stamp:base?stamp(base):undefined,design:d,reset})
  }
  const design=page==='design'
  return <fieldset ref={anchor} className="mx-studio" disabled={busy}>
    <div className="row wrap mx-toolbar"><Table2/><b>本轮矩阵</b>
      {page==='result'?<>{!!list.length&&<select aria-label="选择矩阵" value={m?.id} onChange={e=>open('result',list.find(x=>x.id===e.target.value))}>{list.map((x,i)=><option key={x.id} value={x.id}>{i+1} · {x.title}</option>)}</select>}
        <button className="textbtn push" onClick={()=>open('design')}><Plus/>新建矩阵</button></>:
        !!list.length&&<button className="textbtn push" onClick={()=>open('result',m)}>取消并返回</button>}
    </div>
    {!person&&<p className="warning">请先在群聊选择发言人，才能署名打分、记录取舍。</p>}
    {page==='result'&&m&&<>
      <div className="row wrap mx-actions">
        <small>评分人　{person?.name||'待选择'}</small>
        <button className="primary" disabled={!person} onClick={()=>open('score',m)}>{m.ballots.some(b=>b.id===person?.id)?'修改我的评分':'我要打分'}</button>
        <button className="outline" disabled={!person} onClick={()=>open('decision',m)}>记录取舍</button>
        <button className="textbtn" onClick={()=>open('design',m)}><PenLine/>编辑矩阵</button>
      </div>
      <MatrixView m={m}/>
      <p className="hint">{m.include?'已同步至本组画布和成果报告':'仅在本轮使用，未纳入汇报'}　·　{m.ballots.map(b=>b.name).join('、')||'等待成员评分'}</p>
      {!!m.ballots.length&&<details><summary>查看实名评分明细</summary>
        {m.ballots.map(b=><div className="act-item" key={b.id}><b>{b.name}</b>{m.rows.map((label,i)=><p key={i}>{label}　{m.cols.map((col,j)=>col+' '+(b.values[i][j]||'未评')).join(' · ')}</p>)}</div>)}</details>}
      <details><summary>矩阵怎么用？</summary><p>先商定标准和分值含义，再请每个人独立打分。若分差较大，先问依据，再讨论试点与验证方法。领先项仅供参考，点击「记录取舍」写下小组决定。</p></details>
    </>}
    {design&&<>
      {!base&&<div className="row wrap">{['方案加权评分','影响 × 投入','空白自定义'].map((s,i)=><button key={s} className={'choice '+(i===1&&grid||i===0&&!grid?'chosen':'')} onClick={()=>{
        const next=preset(i!==0)
        if(i===2)Object.assign(next,{title:'自定义矩阵',rows:['行一','行二'],cols:['列一','列二'],notes:[['',''],['','']]})
        set(next)
      }}>{s}</button>)}</div>}
      <p className="hint">{grid?'例如把“上门前短信确认”放到高影响、低投入格，再请成员打优先分。':'每行写一个方案，每列写一项标准。例如价值权重 4、可行性权重 3。成本建议写成“成本可控性”，让高分始终代表优先。'}</p>
      <input aria-label="矩阵标题" value={d.title} maxLength={80} onChange={e=>set({...d,title:e.target.value})}/>
      <div className="row wrap mx-options">
        {(['rows','cols'] as const).map((key,i)=><label key={key}>{i?'列数':'行数'}<select value={d[key].length} onChange={e=>{
          const v=+e.target.value
          if(v<d[key].length&&(base||d.notes.flat().some(Boolean))&&!window.confirm('将移除末尾多出的行或列，继续？'))return
          set(resize(d,i?n:v,i?v:k))
        }}>{range(sizes[key]).map(v=><option key={v}>{v+1}</option>)}</select></label>)}
        <label>分制<select value={d.scale} onChange={e=>set({...d,scale:+e.target.value})}>{[3,5,10].map(v=><option key={v}>{v}</option>)}</select></label>
        <label>用途<select value={d.mode} onChange={e=>set({...d,mode:e.target.value as Design['mode']})}><option value="score">加权排序</option><option value="grid">分区讨论</option></select></label>
      </div>
      {!!released(r).length&&<div className="row wrap mx-import"><select aria-label="导入观点" value="" onChange={e=>{
        const item=released(r).find(x=>x.id===e.target.value)
        if(!item)return
        const next=resize(d,n+1,k);next.rows[n]=item.text.slice(0,180);set(next)
      }} disabled={n>=sizes.rows}><option value="">＋ 选一条已揭示观点，追加为一行</option>{released(r).map(e=><option key={e.id} value={e.id}>{e.votes.length} 票 · {e.text.slice(0,48)}</option>)}</select></div>}
      <small>点表头、行名和格子改字。宽表可左右滑动。</small>
    </>}
    {page==='score'&&base&&<><h3>{person?.name} · {base.title}</h3><p className="hint">{tip(base)} 请选择 1 至 {d.scale} 分，留空表示弃评。提交会替换你上次的评分，其他成员可查看评分明细。</p></>}
    {(design||page==='score')&&<>
      <div className="mx-scroll"><table className="mx-input"><thead><tr><th>{grid?'行 / 列':'方案 / 标准'}</th>
        {d.cols.map((col,j)=><th key={j}>{design?<><input aria-label={'列名'+(j+1)} maxLength={180} value={col} onChange={e=>change(x=>x.cols[j]=e.target.value)}/>
          {!grid&&<label>权重<input type="number" min={1} max={100} value={d.weights[j]||''} onChange={e=>change(x=>x.weights[j]=+e.target.value)}/></label>}</>:col+(!grid?' ×'+d.weights[j]:'')}</th>)}</tr></thead>
        <tbody>{d.rows.map((row,i)=><tr key={i}><th>{design?<textarea aria-label={'行名'+(i+1)} maxLength={180} value={row} rows={2} onChange={e=>change(x=>x.rows[i]=e.target.value)}/>:row}</th>
          {d.cols.map((_,j)=><td key={j}>{design?<textarea rows={2} aria-label={'格'+(i+1)+'-'+(j+1)} maxLength={400} placeholder={grid?'填写事项':'依据或备注'} value={d.notes[i][j]} onChange={e=>change(x=>x.notes[i][j]=e.target.value)}/>:
            <>{d.notes[i][j]}<select aria-label={'评分'+(i+1)+'-'+(j+1)} value={values[i][j]} onChange={e=>{const v=structuredClone(values);v[i][j]=+e.target.value;rate(v)}}>
              <option value={0}>未评</option>{range(d.scale).map(x=><option key={x} value={x+1}>{x+1} 分</option>)}</select></>}</td>)}</tr>)}</tbody>
      </table></div>
      {design&&<label className="mx-include"><input type="checkbox" checked={d.include} onChange={e=>set({...d,include:e.target.checked})}/>同步至研讨画布和成果报告</label>}
    </>}
    {page==='decision'&&base&&<>
      <MatrixView m={base}/>
      <label>小组决定<input maxLength={600} placeholder="准备先做哪一项？也可选择暂缓" value={choice} onChange={e=>choose(e.target.value)}/></label>
      <label>取舍依据<textarea rows={3} maxLength={600} placeholder="分数、反例、资源约束和验证方法" value={reason} onChange={e=>note(e.target.value)}/></label>
    </>}
    {error&&<div className="error" role="alert">{error}</div>}
    {page!=='result'&&<footer className="wrap">
      {design&&base&&<button className="textbtn danger" onClick={()=>{if(window.confirm('删除整张矩阵、所有评分和取舍？'))void submit({op:'delete',id:base.id,version:base.version,stamp:stamp(base)})}}>删除矩阵</button>}
      {design?<button className="primary push" onClick={save}><Check/>保存矩阵</button>:base&&<button className="primary push" onClick={()=>{
        if(page==='score'&&!values.flat().some(Boolean)&&!window.confirm('未选择任何分数，确认撤回本人评分？'))return
        void submit(page==='score'?{op:'score',id:base.id,version:base.version,values}:{op:'decide',id:base.id,version:base.version,choice,reason,stamp:stamp(base)})
      }}>{page==='score'?'提交我的评分':'保存小组取舍'}</button>}
    </footer>}
  </fieldset>
}
