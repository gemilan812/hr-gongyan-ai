import {evidenceLabels} from './evidence.ts'
import {MatrixResults} from './Matrix.tsx'
import {reviews} from './activity.ts'
import {methods,type Method} from './methods.ts'
import {useState} from 'react'
import {Sparkles,ArrowRight,PenLine,Presentation,RefreshCw,Printer,ChartNoAxesColumn,MessagesSquare,Check} from 'lucide-react'
import {DataTable,TableEdit} from './ui.tsx'
import {type Team,type Topic,groupNames,tally} from './model.ts'
import {authorOf,labels} from './records.ts'
import {marker} from './learning.ts'
import {refFor} from './io.ts'

type Props={name:string,group:number,topic:Topic,team:Team}
export type Extra=Pick<Team,'vision'|'metrics'|'supports'>
const filled=(rows:string[][]=[])=>rows.filter(row=>row.some(x=>x.trim()))
const years=['指标及口径','2026 预计','2027','2028','2029','2030']
const supports=['组织保障','人才保障','机制保障','资源保障','数字化保障']
const aim=(group:number)=>group<6?'2030 愿景与定位':group===6?'客户体验愿景':'安全管理目标'
const seed=(group:number)=>group<6?['重点业务与市场','重点做什么','放弃或减少什么']:group===6?
  ['咨询报装','安装通气','日常用气','安检维修','投诉处理','其他场景']:
  ['责任与制度','设备设施','管网与场站','用户端安全','第三方施工','应急管理','承包商管理','培训与文化','数字化管理','合规管理']
export function ExtraEdit({group,data,change}:{group:number,data:Extra,change:(e:Extra)=>void}){
  return <>
    <label>{aim(group)}<textarea rows={2} placeholder={group===6?'希望客户如何评价我们的服务？':group===7?'通过哪些证据验证管理取得突破？':'面向哪些客户，提供怎样的长期价值？'} value={data.vision||''} onChange={e=>change({vision:e.target.value})}/></label>
    {group<6&&<>
      <h3>年度指标倒推</h3>
      <div className="year-input"><TableEdit headings={years} rows={data.metrics||[]} change={metrics=>change({metrics})}/></div>
      <div className="safeguards">{supports.map((title,i)=><label key={title}>{title}<textarea rows={2} placeholder="待补充" value={data.supports?.[i]||''}
        onChange={e=>change({supports:supports.map((_,j)=>j===i?e.target.value:data.supports?.[j]||'')})}/></label>)}</div>
    </>}
  </>
}

function Masthead({group,team,name,topic,report}:Props&{report:boolean}){
  const d=report?team.report:undefined
  const entries=team.rounds.flatMap(r=>r.entries.filter(e=>!e.sealed))
  return <div className="mast">
    <svg aria-hidden="true" viewBox="0 0 420 200" preserveAspectRatio="xMaxYMax slice">
      {Array.from({length:15},(_,i)=><path key={i} d={'M0 '+(200+i*4)+' C140 '+(220-i*5)+',210 '+(8+i*10)+',300 '+(80+i*6)+' S420 '+(135-i*8)+',470 28'} fill="none" stroke="#92dcd6" strokeOpacity=".32"/>)}
      <circle cx="340" cy="62" r="38" fill="#ffdb92" fillOpacity=".16"/><circle cx="340" cy="62" r="29" fill="#ffdc9a" fillOpacity=".9"/>
    </svg>
    <div className="mast-kicker">{name}　 /　 {groupNames[group]}　 /　 {topic.name}</div>
    <h2>{topic.report}</h2>{team.subject&&<p>{team.subject}</p>}
    <div className="mast-meta">{report?(d?.confirmed?'已确认':'待确认'):'画布预览'}　·　{new Set(entries.map(e=>e.author)).size} 人发言　·　{entries.length} 条观点　·　{entries.reduce((v,e)=>v+e.votes.length,0)} 票{d?'　 /　'+d.source:''}</div>
  </div>
}

function Diagram({team,group,topic,report}:Props&{report:boolean}){
  const business=group<6,service=group===6
  const board=filled(team.boards[1])
  const diagram=report&&team.report?.diagram?.length?filled(team.report.diagram):board
  const metrics=filled(team.metrics)
  const titles=business?['突破方向与举措','2030 取胜标准与贡献','2027 阶段成果']:service?['根因与依据','系统改善举措','体验变化与评价标准']:['深层原因','攻坚举措','预期成果与验证标准']
  const vision=team.vision||(!report?'待小组填写':undefined)
  return <div className={'plan '+(business?'house':'')}>
    {(vision||business)&&<div className="vision"><small>{aim(group)}</small><b>{vision||'待小组明确'}</b></div>}
    {business&&!!metrics.length&&<div className="year-table"><DataTable headings={years} rows={metrics}/></div>}
    {diagram.length>0?<div className={'tracks tracks-'+diagram.length}>{diagram.map((row,i)=>
      <div className="track" key={i}>
        <div className="track-title"><span>{String(i+1).padStart(2,'0')}</span><strong>{row[0]||'待核'}</strong></div>
        {titles.map((title,n)=><div key={title} className="track-stop"><small>{title}</small><div>{row[n+1]||'待核'}</div></div>)}
      </div>)}</div>:!report?<p className="blank-map">填写「{topic.form[1][0]}」后，此处将按行绘制{business?'战略支柱':service?'客户体验改善路径':'管理攻坚方向'}。</p>:null}
    {business&&<div className="foundation">{supports.map((k,i)=><div key={k}><b>{k}</b>{team.supports?.[i]||'待核'}</div>)}</div>}
  </div>
}

function Charts({team,topic}:Props){
  const entries=team.rounds.flatMap(r=>r.entries.filter(e=>!e.sealed))
  if(!entries.length)return null
  const categories=tally(entries)
  const counts=topic.stages.map((stage,i)=>{
    const list=team.rounds[i]?.entries.filter(e=>!e.sealed)||[]
    return {stage,count:list.length,votes:list.reduce((n,e)=>n+e.votes.length,0)}
  })
  const max=Math.max(1,...counts.flatMap(c=>[c.count,c.votes]))
  const colors=['#197f82','#3d65a0','#dfa449','#8d78b4','#a4bac7']
  return <div className="insights">
    <div><h3><ChartNoAxesColumn/>各轮发言与投票</h3>
      <div className="chart-key"><i/>发言数<i/>支持票</div>
      {counts.map(({stage,count,votes})=><div className="bar-pair" key={stage}>
        <span>{stage}</span><div><i style={{width:count/max*100+'%'}}/><i style={{width:votes/max*100+'%'}}/></div>
        <b>{count} 条</b><span>{votes} 票</span>
      </div>)}
    </div>
    <div><h3><MessagesSquare/>观点分布</h3>
      <div className="composition" aria-label="各分类发言占比">{categories.map(([name,count],i)=><div key={name} style={{flex:count,background:colors[i%colors.length]}}/>)}</div>
      {categories.map(([name,count],i)=><div className="category" key={name}><i style={{background:colors[i%colors.length]}}/>{name}<b>{count} 条</b><span>{(count*100/entries.length).toFixed(1)}%</span></div>)}
    </div>
    <small>观点按发表稿统计，润色版本不会重复计数。票数仅供讨论排序参考。</small>
  </div>
}
function Results(props:Props&{report:boolean}){
  const {team,topic,report,group}=props
  const d=report?team.report:undefined
  const entries=team.rounds.flatMap(r=>r.entries.filter(e=>!e.sealed))
  const evidence=team.rounds.flatMap((r,i)=>r.entries.filter(e=>!e.sealed).toReversed().map(e=>[
    topic.stages[i]+' · '+refFor(i,e.id),authorOf(r,e).name+(e.recorderName?'（'+e.recorderName+'代记）':''),[e.clarification?'事实澄清':marker(e),labels(e)].filter(Boolean).join(' · '),e.text,e.tag+(e.flag?'（待核）':''),String(e.votes.length)
  ]))
  const commitments=team.rounds.flatMap(r=>r.entries.flatMap(e=>!e.sealed&&e.commitment?[[authorOf(r,e).name,e.text,e.commitment.due,e.commitment.proof,[e.commitment.review,...reviews(team,e.id).map(x=>(x.authorName||'组员')+' · '+x.text)].filter(Boolean).join('\n')||'待复盘']]:[]))
  const qs=[...new Set([...(d?.questions||[]),...entries.filter(e=>e.flag).map(e=>e.text)])]
  const actions=filled(d?d.actions:team.boards[2])
  const scan=filled(team.boards[0])
  const rounds=team.rounds.flatMap((r,i)=>r.summary?.confirmed&&!r.summary.stale?[[topic.stages[i],r.summary.view]]:[])
  return <div className="result-sheet">
    <Masthead {...props}/>
    <div className="sheet-body">
      {d?.stale&&<p className="notice">发言、投票或画布有更新，请重新核对本版结论。</p>}
      {d&&<div className="judgement"><b>{d.confirmed?'最终观点':'综合观点草稿'}</b><p>{d.view}</p></div>}
      {d?.basis?.length?<div className="basis"><h3>结论依据链</h3>
        {d.basis.map((row,i)=><div className="basis-row" key={i}>{row.map((s,j)=><div key={j}><small>{j+1}　{evidenceLabels[j]}</small>{s||'待核'}</div>)}</div>)}
      </div>:null}
      <Diagram {...props}/>
      <MatrixResults team={team}/>
      {d&&!filled(team.boards[1]).length&&!d.diagram?.length&&!!d.points.length&&<div className="insight-list">{d.points.map((p,i)=><div key={i}><b>{String(i+1).padStart(2,'0')}</b>{p}</div>)}</div>}
      <div className="deliver"><h3>2027 年重点行动</h3>
        {actions.length?<DataTable headings={topic.form[2].slice(1)} rows={actions}/>:<p className="blank-map">尚未确定行动。请补充关键举措、主责、节点与评价指标。</p>}
      </div>
      {report&&!!commitments.length&&<div className="commit-table"><h3>个人行动承诺与复盘</h3><DataTable headings={['承诺人','具体行动','复盘日期','验收证据','实际结果与调整']} rows={commitments}/></div>}
      {report&&(Object.keys(methods) as Method[]).filter(k=>team.methods?.[k]?.some(Boolean)).map(k=><div key={k} className="recap">
        <h3>{methods[k].name}</h3><DataTable headings={['讨论环节','小组记录']} rows={methods[k].fields.map((f,i)=>[f,team.methods![k][i]])}/>
      </div>)}
      {report&&<Charts {...props}/>}
      {d&&!!d.points.length&&(!!filled(team.boards[1]).length||!!d.diagram?.length)&&<div className="memo"><h3>关键判断与依据</h3><ul>{d.points.map((x,i)=><li key={i}>{x}</li>)}</ul></div>}
      {!!qs.length&&<div className="memo concerns"><h3>分歧与待核事项</h3><ul>{qs.map((x,i)=><li key={i}>{x}</li>)}</ul></div>}
      {!!scan.length&&<div className="scan"><h3>{topic.form[0][0]} · 依据表</h3><DataTable headings={topic.form[0].slice(1)} rows={scan}/></div>}
      {!report&&group===7&&<p className="notice">研讨优先级仅用于安排讨论，请交专业人员复核管理判断。</p>}
      {report&&!!rounds.length&&<div className="recap"><h3>已确认的各轮小结</h3><DataTable headings={['轮次','阶段判断']} rows={rounds}/></div>}
      {report&&!!evidence.length&&<div className="evidence"><h3>各轮发言依据 <small>仅含发表稿</small></h3>
        <DataTable headings={['轮次与索引','发言人','来源','发表稿','分类','票数']} rows={evidence}/>
      </div>}
    </div>
  </div>
}

export function Report(props:Props&{edit:()=>void,generate:()=>void}){
  const {team,edit,generate}=props
  const d=team.report
  const [brief,setBrief]=useState(false)
  return <article className={'folio '+(brief?'brief':'')}>
    <div className="folio-tools row wrap no-print">
      <b>成果报告</b>
      <div className="push row wrap">
        {d&&<><button className="outline" onClick={()=>setBrief(!brief)}><Presentation/>{brief?'完整报告':'一页汇报'}</button><button className="outline" onClick={()=>window.print()}><Printer/>打印 / PDF</button>
          <button className="outline" onClick={edit}><PenLine/>编辑与确认</button></>}
        <button className="primary" onClick={generate}>{d?<RefreshCw/>:<Sparkles/>}{d?'重新生成':'生成最终观点'}</button>
      </div>
    </div>
    {brief&&<div className="brief-hint no-print">5 分钟汇报　·　1 分钟讲愿景，2 分钟讲关键方向和依据，2 分钟讲验收与行动。内容较长时请在打印预览中核对分页。</div>}
    {!d&&<div className="notice no-print">以下为当前材料预览。生成最终观点后可核对判断、分歧及行动，再确认和导出。</div>}
    <Results {...props} report/>
  </article>
}

export function Canvas(props:Props&{finishLabel?:string,project:boolean,extract:()=>void,finish:()=>void,save:(data:Extra&{boards?:string[][][]})=>void}){
  const {group,team,topic,save}=props
  const [editing,setEdit]=useState(!team.boards.some(b=>filled(b).length)&&!team.vision)
  const edit=!props.project&&editing
  const update=(i:number,rows:string[][])=>save({boards:team.boards.map((b,j)=>j===i?rows:b)})
  const hints=group<6?['明确市场与取舍，统一量纲，从 2030 年倒推各年目标。','建议聚焦 3 至 5 场。逐项核对差距、核心突破方向与贡献。']:
    group===6?['从客户原话出发，比较频次、感受强度、影响面与可解决性。','建议保留 3 至 5 个核心痛点。逐层追问原因，未经验证的解释标为假设。']:
    ['扫描十个管理维度，记录事实、影响和研讨优先级。','按一个主短板、两个关键短板排序。每项列出核验依据和复查方法。']
  return <article className={'folio '+(edit?'editing':'')}>
    <div className="folio-tools row wrap no-print">
      <button className="outline" onClick={()=>setEdit(!editing)}>{edit?<><Presentation/>预览成果图</>:<><PenLine/>编辑画布</>}</button>
      <div className="push row wrap"><button className="outline" onClick={props.extract}><Sparkles/>从发言提取</button>
        <button className="primary" onClick={props.finish}>{props.finishLabel||'前往成果报告'}<ArrowRight/></button></div>
    </div>
    {edit&&<div className="paper no-print">
      <div className="muted">{props.name}　/　{groupNames[group]}</div><h2>{topic.name} · 三张研讨画布</h2>
      <MatrixResults team={team}/>
      <ExtraEdit group={group} data={team} change={save}/>
      {topic.form.map(([name,...headings],i)=><section key={i}>
        <h3><span className="num">{i+1}</span>{name}</h3>
        <p className="form-hint">{hints[i]||'对应上轮方向，写明开始时间、里程碑、主责、协同资源与验收证据。'}</p>
        {!i&&!team.boards[i].length&&<button className="textbtn template-fill" onClick={()=>update(i,seed(group).map(x=>[x,'','','']))}><Check/>载入{group<6?'战略选择':group===6?'六个客户场景':'十个分析维度'}模板</button>}
        <TableEdit headings={headings} rows={team.boards[i]} change={rows=>update(i,rows)}/>
      </section>)}
      <button className="primary" onClick={()=>setEdit(false)}><Presentation/>预览成果图</button>
    </div>}
    <Results {...props} report={false}/>
  </article>
}
