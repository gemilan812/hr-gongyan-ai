import {initial} from './model.ts'
export const standalone=location.protocol==='file:'||location.protocol==='gongyan:'||document.documentElement.hasAttribute('data-standalone')
import {type Session,type Store,upgradeWorkspace} from './model.ts'
import {post,storageKey} from './io.ts'
import {hydrate} from './records.ts'
import {reconcile} from './sync.ts'

export type Baseline={id:string,version:number,session:Session}
export const baseline:{current:Baseline|null}={current:null}
let id='',rev=0,dirty=false,resetting=false,writing:Promise<void>|undefined
let current:Store,timer:number
let last='',notify=(msg:string)=>{},localOK=true
export const projectID=()=>id
const pendingKey=storageKey+'.pending'
export async function restore(){
  if(standalone){
    const store=JSON.parse(localStorage.getItem(storageKey)||'null')||initial()
    store.sessions.forEach((s:Session)=>hydrate(s,store.host))
    return store as Store
  }
  const data=await post('project/load',{})
  id=data.id;rev=data.rev;baseline.current=data.live
  let store:Store=data.store
  try{
    const cached=JSON.parse(localStorage.getItem(pendingKey)||'null')
    if(cached?.id===id&&cached.rev===rev){
      store=cached.store
      if(data.live){
        const index=store.sessions.findIndex(s=>s.id===data.live.session.id)
        if(index!==-1)store.sessions[index]=reconcile(cached.base,store.sessions[index],data.live.session)
      }
    }
    if(cached?.id!==id)localStorage.removeItem(pendingKey)
  }catch{localOK=false}
  last=JSON.stringify(data.store)
  upgradeWorkspace(store)
  store.sessions.forEach(s=>hydrate(s,store.host))
  return store
}
function payload(){return {id,rev,store:current,base:baseline.current?.session}}
function cache(){
  try{localStorage.setItem(pendingKey,JSON.stringify(payload()));localOK=true}catch{localOK=false}
}
export function track(store:Store,set:(message:string)=>void){
  if(resetting)return
  if(standalone){
    current=store
    try{localStorage.setItem(storageKey,JSON.stringify(store));set('已保存到本机')}catch{set('保存失败，请备份')}
    return
  }
  current=store;notify=set
  if(JSON.stringify(store)===last&&!writing&&!dirty){set('已保存到主机');return}
  dirty=true;cache();set(localOK?'正在自动保存…':'正在写入主机…')
  clearTimeout(timer);timer=window.setTimeout(()=>flush().catch(()=>{}),350)
}
export async function flush(){
  if(standalone){localStorage.setItem(storageKey,JSON.stringify(current));return}
  clearTimeout(timer)
  if(writing)await writing
  if(resetting||!dirty)return
  const next=current
  const operation=async()=>{
    try{
      const result=await post('project/save',payload())
      rev=result.rev;last=JSON.stringify(next)
      dirty=next!==current
      if(dirty)cache()
      else{
        try{localStorage.removeItem(pendingKey)}catch{}
        notify('已保存到主机')
      }
    }catch(e){notify('保存失败，请点此重试');throw e}
    finally{writing=undefined}
  }
  writing=operation()
  await writing
  if(dirty)await flush()
}
window.addEventListener('pagehide',()=>{
  if(dirty&&!resetting&&!writing&&current){
    const body=JSON.stringify(payload())
    if(new Blob([body]).size<60000)void fetch('/api/project/save',{method:'POST',body,headers:{'Content-Type':'application/json'},keepalive:true}).catch(()=>{})
  }
})
document.addEventListener('visibilitychange',()=>{if(document.hidden&&dirty)void flush().catch(()=>{})})
export async function formatProject(confirm:string){
  await flush()
  resetting=true
  try{if(!standalone)await post('project/reset',{id,rev,confirm})}
  catch(e){resetting=false;throw e}
  try{localStorage.removeItem(storageKey);localStorage.removeItem(pendingKey)}catch{}
  location.reload()
}
