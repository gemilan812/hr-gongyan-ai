import {withEvidence} from './evidence.ts'
import {logChanges,addReview,logEvent} from './journal.ts'
import {Journal} from './Journal.tsx'
import {MatrixStudio} from './Matrix.tsx'
import {Participation} from './Participation.tsx'
import {applyActivity,type ActivityOp} from './activity.ts'
import {applyMatrix,type MatrixOp,matrixPoints} from './matrix.ts'
import {Overview} from './Overview.tsx'
import {inviteNumber,parseInvite} from './invitations.ts'
import {MethodEditor} from './Methods.tsx'
import {standalone,restore,track,flush,formatProject} from './vault.ts'
import {Workshop,PromiseFields,CardNote} from './Circle.tsx'
import {phases,isQuestion,questionHint,nextPhase,phaseData,canVote,blocked,stageCue,spotlight,turnOrder,type Phase} from './learning.ts'
import {Report,Canvas,ExtraEdit,type Extra} from './Results.tsx'
import {PhotoInput,Trace} from './Writing.tsx'
import {adopt,authorOf,assignFirst,getDraft,hydrate,labels,owner,putDraft,record,revise,typeDraft,versions,type Draft,type Kind} from './records.ts'
import {useState,useEffect,useRef, type ReactNode} from 'react'
import {createRoot} from 'react-dom/client'
import {
  Plus,Check, ChevronDown,ChevronRight, PanelLeft,PanelRight,Layers3,FileChartColumn,
  Flame,Zap,Boxes,Headset,ShieldCheck, LayoutGrid,Settings, Search,MonitorPlay, ArrowRight,
  Timer,Play,Pause, RotateCcw,Sparkles,RefreshCw,UserRoundPlus,UsersRound, Send, Lightbulb,
  WandSparkles, Ellipsis, ThumbsUp,PencilLine, Trash2,Flag, X, FileDown, Download, Save,
  LoaderCircle, BookOpen, CircleHelp, FolderOpen, MessageSquareText, History, ArrowDown, Tag, LogOut,
  ChevronLeft, UserRound
} from 'lucide-react'
import {initial, upgradeWorkspace, makeSession,navigate,minutes,groupNames,topicOf,topics,questionList, classify, uid, localPolish, localSummary, timeLeft,invalidate,
  type Entry,type Store,type Digest,type Person,type Round} from './model.ts'
import {Avatar,Modal,Guide,People,TableEdit,Distribution,DigestEditor,type GuideItem} from './ui.tsx'
import {Landscape} from './Landscape.tsx'
import {anonymous,backup,post,storageKey,exportCSV} from './io.ts'
import './style.css'
import './results.css'
import {HostLAN} from './HostLAN.tsx'

if(standalone&&(window as any).WorkshopDevice)window.print=()=>(window as any).WorkshopDevice.printPage()
if(standalone&&(window as any).webkit?.messageHandlers?.workshop)window.print=()=>(window as any).webkit.messageHandlers.workshop.postMessage({print:true})
const icons=[Flame,Zap,Boxes,Headset,ShieldCheck]
const times=(secs:number)=>[Math.floor(secs/60),secs%60].map(n=>String(n).padStart(2,'0')).join(':')
const stamp=(t:number)=>new Date(t).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit',hour12:false})
const day=(t:number)=>new Date(t).toDateString()===new Date().toDateString()?'今天':new Date(t).toLocaleDateString('zh-CN')
import {service} from './service.ts'
const rehearsal=location.hash==='#service-demo'
function App({workspace}:{workspace:Store}){
  const [store,setStore]=useState(workspace)
  const [saving,saved]=useState('已保存到主机')
  const [confirm,confirmText]=useState('')
  async function manualSave(){
    pop('')
    try{await flush();notify('项目已保存，下次打开将恢复本次内容')}catch(e){notify((e as Error).message)}
  }
  const [page,show]=useState<'chat'|'canvas'|'report'|'overview'>('chat')
  const [left,setLeft]=useState(innerWidth>=930),[right,setRight]=useState(innerWidth>=1120)
  const [projecting,project]=useState(false)
  const [modal,open]=useState(rehearsal?'rehearse':''),[menu,pop]=useState('')
  const [names,fillNames]=useState<string[]>(()=>Array(6).fill(''))
  const [busy,wait]=useState(''),[toast,notify]=useState('')
  const online=false
  const [credential,setCredential]=useState({source:'',unavailable:false,environment:false})
  const [configured,connect]=useState(false),[key,keyInput]=useState('')
  const [value,write]=useState(''),[query,search]=useState(''),[finding,find]=useState(false)
  const [selected,select]=useState('')
  const [preview,previewText]=useState('')
  const initialSubject=useRef('')
  const [draftTag,setTag]=useState('')
  const [guide,ask]=useState<GuideItem[]>([])
  const [digest,draftDigest]=useState<Digest>()
  const [final,isFinal]=useState(false)
  const [extra,setExtra]=useState<Extra>({})
  const [boards,propose]=useState<string[][][]>([])
  const failed=saving.includes('失败')
  const [unseen,setUnseen]=useState(false)
  const [,tick]=useState(Date.now())
  const box=useRef<HTMLTextAreaElement>(null),chat=useRef<HTMLDivElement>(null)
  const session=store.sessions.find(s=>s.id===store.selected)!
  const group=session.group,topic=topicOf(group),team=session.teams[group],step=team.step,r=team.rounds[step]
  const [sharedId,setShared]=useState('')
  const sharing=sharedId===session.id
  const hostID=store.hostIds?.['@'+store.host]||'local-host'
  const hostPerson:Person=r.members.find(m=>m.id===hostID&&m.name===store.host)||{id:hostID,name:store.host.trim(),role:'催化师',color:6}
  const speaker=sharing&&(!r.speaker||r.speaker.startsWith('local-host'))?(hostPerson.name?hostPerson:undefined):r.members.find(m=>m.id===r.speaker)
  const phase=r.circle?.phase,focus=spotlight(r)
  const hidden=r.entries.filter(e=>e.sealed).length
  const conflict=team.journal?.find(x=>x.action.startsWith('并发修改待核'))
  useEffect(()=>{if(conflict)notify('多人同时修改，保留了先提交的版本。本机改动请到「操作记录」核对。')},[conflict?.id])
  const draftID=owner(speaker),draft=getDraft(r,draftID)
  const [proposal,setProposal]=useState<{kind:Kind,text:string}>({kind:'raw',text:''})
  const scope=JSON.stringify([session.id,group,step,draftID,speaker?.name,hostID])
  const latest=useRef(scope)
  latest.current=scope
  const [who,filterSpeaker]=useState('')
  const records=team.rounds.flatMap((round,i)=>round.entries.filter(e=>!e.sealed).toReversed().map(e=>({e,i,p:authorOf(round,e)})))
  const people=[...new Map(records.map(({p})=>[owner(p),p])).values()]
  useEffect(()=>{
    open(m=>['guide','preview','message','edit','delete','boards','digest','archive'].includes(m)?'':m)
  },[scope])
  function promptSpeaker(){
    if(!sharing)return launch('people')
    write(store.host);launch('host')
  }
  const speakerId=speaker?.id||''
  const voter=sharing?hostPerson:speaker||hostPerson
  const voterId=voter?.id||''
  const stampAction=(action:string,who?:Person)=>mutate((_a,_b,t)=>logEvent(t,hostPerson,action,who))
  function registerSpeaker(rr:Round,speakerToAdd=speaker){
    const speaker=speakerToAdd
    if(!speaker)return
    const found=rr.members.find(m=>m.id===speaker.id)
    if(!found)rr.members.push(speaker)
    else if(speaker.id.startsWith('local-host')){
      for(const e of rr.entries)if(e.author===speaker.id)e.authorName??=found.name
      found.name=speaker.name
    }
  }
  const entry=r.entries.find(e=>e.id===selected)
  const count=(id:string)=>r.entries.filter(e=>e.author===id&&!e.sealed).length
  const spoken=r.members.filter(m=>count(m.id)).length
  const votes=r.entries.filter(e=>e.votes.includes(voterId)).length
  const questions=questionList(topic,step)
  const [q,hint]=r.followUp||questions[r.q]
  const seconds=timeLeft(r)
  const identity=[session.id,group,step,page].join('-')
  const replies=r.entries.filter(e=>!e.sealed&&[e.text,e.tag,authorOf(r,e).name,...(projecting?[]:versions(e).map(v=>v.text))].some(x=>x?.includes(query.trim()))).toReversed()
  const all=team.rounds.flatMap(round=>round.entries).filter(e=>!e.sealed)
  const hasHidden=team.rounds.some(rr=>rr.entries.some(e=>e.sealed))
  const materials=JSON.stringify([all,team.boards,team.metrics,team.supports,team.vision,team.methods,team.rounds.map(rr=>[rr.summary,rr.matrices])])
  const materialsRef=useRef(materials),generation=useRef('')
  materialsRef.current=materials
  const hasBoard=team.boards.flat(2).some(v=>v.trim())||team.vision?.trim()||team.metrics?.length||team.methods?.decision?.[0]
  const getDigest=final?team.report:r.summary
  const mutate=(action:(next:Store,s:typeof session,t:typeof team,round:Round)=>void)=>{
    setStore(previous=>{
      const next=structuredClone(previous)
      const s=next.sessions.find(m=>m.id===next.selected)!
      const t=s.teams[s.group]
      const original=previous.sessions.find(x=>x.id===s.id)!.teams[s.group]
      action(next,s,t,t.rounds[t.step])
      if(previous.host)logChanges(original,t,hostPerson)
      return next
    })
  }
  const change=(fn:(round:Round)=>void)=>mutate((_a,_b,_c,rr)=>fn(rr))
  const close=()=>{open('');pop('');keyInput('')}
  const launch=(name:string)=>{pop('');open(name)}
  const toBottom=()=>{if(chat.current){chat.current.scrollTop=chat.current.scrollHeight;setUnseen(false)}}
  const clearSearch=()=>{find(false);search('')}
  function mobileClose(){if(innerWidth<930)setLeft(false);if(innerWidth<1120)setRight(false)}
  useEffect(()=>{
    if(!standalone&&location.hash==="#service-demo")history.replaceState(null,"",location.pathname)
    track(store,saved)
  },[store])
  useEffect(()=>{
    if(!standalone)fetch('/api/key/status').then(r=>r.json()).then(x=>{connect(x.connected);setCredential(x)}).catch(()=>notify('模型服务不可用，已启用本地整理'))
    const onResize=()=>{setLeft(innerWidth>=930);setRight(innerWidth>=1120)}
    const onKey=(e:KeyboardEvent)=>{if(e.key==='Escape'&&!document.querySelector('dialog')){project(false);pop('');mobileClose();clearSearch()}}
    window.addEventListener('resize',onResize)
    document.addEventListener('keydown',onKey)
    return()=>{window.removeEventListener('resize',onResize);document.removeEventListener('keydown',onKey)}
  },[])
  useEffect(()=>{if(!toast)return;const timer=setTimeout(()=>notify(''),3600);return()=>clearTimeout(timer)},[toast])
  useEffect(()=>{
    if(sharing)change(rr=>{if(rr.circle?.phase!=='share')rr.speaker=''})
  },[sharing,group,step])
  useEffect(()=>{document.title=topic.name+'研讨群 · 共研 AI';clearSearch();pop('');mobileClose()},[identity])
  useEffect(()=>{requestAnimationFrame(toBottom)},[identity,r.entries.length,finding,projecting])
  useEffect(()=>{
    if(!r.end)return
    const id=setInterval(()=>tick(Date.now()),500)
    if(seconds===0){clearInterval(id);change(a=>{a.end=0;a.remaining=0});notify('本轮计时结束，可继续讨论或进入下一轮')}
    return()=>clearInterval(id)
  },[r.end,seconds])
  useEffect(()=>{
    const content=document.querySelectorAll<HTMLElement>('.workspace>main,.workspace>aside')
    content.forEach(el=>el.inert=Boolean(busy))
  },[busy])
  function jump(g:number){
    mutate((_a,s)=>{
      s.group=g
      s.lastGroups??=topics.map(t=>t.groups[0])
      s.lastGroups[topics.indexOf(topicOf(g))]=g
    })
    show('chat');mobileClose();close()
  }
  function go(n:number){
    if(hidden&&n!==step){launch('circle');return notify('请先统一揭示本轮静写卡，再切换轮次')}
    if(n>=5){show('report');close();return}
    mutate((_a,_b,t)=>navigate(t,n));close()
  }
  const updateDraft=(d:Draft)=>change(rr=>putDraft(rr,draftID,d))
  function send(){
    if(!speaker)return promptSpeaker()
    if(blocked(r,speaker.id))return notify('请先在行动学习中切换当前分享人')
    if(phase==='commit'&&(!draft.pledge?.due||!draft.pledge?.proof.trim()))return notify('请填写复盘日期和验收证据')
    const text=draft.text.trim()
    if(!text)return box.current?.focus()
    if(phase==='ask'&&!isQuestion(text))return notify(questionHint)
    mutate((_a,_b,t,rr)=>{
      registerSpeaker(rr)
      rr.entries.unshift({id:uid(),...record(draft,speaker),...phaseData(rr,draft.pledge),...(phase==='ask'&&draft.replyTo?{replyTo:draft.replyTo}:{}),time:Date.now(),tag:draft.tag||classify(topic,text),votes:[],flag:false})
      putDraft(rr,draftID,{text:''});invalidate(t,rr)
    })
    if(sharing&&speaker.id!==hostID&&phase!=='share')change(rr=>rr.speaker='')
    if(phase==='write')notify(speaker.name+' 的静写卡已收好，统一揭示前不在群聊展示')
    clearSearch();pop('')
  }
  function modify(id:string,action:(e:Entry,rr:Round)=>void){
    mutate((_a,_b,t,rr)=>{action(rr.entries.find(e=>e.id===id)!,rr);invalidate(t,rr)})
    close()
  }
  function vote(e:Entry){
    if(!canVote(r))return notify('请在归类投票环节投票')
    if(!voter)return promptSpeaker()
    const inWall=modal==='circle'
    if(!e.votes.includes(voter.id)&&votes>=2)return notify(voter.name+' 本轮已投两票，可点击已投的赞撤回')
    modify(e.id,(x,rr)=>{
      registerSpeaker(rr,voter)
      x.votes=x.votes.includes(voter.id)?x.votes.filter(i=>i!==voter.id):[...x.votes,voter.id]
    })
    if(inWall)launch('circle')
  }
  function editPerson(p:Person){
    change(rr=>{
      const i=rr.members.findIndex(x=>x.id===p.id)
      if(i<0){if(p.name===store.host)p={...p,id:hostID};rr.members.push(p);if(rr.circle?.phase==='share'&&!rr.circle.floor)rr.circle.floor=p.id;if(!sharing&&(!rr.speaker||!draft.text)){rr.speaker=p.id;assignFirst(rr,p.id)}}
      else {
        for(const e of rr.entries)if(e.author===p.id){e.authorName??=rr.members[i].name;e.authorRole??=rr.members[i].role}
        rr.members[i]=p
      }
    })
  }
  async function assist(task:string,data:object,local:()=>unknown,done:(result:any)=>void){
    const previous=modal
    if(['summary','board','report'].includes(task))generation.current=materials
    if(['polish','guide','compose'].includes(task)&&!speaker)return promptSpeaker()
    pop('');open('');wait(online?'DeepSeek 正在整理…':'正在整理…')
    try{
      const result=online?await post('assist',{task,data:{topic:topic.name,stage:topic.stages[step],round:step+1,prompt:q,hint,activity:phase,...data}}):local()
      if(latest.current!==scope)return notify('发言人或轮次已变更，本次结果未写入')
      stampAction(({polish:'使用本地润色',compose:'生成个人观点',guide:'使用引导表达',summary:'整理本轮小结',report:'生成汇报草稿',board:'提取研讨画布',followup:'起草现场追问'} as Record<string,string>)[task]||'整理研讨材料',['polish','compose','guide'].includes(task)?speaker:undefined)
      if(task==='polish'||task==='compose')setProposal({kind:task==='compose'?'guide':online?'polish':'local',text:result.text})
      done(result)
    }catch(e){if(latest.current===scope)open(previous);notify((e as Error).message)}
    finally{wait('')}
  }
  function polish(){
    if(!draft.text.trim()){box.current?.focus();return notify('先输入一句想法，或使用「引导表达」')}
    assist('polish',{text:draft.text},()=>({text:localPolish(draft.text)}),res=>{previewText(res.text);launch('preview')})
  }
  function guided(){
    assist('guide',{text:draft.text},()=>({items:[
      {question:'你想优先解决什么问题？',options:topic.choices},
      {question:'可以用什么核实判断？',options:topic.evidence},
      {question:'接下来怎么做？',options:['先核对现有数据','选一个案例做小范围验证','请相关岗位一起复盘']}
    ]}),res=>{ask(res.items);launch('guide')})
  }
  function compose(answers:string[][]){
    assist('compose',{text:draft.text,answers},()=>({text:(draft.text.trim()?localPolish(draft.text):'')+answers.map(([question,a])=>{
      const i=guide.findIndex(item=>item.question===question)
      return [`建议优先${a}。`,`可以结合${a}核实这一判断。`,`下一步，${a}。`][i]
    }).join('')}),res=>{previewText(res.text);launch('preview')})
  }
  function generate(isReport:boolean){
    if(isReport?hasHidden:hidden)return notify('请先在行动学习中揭示静写卡')
    const rounds=isReport?team.rounds:[r],entries=rounds.flatMap(a=>a.entries)
    if(!entries.length&&!matrixPoints(rounds).length&&!(isReport&&hasBoard))return notify('先在群聊里记录发言，再整理观点')
    isFinal(isReport)
    const payload={rounds:anonymous(rounds,isReport,isReport?0:step),format:topic.report,methods:isReport?team.methods:undefined,boards:isReport?team.boards:undefined,headings:topic.form,vision:team.vision,metrics:team.metrics,supports:team.supports}
    assist(isReport?'report':'summary',payload,()=>{
      const confirmed = isReport ? rounds.flatMap(rr=>rr.summary?.confirmed?[rr.summary]:[]) : []
      const raw = isReport ? rounds.flatMap(rr=>rr.summary?.confirmed?[]:rr.entries) : entries
      const result=localSummary(entries,isReport?team.boards:[],confirmed.map(d=>d.view),raw)
      if(isReport&&team.methods?.decision?.[0])result.view=team.methods.decision[0]
      else if(isReport&&!entries.length&&team.vision)result.view=team.vision
      result.questions=[...new Set([...result.questions,...confirmed.flatMap(d=>d.questions)])]
      const actions=[...result.actions,...confirmed.flatMap(d=>d.actions)]
      result.actions=[...new Map(actions.map(row=>[JSON.stringify(row),row])).values()]
      return withEvidence(result,rounds,isReport?0:step)
    },res=>{
      draftDigest({...res,source:online?'DeepSeek V4.1 Flash':'本地整理',confirmed:false});launch('digest')
    })
  }
  function saveDigest(d:Digest){
    if(materials!==generation.current){notify('讨论材料已有变化，请重新生成后再确认');return}
    d.points=d.points.filter(x=>x.trim());d.questions=d.questions.filter(x=>x.trim())
    d.actions=d.actions.filter(row=>row.some(v=>v.trim()))
    mutate((_a,_b,t,rr)=>{
      if(final)t.report=d
      else{rr.summary=d;invalidate(t)}
    })
    close();notify(d.confirmed?'已确认，内容保存在本机':'草稿已保存')
    if(!final)requestAnimationFrame(toBottom)
  }
  function viewDigest(isReport:boolean){
    const d=isReport?team.report:r.summary
    if(!d)return generate(isReport)
    generation.current=materials;isFinal(isReport);draftDigest(d);launch('digest')
  }
  function boardAI(){
    if(hasHidden)return notify('请先在行动学习中揭示静写卡')
    if(!all.length)return notify('先记录一条发言，再提取到画布')
    assist('board',{existing:team.boards,rounds:anonymous(team.rounds),headings:topic.form,vision:team.vision,metrics:team.metrics,supports:team.supports},()=>{
      const lists:string[][][]=[[],[],[]]
      team.rounds.forEach((rr,i)=>rr.entries.forEach(e=>{
        const n=i<2?0:i===3?2:1
        const column=n===0&&group===6?2:1
        const cells=[e.tag,'','','']
        cells[column]=e.text
        lists[n].push(cells)
      }))
      return {boards:lists}
    },res=>{
      setExtra({vision:res.vision,metrics:res.metrics,supports:res.supports})
      propose(res.boards);launch('boards')
    })
  }
  async function localOp(a:MatrixOp|ActivityOp,matrix=false){
    const apply=(t:typeof team,rr:Round)=>{
      registerSpeaker(rr,matrix?voter:speaker||hostPerson)
      if(matrix)applyMatrix(rr,a as MatrixOp,voter)
      else{
        applyActivity(t,phase!,a as ActivityOp,speaker||hostPerson)
        if(rr.circle?.phase==='share'&&rr.circle.floor)rr.speaker=rr.circle.floor
      }
      invalidate(t,rr)
    }
    const copy=structuredClone(team)
    apply(copy,copy.rounds[step])
    mutate((_a,_b,t,rr)=>apply(t,rr))
  }
  function startPhase(next?:Phase,clear=false){
    mutate((_a,_b,t,rr)=>{
      if(clear)delete rr.plan
      nextPhase(rr,next)
      if(next==='share'&&rr.circle?.floor)rr.speaker=rr.circle.floor
      if(hidden&&next!=='write')invalidate(t,rr)
    })
  }
  function follow(focus?:Entry){
    const data={rounds:anonymous([r],false,step),focus:focus?.text}
    assist('followup',data,()=>{
      const text=focus?.text||r.entries.find(e=>!e.sealed&&e.flag)?.text||r.entries.find(e=>!e.sealed)?.text
      return {question:text?'关于「'+text.slice(0,30)+(text.length>30?'…':'')+'」，哪条事实可以支持或推翻这个判断？':topic.questions[step][2],hint:'请具体说明证据来自哪里，例如'+topic.evidence.join('、')+'。'}
    },res=>{write(res.question);previewText(res.hint);launch('follow')})
  }
  function createSession(){
    if(!value.trim())return
    const s=makeSession(value.trim())
    logEvent(s.teams[0],hostPerson,'新建研讨会')
    mutate(next=>{next.sessions.push(s);next.selected=s.id})
    show('chat');close()
  }
  function print(){
    pop('')
    if(page==='chat')show('report')
    if(page!=='canvas'&&!team.report){notify('请先生成并核对最终观点，再导出报告');return}
    setTimeout(()=>window.print(),150)
  }
  function toggleMenu(x:string){pop(menu===x?'':x)}
  function menuButton(x:string,content:ReactNode,items:ReactNode,className=''){
    if(x==='group'&&topic.groups.length===1)return <span className="group-trigger single">{groupNames[group]}</span>
    return <div className={'drop '+x}><button className={className} onClick={()=>toggleMenu(x)} aria-expanded={menu===x}>{content}</button>
      {menu===x&&<div className="popover">{items}</div>}</div>
  }
  const sidebar=<aside className="sidebar">
    <div className="brand"><img src="./logo.svg" alt=""/>共研<span>AI</span><small className="release">v1.1</small>
      <button className="icon push" title="收起侧栏" onClick={()=>setLeft(false)}><PanelLeft/></button>
    </div>
    {menuButton('sessions',<><FolderOpen/><span className="ellipsis">{session.name}</span><ChevronDown className="push"/></>,<>
      {store.sessions.map(s=><button key={s.id} onClick={()=>{mutate(a=>a.selected=s.id);show('chat');close()}}>{s.name}{session.id===s.id&&<Check/>}</button>)}
      <hr/><button onClick={()=>{write('');launch('new')}}><Plus/>新建研讨会</button>
      <button onClick={()=>{fillNames(Array(6).fill(''));launch('rehearse')}}><UsersRound/>优质服务演练</button></>,'session-trigger')}
    <div className="scroll-side">
      <div className="nav-caption">议题群聊<button title="新建研讨会" className="icon push" onClick={()=>{write('');launch('new')}}><Plus/></button></div>
      {topics.map((t,i)=>{
        const Icon=icons[i]
        const chosen=t===topic
        const g=chosen?group:session.lastGroups?.[i]??t.groups[0],tt=session.teams[g],rr=tt.rounds[tt.step]
        const last=rr.entries.find(e=>!e.sealed)
        return <button key={i} className={'room '+(chosen&&page==='chat'?'active':'')} onClick={()=>jump(g)}>
          <span className={'tile t'+i}><Icon/></span><div>
            <div className="row"><b>{t.name}</b>{last&&<small className="push">{stamp(last.time)}</small>}</div>
            <span className="ellipsis">{last?authorOf(rr,last).name+'：'+last.text:t.title}</span>
          </div></button>
      })}
      <hr/>
      <div className="nav-caption">研讨工具</div>
      <button className="side-item" onClick={()=>{show('chat');mobileClose();launch('circle')}}><UsersRound/>行动学习</button>
      <button className="side-item" onClick={()=>{mobileClose();launch('matrix')}}><LayoutGrid/>评分矩阵</button>
      <button className="side-item" onClick={()=>{mobileClose();launch('journal')}}><History/>操作记录</button>
      <button className="side-item" onClick={()=>{mobileClose();launch('method')}}><BookOpen/>结论模板</button>
      <button onClick={()=>{show('canvas');mobileClose()}} className={'side-item '+(page==='canvas'?'active':'')}><LayoutGrid/>研讨画布</button>
      <button onClick={()=>{show('report');mobileClose()}} className={'side-item '+(page==='report'?'active':'')}><FileChartColumn/>成果报告</button>
      {!standalone&&<button className={'side-item '+(page==='overview'?'active':'')} onClick={()=>{show('overview');mobileClose()}}><Layers3/>八组汇总</button>}
    </div>
    <div className="sidebar-bottom">
      <button className="side-item" onClick={()=>{write('');launch('connect')}}><UsersRound/>输入内网编号</button>
      <button className="side-item" onClick={()=>launch('project')}><Save/>项目与保存</button>
      <button className="side-item" onClick={()=>launch('help')}><CircleHelp/>使用帮助</button>
      <hr/>
      <div className="profile row">
        {store.host?<Avatar person={{name:store.host,color:6,role:'',id:''}} size={36}/>:<span className="avatar color6" style={{width:36,height:36}}><UserRound/></span>}
        <button className="host" onClick={()=>{write(store.host);launch('host')}}><b className="ellipsis">{store.host||'会议主持人'}</b><small>{store.host?'本机操作人 · 可切换':'设置姓名'}</small></button>
        <button title="模型设置" className="icon push" onClick={()=>launch('settings')}><Settings/></button>
      </div>
    </div>
  </aside>
  const header=<header className="main-head row">
    {!left&&!projecting&&<button className="icon" title="打开侧栏" onClick={()=>setLeft(true)}><PanelLeft/></button>}
    {page!=='chat'&&<button className="icon" title="返回群聊" onClick={()=>show('chat')}><ChevronLeft/></button>}
    <h1>{page==='overview'?'八组汇总':topic.name}{page==='overview'?'':page==='chat'?'研讨群':page==='canvas'?'研讨画布':'成果报告'}</h1>
    {menuButton('group',<>{groupNames[group]}{topic.groups.length>1&&<ChevronDown/>}</>,topic.groups.map(g=><button key={g} onClick={()=>jump(g)}>{groupNames[g]}{g===group&&<Check/>}</button>),'group-trigger')}
    <div className="row push head-actions">
      {standalone?<button className="lan-trigger" title="输入内网编号" onClick={()=>{write('');launch('connect')}}><UsersRound/><span>内网研讨</span></button>:<HostLAN onLive={setShared} store={store} setStore={setStore} hide={projecting}/>}
      {projecting?<button className="outline" onClick={()=>project(false)}><LogOut/>退出投屏</button>:<>
        {page==='chat'&&<button className={'icon '+(finding?'accent':'')} title="搜索发言" onClick={()=>finding?clearSearch():find(true)}><Search/></button>}
        <button className="projection" title="投屏模式" onClick={()=>project(true)}><MonitorPlay/><span>投屏</span></button>
        {page==='chat'&&<button className={'icon '+(right?'accent':'')} title="切换研讨助手" onClick={()=>setRight(!right)}><PanelRight/></button>}
        {menuButton('exports',page==='chat'?<Ellipsis aria-label="更多操作"/>:<><Download/>导出</>,<>
          <button onClick={()=>{initialSubject.current=team.subject||'';write(team.subject||'');launch('subject')}}><PencilLine/>设置本组议题</button>
          <button onClick={manualSave}><Save/>立即保存项目</button>
          <button onClick={()=>launch('project')}><FolderOpen/>项目与保存</button>
          <button onClick={print}><FileDown/>{page==='canvas'?'打印画布 / PDF':'打印报告 / PDF'}</button>
          <button onClick={()=>{filterSpeaker('');launch('archive')}}><UsersRound/>按人查看发言</button>
          <button onClick={()=>{exportCSV(session);close()}}><Download/>本组发言 CSV</button>
          <button onClick={()=>{backup(store);close()}}><History/>备份全部会议</button>
          <hr/><button onClick={()=>launch('people')}><UsersRound/>本轮成员</button>
          <button onClick={()=>launch('settings')}><Settings/>模型设置</button>
          <button onClick={()=>launch('help')}><BookOpen/>使用帮助</button></>,page==='chat'?'icon':'outline')}
      </>}
    </div>
  </header>
  const roundBar=<div className="round-bar row">
    {menuButton('rounds',<><Layers3/>第 {step+1} 轮<span className="round-name">{topic.stages[step]}</span><ChevronDown/></>,topic.stages.map((name,i)=>
      <button key={name} onClick={()=>go(i)}><span className="num">{i+1}</span>{name}<small className="push">{minutes[i]} 分钟</small>{step===i&&<Check/>}</button>),'round-trigger')}
    <div className="steps">{topic.stages.map((name,i)=><button key={i} title={name} onClick={()=>go(i)} className={i<=step?'past':''}/>)}</div>
    <div className="clock row push">
      <Timer/><time>{times(seconds)}</time>
      <button className="icon play" title={r.end?'暂停计时':'开始计时'} onClick={()=>change(rr=>{
        if(rr.end){rr.remaining=seconds;rr.end=0}
        else rr.end=Date.now()+(seconds||minutes[step]*60)*1000
      })}>{r.end?<Pause/>:<Play/>}</button>
      <button className="icon reset" title="重置计时" onClick={()=>change(rr=>{rr.end=0;rr.remaining=minutes[step]*60})}><RotateCcw/></button>
    </div>
    <span className="divider"/><button className="textbtn next" onClick={()=>go(step+1)}>{step===4?'汇总成果':'下一轮'}<ArrowRight/></button>
  </div>
  const panel=<aside className="assistant">
    <div className="row assistant-head"><Sparkles/><h2>研讨助手</h2>
      <button className={'status push '+(online?'on':'')} onClick={()=>launch('settings')}><i/>{online?'DeepSeek':'本地模式'}</button>
      <button className="icon mobile-close" onClick={()=>setRight(false)}><X/></button>
    </div>
    <div className="assistant-scroll">
      <section className="prompt-card">
        <Landscape/>
        <div className="row"><b><Lightbulb/>AI 引导</b>
          <button className="push" onClick={()=>change(rr=>{delete rr.followUp;rr.q=(rr.q+1)%questions.length})}><RefreshCw/>换一问</button>
        </div>
        <h3>{team.subject||topic.title}</h3><p>{q}</p>
      </section>
      <button className="outline circle-start" onClick={()=>launch('circle')}><UsersRound/>{phase?'行动学习 · '+phases[phase][0]:'行动学习 · 现场带领'}</button>
      <button className="primary summary-btn"  onClick={()=>viewDigest(false)}><Sparkles/>{r.summary?'查看本轮小结':'生成本轮小结'}</button>
      {r.summary&&<button className="textbtn again" onClick={()=>generate(false)}><RefreshCw/>{r.summary.stale?'发言有更新，重新整理':'重新整理本轮'}</button>}
      <hr/>
      <div className="row members-title"><UsersRound/><h3>本轮成员</h3><span className="pill">{r.members.length}</span>
        <button className="icon push" title="添加或管理成员" onClick={()=>launch('people')}><UserRoundPlus/></button>
      </div>
      {!!r.members.length?<><div className="row progress-text">发言进度<span className="push"><strong>{spoken}</strong> / {r.members.length} 人</span></div>
        <div className="progress"><div style={{width:spoken/r.members.length*100+'%'}}/></div>
        <div className="members">{r.members.map(m=><button key={m.id} className="row" title={'切换为'+m.name+'发言'} onClick={()=>{change(rr=>rr.speaker=m.id);mobileClose();box.current?.focus()}}>
          <Avatar person={m} size={32}/><b className="ellipsis">{m.name}</b>
          {m.role!=='组员'&&<small>{m.role==='行动学习讨论组员'?'组员':m.role}</small>}
          {count(m.id)?<span className="said push"><Check/>已发言</span>:<span className="push">未发言</span>}
        </button>)}</div>
        {!!records.length&&<button className="textbtn archive-link" onClick={()=>{filterSpeaker('');launch('archive')}}><History/>按人查看全部 {records.length} 条发言</button>}</>:<button className="empty-add"  onClick={()=>launch('people')}><Plus/>添加本轮成员</button>}
    </div>
    <button className="save" onClick={manualSave}><Save/>{saving}</button>
  </aside>
  const messages=<div className="chat-wrap">
    {finding&&<div className="row find"><Search/><input placeholder="搜索本轮姓名、关键词或分类" value={query} autoFocus onChange={e=>search(e.target.value)}/><span>{replies.length} 条</span><button className="icon" onClick={clearSearch}><X/></button></div>}
    <div className="messages" ref={chat} onScroll={e=>{const el=e.currentTarget;setUnseen(el.scrollHeight-el.scrollTop-el.clientHeight>120)}}>
      {!replies.length&&<div className="empty">
        <MessageSquareText/><h3>{query?'没有匹配的发言':team.subject||topic.title}</h3>
        {!query&&<><p>{q}<br/>{hint}</p>
          {!r.members.length?<button className="primary" onClick={()=>launch('people')}><UserRoundPlus/>添加本轮成员</button>
            :<button className="outline" onClick={guided}><Lightbulb/>引导表达</button>}</>}
      </div>}
      {replies.map((e,i)=>{
        const m=authorOf(r,e),mine=e.author===speakerId&&m.name===speaker?.name
        return <div key={e.id}>
          {(!i||day(e.time)!==day(replies[i-1].time))&&<div className="date"><span/>{day(e.time)} {stamp(e.time)}<span/></div>}
          <div className={'message '+(mine?'mine':'')}>
            <button className="msg-avatar" title={'查看'+m.name+'的历次发言'} onClick={()=>{if(!projecting){filterSpeaker(owner(m));launch('archive')}}}><Avatar person={m} size={38}/></button>
            <div className="msg-group">
              <div className="byline"><b>{m.name}</b>{m.role!=='组员'&&<small>{m.role==='行动学习讨论组员'?'组员':m.role}</small>}<span className="source-mark">{labels(e)}{e.recordedBy?' · '+(e.recorderName||r.members.find(x=>x.id===e.recordedBy)?.name||'')+'代记':''}</span><time>{stamp(e.time)}</time></div>
              <CardNote item={e}/>
              {e.replyTo&&r.entries.some(a=>a.id===e.replyTo)&&<small className="muted">回应　{r.entries.find(a=>a.id===e.replyTo)?.text.slice(0,36)}</small>}
              <div className="bubble-row">
                <button className="bubble" onClick={()=>{select(e.id);launch('message')}}>{e.text}</button>
                <button className="icon options" title="查看或编辑发言" onClick={()=>{select(e.id);launch('message')}}><Ellipsis/></button>
              </div>
              <div className="reactions">
                <button className={'react '+(e.votes.includes(voterId)?'voted':'')} disabled={!canVote(r)} onClick={()=>vote(e)} title={voter?'以'+voter.name+'投票或撤票，每人两票':'请先填写姓名'}><ThumbsUp/>{e.votes.length||'支持'}</button>
                {e.flag&&<span className="warning"><Flag/>待核</span>}
                <button className={'tag tag'+topic.tags.indexOf(e.tag)} onClick={()=>{select(e.id);launch('message')}}># {e.tag}</button>
              </div>
            </div>
          </div>
        </div>
      })}
      {r.summary&&!query&&<button className="summary-message" onClick={()=>viewDigest(false)}><strong><Sparkles/>本轮小结 · {r.summary.stale?'待更新':r.summary.confirmed?'已确认':'草稿'}</strong>{r.summary.view}</button>}
    </div>
    {unseen&&<button className="bottomBtn" onClick={toBottom}><ArrowDown/>回到最新</button>}
  </div>
  const composer=<div className="composer">
    <div className="toolbar row">
      {menuButton('speakers',speaker?<><Avatar person={speaker} size={25}/>{speaker.name}<ChevronDown/></>:<><UserRoundPlus/>{sharing?'填写姓名':'选择发言人'}</>,<>
        <div className="drop-caption">{sharing?'切换发言人 · 可代记':'切换发言人'}</div>
        {sharing&&<button onClick={()=>{change(rr=>rr.speaker='');if(!store.host)promptSpeaker();else close()}}><UserRound/>{store.host||'填写主持人姓名'}</button>}
        {r.members.filter(m=>!sharing||!m.id.startsWith('local-host')).map(m=><button key={m.id} onClick={()=>{change(rr=>rr.speaker=m.id);close();box.current?.focus()}}><Avatar person={m} size={24}/>{m.name}<small>{m.role}</small>{m.id===speakerId&&<Check className="push"/>}</button>)}
        <hr/><button onClick={()=>launch('people')}><UserRoundPlus/>添加或管理成员</button>
      </>,'speaker-trigger')}
      <span className="divider"/>
      <button className="tool" onClick={polish}><WandSparkles/>本地润色</button>
      <button className="tool" onClick={guided}><Lightbulb/>引导表达</button>
      {!standalone&&<PhotoInput key={scope} name={speaker?.name} requireName={promptSpeaker} step={step} available={16000-draft.text.length} apply={text=>{stampAction('采用图片识别文字',speaker);updateDraft(adopt(draft,'ocr',[draft.text.trim(),text].filter(Boolean).join('\n')))}}/>}
      {menuButton('tags',<><Tag/>{draft.tag||'分类'}</>,[...topic.tags,'其他观点','自动分类'].map(x=><button key={x} onClick={()=>{updateDraft({...draft,tag:x==='自动分类'?undefined:x});close()}}>{x}{x===(draft.tag||'自动分类')&&<Check/>}</button>),'tool')}
    </div>
    {phase==='commit'&&<PromiseFields value={draft.pledge||{due:'',proof:''}} change={pledge=>updateDraft({...draft,pledge})}/>}
    <textarea rows={2} aria-label="发言内容"  ref={box} placeholder={phase==='ask'?'例如，这个判断可以用哪条记录验证？':phase==='commit'?'我承诺完成…':phase==='review'?'实际结果怎样？学到了什么？下一次怎么做？':'输入你的观点，或通过 AI 引导梳理想法…'} value={draft.text}
      onChange={e=>updateDraft(typeDraft(draft,e.target.value))}
      onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing&&!e.shiftKey){e.preventDefault();send()}}}/>
    <div className="row send-bar">
      {draft.history?.length?<button className="textbtn restore" onClick={()=>updateDraft({text:draft.history![0].text,tag:draft.tag})}><RotateCcw/>还原原文</button>:null}
      {speaker&&<span className="draft-owner ellipsis">{speaker.name}{speaker.id!==hostID?' · '+store.host+'代记':''} · {draft.text?labels(draft):'发言'}</span>}
      <small className="push">Enter 发送，Shift + Enter 换行</small>
      <button className="primary send" onClick={send}><Send/>{phase==='write'?'交卡':phase==='commit'?'提交承诺':phase==='ask'?'提问':'发送'}</button>
    </div>
  </div>
  const canvas=<Canvas key={session.id+group} project={projecting} name={session.name} topic={topic} group={group} team={team}
    extract={boardAI} finish={()=>show('report')} save={data=>mutate((_a,_b,t)=>{Object.assign(t,data);invalidate(t)})}/>
  const toastView=(toast||failed)&&<div role="status" className="toast">{toast||'暂时无法自动保存，请备份会议'}</div>
  function dialog(title:string,children:ReactNode,wide=false){
    return <Modal key={modal} title={title} close={close} wide={wide}>{children}{toastView}</Modal>
  }
  const modelName=online?'DeepSeek V4.1 Flash':'本地整理'
  return <div className={'workspace '+(projecting?'projecting':'')}>
    {((left&&innerWidth<930)||(right&&innerWidth<1120&&page==='chat'))&&!projecting&&<button className="screen" aria-label="关闭侧栏" onClick={mobileClose}/>}
    {left&&!projecting&&sidebar}
    <main>
      {header}
      {page==='chat'?<>{roundBar}{r.circle&&(projecting?<div className="phase-banner">{stageCue(r.circle,r.members)}</div>:
        <Participation key={scope+phase} team={team} actor={speaker||hostPerson} identity={phase==='vote'?voterId:undefined} own={sharing?r.entries.filter(e=>e.sealed&&e.author===speakerId&&(e.author===hostID||e.recordedBy===hostID)):undefined} draft={draft} update={updateDraft} guide={()=>launch('circle')} matrix={()=>launch('matrix')} vote={vote} act={a=>localOp(a)}/>)}{messages}{!projecting&&composer}</>:
        <div className="content">{page==='overview'?<Overview session={session} jump={jump}/>:page==='canvas'?canvas:<Report topic={topic} team={team} group={group} name={session.name} edit={()=>viewDigest(true)} generate={()=>generate(true)}/>}</div>}
    </main>
    {right&&!projecting&&page==='chat'&&panel}
    {menu&&<button className="dismiss" aria-label="关闭菜单" onClick={()=>pop('')}/>}
    {modal==='method'&&dialog('行动学习 · 结论模板',<MethodEditor team={team} generate={online?async method=>(await post('assist',{task:'method',data:{method,topic:topic.name,round:step+1,rounds:anonymous(team.rounds),boards:team.boards}})).values:undefined}
      save={(key,values)=>{mutate((_a,_b,t)=>{t.methods={...t.methods,[key]:values};invalidate(t)});close();notify('模板已保存到本组报告')}}/>,true)}
    {modal==='journal'&&dialog('操作记录 · '+groupNames[group],<Journal team={team}/>,true)}
    {modal==='matrix'&&dialog('行动学习 · 评分矩阵',<MatrixStudio key={scope} r={r} person={voter} apply={a=>localOp(a,true)}/>,true)}
    {modal==='circle'&&dialog('行动学习 · 现场带领',<Workshop r={r} group={group} topic={topic} step={step} start={startPhase} matrix={()=>launch('matrix')} done={close} assist={follow}
      change={fn=>mutate((_a,_b,t,rr)=>{const stamp=()=>JSON.stringify([rr.positions,rr.entries.map(e=>e.tag)]);const before=stamp();fn(rr);if(before!==stamp())invalidate(t,rr)})}
      select={id=>change(rr=>{rr.circle!.floor=id;if(rr.circle!.turns)delete rr.circle!.turns[id];rr.speaker=id})} online={online} vote={vote} speaker={voterId}/>,true)}
    {modal==='follow'&&dialog('核对现场追问 · '+modelName,<>
      <label>追问<textarea value={value} rows={3} onChange={e=>write(e.target.value)}/></label>
      <label>核实建议<textarea value={preview} rows={2} onChange={e=>previewText(e.target.value)}/></label>
      <footer><button className="outline" onClick={()=>launch('circle')}>返回</button><button className="primary" disabled={!value.trim()} onClick={()=>{change(rr=>rr.followUp=[value.trim(),preview]);close()}}>发布到本轮</button></footer>
    </>)}
    {modal==='people'&&dialog('本轮成员 · '+topic.stages[step],<><People round={r} onSave={editPerson} remove={id=>change(rr=>{rr.members=rr.members.filter(m=>m.id!==id);if(rr.circle?.floor===id)rr.circle.floor=turnOrder(rr)[0]?.id;if(rr.speaker===id)rr.speaker=sharing?'':rr.members[0]?.id||''})}/><footer><button className="primary" onClick={close}>完成</button></footer></>)}
    {modal==='rehearse'&&dialog('优质服务 · 演练名单',<form onSubmit={e=>{
      e.preventDefault()
      const next=structuredClone(store)
      try{service(next,names)}catch(e){notify((e as Error).message);return}
      setStore(next);fillNames(Array(6).fill(''));show('report');close()
    }}>
      <p className="hint">请填写六位参与者的姓名或代号，用于标注模拟发言。系统会另建一场演练，不影响正式会议。</p>
      {names.map((n,i)=><label key={i}>{i===0?'催化师':i===1?'记录员':'讨论组员 '+(i-1)}
        <input required maxLength={16} autoComplete="off" placeholder="请输入姓名或代号" value={n} onChange={e=>fillNames(names.map((x,j)=>j===i?e.target.value:x))}/>
      </label>)}
      <footer><button className="outline" type="button" onClick={close}>取消</button><button className="primary" disabled={names.some(n=>!n.trim())}>生成五轮演练</button></footer>
    </form>)}
    {modal==='subject'&&dialog('设置本组议题',<><p className="hint">{groupNames[group]} · {topic.name}。可以在同一大类下分组研讨不同问题。</p>
      <input value={value} placeholder="填写本组的具体研究问题" maxLength={100} onChange={e=>write(e.target.value)}/>
      <footer><button className="primary" onClick={()=>{if((team.subject||'')!==initialSubject.current)return notify('其他人刚修改了议题，请重新打开后核对');mutate((_a,_b,t)=>{t.subject=value.trim();invalidate(t)});close()}}>保存本组议题</button></footer></>)}
    {modal==='connect'&&dialog('加入内网研讨',<form onSubmit={e=>{e.preventDefault();const parsed=parseInvite(value);if(!parsed)return notify('请粘贴完整内网编号或入会链接');location.assign(parsed.link)}}>
      <p className="hint">同一内网下，扫码或输入编号任选一种。成功入会后，才可使用主机开放的 DeepSeek。</p>
      <label>内网编号或链接<input value={value} autoFocus onChange={e=>write(e.target.value)} placeholder="GY-…………-……-……………"/></label>
      <footer><button className="primary">进入会议</button></footer>
    </form>)}
    {modal==='project'&&dialog('项目与保存 · v1.1',<>
      <div className="row wrap"><span className="label">{saving}</span><b>{session.name}</b></div>
      <p className="hint">当前项目共 {store.sessions.length} 场会议。每次修改都会自动保存在本机，重新打开可继续。成员的未发送草稿保留在各自设备上。</p>
      <div className="row wrap"><button className="primary" onClick={async()=>{await manualSave()}}><Save/>立即保存</button>
        <button className="outline" onClick={()=>backup(store)}><Download/>备份全部会议</button>
        <button className="outline" onClick={()=>{write('');launch('new')}}><Plus/>新建研讨会</button></div>
      <div className="reset-area"><h3>格式化项目</h3>
        <p className="hint">清空本项目所有会议、人员、发言、画布、报告和主机草稿，并结束当前共享。只想另开一场时，请点「新建研讨会」。</p>
        <button className="outline danger" onClick={()=>{confirmText('');launch('format')}}>格式化项目…</button></div>
    </>)}
    {modal==='format'&&dialog('确认清空整个项目？',<>
      <p className="warning">全部 {store.sessions.length} 场会议都将清空。保存后无法撤销，建议先备份。</p>
      <p className="hint">主机密钥单独保留，可在模型设置中清除。旧入会码立即失效。其他设备下次连接本项目时会清除本地记录。已下载的文件仍由各自保管。</p>
      <button className="outline" onClick={()=>backup(store)}><Download/>先备份全部会议</button>
      <label>请输入「格式化」确认<input value={confirm} autoComplete="off" placeholder="格式化" onChange={e=>confirmText(e.target.value)}/></label>
      <footer><button className="outline" onClick={close}>取消</button><button className="primary red" disabled={confirm!=='格式化'||!!busy} onClick={async()=>{
        wait('正在创建空白项目…')
        try{await formatProject(confirm)}catch(e){wait('');notify((e as Error).message)}
      }}>确认格式化并重新开始</button></footer>
    </>)}
    {modal==='settings'&&standalone&&dialog('本机模式',<><p>独立使用时可整理文字、记录发言、填写模板并输出图表。加入内网后可使用主机开放的 DeepSeek。</p><footer><button className="primary" onClick={()=>{write('');launch('connect')}}>输入内网编号</button></footer></>)}
    {modal==='settings'&&!standalone&&dialog('模型设置',<>
      <div className="row"><span className="label">{configured?'已配置 · 重启自动读取':'当前使用本地模式'}</span>DeepSeek V4.1 Flash</div>
      <p className="hint">本地模式提供预设追问、文字整理和按分类摘录。仅配置密钥不会发起模型请求。开启共享并允许成员使用 AI 后，请从内网编号或二维码入会调用 DeepSeek，按你的账户计费。图片识别在本机独立运行。</p>
      <p className="hint">仅在点击相关功能时发送所需文本和选择。系统用编号代替发言人姓名，请自行移除正文中的敏感信息。</p>
      <div className="notice"><b>智能分析 · 按任务调整</b><p>润色和引导快速响应。小结、画布、结论模板与汇报使用深度分析，耗时和计费可能增加。结果按判断、材料依据、分歧、验证行动四项核对。</p></div>
      <label>API 密钥<input type="password" autoComplete="off" placeholder={configured?'输入新密钥以替换':'sk-…'} value={key} onChange={e=>keyInput(e.target.value)}/></label>
      <p className="muted">密钥保存在会场电脑的 macOS 钥匙串或 Windows 当前账户的加密文件中。使用同一账户和端口重启时自动读取，会议备份不含密钥。</p>
      {credential.unavailable&&<p className="warning">系统凭据读取失败，请检查账户权限后重启服务。</p>}
      {credential.environment&&<p className="hint">{credential.source==='environment'?'当前使用环境变量。':'移除已存密钥后将恢复环境变量。'}要彻底停用，请移除主机 DEEPSEEK_API_KEY 并重启。</p>}
      <footer>
        {(credential.source==='saved'||credential.unavailable)&&<button className="outline" onClick={async()=>{if(!window.confirm('移除已保存的主机密钥并停止本次共享的 AI 调用？'))return;try{const info=await post('key',{key:''});connect(info.connected);setCredential(info);close();notify('已移除保存的密钥')}catch(e){notify((e as Error).message)}}}>清除主机密钥</button>}
        <button className="primary" disabled={!key.trim()} onClick={async()=>{
          try{const info=await post('key',{key:key.trim()});setCredential(info);connect(true);close();notify('密钥已保存，首次使用时验证')}catch(e){notify((e as Error).message)}
        }}>{configured?'替换并保存':'保存主机密钥'}</button>
      </footer>
    </>)}
    {!store.host&&<Modal title="先登记本机操作人" close={()=>{}}>
      <form onSubmit={e=>{e.preventDefault();if(!value.trim())return
        mutate((a,s,t)=>{a.host=value.trim();a.hostIds={['@'+a.host]:'local-host'};logEvent(t,{id:'local-host',name:a.host},'登记本机操作人')});write('')
      }}>
        <p className="hint">请输入正在使用这台设备的人的姓名。代记时保留发言人与操作人，换人操作请先点击侧栏底部姓名。</p>
        <input autoFocus required maxLength={16} placeholder="请输入本机操作人姓名" value={value} onChange={e=>write(e.target.value)}/>
        <footer><button className="primary" disabled={!value.trim()}>登记并进入</button></footer>
      </form>
    </Modal>}
    {['new','host'].includes(modal)&&dialog(modal==='new'?'新建研讨会':'主持人姓名',<form onSubmit={e=>{
      e.preventDefault()
      if(modal==='new')createSession()
      else{
        if(value.trim()&&r.members.some(m=>!m.id.startsWith('local-host')&&m.name===value.trim())){notify('同组已有该姓名，请加部门区分或直接选择该发言人');return}
        mutate((next,_b,_c,rr)=>{next.hostIds??={['@'+next.host]:'local-host'}
          next.host=value.trim();next.hostIds['@'+next.host]??='local-host-'+uid()
          rr.speaker=''
          logEvent(_c,{id:next.hostIds['@'+next.host],name:next.host},'切换本机操作人')});close()
      }
    }}>
      <input autoFocus placeholder={modal==='new'?'输入研讨会名称':'请输入主持人姓名'} value={value} onChange={e=>write(e.target.value)} maxLength={modal==='new'?45:16}/>
      {modal==='new'&&<p className="hint">包含五个议题、八个独立小组和五轮讨论。新会议名单和记录为空，原有会议可在左上方切换。</p>}
      <footer><button className="outline" type="button" onClick={close}>取消</button><button className="primary" disabled={!value.trim()}>{modal==='new'?'创建研讨会':'保存'}</button></footer>
    </form>)}
    {modal==='guide'&&dialog('引导表达 · '+speaker?.name+' · '+modelName,<Guide items={guide} original={draft.text} compose={compose}/>)}
    {modal==='preview'&&dialog('确认个人观点 · '+speaker?.name,<>
      {draft.text&&<div className="quote">{draft.text}</div>}
      <label>{modelName}<textarea rows={6} value={preview} onChange={e=>previewText(e.target.value)}/></label>
      <footer><button className="outline" onClick={close}>保留原稿</button><button className="primary" disabled={!preview.trim()} onClick={()=>{
        updateDraft(adopt(draft,proposal.kind,preview,proposal.text));close();box.current?.focus()
      }}>采用并返回输入框</button></footer>
    </>)}
    {modal==='archive'&&dialog('个人发言记录 · '+groupNames[group],<>
      <label>发言人<select value={who} onChange={e=>filterSpeaker(e.target.value)}><option value="">全部发言人</option>
        {people.map(p=><option key={owner(p)} value={owner(p)}>{p.name} · {records.filter(v=>owner(v.p)===owner(p)).length} 条</option>)}</select></label>
      {!records.length&&<p className="hint">本组还没有发言。</p>}
      {records.filter(v=>!who||owner(v.p)===who).map(({e,i,p})=><section key={e.id}>
        <h3>第 {i+1} 轮 · {topic.stages[i]} <small>{stamp(e.time)}</small></h3><Trace item={e} name={p.name}/>
      </section>)}
    </>,true)}
    {modal==='message'&&entry&&dialog('发言详情',<>
      <div className="row"><b>{authorOf(r,entry).name}</b><span className="muted">{stamp(entry.time)}</span><span className="label">{entry.tag}</span></div>
      {projecting?<div className="quote">{entry.text}</div>:<Trace item={entry} name={authorOf(r,entry).name}/>}
      <p className="hint">支持者　{r.members.filter(m=>entry.votes.includes(m.id)).map(m=>m.name).join('、')||'暂无'}<br/>{voter?voter.name+' 本轮还可投 '+(2-votes)+' 票':'请先填写姓名或选择发言人'}</p>
      {entry.commitment&&<><CardNote item={entry}/><button className="textbtn" onClick={()=>{write(entry.commitment!.review||'');launch('checkin')}}>记录复盘结果</button></>}
      <footer className="wrap">
        <button className="icon danger"  title="删除发言" onClick={()=>launch('delete')}><Trash2/></button>
        <button className="outline" onClick={()=>{write(entry.text);setTag(entry.tag);launch('edit')}}><PencilLine/>编辑</button>
        <button className="outline" onClick={()=>modify(entry.id,a=>a.flag=!a.flag)}><Flag/>{entry.flag?'取消待核':'标为待核'}</button>
        <button className="primary" onClick={()=>vote(entry)}><ThumbsUp/>{entry.votes.includes(voterId)?'撤票':'支持'}</button>
      </footer>
    </>)}
    {modal==='checkin'&&entry&&dialog('承诺复盘 · '+authorOf(r,entry).name,<>
      <p>{entry.text}</p><CardNote item={entry}/><label>记录实际结果、与预期的差距和下一步调整<textarea rows={5} value={value} onChange={e=>write(e.target.value)}/></label>
      <footer><button className="primary" disabled={!value.trim()} onClick={()=>modify(entry.id,(e,rr)=>{const person=speaker||hostPerson;registerSpeaker(rr,person);addReview(rr,e,value.trim(),person)})}>保存复盘</button></footer>
    </>)}
    {modal==='edit'&&entry&&dialog('编辑发言',<>
      <textarea rows={6} value={value} onChange={e=>write(e.target.value)}/>
      <label>观点分类<select value={draftTag} onChange={e=>setTag(e.target.value)}>{[...topic.tags,'其他观点'].map(t=><option key={t}>{t}</option>)}</select></label>
      <footer><button className="primary" disabled={!value.trim()} onClick={()=>modify(entry.id,a=>{revise(a,value.trim());a.tag=draftTag})}>保存修改</button></footer>
    </>)}
    {modal==='delete'&&entry&&dialog('删除这条发言？',<>
      <p>相关投票也会删除。已生成的画布或小结需要另外核对。</p>
      <footer><button className="outline" onClick={close}>取消</button><button className="primary red" onClick={()=>modify(entry.id,(a,rr)=>rr.entries=rr.entries.filter(e=>e.id!==a.id))}>确认删除</button></footer>
    </>)}
    {modal==='digest'&&digest&&dialog(final?'汇总最终观点':'本轮小结 · '+topic.stages[step],<>
      {getDigest?.confirmed&&!digest.confirmed&&<p className="warning">保存新版本将替换已确认的内容。</p>}
      <Distribution rounds={final?team.rounds:[r]}/><DigestEditor digest={digest} save={saveDigest} final={final}/>
    </>,true)}
    {modal==='boards'&&dialog('核对画布 · '+modelName,<>
      <p className="hint">请检查内容与列名是否匹配。本次提取将追加到已有画布，完全相同的行会自动跳过，已有愿景和保障优先保留。</p>
      <ExtraEdit group={group} data={extra} change={data=>setExtra({...extra,...data})}/>
      {boards.map((rows,i)=><section key={i}><h3>{topic.form[i][0]}</h3><TableEdit headings={topic.form[i].slice(1)} rows={rows} change={data=>propose(boards.map((x,n)=>i===n?data:x))}/></section>)}
      <footer><button className="primary" onClick={()=>{
        if(generation.current!==materials)return notify('研讨材料已有变化，请重新提取')
        mutate((_a,_b,t)=>{
          if(!t.vision&&extra.vision)t.vision=extra.vision
          if(group<6){
            if(extra.supports?.some(Boolean))t.supports=extra.supports.map((x,i)=>t.supports?.[i]||x)
            for(const row of extra.metrics||[])if(row.some(Boolean)&&!t.metrics?.some(x=>JSON.stringify(x)===JSON.stringify(row)))(t.metrics??=[]).push(row)
          }
          boards.forEach((rows,i)=>rows.forEach(row=>{if(row.some(Boolean)&&!t.boards[i].some(x=>JSON.stringify(x)===JSON.stringify(row)))t.boards[i].push(row)}));invalidate(t)})
        close()
      }}>加入研讨画布</button></footer>
    </>,true)}
    {modal==='help'&&dialog('使用帮助',<div className="help">
      <h3>共研 AI v1.1　可选行动学习</h3><p>每组每轮默认自由讨论。点击「行动学习」，按想要的顺序选择环节并开始，也可直接点步骤跳转。静写卡在揭示前仅本人可见，主持人主机保存数据。分享者讲完点击交棒，也可跳过或补讲。提问时每次发一个问题，现场由催化师把关。复盘时可选择原承诺。矩阵可从左侧进入，点格子改字，保存后每人打分，记录取舍并同步到报告。点击「操作记录」按人核对。</p>
      <h3>01　创建一场研讨会</h3><p>点顶部「内网协作」可邀请成员用手机加入。左上角会议菜单可创建空白会议。议题下的小组相互独立。</p>
      <h3>02　以成员身份发言</h3><p>在助手里添加成员，点姓名切换发言人。切换时每人保留独立草稿。可用「识图」导入白板文字，或输入原话后润色、引导表达。采用后核对，再发送。点击气泡查看原稿、修改分类或标记待核。点击头像查看个人各轮记录，发送后主持人可查看原话和采用版本。</p>
      <h3>03　控制研讨节奏</h3><p>点击播放开始倒计时。每人每轮可支持两条不同发言，再点一次撤回。投票用于确定讨论顺序，安全事项按现行制度处理。</p>
      <h3>04　形成小组观点</h3><p>每轮可生成小结。通过左侧画布整理三张表，成果报告会汇总本组各轮发言。请核对小结、分歧和行动，再确认导出。</p>
      <h3>05　保存和隐私</h3><p>项目会自动保存到主机目录，左下角「项目与保存」可手动保存、备份或格式化。建议单标签使用，清理浏览器数据前请导出。投屏只展示当前窗口内容，按 Esc 退出。</p>
      <button className="outline" onClick={()=>launch('settings')}><Settings/>模型设置</button>
    </div>)}
    {busy&&<div className="busy"><span><LoaderCircle/>{busy}</span></div>}
    {!modal&&toastView}
  </div>
}
const root=createRoot(document.getElementById('root')!)
restore().then(workspace=>root.render(<App workspace={workspace}/>)).catch(()=>root.render(<div className="empty">
  <h3>暂时无法读取主机存档</h3><p>请检查共研 AI v1.1 是否已启动。现有内容不会被空白项目覆盖。</p>
  <button className="primary" onClick={()=>location.reload()}>重新连接</button></div>))
