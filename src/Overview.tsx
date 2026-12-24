import {MatrixResults} from './Matrix.tsx'
import {Download,Printer} from 'lucide-react'
import {groupNames,topicOf,type Session} from './model.ts'
import {submissionState} from './submission.ts'
import {download} from './io.ts'
import {DataTable} from './ui.tsx'
import {authorOf,labels} from './records.ts'
export function Overview({session,jump}:{session:Session,jump:(n:number)=>void}){
  const stats=session.teams.map((team,g)=>{
    const rec=session.receipts?.[g]
    const t=rec?.snapshot||team
    const entries=t.rounds.flatMap(r=>r.entries).filter(e=>!e.sealed)
    return {g,t,rec,entries,topic:topicOf(g),status:submissionState(team,rec)}
  })
  const submitted=stats.filter(x=>x.rec)
  const max=Math.max(1,...stats.map(s=>s.entries.length))
  return <article className="folio">
    <div className="folio-tools row wrap no-print">
      <b>八组汇总</b><button className="outline push" onClick={()=>window.print()}><Printer/>打印 / PDF</button>
      <button className="primary" onClick={()=>download(session.name+'-八组完整档案.json',JSON.stringify({selected:session.id,sessions:[session],host:''},null,2),'application/json')}><Download/>导出八组完整档案</button>
    </div>
    <div className="result-sheet"><div className="mast"><div className="mast-kicker">{session.name}</div>
      <h2>五大议题 · 八组成果汇总</h2><div className="mast-meta">已提交 {submitted.length} / 8 组　·　提交后有修改 {stats.filter(s=>s.status==='提交后有修改').length} 组</div></div>
      <div className="sheet-body">
        <p className="form-hint">已提交组按最近一次提交统计，未提交组显示实时进度。完整档案同时保存各组最新内容及提交版本。</p>
        <div className="overview-grid">{stats.map(({g,t,rec,entries,topic,status})=><button key={g} onClick={()=>jump(g)}><b>{groupNames[g]}　{t.subject||topic.name}</b>
          <span className={status==='已提交'?'':'pending'}>{status}</span><div><i style={{width:entries.length/max*100+'%'}}/></div>
          <small>{entries.length} 条发言 · {new Set(entries.map(e=>e.author)).size} 人 · {rec?rec.by+'　'+new Date(rec.when).toLocaleString('zh-CN'):'第 '+(t.step+1)+' 轮'}</small>
        </button>)}</div>
        {submitted.map(({g,t,topic,rec,entries})=><div className="group-detail" key={g}>
          <h3>{groupNames[g]} · {t.subject||topic.name}</h3>
          <div className="judgement"><b>{t.report?.confirmed?'最终观点':'待小组确认'}</b><p>{t.report?.view||t.methods?.decision?.[0]||'尚未形成最终观点'}</p></div>
          {!!t.report?.questions.length&&<p>分歧与待核　{t.report.questions.join('　')}</p>}
          <MatrixResults team={t}/>
          <DataTable headings={topic.form[2].slice(1)} rows={t.report?.actions.length?t.report.actions:t.boards[2]}/>
          <details><summary>核对提交时的 {entries.length} 条发言</summary>
            <DataTable headings={['轮次','发言人','来源','发表稿']} rows={t.rounds.flatMap((r,i)=>r.entries.filter(e=>!e.sealed).map(e=>[topic.stages[i],authorOf(r,e).name,labels(e),e.text]))}/>
          </details>
        </div>)}
      </div>
    </div>
  </article>
}
