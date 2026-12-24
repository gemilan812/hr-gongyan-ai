import {randomUUID} from 'node:crypto'
import {mkdirSync,existsSync,readFileSync,writeFileSync,renameSync} from 'node:fs'
import {join} from 'node:path'
import {Problem,validSession} from './lan.mjs'
import {initial} from './src/model.ts'
import {reconcile} from './src/sync.ts'

/** The local host owns this file. Guests never receive the full workspace. */
export function createProject(directory){
  const path=directory&&join(directory,'project.json')
  const fresh=()=>({id:randomUUID(),rev:0,store:initial()})
  let snapshot=path&&existsSync(path)?JSON.parse(readFileSync(path,'utf8')):null
  function commit(next){
    const data=JSON.stringify(next)
    if(data.length>20000000)throw new Problem(413,'项目超过容量，请备份后整理会议')
    if(path)try{
      mkdirSync(directory,{recursive:true,mode:0o700})
      writeFileSync(path+'.tmp',data,{mode:0o600})
      renameSync(path+'.tmp',path)
    }catch{throw new Problem(507,'写入失败，请检查主机存储空间或备份会议')}
    snapshot=next
  }
  if(!snapshot)commit(fresh())
  function check(input){
    if(input.id!==snapshot.id||input.rev!==snapshot.rev)throw new Problem(409,'项目已在其他窗口修改，请先备份当前内容再刷新')
  }
  function merge(store,base,session){
    if(!session)return store
    const next={...store,sessions:store.sessions.slice()}
    const index=next.sessions.findIndex(s=>s.id===session.id)
    if(index<0)next.sessions.push(session)
    else next.sessions[index]=reconcile(base?.id===session.id?base:null,next.sessions[index],session)
    return next
  }
  return {
    id:()=>snapshot.id,
    read:()=>snapshot,
    // A phone can submit even while the facilitator's browser is closed.
    shared(session,base){
      commit({...snapshot,store:merge(snapshot.store,base,session)})
    },
    save(input,remote){
      check(input)
      const {store,base}=input
      if(!store||typeof store.host!=='string'||!Array.isArray(store.sessions)||!store.sessions.every(validSession)||
        !store.sessions.some(s=>s.id===store.selected)||base&&!validSession(base))
        throw new Problem(400,'会议格式不完整，请先备份本机工作区')
      commit({...snapshot,rev:snapshot.rev+1,store:merge(store,base,remote)})
      return {rev:snapshot.rev}
    },
    reset(input){
      check(input)
      if(input.confirm!=='格式化')throw new Problem(400,'请先确认格式化项目')
      commit(fresh())
      return {id:snapshot.id}
    }
  }
}
