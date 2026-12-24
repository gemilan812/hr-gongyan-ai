import type {Team} from './model.ts'
export type Receipt={when:number,by:string,revision:number,snapshot:Team}
export function capture(team:Team,by:string,when=Date.now()):Receipt{
  const snapshot=structuredClone(team)
  for(const r of snapshot.rounds){
    delete r.drafts;delete r.original;delete r.tag;r.draft='';r.speaker=''
    for(const e of r.entries)delete (e as typeof e&{nonce?:string}).nonce
  }
  return {by,when,revision:team.revision||0,snapshot}
}
export const submissionState=(t:Team,r?:Receipt)=>!r?'未提交':(t.revision||0)!==r.revision?'提交后有修改':'已提交'
