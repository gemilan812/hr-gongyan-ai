import {credentials} from './credentials.mjs'
import {profile} from "./webclip.mjs"
import {methods} from './src/methods.ts'
import {createProject} from './project.mjs'
import {recognize} from './ocr.mjs'
import {createMeeting,interfaces,privateIP,Problem} from './lan.mjs'
import {once} from 'node:events'
import {spawn} from 'node:child_process'
import {createServer} from 'node:http'
import {existsSync, readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'

const root = new URL('./web/', import.meta.url)
const files = new Map([['/', 'text/html; charset=utf-8'], ['/app.js','text/javascript'], ['/app.css','text/css'], ['/logo.svg','image/svg+xml']])
import {tasks,systemPrompt} from './prompts.mjs'
const nonempty = x => typeof x==='string' && !!x.trim()
const texts = a => Array.isArray(a)&&a.every(nonempty)
const rows = a => Array.isArray(a)&&a.every(x=>texts(x)&&x.length===4)
export function validate(task,d){
  if(!d || typeof d!=='object') return false
  if(['polish','compose'].includes(task)) return nonempty(d.text)
  if(task==='guide') return Array.isArray(d.items)&&d.items.length===3&&d.items.every(x=>x&&nonempty(x.question)&&texts(x.options)&&x.options.length>=2)
  if(task==='method')return texts(d.values)
  if(task==='followup')return nonempty(d.question)&&nonempty(d.hint)
  if(task==='board') return Array.isArray(d.boards)&&d.boards.length===3&&d.boards.every(rows)&&
    (d.vision===undefined||typeof d.vision==='string')&&
    (d.metrics===undefined||Array.isArray(d.metrics)&&d.metrics.every(r=>texts(r)&&r.length===6))&&
    (d.supports===undefined||Array.isArray(d.supports)&&[0,5].includes(d.supports.length)&&d.supports.every(s=>typeof s==='string'))
  if(d.basis!==undefined&&(!rows(d.basis)||d.basis.length>5))return false
  if(d.diagram!==undefined&&(!rows(d.diagram)||d.diagram.length>5))return false
  return nonempty(d.view)&&texts(d.points)&&texts(d.questions)&&rows(d.actions)
}
async function runModel(key,task,data,request) {
  if(!Object.hasOwn(tasks,task)||!data)throw new Problem(400,'操作无效')
  if(!key)throw new Problem(409,'请在模型设置中连接 DeepSeek')
  const system=systemPrompt(task,data)
  const deep=['summary','board','report','method'].includes(task)
  const result=await request('https://api.deepseek.com/chat/completions',{
    method:'POST',redirect:'error',signal:AbortSignal.timeout(deep?150000:60000),
    headers:{'Content-Type':'application/json',Authorization:'Bearer '+key},
    body:JSON.stringify({model:'deepseek-flash',thinking:{type:deep?'enabled':'disabled'},...(deep?{reasoning_effort:'high'}:{}),response_format:{type:'json_object'},
      messages:[{role:'system',content:system},{role:'user',content:JSON.stringify(data)}],max_tokens:deep?16000:2400,stream:false})
  })
  if(!result.ok)throw new Problem(502,({401:'密钥无效，请检查模型设置',402:'DeepSeek 余额不足',429:'请求频繁，请稍后重试'})[result.status]||'DeepSeek 服务暂时不可用')
  const response=await result.json()
  let parsed
  try{parsed=JSON.parse(response.choices[0].message.content)}catch{}
  if(!validate(task,parsed)||(task==='method'&&parsed.values.length!==methods[data.method]?.fields.length))throw new Problem(502,'模型结果不完整，请重试或切换为本地整理')
  if(['summary','report'].includes(task)){
    const refs=new Set((data.rounds||[]).flatMap(r=>[...r.opinions,...(r.matrices||[])].map(e=>e.ref)))
    const clean=s=>s.replace(/\[[RM]\d+-[^\]]+\]/gi,v=>refs.has(v.slice(1,-1))?v:'〔索引待核〕').trim()
    for(const k of ['points','questions'])parsed[k]=parsed[k].map(clean).filter(Boolean)
    for(const k of ['actions','diagram','basis'])if(parsed[k])parsed[k]=parsed[k].map(row=>row.map(clean))
    parsed.basis=(parsed.basis||[]).map(row=>{
      if(![...refs].some(ref=>row[1].includes('['+ref+']')))row[1]='来源待核 · '+row[1]
      return row
    })
    if(!parsed.basis.length)parsed.basis=[['综合判断','缺少可核对索引，需人工补充','待核','核对发言和矩阵后确认']]
    parsed.view=clean(parsed.view)
    if(!parsed.view)throw new Problem(502,'缺少核心判断，请核实材料')
  }
  return parsed
}
const participantFiles=new Map([['/','text/html; charset=utf-8'],['/guest.js','text/javascript'],['/guest.css','text/css'],['/logo.svg','image/svg+xml']])
export function makeServer(defaultKey='',request=fetch,options={}){
  const vault=options.credentials
  const envKey=defaultKey.trim()
  let key=envKey,source=envKey?'environment':'none',unavailable=false
  try{
    const saved=vault?.read()
    if(saved){
      if(!/^[!-~]{10,256}$/.test(saved))throw Error()
      key=saved;source='saved'
    }
  }catch{unavailable=true}
  const keyInfo=()=>({connected:!!key,source,unavailable,environment:!!envKey})
  const project=createProject(options.directory)
  const meeting=createMeeting({directory:options.directory,onPublish:project.shared})
  function liveData(){
    const info=meeting.info()
    return info?{id:info.id,version:info.version,session:meeting.sync({id:info.id}).session}:null
  }
  const addresses=options.interfaces||interfaces
  let listener=null,ip='',binding=false
  function status(){
    const available=addresses()
    return {addresses:available,address:ip,url:listener?'http://'+ip+':'+listener.address().port+'/':'',
      available:!ip||available.some(x=>x.ip===ip),live:meeting.info(),last:meeting.readLast()?.name||'',configured:!!key}
  }
  function disconnect(){
    if(listener){
      listener.close()
      listener.closeAllConnections()
      listener=null;ip=''
    }
  }
  async function bind(address){
    if(binding)throw new Problem(409,'正在开启内网，请稍候')
    if(!addresses().some(x=>x.ip===address))throw new Problem(400,'该 IP 已不可用，请重新连接内网并刷新')
    if(listener&&ip===address)return
    binding=true
    const guest=createServer(handler(true))
    try{
      guest.listen(host.address().port,address)
      await once(guest,'listening')
      disconnect()
      listener=guest;ip=address
      console.log('内网成员入口  http://'+ip+':'+guest.address().port+'/')
    }catch(e){
      guest.close()
      throw new Problem(503,e.code==='EADDRINUSE'?'内网端口已占用，请更换端口启动':'无法绑定内网 IP，请检查网络连接和本机权限')
    }finally{binding=false}
  }
  function handler(guest){
    return async (req,res)=>{
      const json=(status,value)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(value))}
      res.setHeader('Cache-Control','no-store')
      res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'self'")
      res.setHeader('Referrer-Policy','no-referrer')
      res.setHeader('X-Content-Type-Options','nosniff')
      try{
        const hostname=req.headers.host,port=req.socket.localPort
        const allowed=guest?[ip+':'+port]:['localhost:'+port,'127.0.0.1:'+port]
        if(!allowed.includes(hostname))throw new Problem(403,'请用主持人提供的地址访问')
        if(guest&&!privateIP(req.socket.remoteAddress))throw new Problem(403,'仅供内网访问')
        if(guest&&req.method==='GET'&&req.url==='/gongyan.mobileconfig'){
          res.writeHead(200,{'Content-Type':'application/x-apple-aspen-config','Content-Disposition':'attachment; filename="Gongyan.mobileconfig"'})
          res.end(profile('http://'+ip+':'+port+'/'));return
        }
        const assets=guest?participantFiles:files
        if(req.method==='GET'&&assets.has(req.url)){
          const file=req.url==='/'?(guest?'guest.html':'index.html'):req.url.slice(1)
          const body=readFileSync(new URL(file,root))
          res.writeHead(200,{'Content-Type':assets.get(req.url)});res.end(body);return
        }
        if(req.method==='GET'&&req.url==='/api/project')return json(200,{id:project.id(),version:'1.1.0'})
        if(!guest&&req.method==='GET'){
          if(req.url==='/api/key/status')return json(200,keyInfo())
          if(req.url==='/api/status')return json(200,{connected:!!key})
          if(req.url==='/api/lan/status')return json(200,status())
        }
        const routes=guest?['join','state','action','writing','leave']:['project/load','project/save','project/reset','key','assist','lan/open','lan/sync','lan/settings','lan/stop','lan/release','lan/restore']
        routes.push('recognize')
        if(req.method!=='POST'||!routes.some(x=>req.url==='/api/'+x))throw new Problem(404,'页面不存在')
        if(req.headers.origin!=='http://'+hostname||req.headers['content-type']!=='application/json')throw new Problem(403,'请求来源不匹配')
        let body=''
        req.setEncoding('utf8')
        const max=req.url==='/api/project/save'?24000000:req.url==='/api/recognize'?5650000:guest?(req.url==='/api/action'?1500000:16000):req.url.startsWith('/api/lan/')?12500000:180000
        for await(const part of req){body+=part;if(body.length>max)throw new Problem(413,'内容太长，请先分轮整理')}
        let input
        try{input=JSON.parse(body)}catch{throw new Problem(400,'格式错误')}
        if(!input||typeof input!=='object')throw new Problem(400,'格式错误')
        switch(req.url){
          case '/api/project/load':return json(200,{...project.read(),live:liveData()})
          case '/api/project/save':return json(200,project.save(input,liveData()?.session))
          case '/api/project/reset':{
            const result=project.reset(input)
            meeting.clear()
            return json(200,result)
          }
          case '/api/recognize':
            if(guest)meeting.allowRecognition(input)
            return json(200,await recognize(input.image))
          case '/api/join':return json(200,meeting.joinGroup(input,req.socket.remoteAddress))
          case '/api/leave':meeting.leave(input.token);return json(200,{ok:true})
          case '/api/state':return json(200,meeting.state(input.token,input.version))
          case '/api/action':return json(200,meeting.action(input))
          case '/api/writing':return json(200,await runModel(key,input.task,meeting.assist(input),request))
          case '/api/key':
            if(typeof input.key!=='string'||(input.key&&!/^[!-~]{10,256}$/.test(input.key)))throw new Problem(400,'请输入有效的 API 密钥')
            try{vault?.write(input.key)}
            catch{throw new Problem(507,'系统凭据存储不可用，请检查本机钥匙串或账户权限后重试。')}
            unavailable=false
            key=input.key||envKey
            source=input.key?'saved':envKey?'environment':'none'
            if(!input.key&&meeting.info())meeting.settings(meeting.info().id,false)
            return json(200,keyInfo())
          case '/api/assist':throw new Problem(403,'请通过内网编号或二维码入会使用 AI')
          case '/api/lan/open':
            if(input.project&&input.project!==project.id())throw new Problem(409,'项目已格式化，请刷新主持人页面')
            if(meeting.info())throw new Problem(409,'已有会议共享中')
            await bind(input.ip)
            meeting.open(input.session,!!key&&input.ai)
            return json(200,status())
          case '/api/lan/sync':return json(200,meeting.sync(input))
          case '/api/lan/release':
            meeting.release(input.id,input.group,input.member)
            return json(200,status())
          case '/api/lan/settings':
            meeting.sync({id:input.id})
            if(input.ip)await bind(input.ip)
            if(typeof input.ai==='boolean')meeting.settings(input.id,!!key&&input.ai)
            return json(200,status())
          case '/api/lan/restore':return json(200,{session:meeting.readLast()})
          case '/api/lan/stop':{
            const session=meeting.info()?meeting.finish(input.id):null
            disconnect()
            return json(200,{session,...status()})
          }
        }
      }catch(e){json(e.status||502,{error:e instanceof Problem?e.message:'服务连接失败或超时，请重试'})}
    }
  }
  const host=createServer(handler(false))
  host.enableLAN=bind
  host.on('close',disconnect)
  return host
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  process.chdir(fileURLToPath(new URL('.',import.meta.url)))
  if(existsSync('.env'))process.loadEnvFile('.env')
  if(!existsSync('web/guest.html'))await import('./build.mjs')
  const port=Number(process.argv.includes('--lan')?(process.env.LAN_PORT||4319):(process.env.PORT||4319))
  if(!Number.isInteger(port)||port<1024||port>65535)throw Error('PORT 应为 1024 至 65535 的整数')
  const directory=resolve(process.env.GONGYAN_DATA_DIR||'./data','port-'+port)
  const server=makeServer(process.env.DEEPSEEK_API_KEY,fetch,{directory,credentials:credentials(port)})
  const url='http://127.0.0.1:'+port+'/'
  try{
    server.listen(port,'127.0.0.1')
    await once(server,'listening')
    console.log('主持人入口  '+url)
    if(process.argv.includes('--lan')){
      const list=interfaces()
      const addr=process.env.LAN_IP||(list.length===1?list[0].ip:'')
      if(addr){
        try{await server.enableLAN(addr)}catch(e){console.error(e.message)}
      }else console.log('请连接内网，在主持人页面选择「内网协作」和本机 IP。')
    }
    if(process.argv.includes('--open')&&process.platform==='darwin'){
      spawn('/usr/bin/open',[url],{stdio:'ignore'})
    }
  }catch(e){
    console.error(e.code==='EADDRINUSE'?'端口 '+port+' 已被占用，请使用已启动的窗口或更换 PORT。':e.message)
    process.exitCode=1
  }
}
