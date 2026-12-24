import {matrixSummary} from './matrix.ts'
import {marker} from './learning.ts'
import {authorOf,versions,kinds,labels} from './records.ts'
import {groupNames,topicOf, type Store, type Session, type Round} from './model.ts'

export async function post(path:string,body:unknown){
  const res=await fetch('/api/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
  const result=await res.json()
  if(!res.ok)throw new Error(result.error||'操作失败，请重试')
  return result
}
export const refFor=(i:number,id:string)=>'R'+(i+1)+'-'+id.slice(0,6).toUpperCase()
export function anonymous(rounds:Round[],withSummary=true,start=0){
  const speakers=new Map<string,number>()
  return rounds.map((round,i)=>({
    round:start+i+1,matrices:round.matrices?.filter(m=>m.include).map(m=>({...matrixSummary(m),ref:'M'+(start+i+1)+'-'+m.id.slice(0,6).toUpperCase()})), opinions:round.entries.filter(e=>!e.sealed).toReversed().map((e,n)=>{
      if(!speakers.has(e.author))speakers.set(e.author,speakers.size+1)
      return {ref:refFor(start+i,e.id),speaker:speakers.get(e.author),activity:e.clarification?'事实澄清':marker(e),replyTo:e.replyTo?rounds.flatMap((r,j)=>r.entries.some(x=>!x.sealed&&x.id===e.replyTo)?[refFor(start+j,e.replyTo!)]:[])[0]:undefined,commitment:e.commitment,text:e.text,tag:e.tag,verify:e.flag,votes:e.votes.length}
    }),confirmed:withSummary&&round.summary?.confirmed?round.summary:undefined
  }))
}
export function download(name:string,body:string,type:string){
  const device=(window as any).WorkshopDevice,ios=(window as any).webkit?.messageHandlers?.workshop
  if(device)return device.save(name,body)
  if(ios)return ios.postMessage({name,body})
  const link=document.createElement('a')
  link.download=name
  link.href=URL.createObjectURL(new Blob([body],{type}))
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),15000)
}
export function exportCSV(s:Session){
  const topic=topicOf(s.group)
  const rows=[['会议','组别','议题','轮次','姓名','角色','时间','分类','来源标识','最初输入','采用版本与修改记录','确认发言','活动','复盘日期','验收依据','复盘记录','得票','待核','成员编号','代记人','投票人','来源索引']]
  s.teams[s.group].rounds.forEach((round,i)=>round.entries.filter(e=>!e.sealed).forEach(e=>{
    const p=authorOf(round,e)
    rows.push([s.name,groupNames[s.group],topic.name,topic.stages[i],p.name,p.role,new Date(e.time).toLocaleString('zh-CN'),e.tag,labels(e),e.original||e.text,versions(e).map(v=>p.name+' · '+kinds[v.kind]+'　'+v.text).join('\n'),e.text,marker(e),e.commitment?.due||'',e.commitment?.proof||'',e.commitment?.review||'',String(e.votes.length),e.flag?'是':'否',p.id,e.recorderName||round.members.find(x=>x.id===e.recordedBy)?.name||'',e.votes.map(id=>round.members.find(x=>x.id===id)?.name||id).join('、'),refFor(i,e.id)])
  }))
  const csv=rows.map(row=>row.map(cell=>'"'+(/^[\s]*[=+@-]/.test(cell)?"'":'')+cell.replaceAll('"','""')+'"').join(',')).join('\r\n')
  download(s.name+'-'+groupNames[s.group]+'-发言.csv','\uFEFF'+csv,'text/csv;charset=utf-8')
}
export const storageKey='gongyan.workspace.1'
export const backup=(store:Store)=>download('共研工作区-'+new Date().toISOString().slice(0,10)+'.json',JSON.stringify(store,null,2),'application/json')
