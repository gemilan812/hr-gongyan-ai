import {withEvidence} from './evidence.ts'
import {reviews} from './activity.ts'
import {Journal} from './Journal.tsx'
import {MatrixStudio} from './Matrix.tsx'
import {matrixPoints} from './matrix.ts'
import {useState} from 'react'
import {groupNames,localSummary,topicOf,type Digest,type Team,type Person,type Round} from './model.ts'
import {Modal,DigestEditor} from './ui.tsx'
import {Workshop} from './Circle.tsx'
import {Canvas,Report} from './Results.tsx'
import {MethodEditor} from './Methods.tsx'
import {type Method} from './methods.ts'
import {type Phase} from './learning.ts'
import {authorOf} from './records.ts'
import {Check,Layers3,Send} from 'lucide-react'

export type DeskRoom={desk:Team,group:number,me:string,role:string,step:number,name:string,ai:boolean,sealedCount?:number,
  submitted?:{status:string,by:string,when:number}}
export function Desk({initialPage,room,action,ask,close,writeAs}:{initialPage:string,room:DeskRoom,action:(d:object)=>Promise<void>,ask:(task:string,method?:Method)=>Promise<any>,close:()=>void,writeAs:(id:string)=>void}){
  const [page,go]=useState(initialPage),[error,fail]=useState(''),[busy,wait]=useState(false),[name,set]=useState('')
  const [draft,prepare]=useState<Digest>(),[final,mode]=useState(false)
  const team=room.desk,topic=topicOf(room.group),r=team.rounds[room.step]
  const [revision,rev]=useState(team.revision||0)
  const [copy,edit]=useState(team)
  const [q,question]=useState(''),[hint,note]=useState('')
  const [review,target]=useState('')
  const me=r.members.find(x=>x.id===room.me)
  const host={name:room.name,group:room.group,topic,team}
  const run=async(fn:()=>Promise<void>)=>{
    if(busy)return
    fail('');wait(true)
    try{await fn()}catch(e){fail((e as Error).message)}finally{wait(false)}
  }
  const op=(op:string,data:object={},after?:()=>void)=>run(async()=>{
    await action({kind:'manage',op,data,control:JSON.stringify([r.plan,r.circle,r.followUp]),revision:['board','method','digest','subject','review'].includes(op)?revision:team.revision});after?.()
  })
  function change(fn:(rr:Round)=>void){
    const x=structuredClone(r);fn(x)
    if(JSON.stringify(x.plan)!==JSON.stringify(r.plan))return void op('plan',{plan:x.plan||[]})
    if(x.circle?.focus!==r.circle?.focus)return void op('focus',{id:x.circle?.focus})
    const e=x.entries.find(a=>r.entries.find(b=>b.id===a.id)?.tag!==a.tag)
    if(e)return void op('tag',{id:e.id,tag:e.tag})
    const id=Object.keys(x.positions||{}).find(id=>r.positions?.[id]!==x.positions?.[id])
    if(id)return void op('position',{id,pos:x.positions![id]})
  }
  function summary(isFinal:boolean,again=false){
    void run(async()=>{
      const rounds=isFinal?team.rounds:[r]
      const entries=rounds.flatMap(x=>x.entries)
      const existing=isFinal?team.report:r.summary
      if(!entries.length&&!matrixPoints(rounds).length&&!team.boards.flat(2).some(Boolean)&&!team.methods?.decision?.[0]&&!existing)throw Error('请先记录观点或填写画布')
      if(room.sealedCount)throw Error('请先揭示静写卡')
      const result=existing&&!again?existing:room.ai?{...await ask(isFinal?'report':'summary'),source:'DeepSeek V4.1 Flash',confirmed:false}:
        localSummary(entries,isFinal?team.boards:[],isFinal?rounds.flatMap(x=>x.summary?.confirmed?[x.summary.view]:[]):[])
      if(!room.ai&&(!existing||again))withEvidence(result,rounds,isFinal?0:team.step)
      if(!room.ai&&isFinal&&(!existing||again)&&team.methods?.decision?.[0])result.view=team.methods.decision[0]
      mode(isFinal);prepare(result);rev(team.revision||0);go('digest')
    })
  }
  const home=()=>{go('home');fail('')}
  function extract(){
    void run(async()=>{
      const result=room.ai?await ask('board'):{boards:team.rounds.reduce<string[][][]>((b,rr,i)=>{
        rr.entries.forEach(e=>b[i<2?0:i===3?2:1].push([e.tag,e.text,'','']));return b
      },[[],[],[]])}
      edit({...copy,vision:copy.vision||result.vision,metrics:copy.metrics?.length?copy.metrics:result.metrics,
        supports:copy.supports?.length?copy.supports:result.supports,
        boards:copy.boards.map((b,i)=>[...b,...result.boards[i].filter((row:string[])=>!b.some(prior=>JSON.stringify(row)===JSON.stringify(prior)))])})
      fail('已加入草稿，请检查后保存画布。')
    })
  }
  const sendBoard=()=>op('board',{vision:copy.vision,boards:copy.boards,metrics:copy.metrics,supports:copy.supports},home)
  const commits=team.rounds.flatMap(rr=>rr.entries.filter(e=>e.commitment).map(e=>({e,person:authorOf(rr,e)})))
  return <Modal title={groupNames[room.group]+' · 研讨工作台'} close={close} wide>
    <div className="desk">
      <div className="row wrap desk-tools">
        {page!=='home'&&<button className="textbtn" onClick={home}>‹ 工作台</button>}
        <b>{topic.name} · 第 {room.step+1} 轮</b><span className="push">{room.role}</span>
      </div>
      {(busy||error)&&<p className="desk-alert">{busy?'正在处理…':error}</p>}
      <fieldset disabled={busy}>
        {page==='home'&&<>
          <div className="row wrap"><h3>主持讨论</h3><button className="textbtn push" onClick={()=>{rev(team.revision||0);set(team.subject||'');go('subject')}}>设置本组议题</button></div>
          <div className="row wrap">
            <select aria-label="切换轮次" value={room.step} onChange={e=>op('round',{step:+e.target.value})}>{topic.stages.map((s,i)=><option key={s} value={i}>第 {i+1} 轮 · {s}</option>)}</select>
            <button className="outline" onClick={()=>op('clock')}>{r.end?'暂停':'开始计时'}</button>
            <button className="outline" onClick={()=>op('clock',{reset:true})}>重置</button>
          </div>
          <div className="desk-grid"><button className="primary" onClick={()=>go('circle')}><Layers3/>行动学习</button>
            <button className="outline" onClick={()=>{set('');go('people')}}>选择发言人 / 代记</button>
            <button className="outline" onClick={()=>go('journal')}>操作记录</button>
            <button className="outline" onClick={()=>go('matrix')}>评分矩阵</button>
            <button className="outline" onClick={()=>summary(false)}>本轮小结</button>
            <button className="outline" onClick={()=>{rev(team.revision||0);go('methods')}}>结论模板</button>
            <button className="outline" onClick={()=>{rev(team.revision||0);edit(team);go('board')}}>研讨画布</button>
            <button className="outline" onClick={()=>go('report')}>成果报告</button>
          </div>
          {!!commits.length&&<><h3>行动与复盘</h3>{commits.map(({e,person})=><button className="review-item" key={e.id} onClick={()=>{rev(team.revision||0);target(e.id);set('');go('review')}}>{person.name} · {e.text}　{e.commitment?.review||reviews(team,e.id).length?'已复盘':'记录复盘'}</button>)}</>}
          <h3>提交至会场电脑</h3>
          <p className="hint">{room.submitted?room.submitted.status+' · '+room.submitted.by+' · '+new Date(room.submitted.when).toLocaleString('zh-CN'):'尚未提交。共享中的发言已实时保存在主机。'}</p>
          <button className="primary" onClick={()=>{rev(team.revision||0);go('submit')}}><Send/>提交本组成果</button>
          <p className="hint">角色仅作身份标识，三种角色可使用相同功能。未发送的草稿留在这台设备。</p>
        </>}
        {page==='subject'&&<><label>本组的具体研究问题<input maxLength={100} value={name} onChange={e=>set(e.target.value)}/></label><button className="primary" onClick={()=>op('subject',{subject:name},()=>{set('');home()})}>保存本组议题</button></>}
        {page==='people'&&<>
          <p className="hint">选择姓名后，发言和润色稿记在该人名下。代记后可切回本人。</p>
          <div className="row wrap">{r.members.map(m=><button className="choice" key={m.id} onClick={()=>{writeAs(m.id);close()}}>{m.name}{m.id===room.me?'（我）':''}</button>)}</div>
          <label>补录线下组员<input maxLength={16} value={name} onChange={e=>set(e.target.value)}/></label>
          <button className="primary" disabled={!name.trim()} onClick={()=>op('add',{name},()=>set(''))}>添加成员</button>
        </>}
        {page==='journal'&&<Journal team={team}/> }
        {page==='matrix'&&<MatrixStudio key={room.step} r={r} person={me} apply={data=>action({kind:'matrix',data})}/>}
        {page==='circle'&&<Workshop matrix={()=>go('matrix')} r={r} topic={topic} group={room.group} step={room.step} change={change} sealedCount={room.sealedCount}
          start={(phase,clear)=>{void op('phase',{phase,clear,reveal:true})}} done={close} online={room.ai} select={id=>op('floor',{id})}
          vote={e=>run(()=>action({kind:'vote',entry:e.id,support:!e.votes.includes(room.me)}))} speaker={room.me}
          assist={e=>run(async()=>{const result=room.ai?await ask('followup'):{question:e?'关于「'+e.text.slice(0,20)+'」，能用什么记录核实？':topic.questions[room.step][2],hint:topic.questions[room.step][1]}
            question(result.question);note(result.hint);go('follow')})}/>}
        {page==='follow'&&<><label>现场追问<textarea rows={3} value={q} onChange={e=>question(e.target.value)}/></label><label>核实建议<textarea value={hint} onChange={e=>note(e.target.value)}/></label>
          <button className="primary" onClick={()=>op('question',{q,hint},close)}>发布到本轮</button></>}
        {page==='methods'&&<MethodEditor team={team} generate={room.ai?async k=>(await ask('method',k)).values:undefined} save={(key,values)=>op('method',{key,values},home)}/>}
        {page==='board'&&<><Canvas {...host} team={copy} project={false} extract={extract} finish={sendBoard} save={data=>edit({...copy,...data})} finishLabel="保存画布"/>
          <footer><button className="primary" onClick={sendBoard}>保存画布</button></footer></>}
        {page==='review'&&<><label>结果、差距和调整<textarea rows={5} value={name} onChange={e=>set(e.target.value)}/></label>
          <button className="primary" onClick={()=>op('review',{id:review,review:name},()=>{set('');home()})}>保存复盘</button></>}
        {page==='digest'&&draft&&<><h3>{final?'最终观点':'本轮小结'}</h3><DigestEditor digest={draft} final={final} save={digest=>op('digest',{final,digest},()=>go(final?'report':'home'))}/></>}
        {page==='report'&&<Report {...host} edit={()=>summary(true)} generate={()=>summary(true,true)}/>}
        {page==='submit'&&<><p className="quote">{topic.name} · {team.rounds.length} 轮 · {team.rounds.flatMap(x=>x.entries).length} 条已揭示发言</p>
          <p className="hint">提交本组名单、原话和发表稿、投票、各轮小结、三张画布、矩阵与评分、结论模板、行动复盘及报告至主机。再次提交将更新本组上次提交的版本。</p>
          {!team.report?.confirmed&&<p className="warning">本组尚未确认最终观点，当前将按草稿提交。</p>}
          <footer><button className="outline" onClick={home}>返回</button><button className="primary" onClick={()=>run(async()=>{await action({kind:'submit',revision});home()})}><Check/>确认提交</button></footer>
        </>}
      </fieldset>
    </div>
  </Modal>
}
