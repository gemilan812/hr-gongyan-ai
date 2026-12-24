import {useState} from 'react'
import {ArrowRight,ChevronDown,ChevronUp,Table2} from 'lucide-react'
import {phases,stageCue,turnOrder} from './learning.ts'
import {type Person,type Team,type Entry} from './model.ts'
import {authorOf,type Draft} from './records.ts'
import {pledges,reviews,released,type ActivityOp} from './activity.ts'

type Props={team:Team,actor?:Person,identity?:string,draft:Draft,update:(d:Draft)=>void,guide:()=>void,matrix:()=>void,
  act:(a:ActivityOp)=>Promise<void>,vote:(e:Entry)=>void,hidden?:number,own?:{id:string,text:string}[],disabled?:boolean}
export function Participation({team,actor,identity,draft,update,guide,matrix,act,vote,hidden,own,disabled}:Props){
  const r=team.rounds[team.step],c=r.circle!,p=c.phase,people=turnOrder(r),items=released(r)
  const mine=identity||actor?.id,has=(e:Entry)=>e.votes.includes(mine||'')
  const cards=own??r.entries.filter(e=>e.sealed&&e.author===mine)
  const [show,toggle]=useState(true),[tag,group]=useState(''),[focus,focusOn]=useState('')
  const [fact,write]=useState(''),[error,fail]=useState(''),[busy,wait]=useState(false)
  const [fields,set]=useState(['','','',''])
  const commits=pledges(team),source=commits.find(e=>e.id===focus)
  const questions=items.filter(e=>e.phase==='ask'&&!e.clarification)
  const pending=questions.filter(q=>!items.some(x=>x.clarification&&x.replyTo===q.id))
  const target=items.find(e=>e.id===(draft.replyTo||c.focus))
  const ranked=[...items].sort((a,b)=>b.votes.length-a.votes.length)
  const categories=[...new Set(ranked.map(e=>e.tag))]
  const picks=team.rounds.flatMap(rr=>(rr.matrices||[]).flatMap(m=>m.choice&&!m.stale?[m.choice]:[]))
  const info={write:'已交 '+(hidden??r.entries.filter(e=>e.sealed).length)+' 张卡片',share:Object.keys(c.turns||{}).length+' / '+people.length+' 已过',
    ask:pending.length+' 个待澄清',vote:(people.find(m=>m.id===mine)?.name||'本人')+' · 还可投 '+(2-items.filter(has).length)+' 票',commit:commits.length+' 项承诺',review:commits.filter(e=>e.commitment?.review||reviews(team,e.id).length).length+' / '+commits.length+' 已复盘'}
  async function run(a:ActivityOp,after?:()=>void){
    if(busy)return
    fail('');wait(true)
    try{await act(a);after?.()}catch(e){fail((e as Error).message)}finally{wait(false)}
  }
  function seed(text:string){
    if(!draft.text.trim()||window.confirm('将替换当前发言草稿，继续？'))update({text,replyTo:draft.replyTo,pledge:draft.pledge})
  }
  return <section className="participate">
    <div className="row">
      <button className="phase-banner" onClick={guide}><strong>{phases[p][0]}　{info[p]}</strong><span>带领流程 <ArrowRight/></span></button>
      <button className="icon" title={show?'收起活动':'展开活动'} onClick={()=>toggle(!show)}>{show?<ChevronUp/>:<ChevronDown/>}</button>
    </div>
    {show&&<fieldset disabled={disabled||busy} className="participate-body">
      <p>{stageCue(c,r.members)}</p>
      {p==='write'&&<>
        <div className="row wrap"><b>我的静写卡 · {cards.length}</b><small>在下方输入后点「交卡」，揭示前可撤回。</small></div>
        {cards.map(e=><div className="act-item row" key={e.id}><span>{e.text}</span><button className="textbtn push" onClick={()=>run({op:'withdraw',id:e.id},()=>{if(!draft.text)update({text:e.text})})}>撤回</button></div>)}
      </>}
      {p==='share'&&<>
        <div className="row wrap">{people.map(person=><span key={person.id} className={c.floor===person.id?'on-air':'act-person'}>{person.name} · {c.floor===person.id?'正分享':c.turns?.[person.id]==='pass'?'已讲':c.turns?.[person.id]==='skip'?'跳过':'等待'}</span>)}</div>
        {items.filter(e=>e.phase==='write'&&e.author===c.floor).map(e=><p key={e.id} className="act-item">静写卡　{e.text}</p>)}
        {c.floor&&<div className="row wrap"><button className="outline" onClick={()=>run({op:'skip',id:c.floor!})}>跳过此人</button>
          <button className="primary" disabled={c.floor!==actor?.id} onClick={()=>run({op:'pass',id:c.floor!})}>讲完了，交棒<ArrowRight/></button>
          {actor?.id===c.floor&&<small>可先在下方发言，讲完再交棒。</small>}</div>}
      </>}
      {p==='ask'&&<>
        {r.followUp&&<p>现场追问　{r.followUp[0]}</p>}
        <select aria-label="提问对象" value={target?.id||''} onChange={e=>update({...draft,replyTo:e.target.value})}>
          <option value="">{c.focus?'跟随现场焦点':'向全组提问'}</option>
          {items.map(x=><option key={x.id} value={x.id}>{authorOf(r,x).name} · {x.text.slice(0,60)}</option>)}
        </select>
        <div className="row wrap">{['有哪些具体事例？','这项判断的依据是什么？','还有哪些例外？'].map(x=><button key={x} className="textbtn" onClick={()=>seed(x)}>{x}</button>)}</div>
        {!!questions.length&&<><select aria-label="选择要澄清的问题" value={focus} onChange={e=>{focusOn(e.target.value);write('')}}>
          <option value="">选择问题，补充事实或证据</option>
          {questions.map(q=><option value={q.id} key={q.id}>{pending.includes(q)?'待澄清':'已回应'} · {q.text.slice(0,60)}</option>)}</select>
          {focus&&<><p>{questions.find(e=>e.id===focus)?.text}</p><textarea rows={2} maxLength={600} placeholder="仅陈述观察、数据来源或待核之处" value={fact} onChange={e=>write(e.target.value)}/>
            <button className="outline" disabled={!fact.trim()} onClick={()=>run({op:'clarify',id:focus,text:fact},()=>{write('');focusOn('')})}>提交事实澄清</button></>}</>}
      </>}
      {p==='vote'&&<>
        <div className="row wrap"><button className="outline" onClick={matrix}><Table2/>进入评分矩阵</button>
          {ranked[0]?.votes.length>0&&<b>领先 {ranked[0].votes.length} 票 · {ranked.filter(e=>e.votes.length===ranked[0].votes.length).length} 项</b>}</div>
        <input maxLength={32} placeholder="输入新分类，再点卡片旁的「移入」" value={tag} onChange={e=>group(e.target.value)}/>
        {!items.length&&<p>先在下方写入一条候选观点，再归类投票。</p>}
        {categories.map(category=><div key={category}><b>#{category} · {items.filter(e=>e.tag===category).reduce((s,e)=>s+e.votes.length,0)} 票</b>
          {ranked.filter(x=>x.tag===category).map(e=><div key={e.id} className="act-item">
            <p>{authorOf(r,e).name}　{e.text}</p>
            <div className="row wrap"><select aria-label="移动分类" value={e.tag} onChange={ev=>run({op:'group',id:e.id,previous:e.tag,tag:ev.target.value})}>{categories.map(x=><option key={x}>{x}</option>)}</select>
              {tag.trim()&&<button className="textbtn" onClick={()=>run({op:'group',id:e.id,previous:e.tag,tag})}>移入新分类</button>}
              <button className={'choice push '+(has(e)?'chosen':'')} onClick={()=>vote(e)}>{has(e)?'撤票':'投票'} · {e.votes.length}</button></div>
          </div>)}</div>)}
      </>}
      {p==='commit'&&<>
        <select aria-label="承诺方向" value="" onChange={e=>{if(e.target.value)seed('我承诺落实「'+e.target.value+'」，具体行动是')}}>
          <option value="">从小组取舍或已揭示观点起草承诺</option>
          {picks.map((x,i)=><option key={i} value={x}>取舍 · {x}</option>)}
          {ranked.map(e=><option key={e.id} value={e.text.slice(0,160)}>{e.votes.length} 票 · {e.text.slice(0,70)}</option>)}</select>
        <small>下方填写复盘日期、验收证据和行动，再提交。</small>
        {commits.map(e=><div key={e.id} className="act-item">{authorOf(r,e).name} · {e.commitment!.due}　{e.text}<br/>验收　{e.commitment!.proof}</div>)}
      </>}
      {p==='review'&&<>
        <select aria-label="复盘对象" value={focus} onChange={e=>{focusOn(e.target.value);set(['','','',''])}}><option value="">独立复盘 · 自填预期</option>
          {commits.map(e=><option key={e.id} value={e.id}>{authorOf(r,e).name} · {e.text.slice(0,60)}</option>)}</select>
        {source&&<><div className="act-item">{source.text}<br/>{source.commitment!.due} · {source.commitment!.proof}</div>
          {reviews(team,source.id).map(e=><div key={e.id} className="act-item">{authorOf(r,e).name} · {e.text}</div>)}</>}
        {['原来希望达成什么？','实际结果与证据','差距、原因与学到的经验','下次具体调整'].map((x,i)=>i===0&&source?null:<input key={i} aria-label={x} placeholder={x} value={fields[i]} maxLength={400} onChange={e=>set(fields.map((s,j)=>j===i?e.target.value:s))}/>)}
        <button className="primary" disabled={fields.slice(source?1:0).some(s=>!s.trim())} onClick={()=>run({op:'review',id:focus,expected:fields[0],actual:fields[1],gap:fields[2],next:fields[3]},()=>set(['','','','']))}>提交结构化复盘</button>
      </>}
      {error&&<p role="alert" className="error">{error}</p>}
    </fieldset>}
  </section>
}
