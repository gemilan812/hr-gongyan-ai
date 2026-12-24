import {spawn} from 'node:child_process'
import {existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
if(existsSync('.env'))process.loadEnvFile('.env')
const port=Number(process.env.LAN_PORT||4319)
const url='http://127.0.0.1:'+port+'/'
const view=()=>spawn(process.platform==='win32'?'rundll32.exe':'/usr/bin/open',process.platform==='win32'?['url.dll,FileProtocolHandler',url]:[url],{stdio:'ignore'})
async function ready(){
  try{return (await (await fetch(url+'api/project',{signal:AbortSignal.timeout(700)})).json()).version==='1.1.0'}catch{return false}
}
if(await ready())view()
else{
  const child=spawn(process.execPath,['server.mjs','--lan'],{stdio:'inherit'})
  let exited=false
  child.on('exit',code=>{process.exitCode=code||0;exited=true})
  for(let i=0;i<45&&!exited;i++){
    await new Promise(r=>setTimeout(r,200))
    if(await ready()){view();break}
  }
}
