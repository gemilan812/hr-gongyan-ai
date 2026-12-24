import {inviteNumber} from './invitations.ts'
import {baseline,projectID,flush} from './vault.ts'
import {hydrate} from './records.ts'
import {useEffect,useState,useRef,type Dispatch,type SetStateAction} from 'react'
import {QRCodeSVG} from 'qrcode.react'
import {Copy,Wifi,Radio,RefreshCw,WifiOff,Share2,FolderUp} from 'lucide-react'
import {groupNames,uid,topicOf,type Store,type Session} from './model.ts'
import {reconcile,sharedSession} from './sync.ts'
import {Modal} from './ui.tsx'
import './lan.css'

type Active={id:string,version:number,sessionId:string,name:string,ai:boolean,online:number[],codes:string[]}
type Status={addresses:{ip:string,name:string}[],address:string,available:boolean,url:string,live:Active|null,last:string,configured:boolean}
type SetStore=Dispatch<SetStateAction<Store>>
type Baseline={id:string,version:number,session:Session}

async function api(path:string,body?:unknown){
  const res=await fetch('/api/lan/'+path,{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json'}:{},
    body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(8000)})
  if(res.status===404)throw new Error('当前是旧版单机服务。请启动新版「启动内网研讨.command」，进入内网主持页。')
  const result=await res.json()
  if(!res.ok)throw new Error(result.error||'共享操作失败')
  return result
}
function put(store:Store,session:Session,base:Session|null,select=false){
  const i=store.sessions.findIndex(s=>s.id===session.id)
  const sessions=store.sessions.slice()
  if(i<0)sessions.push(session)
  else sessions[i]=reconcile(base,sessions[i],session)
  return {...store,sessions,selected:select?session.id:store.selected}
}
export function HostLAN({store,setStore,hide,onLive}:{store:Store,setStore:SetStore,hide:boolean,onLive:(id:string)=>void}){
  const selected=store.sessions.find(s=>s.id===store.selected)!
  const [status,update]=useState<Status>()
  const [dialog,show]=useState(false),[busy,working]=useState(false)
  const [address,choose]=useState(''),[g,group]=useState(selected.group)
  const [err,error]=useState(''),[note,info]=useState(''),[offline,disconnected]=useState(false)
  const [ai,enable]=useState(false)
  const ref=useRef(store)
  ref.current=store

  const locked=useRef(false)
  const live=status?.live
  useEffect(()=>{onLive(live?.sessionId||'')},[live?.sessionId,onLive])
  const ready=!!live&&live.sessionId===selected.id
  function apply(s:Status){
    update(s);enable(s.live?!!s.live.ai:!!s.configured)
    choose(s.available&&s.address?s.address:s.addresses[0]?.ip||'')
  }
  async function refresh(){
    try{apply(await api('status'));error('')}
    catch(e){error((e as Error).message)}
  }
  useEffect(()=>{void refresh()},[])
  useEffect(()=>{
    if(!live)return
    const liveId=live.id
    let done=false
    let timer:number
    async function sync(){
      if(done)return
      if(locked.current){timer=window.setTimeout(sync,300);return}
      locked.current=true
      let pushed=false
      try{
        const base=baseline.current?.id===liveId?baseline.current:null
        const current=ref.current.sessions.find(s=>s.id===live!.sessionId)
        const data=current?sharedSession(current):null
        pushed=!!(base&&data&&JSON.stringify(data)!==JSON.stringify(base.session))
        const result=await api('sync',{id:liveId,version:base?.version??-1,session:pushed?data:undefined})
        if(done)return
        const received=result.session||(result.accepted?data:null)
        if(received){
          baseline.current={id:liveId,version:result.live.version,session:received}
          if(result.session)setStore(old=>put(old,received,result.accepted?data:base?.session||null))
        }
        update(old=>old&&({...old,live:result.live}))
        disconnected(false)
        error(text=>text.startsWith('同步中断')?'':text)
      }catch(e){
        if(!done){
          disconnected(true)
          const message=(e as Error).message
          if(message.includes('共享已结束')){baseline.current=null;await refresh()}
          else error('同步中断，正在重试。'+message)
        }
      }finally{
        locked.current=false
        if(!done)timer=window.setTimeout(sync,pushed?350:950)
      }
    }
    void sync()
    return()=>{done=true;clearTimeout(timer)}
  },[live?.id,setStore])
  async function run(fn:()=>Promise<void>){
    working(true);error('');info('')
    try{
      while(locked.current)await new Promise(resolve=>setTimeout(resolve,50))
      locked.current=true
      await fn()
    }catch(e){error((e as Error).message)}
    finally{locked.current=false;working(false)}
  }
  function start(){
    void run(async()=>{
      await flush()
      const session=sharedSession(selected)
      const s=await api('open',{ip:address,session,ai,project:projectID()})
      baseline.current={id:s.live.id,version:s.live.version,session}
      apply(s)
      disconnected(false)
    })
  }
  function stop(){
    void run(async()=>{
      const base=baseline.current?.session||null
      const {session,...rest}=await api('stop',{id:live?.id})
      if(session)setStore(old=>put(old,session,base))
      baseline.current=null;apply(rest);info('已停止内网访问，会议记录保留在本机。')
    })
  }
  function settings(nextAI:boolean){
    void run(async()=>apply(await api('settings',{id:live?.id,ip:address,ai:nextAI})))
  }
  const invitation=live&&status?.url?inviteNumber(status.url,live.codes[g]):''
  const shareUrl=live&&status?.url?status.url+'#join='+invitation:''
  async function copy(text:string){
    try{await navigator.clipboard.writeText(text);info('已复制，请只发给本组成员。')}
    catch{info('请选中地址和入会码，手动复制。')}
  }
  function importOne(session:Session){
    if(!session?.name||session.teams?.length!==8||session.teams.some(t=>!t.rounds?.[t.step]?.members||!t.boards))throw Error('请选择共研 AI 导出的会议备份')
    const s={...hydrate(session),id:uid(),name:session.name.slice(0,60)+'（副本）'}
    setStore(old=>({...old,selected:s.id,sessions:[...old.sessions,s]}))
    group(s.group);info('已导入为独立副本，原会议未改动。')
  }
  const [imports,files]=useState<Session[]>([])
  const shared=store.sessions.find(s=>s.id===live?.sessionId)
  const active=shared?.teams[g]
  const online=live?.online.reduce((a,b)=>a+b,0)||0
  if(hide)return null
  return <>
    <button title="内网协作" className={'lan-trigger '+(live?'sharing':'')} onClick={()=>{
      group(selected.group);info('');show(true);void refresh()
    }}>{offline&&live?<WifiOff/>:<Wifi/>}<span>{live?(offline?'重连中':online+' 人在线'):'内网协作'}</span></button>
    {dialog&&<Modal title="内网协作" close={()=>{if(!busy)show(false)}}>
      <div className="lan-settings">
        {err&&<p className="error">{err}</p>}
        {err.includes('旧版')&&<a href="http://127.0.0.1:4319/" target="_blank" rel="noreferrer">打开内网版主持页</a>}
        {status&&<>
          <div className="row lan-caption"><Radio/>{live?'共享中 · '+live.name:'待共享 · '+selected.name}
            <button title="刷新本机地址" className="icon push" onClick={refresh}><RefreshCw/></button></div>
          {(!live||!status.available||status.addresses.length>1)&&<label>本机内网地址
            <select value={address} onChange={e=>choose(e.target.value)} disabled={busy}>
            {!status.addresses.length&&<option value="">请先连接公司内网，再刷新</option>}
            {status.addresses.map(a=><option key={a.ip} value={a.ip}>{a.ip}　{a.name}</option>)}</select>
          </label>}
          {live&&address!==status.address&&<button disabled={!address||busy} className="outline" onClick={()=>settings(live.ai)}>切换到此地址</button>}
          {live&&!ready&&<button className="textbtn" disabled={!shared} onClick={()=>{setStore(old=>({...old,selected:live.sessionId}));show(false)}}>返回正在共享的会议</button>}
          {live?<div className="invite">
            <select aria-label="邀请小组" value={g} onChange={e=>{group(+e.target.value);info('')}}>
              {groupNames.map((name,i)=><option key={i} value={i}>{name} · {topicOf(i).name}　{live.online[i]} 人在线</option>)}
            </select>
            <p className="muted">每组一个内网编号，三种角色功能相同。</p>
            <div className="qr"><QRCodeSVG value={shareUrl} size={164} marginSize={3} level="M" title="本组入会二维码"/></div>
            <div className="muted">同一内网扫码，或在安装版输入下方内网编号</div>
            <strong className="lan-code">{invitation}</strong>
            <div className="lan-address">{status.url}</div>
            <div className="row"><button className="primary" onClick={()=>copy(shareUrl)}><Copy/>复制入会链接</button>
              <button className="outline" onClick={()=>copy(invitation)}><Share2/>复制内网编号</button></div>
            <a className="textbtn" href={shareUrl} target="_blank" rel="noreferrer">在这台电脑上以成员身份加入</a>
          </div>:<p className="hint">开启后，每组一个邀请码，成员自行选择角色。电脑和手机均可担任催化师、记录员或行动学习讨论组员。成员可查看本组当前轮的名单、发言和已确认的结论，并以自己的姓名发言和投票。</p>}
          {status.configured&&<label className="row lan-check"><input type="checkbox" checked={live?live.ai:ai} disabled={busy} onChange={e=>live?settings(e.target.checked):enable(e.target.checked)}/>允许成员调用 DeepSeek 写作辅助（使用主机额度）</label>}
          <p className="muted">仅用于可信内网。HTTP 明文传输，入会码用于分组，不核验真实身份。请勿输入敏感信息。</p>
          {note&&<p className="lan-note">{note}</p>}
          {live&&active&&<details><summary>换设备或重新加入</summary>
            <p className="hint">释放姓名后，原设备需重新加入，历史发言保留。</p>
            {active.rounds[active.step].members.map(m=><div className="row" key={m.id}>{m.name}
              <button className="textbtn push" disabled={busy} onClick={()=>run(async()=>{
                apply(await api('release',{id:live.id,group:g,member:m.id}));info('已释放 '+m.name)
              })}>释放姓名</button></div>)}
          </details>}
          {!live&&<details><summary>导入已有会议</summary>
            {status.last&&<button className="outline" onClick={()=>run(async()=>importOne((await api('restore',{})).session))}>恢复上次共享的副本</button>}
            <p className="hint">从另一个浏览器或旧版的「更多操作 → 备份全部会议」导出 JSON，在这里选择要导入的会议。</p>
            <input type="file" accept=".json" onChange={e=>{
              const f=e.target.files?.[0]
              if(f)void run(async()=>{const a=JSON.parse(await f.text()).sessions
                if(!Array.isArray(a)||!a.every(x=>typeof x.name==='string'))throw Error('会议备份格式不正确')
                files(a)})
            }}/>
            {imports.map((s,i)=><button className="textbtn" key={i} onClick={()=>run(async()=>{importOne(s);files([])})}><FolderUp/>{s.name}</button>)}
          </details>}
          <footer>
            {!!status.url&&<button className="outline danger" disabled={busy} onClick={stop}>{live?'结束共享':'关闭内网入口'}</button>}
            {!live?<button className="primary" disabled={busy||!address} onClick={start}><Wifi/>开启共享</button>:<button className="primary" onClick={()=>show(false)}>返回研讨</button>}
          </footer>
        </>}
      </div>
    </Modal>}
  </>
}
