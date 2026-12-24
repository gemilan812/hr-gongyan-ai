import type {Team} from './model.ts'
export const methods={
  orid:{name:'焦点讨论 ORID',hint:'先说看到了什么，再谈感受和含义，最后明确共同选择。',fields:['客观事实 · 看到了什么','真实感受 · 哪一点最意外','意义解释 · 原因与不同观点','小组决定 · 做什么，为什么']},
  why:{name:'五问法 5 Why',hint:'围绕同一问题逐层追问。证据不足时可以提前停止，原因先列为假设。',fields:['待解决的具体问题','一问 · 直接原因','二问 · 流程在哪里中断','三问 · 为什么没有及时发现','四问 · 哪种机制让问题反复出现','五问 · 最值得验证的深层原因','验证证据与反例','小组选择的对策']},
  smart:{name:'行动承诺 SMART',hint:'围绕一个经过小组确认的方向，把想法转成能验收的工作。',fields:['具体行动与主责','验收指标、基线与目标','资源和可行性','对应目标与客户价值','完成时限与复盘安排']},
  aar:{name:'行动后复盘 AAR',hint:'用实际结果对照原计划，保留仍需验证的经验。',fields:['原先期望发生什么','实际发生了什么','差异在哪里，为什么','下次保留或调整什么']},
  decision:{name:'小组结论单',hint:'由记录员读出拟议结论。每人补充一项修订，核实异议后再确认。',fields:['一句话结论','依据与原话索引','备选方案和取舍理由','分歧、假设与待核事实','下一步行动、主责、节点与标准','复盘时间和验证方式']}
}
export type Method=keyof typeof methods
export function extract(team:Team,k:Method){
  const entries=team.rounds.flatMap(r=>r.entries).filter(e=>!e.sealed)
  const commitments=entries.filter(e=>e.commitment)
  const notes=(p:string)=>entries.filter(e=>e.phase===p).map(e=>e.text).join('\n')
  const pending=entries.filter(e=>e.flag).map(e=>e.text).join('\n')
  const last=team.rounds.filter(r=>r.summary?.confirmed).at(-1)?.summary?.view||''
  const action=commitments.map(e=>e.text).join('\n'),proof=commitments.map(e=>e.commitment!.proof).join('\n')
  const dates=commitments.map(e=>e.commitment!.due).join('\n')
  const base={orid:[notes('write'),' ',notes('ask'),last],why:[notes('ask'),'','','','','',pending,''],
    smart:[action,proof,'','',dates],aar:[action,commitments.flatMap(e=>e.commitment?.review?[e.commitment.review]:[]).join('\n'),'',notes('review')],
    decision:[last,notes('share'),'',pending,action,dates]}
  return base[k].map((s,i)=>team.methods?.[k]?.[i]||s.trim().slice(0,4900))
}
