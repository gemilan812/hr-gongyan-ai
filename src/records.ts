import type {Commitment} from './learning.ts'
import type {Round,Person,Entry,Session} from './model.ts'
export const kinds={raw:'原话',ocr:'图片识别',polish:'AI 润色',local:'本地润色',guide:'引导表达',edit:'手动修改',legacy:'历史修订'}
export type Kind=keyof typeof kinds
export type Version={kind:Kind,text:string}
export type Draft={replyTo?:string,pledge?:Commitment,text:string,tag?:string,history?:Version[]}
export type RecordInfo={authorName?:string,authorRole?:string,history?:Version[],sources?:Kind[]}
export const owner=(p?:Person)=>p?.id.startsWith('local-host')?'host:'+p.name:p?.id||'unassigned'
export function getDraft(r:Round,key:string):Draft{
  return r.drafts?.[key]||{text:''}
}
export function putDraft(r:Round,key:string,d:Draft){
  r.drafts??={}
  if(!d.replyTo&&!d.text&&!d.tag&&!d.pledge)delete r.drafts[key]
  else r.drafts[key]=d
}
export function assignFirst(r:Round,key:string){
  if(!r.drafts?.unassigned||r.drafts[key]||key==='unassigned')return
  putDraft(r,key,r.drafts.unassigned)
  delete r.drafts.unassigned
}
export function typeDraft(d:Draft,text:string):Draft{
  return text.trim()?{...d,text}:{text,replyTo:d.replyTo,tag:d.tag,pledge:d.pledge}
}
// Only adopted transformations become part of the speaker's history.
export function adopt(d:Draft,kind:Kind,accepted:string,proposed=accepted):Draft{
  const history=[...(d.history||[])]
  const add=(kind:Kind,text:string)=>{
    if(text.trim()&&(history.at(-1)?.text!==text.trim()||history.at(-1)?.kind!==kind))history.push({kind,text:text.trim()})
  }
  if(d.text.trim()!==history.at(-1)?.text)add(history.length?'edit':'raw',d.text)
  add(kind,proposed)
  if(accepted.trim()!==proposed.trim())add('edit',accepted)
  return {...d,text:accepted.trim(),history}
}
export function versions(e:{text:string,history?:Version[],original?:string}):Version[]{
  const rows=e.history?.length?[...e.history]:e.original?[{kind:'raw' as const,text:e.original}]:[]
  if(rows.at(-1)?.text!==e.text.trim())rows.push({kind:rows.length?(e.history?'edit':'legacy'):'raw',text:e.text.trim()})
  return rows
}
export function record(d:Draft,person:Person){
  const history=versions(d)
  return {author:person.id,authorName:person.name,authorRole:person.role,text:d.text.trim(),
    ...(history.length>1||history[0].kind!=='raw'?{history,original:history[0].text}:{})}
}
export function revise(e:Entry,text:string){
  if(e.text===text)return
  e.history=[...versions(e),{kind:'edit',text}]
  e.original=e.history[0].text
  e.text=text
}
export function labels(e:{text:string,history?:Version[],original?:string,sources?:Kind[]}){
  const set=new Set(e.sources||versions(e).map(v=>v.kind))
  if(set.size>1)set.delete('raw')
  return [...set].map(k=>kinds[k]).join(' · ')
}
export function authorOf(r:Pick<Round,'members'>,e:Pick<Entry,'author'|'authorName'|'authorRole'>):Person{
  const current=r.members.find(x=>x.id===e.author)
  return {id:e.author,name:e.authorName||current?.name||'未登记',role:e.authorRole||current?.role||'组员',color:current?.color||0}
}
export function hydrate(s:Session,host=''){
  for(const t of s.teams)for(const r of t.rounds){
    for(const e of r.entries){
      const p=authorOf(r,e)
      e.authorName??=p.name;e.authorRole??=p.role
    }
    if(r.draft||r.tag){
      const p=r.members.find(p=>p.id===r.speaker)
      const key=p?owner(p):host?'host:'+host:'unassigned'
      putDraft(r,key,{text:r.draft,tag:r.tag,history:r.original?versions({text:r.draft,original:r.original}):undefined})
      r.draft='';delete r.original;delete r.tag
    }
  }
  return s
}
