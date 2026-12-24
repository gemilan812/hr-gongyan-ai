import {uid,type Round,type Person} from './model.ts'
export type Design={
  title:string,mode:'score'|'grid',rows:string[],cols:string[],notes:string[][],weights:number[],
  scale:number,include:boolean
}
type Ballot={id:string,name:string,values:number[][]}
export type Matrix=Design & {id:string,version:number,ballots:Ballot[],choice?:string,reason?:string,by?:string,stale?:boolean}
export type MatrixOp=
 | {op:'design',id?:string,version?:number,design:Design,reset?:boolean,stamp?:string}
 | {op:'score',id:string,version:number,values:number[][]}
 | {op:'decide',id:string,version:number,choice:string,reason:string,stamp:string}
 | {op:'delete',id:string,version:number,stamp:string}
export const sizes={rows:20,cols:12}
export const range=(n:number)=>Array.from({length:n},(_,i)=>i)
const valid=(s:unknown,n:number)=>typeof s==='string'&&!!s.trim()&&s.length<=n
const int=(n:number,max:number,min=1)=>Number.isInteger(n)&&n>=min&&n<=max
export function checkDesign(d:Design){
  if(!d||!valid(d.title,80)||!['score','grid'].includes(d.mode)||typeof d.include!=='boolean'||
    ![3,5,10].includes(d.scale)||!Array.isArray(d.rows)||!int(d.rows.length,sizes.rows)||!Array.isArray(d.cols)||!int(d.cols.length,sizes.cols)||
    ![d.rows,d.cols].every(a=>a.every(x=>valid(x,180))&&new Set(a.map(x=>x.trim())).size===a.length)||
    !Array.isArray(d.weights)||d.weights.length!==d.cols.length||!d.weights.every(w=>int(w,100))||
    !Array.isArray(d.notes)||d.notes.length!==d.rows.length||!d.notes.every(row=>Array.isArray(row)&&row.length===d.cols.length&&row.every(s=>typeof s==='string'&&s.length<=400)))
    throw Error('请检查标题、行列名和权重。名称不能为空或重复，权重为 1 至 100 的整数。')
  const {title,mode,rows,cols,notes,weights,scale,include}=d
  return {title,mode,rows,cols,notes,weights,scale,include}
}
export const basis=(x:Design)=>JSON.stringify([x.mode,x.rows,x.cols,x.notes,x.scale])
export const stamp=(m:Matrix)=>JSON.stringify(m.ballots.map(b=>b.values))
export function applyMatrix(r:Round,a:MatrixOp,who?:Person){
  const list=r.matrices??=[]
  const m=list.find(x=>x.id===a.id)
  if(a.op==='design'&&!a.id){
    if(list.length>=10)throw Error('本轮已有 10 张矩阵，可编辑已有矩阵或换轮新建。')
    list.push({...checkDesign(a.design),id:uid(),version:1,ballots:[]})
    return
  }
  if(!m||m.version!==a.version)throw Error('矩阵已更新，请重新打开后再操作。')
  if(a.op==='design'){
    const d=checkDesign(a.design),reset=basis(d)!==basis(m)
    if(reset&&a.stamp!==undefined&&stamp(m)!==a.stamp)throw Error('评分刚刚变化，请重新打开后核对。')
    if(reset&&m.ballots.length&&!a.reset)throw Error('更改评分内容需确认重新打分。')
    if(reset){m.ballots=[];delete m.choice;delete m.reason;delete m.by;delete m.stale}
    else if(m.choice&&JSON.stringify(m.weights)!==JSON.stringify(d.weights))m.stale=true
    Object.assign(m,d);m.version++
  }else if(a.op==='score'){
    if(!who)throw Error('请先选择发言人。')
    const values=a.values
    if(!Array.isArray(values)||values.length!==m.rows.length||!values.every(row=>Array.isArray(row)&&row.length===m.cols.length&&row.every(v=>int(v,m.scale,0))))throw Error('评分超出范围')
    m.ballots=m.ballots.filter(b=>b.id!==who.id)
    if(values.some(row=>row.some(Boolean)))m.ballots.push({id:who.id,name:who.name,values})
    if(m.choice)m.stale=true
  }else if(a.op==='decide'||a.op==='delete'){
    if(stamp(m)!==a.stamp)throw Error('评分刚刚变化，请核对后再操作。')
    if(a.op==='delete'){r.matrices=list.filter(x=>x!==m);return}
    if(!who||!valid(a.choice,600)||!valid(a.reason,600))throw Error('请选定发言人并填写决定和依据。')
    Object.assign(m,{choice:a.choice.trim(),reason:a.reason.trim(),by:who.name,stale:false})
    m.version++
  }else throw Error('矩阵操作无效')
}
export function stats(m:Matrix){
  const total=m.weights.reduce((a,b)=>a+b,0)
  const rows=m.rows.map((label,i)=>{
    const cells=m.cols.map((col,j)=>{
      const values=m.ballots.map(b=>b.values[i][j]).filter(Boolean)
      const mean=values.length?values.reduce((a,b)=>a+b,0)/values.length:null
      const gap=values.length>1?Math.max(...values)-Math.min(...values):0
      return {col,n:values.length,mean,gap,text:m.notes[i][j]}
    })
    const score=cells.every(c=>c.n)?Number((cells.reduce((s,c,j)=>s+c.mean!*m.weights[j],0)/total).toFixed(2)):null
    return {label,cells,score,i}
  })
  const order=rows.filter(x=>x.score!==null).sort((a,b)=>b.score!-a.score!)
  const leaders=order.filter(x=>x.score===order[0]?.score).map(x=>x.label)
  const headline=m.mode==='grid'?m.rows.length+' × '+m.cols.length+' 分区':!order.length?'待补齐评分':(leaders.length>1?'并列领先　':'当前领先　')+leaders.join('、')+' · '+order[0].score+' 分'+(order.length!==rows.length?'（部分方案待评）':'')
  return {rows,order,headline}
}
export function matrixSummary(m:Matrix){
  const {rows,headline}=stats(m)
  return {title:m.title,mode:m.mode,scale:m.scale,criteria:m.cols,weights:m.mode==='score'?m.weights:undefined,
    participants:m.ballots.length,headline,rows:rows.map(row=>({name:row.label,score:m.mode==='score'?row.score:undefined,
      cells:row.cells.map(c=>({note:c.text,mean:c.mean===null?null:+c.mean.toFixed(2),n:c.n,spread:c.gap}))})),
    choice:m.choice,reason:m.reason,needsReview:m.stale}
}
export function matrixPoints(rounds:Round[]){
  return rounds.flatMap(r=>(r.matrices||[]).filter(m=>m.include).map(m=>
    m.title+' · '+stats(m).headline+'。'+(m.choice?(m.stale?'待复核的原决定':'小组取舍')+'「'+m.choice+'」。'+m.reason:'待小组讨论取舍。')))
}
