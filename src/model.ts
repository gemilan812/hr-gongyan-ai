import type {Event} from './journal.ts'
import type {Matrix} from './matrix.ts'
import type {Receipt} from './submission.ts'
import type {Circle,Phase,Commitment} from './learning.ts'
import type {RecordInfo,Draft} from './records.ts'
export const groupNames = ['第一组','第二组','第三组','第四组','第五组','第六组','第七组','第八组']
export const minutes = [10,35,30,20,25]
export const roles = ['行动学习讨论组员','记录员','催化师']
const stages = ['开场破题','愿景目标','必赢之仗','年度行动','成果共创']
const business = [
  ['愿景与目标','定位或指标','现状与依据','2030 年目标','年度路径与取舍'],
  ['必赢之仗','战役与差距','突破方向与举措','2030 年标准与贡献','2027 年成果'],
  ['年度行动','重点工作与来源','关键举措与时间','主责与协同','交付与评价指标']
]
const common = [
  ['先把最重要的判断写下来，轮流发言，催化师最后补充。','如果只能保留一个选择，你会放弃什么？'],
  ['先描述 2030 年的结果，再从终点倒推每年要做的事。','目前有哪些假设还没有事实依据？'],
  ['每人可选两条发言，得票帮助排序，选择理由也要留下。','如果不做这件事，有没有别的办法达到目标？'],
  ['把明年的工作写成一个可验证的结果，明确谁来核实。','年底看哪份记录，才能判断工作产生了效果？'],
  ['用一句话读出小组的判断，再请成员提出一处修订。','最有力的反例是什么？它会改变我们的结论吗？']
]
export const topics = [
  {
    name:'城燃主业',title:'增长从哪里来？', groups:[0,1], stages, form:business, report:'“十五五”战略屋',
    tags:['存量挖潜','增量拓展','经营质量','协同保障'],
    words:[/存量|扩产|老客|现有|复产|流失/,/新增|新客|园区|投产|增量|签约/,/毛利|预测|效益|偏差|成本|利润/,/协同|调度|联动|购销|保障/],
    choices:['稳住重点客户的用气需求','让新项目按期投产用气','提高用量预测的准确性','让调度与市场共享进度'],
    evidence:['客户用气记录','项目投产计划','毛利与购销台账'],
    questions:[
      ['如果明年只能多争取一项资源，你会用它稳住哪类存量，或争取哪块增量？','请用一位客户或一个项目说明理由。','哪些客户可能减少用气？哪项服务能改变他们的选择？'],
      ['到 2030 年，哪些客户还会长期选择我们？','同时比较销量与效益，明确年度口径。','哪些用气量依赖客户投产？是否在两个渠道重复计算了同一笔量？'],
      ['从签约到实际用气，哪一步最容易让目标落空？','比较目标贡献和跨部门突破难度。','哪些能力决定我们能否守住存量、兑现新增用气？'],
      ['到 2027 年底，哪项用气结果最值得优先兑现？','把客户清单、投产节点和实际用气连起来。','客户经理走访后，哪份台账能验证客户用量的变化？'],
      ['每项战略举措到底支撑了哪个目标？','把年度工作留在画布，核对五年贡献有无重复计算。','如果新客推迟投产，哪项判断最先需要调整？']
    ]
  },
  {
    name:'综合能源',title:'哪类项目值得持续复制？',groups:[2,3],stages,form:business,report:'“十五五”战略屋',
    tags:['客户需求','项目复制','运营效益','交付能力'],
    words:[/需求|客户|场景/,/复制|复用|样板|方案/,/毛利|效益|成本|回报/,/运营|投运|交付/],
    choices:['明确客户愿意付费的改善','筛选可复用的园区方案','跟踪投运后的真实收益','验证团队交付能力'],
    evidence:['客户访谈','项目清单','投运复盘和测算资料'],
    questions:[
      ['如果只选一类客户做首个样板，你会选谁？','说说客户愿意为哪一项改善付费。','哪些项目的需求已经过客户确认？'],
      ['在哪类场景里，我们能持续解决客户的用能问题？','区分签约、投运和稳定运营，核对累计数与当年数。','下一批项目接上时，人员、资金和交付能力够吗？'],
      ['换一支团队，还能交付第二个样板吗？','比较一个成功项目和一个没能落地的项目。','规模扩大后，哪些条件会影响经营质量？'],
      ['2027 年先用哪个项目验证方案可以复用？','明确验证资料、观察期和统计分母。','怎样判断投运后的收益符合预期？'],
      ['样板复制的前提和经营约束写清楚了吗？','把每项突破和市场、交付、效益目标对应起来。','什么条件变化会让我们重新选择优先场景？']
    ]
  },
  {
    name:'综合服务',title:'客户为什么愿意选我们？',groups:[4,5],stages,form:business,report:'“十五五”战略屋',
    tags:['客户需求','渠道转化','履约体验','经营贡献'],
    words:[/需求|客户|咨询/,/渠道|选择|成交|转化|购买/,/交付|履约|售后/,/毛利|收入|利润|成本/],
    choices:['弄清主动咨询的客户需求','减少客户选择方案的顾虑','确保按约完成交付','复盘服务的实际毛利'],
    evidence:['自愿咨询记录','脱敏售后反馈','订单与履约资料'],
    questions:[
      ['客户主动咨询后，为什么最后没有购买？','区分客户原话和团队推测，尊重客户自主选择。','客户在哪一步改变了主意？'],
      ['到 2030 年，谁会主动来找我们解决问题？','从订单量、客单价和交付能力倒推年度目标。','客户更在意方案搭配、交付时间，还是后续服务？'],
      ['成交与未成交的订单从哪里开始不同？','同时考虑客户价值与经营贡献。','多卖一些以后，交付和盈利会怎样变化？'],
      ['明年先验证哪一类客户、哪个方案、哪个渠道？','明确统计对象，核对客户选择与履约结果。','怎么把加大营销力度改写成具体行动？'],
      ['客户能从汇报中看懂我们要解决哪件事吗？','基础燃气服务和安全履职不与购买挂钩。','哪个指标能同时验证客户价值和经营表现？']
    ]
  },
  {
    name:'优质服务',title:'客户在哪里感到不方便？',groups:[6],stages:['开场破题','客户旅程','根因分析','年度行动','成果共创'],report:'客户体验改善全景图',
    form:[['客户旅程','接触场景','客户期望','当前痛点','事实依据'],['根因与改善','核心问题','根因假设','改善举措','体验变化与标准'],business[2]],
    tags:['资料准备','预约变更','交接体验','客户反馈'],
    words:[/材料|资料|补件|报装/,/改约|等待|预约|通知/,/交接|转交|重复|复述/,/投诉|回访|反馈/],
    choices:['减少客户二次补件','让改约信息及时送达','转交后无需重复说明','从回访中核实客户感受'],
    evidence:['脱敏工单','客户回访原话','办理时间记录'],
    questions:[
      ['站在客户的角度，哪一步和原先的期待不同？','先记录客户原话，暂缓解释原因。','如果客户要向邻居描述这次经历，他会怎么说？'],
      ['客户在哪一步多跑、多等或重复解释了？','比较发生频次和感受强度，严重个案单独核查。','同一件事被反复提及，还是多位客户都有相同经历？'],
      ['沿着工单往回找，客户为什么再次来电？','检查流程、系统、信息与分工，把缺少证据的原因标成假设。','如果这个原因消失，客户会少做哪件事？'],
      ['明年先改哪个环节，客户最早能感到变化？','保留前后口径一致的样本。','怎么验证客户确实少等了？'],
      ['按改善图再走一次，客户能感受到什么变化？','保留 2027 年重点行动和验证指标。','如果系统效率提高，客户仍在等待，该回头查哪里？']
    ]
  },
  {
    name:'安全管理',title:'哪道管理关口最需要补强？',groups:[7],stages:['开场破题','短板扫描','根因分析','年度行动','成果共创'],report:'安全管理攻坚图',
    form:[['管理短板扫描','分析维度','短板描述','证据与影响','研讨优先级'],['一主两关键','管理短板','深层原因','攻坚举措','预期成果与标准'],business[2]],
    tags:['效果复核','责任交接','复发追踪','管理机制'],
    words:[/复核|效果|证明/,/责任|交接|确认/,/复发|追踪|关联/,/制度|管理|机制/],
    choices:['核实整改效果证据','明确交接确认记录','把复发问题关联到历史记录','补齐管理制度的执行证据'],
    evidence:['脱敏检查记录','整改复核材料','管理交接记录'],
    questions:[
      ['换一位同事复核，他能凭什么确认问题已经解决？','只讨论管理证据。现实险情立即按本单位现行制度报告、处置。','当前记录中有哪些事实可以独立核对？'],
      ['从发现问题到复核完成，哪一步的证据容易中断？','按影响和紧迫性整理一个主短板和两个关键短板。','哪些条件决定改善能否持续？'],
      ['为什么办结后仍无法核实整改效果？','把共同事实、不同解释和专业待核项分开记录。','哪一个岗位能独立复核？要看什么资料？'],
      ['2027 年先补上哪一环，怎么检验效果？','不能用减少报告数量证明安全改善。','哪些记录能完整反映核验过程？'],
      ['哪个证据可能推翻小组的判断？','投票只用于安排研讨重点，不作专业风险判定。','如发现例外，谁负责跟进？']
    ]
  }
]
export type Topic = typeof topics[number]
export type Person = {id:string,name:string,role:string,color:number}
export type Entry = RecordInfo & {clarification?:boolean,recordedBy?:string,recorderName?:string,phase?:Phase,commitment?:Commitment,sealed?:boolean,replyTo?:string,id:string,author:string,text:string,original?:string,tag:string,time:number,votes:string[],flag:boolean}
export type Digest = {basis?:string[][],diagram?:string[][],view:string,points:string[],questions:string[],actions:string[][],source:string,confirmed:boolean,stale?:boolean}
export type Round = {matrices?:Matrix[],circle?:Circle,plan?:Phase[],positions?:Record<string,number>,followUp?:[string,string],drafts?:Record<string,Draft>,members:Person[],entries:Entry[],speaker:string,draft:string,original?:string,tag?:string,remaining:number,end:number,q:number,summary?:Digest}
export type Team = {journal?:Event[],subject?:string,revision?:number,methods?:Record<string,string[]>,vision?:string,metrics?:string[][],supports?:string[],step:number,rounds:Round[],boards:string[][][],report?:Digest}
export type Session = {receipts?:Record<number,Receipt>,id:string,name:string,demo?:boolean,group:number,teams:Team[],lastGroups?:number[]}
export type Store = {selected:string,sessions:Session[],hostIds?:Record<string,string>,host:string}
export const uid = () => crypto.randomUUID?.()||Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('')
export const topicOf = (g:number) => topics.find(t=>t.groups.includes(g))!
export const questionList = (topic:Topic,index:number) => {
  const [q,h,extra]=topic.questions[index]
  return [[q,h],[extra,common[index][0]],[common[index][1],h]]
}
export function makeRound(i:number,members:Person[]=[]):Round {
  return {members:structuredClone(members),entries:[],speaker:members[0]?.id||'',draft:'',remaining:minutes[i]*60,end:0,q:0}
}
export function makeSession(name:string):Session {
  const teams:Team[]=groupNames.map(()=>({step:0, rounds:[makeRound(0)],boards:[[],[],[]]}))
  return {id:uid(),name,group:0,teams}
}
export function initial():Store{
  const s=makeSession('“十五五”战略研讨会')
  return {selected:s.id,sessions:[s],host:''}
}

// Only the old built-in meeting had demo=true. Match its seed rows precisely
// so that a facilitator's own meetings, new speakers and notes survive.
export function upgradeWorkspace(store:Store):Store{
  for(const session of store.sessions){
    if(!session.demo)continue
    delete session.demo
    const team=session.teams[0]
    // Recognise the retired sample by its original message and slot, never by name.
    const messages=[
      '建议优先稳住现有工商业大客户。定期走访重点企业，提前了解扩产和复产计划，把潜在的用气需求转化为实际增量。',
      '我更看好新建产业园区。我们可以提前参与招商和规划，在企业入驻前就把供气方案确定下来。',
      '只追求售气量可能会忽略经营质量。建议把毛利和用气稳定性一起纳入客户评价，优先投入效益更好的项目。'
    ]
    const first=team.rounds[0]
    const seeded=first.members.filter(m=>first.entries.some(e=>
      e.author===m.id&&!e.original&&messages[m.color]===e.text))
    const ids=new Set(seeded.map(m=>m.id))
    if(seeded.length===3){
      for(const m of first.members.slice(0,6))if(m.color<6)ids.add(m.id)
      store.host=''
    }
    team.rounds.forEach((round,i)=>{
      const legacy=new Map(round.members.filter(m=>ids.has(m.id)).map(m=>[m.id,m.color]))
      if(!legacy.size)return
      if(i===0){
        round.entries=round.entries.filter(e=>{
          const index=legacy.get(e.author)
          const sample=index!==undefined && !e.original && e.text===messages[index]
          return !sample
        })
        if(!round.end&&round.remaining===382)round.remaining=minutes[0]*60
      }
      // Keep non-sample contributions under neutral labels, including edited messages.
      const authors=new Set(round.entries.map(e=>e.author))
      round.members=round.members.filter(m=>!legacy.has(m.id)||authors.has(m.id))
      for(const m of round.members)if(legacy.has(m.id))m.name='发言人 '+(m.color+1)
      for(const e of round.entries)e.votes=e.votes.filter(v=>!legacy.has(v))
      if(legacy.has(round.speaker))round.speaker=round.members[0]?.id||''
      invalidate(team,round)
    })
  }
  return store
}
export function navigate(team:Team,index:number){
  const old=team.rounds[team.step]
  old.remaining=timeLeft(old)
  old.end=0
  while(team.rounds.length<=index) team.rounds.push(makeRound(team.rounds.length,team.rounds.at(-1)!.members))
  team.step=index
}
export function timeLeft(r:Round){return r.end ? Math.max(0, Math.ceil((r.end-Date.now())/1000)) : r.remaining}
export function invalidate(team:Team, round?:Round){
  if(round?.summary){round.summary.stale=true;round.summary.confirmed=false}
  if(team.report){team.report.stale=true;team.report.confirmed=false}
}
export function classify(topic:Topic,text:string){
  const score=topic.words.map(w=>(text.match(new RegExp(w,'g'))||[]).length)
  return Math.max(...score)>0 ? topic.tags[score.indexOf(Math.max(...score))]:'其他观点'
}
export function tally(entries:Entry[]){
  const result=new Map<string,number>()
  entries.forEach(e=>result.set(e.tag,(result.get(e.tag)||0)+1))
  return [...result].sort((a,b)=>b[1]-a[1])
}
export function localPolish(text:string){
  const s=text.trim().replace(/^(嗯+|呃+|那个|就是说)[，,、\s]*/,'').replace(/我(个人)?(感觉|觉得)(吧)?[，,\s]*/,'我的看法是，').replace(/我们(应该|可以)考虑/g,'建议考虑').replace(/,\s*/g,'，').replace(/ +/g,' ').replace(/([。？！])\1+/g,'$1')
  return /[。？！.!?]$/.test(s) ? s : s+'。'
}
// An extractive draft for offline meetings. Never elevate a flagged idea to a decision.
const openIssue=(e:Entry)=>e.flag||/待核|尚未|不确定|有待|存疑|反对|[?？]/.test(e.text)
function candidate(text:string){
  const clauses=text.split(/[。！？\n]/).map(x=>x.trim()).filter(Boolean)
  const action=clauses.find(x=>/^(我(们)?)?(建议|提议|希望|更看好|可以考虑)/.test(x))
  return action?.replace(/^(我(们)?)?(建议|提议|希望|可以考虑)[，,]?/,'').replace(/^我更看好/,'关注')
}
export function localSummary(entries:Entry[],boards:string[][][]=[],summaries:string[]=[],unresolved=entries):Digest {
  const sorted=[...entries].sort((a,b)=>b.votes.length-a.votes.length)
  const themes=tally(entries)
  const points=themes.map(([tag])=>tag+' · '+sorted.filter(e=>e.tag===tag).map(e=>(openIssue(e)?'〔待核〕':'')+e.text).join(' '))
  const questions=[...new Set(entries.filter(openIssue).map(e=>e.text))]
  const actions=boards[2]?.filter(row=>row.some(Boolean))||[]
  const candidates=unresolved.filter(e=>!openIssue(e))
  const parts=[...new Set(candidates.map(e=>candidate(e.text)).filter(Boolean))]
  let draft=''
  if(parts.length&&parts.length===candidates.length){
    draft='建议'+parts.slice(0,4).map((p,i)=>['','，同时','，并','，另外可'][i]+p).join('')+'。'
  }else if(candidates.length){
    const extracts=[...new Set(candidates.map(e=>e.text.split(/[。！？\n]/)[0]))]
    draft=extracts.length===1?localPolish(extracts[0]):'讨论中提出的方向包括'+extracts.slice(0,4).map(x=>'“'+x+'”').join('、')+'。'
  }
  const fromBoards=boards.flat().filter(r=>r.some(Boolean)).slice(0,3).map(r=>r.filter(Boolean).join('，')).join('。')
  const view=[...summaries,draft].filter(Boolean).join('\n')||fromBoards||'现有发言仍需核实，请先澄清下列问题再确认小组观点。'
  return {view,points,questions,actions,source:'本地整理',confirmed:false}
}
