import {Participation} from './Participation.tsx'
import {MatrixStudio} from './Matrix.tsx'
import {Desk,type DeskRoom} from './Desk.tsx'
import {parseInvite} from './invitations.ts'
import {roles} from './model.ts'
import './results.css'
import {CardNote,PromiseFields} from './Circle.tsx'
import {isQuestion,questionHint,blocked,canVote,phases,stageCue,type Circle} from './learning.ts'
import type {Entry} from './model.ts'
import {PhotoInput,Trace} from './Writing.tsx'
import {adopt,authorOf,labels,typeDraft,type Draft,type RecordInfo,type Kind} from './records.ts'
import {useEffect,useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {ArrowRight,History,Save,Check,Lightbulb,LogOut,Send,Timer,ThumbsUp,UsersRound,WandSparkles,Wifi,WifiOff} from 'lucide-react'
import {groupNames,localPolish,questionList,topicOf,type Person} from './model.ts'
import {Avatar,Guide,Modal,type GuideItem} from './ui.tsx'
import {Landscape} from './Landscape.tsx'
import './style.css'
import './lan.css'

type Message=RecordInfo & Pick<Entry,'clarification'|'commitment'|'phase'|'sealed'|'recorderName'|'replyTo'|'recordedBy'> & {id:string,author:string,text:string,time:number,count:number,voted:boolean,tag:string,flag:boolean}
type Room=DeskRoom & {sessionId:string,circle?:Circle,sealedCount?:number,followUp?:[string,string],group:number,step:number,name:string,me:string,members:Person[],entries:Message[],remaining:number,end:number,
  serverTime:number,version:number,summary?:string,report?:string,q:number,ai:boolean}
const localKey='gongyan.device.v1'
type Notebook={id:string,token?:string,code?:string,drafts:Record<string,Draft>,rounds:Record<number,Room>,last?:Room}
let notebook:Notebook
const clearDevice=(id:string)=>{localStorage.removeItem(localKey);notebook={id,drafts:{},rounds:{}}}
async function checkProject(){
  const {id}=await (await fetch('/api/project',{cache:'no-store'})).json()
  if(!id)throw Error('服务版本不匹配')
  if(!notebook)try{notebook=JSON.parse(localStorage.getItem(localKey)||'null')}catch{}
  if(notebook?.id!==id){clearDevice(id);return false}
  return true
}
function persist(){
  const {last,...data}=notebook
  localStorage.setItem(localKey,JSON.stringify({...data,step:last?.step}))
}
function NotebookView({close}:{close:()=>void}){
  const last=notebook.last!
  return <Modal title="本机记录" close={close}>
    <h3>{last.name} · {groupNames[last.group]}</h3>
    <p className="hint">仅显示此设备参加过的轮次。离线记录以最近一次保存为准。</p>
    {Object.values(notebook.rounds).map(r=><section key={r.step}>
      <h3>第 {r.step+1} 轮 · {topicOf(r.group).stages[r.step]}</h3>
      {r.entries.toReversed().map(e=><div key={e.id}>
        {e.author===r.me&&e.history?<Trace item={e} name={authorOf(r,e).name}/>:<p className="quote"><b>{authorOf(r,e).name} · {labels(e)}</b><br/>{e.text}</p>}
        <CardNote item={e}/>
      </div>)}
      {r.summary&&<p className="hint">小结　{r.summary}</p>}
    </section>)}
    {last.report&&<p className="quote">最终观点　{last.report}</p>}
    <footer><button className="outline" onClick={close}>返回</button></footer>
  </Modal>
}
const invitation=parseInvite(location.hash)?.code||location.hash.match(/^#join=([a-f0-9]{10})$/i)?.[1]?.toUpperCase()
if(invitation)history.replaceState(null,'','/')
const makeNonce=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('')
async function request(path:string,body:object){
  const res=await fetch('/api/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),
    signal:AbortSignal.timeout(path==='writing'?155000:6500)})
  const result=await res.json()
  if(!res.ok)throw Object.assign(new Error(result.error||'连接失败'),{status:res.status})
  return result
}
const showError=(e:unknown)=>e instanceof TypeError?'无法连接主机，请检查内网连接':(e as Error).message
function Guest(){
  const [room,setRoom]=useState<Room|null>(null)
  const [code,setCode]=useState(invitation||notebook.code||'')
  const [name,setName]=useState('')
  const [role,choose]=useState(roles[0])
  const [proxy,writeAs]=useState('')
  const [token,useTicket]=useState(()=>!invitation||invitation===notebook.code?notebook.token||'':'')
  const [drafts,write]=useState<Record<string,Draft>>(()=>notebook.drafts)
  const [proposal,setProposal]=useState<{kind:Kind,text:string}>({kind:'raw',text:''})
  const [selected,pick]=useState<Message>()
  function storeDevice(manual=false){
    try{persist();if(manual)error('本机已保存，可点右上角查看历史')}
    catch{error('本机保存失败，请检查浏览器存储空间。已发言内容仍保存在主机。')}
  }
  useEffect(()=>{if(room){notebook.drafts=drafts;storeDevice()}},[drafts,room])
  const [err,error]=useState(''),[busy,wait]=useState(false),[offline,lost]=useState(false)
  const [deskStart,setStart]=useState('home')
  const [modal,open]=useState(''),[preview,suggest]=useState(''),[items,ask]=useState<GuideItem[]>([])
  const [clock,tick]=useState(Date.now())
  const list=useRef<HTMLDivElement>(null),offset=useRef(0),v=useRef(-1),nonce=useRef(makeNonce())
  const me=room?.members.find(p=>p.id===proxy)||room?.members.find(p=>p.id===room.me)
  const stage=room?JSON.stringify([room.sessionId,room.group,room.me,me?.id,me?.name,room.step]):''
  const active=useRef(stage)
  active.current=stage
  const current=drafts[stage]||{text:''}
  const draft=current.text
  function save(d:Draft){nonce.current=makeNonce();write(prev=>({...prev,[stage]:d}))}
  function setDraft(text:string){save(typeDraft(current,text))}
  function accept(result:Room){
    if(result.version<v.current)return
    lost(false);offset.current=result.serverTime-Date.now()
    if(result.members){
      const last=notebook.last
      if(last&&(last.me!==result.me||last.sessionId!==result.sessionId||last.group!==result.group)){
        notebook.rounds={};notebook.drafts={};write({})
      }
      const old=notebook.rounds[result.step]
      for(const e of result.entries){
        if(e.author!==result.me||e.history)continue
        const past=old?.entries.find(x=>x.id===e.id)
        if(past?.history)e.history=past.history
      }
      const {token:_,...view}=result as Room&{token?:string}
      const {desk:privateDesk,...small}=view
      notebook.last=view;notebook.rounds[result.step]=small as Room
      v.current=result.version;setRoom(view)
    }
  }
  function leave(forget=true){
    writeAs('')
    if(forget)clearDevice(notebook.id)
    else{delete notebook.token;delete notebook.code;storeDevice()}
    active.current='';useTicket('');open('');setRoom(null);v.current=-1
    if(forget)write({});error('');setCode('');setName('')
  }
  useEffect(()=>{
    if(!token)return
    let stop=false,timer:number
    async function poll(){
      try{
        const data=await request('state',{token,version:v.current})
        if(!stop)accept(data)
      }catch(e){
        if(stop)return
        if((e as any).status===401){
          try{
            const same=await checkProject()
            if(!stop){leave(!same);error(same?'共享已结束，可查看本机记录或用新内网编号重新加入。':'项目已格式化，请使用新的内网编号。')}
            return
          }catch{lost(true)}
        }
        lost(true)
      }
      if(!stop)timer=window.setTimeout(poll,1200)
    }
    void poll()
    const id=setInterval(()=>tick(Date.now()),1000)
    return()=>{stop=true;clearTimeout(timer);clearInterval(id)}
  },[token])
  useEffect(()=>{if(list.current)list.current.scrollTop=list.current.scrollHeight},[stage,room?.entries.length,room?.summary,room?.report])
  useEffect(()=>{open('');if(stage)error('')},[stage])
  async function run(fn:()=>Promise<void>){
    if(busy)return
    wait(true);error('')
    try{await fn()}catch(e){error(showError(e))}
    finally{wait(false)}
  }
  if(!room)return <main className="arrival">
    <form onSubmit={e=>{e.preventDefault();void run(async()=>{
      const raw=parseInvite(code)?.code||code.trim()
      const x=await request('join',{code:raw,name:name.trim(),role})
      if(!await checkProject())write({})
      notebook.token=x.token;notebook.code=raw.toUpperCase()
      useTicket(x.token);accept(x)
    })}}>
      <div className="brand"><img src="/logo.svg" alt=""/>共研<span>AI</span></div>
      <h1>加入小组研讨</h1><p>连接主持人所在的内网，扫码或输入本组内网编号。</p>
      <label>内网编号<input autoComplete="off" placeholder="扫码自动填入，也可输入内网编号" maxLength={60} value={code} onChange={e=>setCode(e.target.value.toUpperCase())}/></label>
      <label>角色 · 功能相同<select value={role} onChange={e=>choose(e.target.value)}>{roles.map(role=><option key={role}>{role}</option>)}</select></label>
      <label>你的姓名<input placeholder="请使用本组登记的姓名" maxLength={16} value={name} onChange={e=>setName(e.target.value)}/></label>
      {err&&<p className="error">{err}</p>}
      {token&&offline&&<p className="error">暂未连接主机，正在重试。</p>}
      <button className="primary" disabled={busy||!name.trim()||(parseInvite(code)?.code||code.trim()).length!==10}>加入研讨<ArrowRight/></button>
      <small>组内可见姓名和发表稿。此设备自动保留登录与草稿，共用设备请在离开时清除。</small>
      {/iPhone|iPad/i.test(navigator.userAgent)&&<a className="textbtn" href="/gongyan.mobileconfig">添加 iOS 内网桌面入口</a>}
      {notebook.last&&<button type="button" className="textbtn" onClick={()=>open('notebook')}><History/>查看上次记录</button>}
      {notebook.last&&<button type="button" className="textbtn" onClick={()=>leave()}>清除本机记录</button>}
      {notebook.last&&modal==='notebook'&&<NotebookView close={()=>open('')}/>}
      <Landscape/>
    </form>
  </main>
  const topic=topicOf(room.group)
  const seconds=room.end?Math.max(0,Math.ceil((room.end-clock-offset.current)/1000)):room.remaining
  const [prompt,hint]=room.followUp||questionList(topic,room.step)[room.q]
  const c=room.circle,focus=room.entries.find(e=>e.id===c?.focus),locked=blocked(room,me?.id||room.me)
  const votes=room.entries.filter(e=>e.voted).length
  async function action(body:object){
    const next=await request('action',{seenName:room!.members.find(x=>x.id===room!.me)?.name,...body,step:room!.step,token})
    if(notebook.token===token)accept(next)
  }
  function send(){
    if(!draft.trim()||!me||busy||offline||locked)return
    if(c?.phase==='ask'&&!isQuestion(draft))return error(questionHint)
    if(c?.phase==='commit'&&(!current.pledge?.due||!current.pledge?.proof.trim()))return error('请填写复盘日期和验收证据')
    void run(async()=>{
      await action({kind:'send',text:draft,phase:c?.phase,replyTo:current.replyTo,pledge:current.pledge,forMember:me.id,displayName:me.name,history:current.history,nonce:nonce.current})
      if(notebook.token===token){save({text:''});writeAs('')}
    })
  }
  function assist(task:string,answers?:string[][]){
    void run(async()=>{
      const data=room!.ai?await request('writing',{token,text:draft,forMember:me?.id,task,answers,step:room!.step}):null
      if(active.current!==stage)return
      if(task==='guide'){
        ask(data?.items||[
          {question:'你希望先解决什么问题？',options:topic.choices},
          {question:'可以用什么来验证？',options:topic.evidence},
          {question:'接下来怎么做？',options:['复核数据','先做试点','联合复盘']}
        ]);open('guide')
      }else{
        const proposed=data?.text||[draft?localPolish(draft):'',...(answers||[]).map(([q,a])=>{
          const i=items.findIndex(x=>x.question===q)
          return (['建议','判断依据是','下一步，'][i]||'')+a+'。'
        })].join('')
        suggest(proposed)
        setProposal({kind:task==='compose'?'guide':room!.ai?'polish':'local',text:proposed})
        open('preview')
      }
    })
  }
  return <div className="participant"><main>
    <header className="guest-top row"><img src="/logo.svg" alt="共研 AI"/><div><h1>{topic.name} · {groupNames[room.group]}</h1>
      <small className="ellipsis">{room.name}</small></div>
      <button className="push" onClick={()=>open('members')}><UsersRound/>{room.members.length}</button>
      <button className="icon" title="本机记录" onClick={()=>open('notebook')}><History/></button>
      <button className="icon" title="保存到本机" onClick={()=>storeDevice(true)}><Save/></button>
      <button className="icon" title="离开会议"  onClick={()=>open('leave')}><LogOut/></button>
    </header>
    <div className="desk-link row"><span className="ellipsis">{room.role}{room.submitted?' · '+room.submitted.status:''}</span>
      <button className="textbtn push" onClick={()=>{setStart('home');open('desk')}}>研讨工作台 · 主持 / 提交</button></div>
    <div className="round-bar row">
      {offline?<WifiOff/>:<Wifi/>}<b>第 {room.step+1} 轮　{topic.stages[room.step]}</b>
      <Timer className="push"/><time>{[Math.floor(seconds/60),seconds%60].map(n=>String(n).padStart(2,'0')).join(':')}</time>
    </div>
    {c&&<Participation key={stage+c.phase} team={room.desk} actor={me} identity={room.me} draft={current} update={save}
      disabled={busy||offline} hidden={room.sealedCount} own={room.entries.filter(e=>e.sealed)}
      guide={()=>{setStart('circle');open('desk')}} matrix={()=>open('matrix')}
      act={async data=>{await action({kind:'activity',data,phase:c.phase,forMember:data.op==='withdraw'?room.me:me?.id});if(['review','clarify','pass'].includes(data.op))writeAs('')}}
      vote={e=>run(()=>action({kind:'vote',entry:e.id,support:!e.votes.includes(room.me)}))}/>}
    <div className="messages" ref={list}>
      <div className="guest-question"><strong>{room.desk.subject||prompt}</strong>{room.desk.subject&&<p>{prompt}</p>}<p>{hint}</p></div>
      {room.entries.toReversed().map(e=>{
        const m=authorOf(room,e)
        return m&&<div key={e.id} className={'message '+(m.id===room.me?'mine':'')}>
          <Avatar person={m}/><div className="msg-group">
           <div className="byline"><b>{m.name}</b><small>{m.role===roles[0]?'组员':m.role}</small><span className="source-mark">{labels(e)}{e.recordedBy?' · '+(e.recorderName||room.members.find(x=>x.id===e.recordedBy)?.name||'')+'代记':''}</span><time>{new Date(e.time).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'})}</time></div>
           <CardNote item={e}/>
           {e.replyTo&&room.entries.some(x=>x.id===e.replyTo)&&<small className="muted">回应　{room.entries.find(x=>x.id===e.replyTo)?.text.slice(0,36)}</small>}
           <button className="bubble"  disabled={!e.history} onClick={()=>{pick(e);open('history')}}>{e.text}</button>
           <div className="reactions"><button className={'react '+(e.voted?'voted':'')} disabled={busy||!me||offline||!canVote(room)||e.sealed} onClick={()=>run(()=>action({kind:'vote',entry:e.id,support:!e.voted}))}><ThumbsUp/>{e.count||'支持'}</button>
             <span className="tag"># {e.tag}</span>{e.flag&&<span className="warning">待核</span>}</div>
          </div></div>
      })}
      {room.summary&&<div className="summary-message"><strong>本轮小结</strong>{room.summary}</div>}
      {room.report&&<div className="summary-message"><strong>最终观点</strong>{room.report}</div>}
    </div>
    {(offline||err)&&<button className="guest-err" onClick={()=>error('')}>{offline?'连接中断，正在自动重连…':err}</button>}
    {me?<div className="composer">
      <div className="toolbar row"><Avatar person={me} size={25}/><button className="ellipsis" onClick={()=>{setStart('home');open('desk')}}>{me.id!==room.me?'代记 · ':''}{me.name}</button>
        <span className="divider"/><button className="tool" disabled={busy||!draft.trim()} onClick={()=>assist('polish')}><WandSparkles/>{room.ai?'AI 润色':'润色'}</button>
        <button className="tool" disabled={busy} onClick={()=>assist('guide')}><Lightbulb/>引导表达</button>
        <PhotoInput key={stage} name={me.name} token={token} disabled={busy||offline} step={room.step} available={2000-draft.trim().length-(draft.trim()?1:0)}
          apply={text=>save(adopt(current,'ocr',[draft.trim(),text].filter(Boolean).join('\n')))}/>
      </div>
      {current.history?.length?<div className="row guest-version"><span>{labels(current)} · 主持人可查看原稿</span><button className="textbtn push" onClick={()=>save({text:current.history![0].text})} disabled={busy}>还原原文</button></div>:null}
      {c?.phase==='commit'&&<PromiseFields value={current.pledge||{due:'',proof:''}} change={pledge=>{if(!busy)save({...current,pledge})}}/>}
      <textarea disabled={busy} aria-label="我的发言" value={draft} maxLength={2000} placeholder={c?.phase==='ask'?'例如，这个判断可以用哪条记录验证？':'输入你的观点…'} onChange={e=>setDraft(e.target.value)}
        onKeyDown={e=>{if(e.key==='Enter'&&(e.metaKey||e.ctrlKey)&&!e.nativeEvent.isComposing)send()}}/>
      <div className="row"><small className="muted">{room.members.find(m=>m.id===room.me)?.name} · 还可投 {2-votes} 票 · {room.ai?'辅助写作将调用 DeepSeek':'本地辅助'}</small>
        <button disabled={busy||offline||!draft.trim()||locked} onClick={send} className="primary send push"><Send/>{busy?'处理中':c?.phase==='write'?'交卡':locked?'等待分享':c?.phase==='commit'?'提交承诺':c?.phase==='ask'?'提问':'发送'}</button>
      </div>
    </div>:<div className="guest-question">本轮未列入名单，请联系主持人。</div>}
    {modal==='notebook'&&notebook.last&&<NotebookView close={()=>open('')}/>}
    {modal==='matrix'&&<Modal title="行动学习 · 评分矩阵" wide close={()=>open('')}><MatrixStudio key={stage} r={room.desk.rounds[room.step]} person={room.members.find(m=>m.id===room.me)} apply={data=>action({kind:'matrix',data})}/></Modal>}
    {modal==='desk'&&<Desk initialPage={deskStart} room={room} close={()=>open('')} action={action} writeAs={writeAs}
      ask={(task,method)=>request('writing',{token,task,method,text:'',step:room.step})}/>}
    {modal==='members'&&<Modal title="本轮成员" close={()=>open('')}><div className="people-list">{room.members.map(m=><div key={m.id} className="row">
      <Avatar person={m}/>{m.name}<small>{m.role}</small>{room.entries.some(e=>e.author===m.id)&&<Check className="push"/>}</div>)}</div></Modal>}
    {modal==='history'&&selected&&<Modal title="我的发言记录" close={()=>open('')}><Trace item={selected} name={authorOf(room,selected).name}/></Modal>}
    {modal==='guide'&&<Modal title={'引导表达 · '+me?.name} close={()=>open('')}>{err&&<p className="error">{err}</p>}<Guide items={items} original={draft} compose={a=>assist('compose',a)}/></Modal>}
    {modal==='preview'&&<Modal title={'确认个人观点 · '+me?.name} close={()=>open('')}>{draft&&<p className="quote">{draft}</p>}<p className="hint">发送后主持人可查看原话和采用版本，其他成员仅看到发表稿和来源标识。</p><textarea rows={6} maxLength={2000} value={preview} onChange={e=>suggest(e.target.value)}/>
      <footer><button className="primary" disabled={!preview.trim()||preview.length>2000||proposal.text.length>2000} onClick={()=>{save(adopt(current,proposal.kind,preview,proposal.text));open('')}}>采用并返回输入框</button></footer></Modal>}
    {modal==='leave'&&<Modal title="离开本组？" close={()=>open('')}><p>直接关闭页面可保留记录并自动重连。共用设备请选择清除，主机仍保留已发送内容。</p><footer><button className="outline" onClick={()=>open('')}>取消</button><button className="primary" onClick={()=>run(async()=>{await request('leave',{token});leave()})}>离开并清除本机</button></footer></Modal>}
  </main></div>
}
const root=createRoot(document.getElementById('root')!)
checkProject().then(()=>{
  notebook.last=notebook.rounds[(notebook as Notebook&{step:number}).step]
  root.render(<Guest/>)
}).catch(()=>root.render(<div className="empty"><h3>无法检查上次记录</h3><p>请确认已连接会议内网，并允许此浏览器保存数据。</p><button className="primary" onClick={()=>location.reload()}>重新连接</button></div>))
