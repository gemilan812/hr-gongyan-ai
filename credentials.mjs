import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {existsSync,mkdirSync,writeFileSync,readFileSync,renameSync,unlinkSync} from 'node:fs'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'
import {homedir} from 'node:os'

const root=fileURLToPath(new URL('.',import.meta.url))
const invoke=(file,args,input='')=>{
  const child=spawnSync(file,args,{input,encoding:'utf8',windowsHide:true,timeout:30000,maxBuffer:65536})
  if(child.status!==0)throw Error('凭据存储不可用')
  return child.stdout.trim()
}
// File backend is also used for temporary, isolated tests. Never inside the workspace in production.
export function privateFile(dir,encode=s=>s,decode=s=>s){
  const file=join(dir,'deepseek.key')
  return {
    read:()=>existsSync(file)?decode(readFileSync(file,'utf8')):'',
    write(key){
      if(!key){if(existsSync(file))unlinkSync(file);return}
      mkdirSync(dir,{recursive:true,mode:0o700})
      const tmp=file+'.'+randomUUID()
      try{writeFileSync(tmp,encode(key),{mode:0o600,flag:'wx'});renameSync(tmp,file)}
      finally{if(existsSync(tmp))unlinkSync(tmp)}
    }
  }
}
export function credentials(port){
  if(process.platform==='darwin'){
    const binary=join(root,'bin/credentials-'+process.arch)
    function run(op,key){
      if(!existsSync(binary)){
        mkdirSync(join(root,'bin'),{recursive:true})
        invoke('/usr/bin/clang',['-fobjc-arc','-O2',join(root,'native/credentials.m'),'-framework','Foundation','-framework','Security','-o',binary])
      }
      return invoke(binary,[String(port),op],key)
    }
    return {read:()=>run('read'),write:key=>run(key?'save':'delete',key)}
  }
  if(process.platform==='win32'){
    const transform=(op,value)=>invoke(join(process.env.SystemRoot,'System32/WindowsPowerShell/v1.0/powershell.exe'),
      ['-NoProfile','-NonInteractive','-Command',"$ErrorActionPreference='Stop'; Add-Type -AssemblyName System.Security; $s=[Console]::In.ReadToEnd(); $e=[Text.Encoding]::UTF8; $p=[Security.Cryptography.ProtectedData]; $u=[Security.Cryptography.DataProtectionScope]::CurrentUser; "+(op==='save'?
        '[Convert]::ToBase64String($p::Protect($e.GetBytes($s),$null,$u))':'$e.GetString($p::Unprotect([Convert]::FromBase64String($s),$null,$u))')],value)
    return privateFile(join(process.env.LOCALAPPDATA,'GongyanAI','Credentials',String(port)),s=>transform('save',s),s=>transform('read',s))
  }
  return privateFile(join(homedir(),'.config','gongyan-ai',String(port)))
}
