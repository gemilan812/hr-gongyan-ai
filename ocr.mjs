import {spawn,execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {existsSync,mkdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {Problem} from './lan.mjs'

const project=fileURLToPath(new URL('.',import.meta.url))
const binary=project+'bin/recognize-'+process.arch
let building, running=0
async function prepare(){
  if(process.platform==='win32')return
  if(process.platform!=='darwin')throw new Problem(503,'图片识别需要在 Mac 或 Windows 主机上启动共研')
  if(existsSync(binary))return
  try{
    mkdirSync(project+'bin',{recursive:true})
    building??=promisify(execFile)('/usr/bin/clang',['-fobjc-arc','-O2','-mmacosx-version-min=13.0',project+'native/recognize.m',
      '-framework','Foundation','-framework','Vision','-framework','ImageIO','-framework','CoreGraphics','-o',binary],{timeout:25000})
    await building
  }catch{throw new Problem(503,'请在主机安装 Xcode 命令行工具后重试图片识别')}
  finally{building=undefined}
}
export async function recognize(image){
  if(typeof image!=='string'||!image.length||image.length>5600000||!/^[0-9a-zA-Z+/]+=*$/.test(image))
    throw new Problem(400,'请上传清晰的图片')
  const bytes=Buffer.from(image,'base64')
  if(!(bytes[0]===255&&bytes[1]===216&&bytes[2]===255)&&bytes.toString('hex',0,8)!=='89504e470d0a1a0a')
    throw new Problem(400,'仅接受 JPEG 或 PNG 图片')
  if(running>=2)throw new Problem(429,'正在识别其他图片，请稍后重试')
  running++
  try{
    await prepare()
    const result=await new Promise((resolve,reject)=>{
      const win=process.platform==='win32'
      const executable=win?process.env.SystemRoot+'/System32/WindowsPowerShell/v1.0/powershell.exe':binary
      const p=spawn(executable,win?['-NoLogo','-NoProfile','-NonInteractive','-File',project+'native/recognize.ps1']:[],{windowsHide:true,timeout:45000,killSignal:'SIGKILL',stdio:['pipe','pipe','ignore'],env:win?{SystemRoot:process.env.SystemRoot,PATH:process.env.PATH,TEMP:process.env.TEMP,TMP:process.env.TMP,LOCALAPPDATA:process.env.LOCALAPPDATA,USERPROFILE:process.env.USERPROFILE}: {LANG:'en_US.UTF-8',HOME:process.env.HOME}})
      let output=''
      p.stdout.setEncoding('utf8')
      p.stdout.on('data',c=>{output+=c})
      p.once('error',()=>reject(new Problem(503,'请检查主机图片识别组件的运行权限')))
      p.stdin.on('error',()=>{})
      p.once('close',code=>{
        if(code===0){try{return resolve(JSON.parse(output).text)}catch{}}
        reject(new Problem(422,code===2?'图片文件无效，请换一张重试':'主机未能识别图片，请检查图片清晰度后重试'))
      })
      p.stdin.end(bytes)
    })
    if(!result?.trim())throw new Problem(422,'未找到清晰文字，请靠近拍摄并保持画面平正')
    return {text:result}
  }finally{running--}
}
