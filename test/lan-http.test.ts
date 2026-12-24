import {test} from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {interfaces} from '../lan.mjs'
import {makeServer} from '../server.mjs'
import {makeSession} from '../src/model.ts'

test('two participant clients plus a host over real HTTP on this Mac', {skip:process.env.GONGYAN_LAN_TEST!=='1'},async()=>{
  const address=interfaces()[0]?.ip
  assert.ok(address,'需要已连接的内网接口')
  const app=makeServer()
  app.listen(0,'127.0.0.1')
  await once(app,'listening')
  const port=app.address().port
  const host='http://127.0.0.1:'+port
  const guest='http://'+address+':'+port
  async function post(url:string,name:string,data:object){
    const result=await fetch(url+'/api/'+name,{method:'POST',body:JSON.stringify(data),headers:{'Content-Type':'application/json',Origin:url}})
    const json=await result.json()
    assert.equal(result.ok,true,json.error)
    return json
  }
  try{
    await app.enableLAN(address)
    const landing=await fetch(guest)
    assert.match(await landing.text(),/guest.js/)
    assert.equal((await fetch(guest+'/guest.js')).status,200)
    assert.equal((await fetch(host+'/api/lan/status')).status,200)
    const opened=await post(host,'lan/open',{ip:address,session:makeSession('本机临时测试')})
    assert.equal(opened.url,guest+'/')
    const code=opened.live.codes[6]
    const [a,b]=await Promise.all(['临时甲','临时乙'].map(name=>post(guest,'join',{name,code})))
    await Promise.all([a,b].map((user,i)=>post(guest,'action',{kind:'send',step:0,text:'讨论'+i,nonce:'a'+i,token:user.token})))
    const data=await post(host,'lan/sync',{id:opened.live.id})
    assert.equal(data.session.teams[6].rounds[0].entries.length,2)
    const next=await post(guest,'state',{token:a.token})
    assert.equal(next.entries.length,2)
    await post(host,'lan/stop',{id:opened.live.id})
    assert.equal((await (await fetch(host+'/api/lan/status')).json()).url,'')
  }finally{app.closeAllConnections();app.close()}
})
test('eight concurrent LAN clients, QR and typed invitation share one join path, AI requires a valid active ticket', {skip:process.env.GONGYAN_LAN_TEST!=='1'},async()=>{
  const address=interfaces()[0].ip
  let calls=0
  const app=makeServer('placeholder',async(url,opts)=>{
    ++calls
    const data=JSON.parse(opts.body)
    assert.equal(data.model,'deepseek-flash')
    assert.match(data.messages[0].content,/中文催化师/)
    assert.doesNotMatch(data.messages[1].content,/代号/)
    return Response.json({choices:[{message:{content:'{"text":"确认"}'}}]})
  })
  app.listen(0,'127.0.0.1')
  await once(app,'listening')
  const port=app.address().port,host='http://127.0.0.1:'+port,guest='http://'+address+':'+port
  const post=async(base,path,body,status=200)=>{
    const r=await fetch(base+'/api/'+path,{method:'POST',body:JSON.stringify(body),headers:{Origin:base,'Content-Type':'application/json'}})
    const data=await r.json()
    assert.equal(r.status,status,data.error);return data
  }
  try{
    const {live}=await post(host,'lan/open',{session:makeSession('八组测试'),ip:address,ai:true})
    await post(host,'assist',{task:'polish',data:{text:'测试'}},403)
    await post(guest,'writing',{task:'polish',text:'测试'},401)
    assert.equal(calls,0)
    const clients=await Promise.all(live.codes.map((code,i)=>post(guest,'join',{name:'代号'+i,code})))
    await Promise.all(clients.map(async({token},i)=>{
      await post(guest,'writing',{task:'polish',step:0,token,text:'测试'})
      await post(guest,'action',{kind:'send',step:0,token,text:'小组'+i,nonce:'1'})
      await post(guest,'action',{kind:'submit',step:0,token})
    }))
    assert.equal(calls,8)
    const {session}=await post(host,'lan/sync',{id:live.id})
    assert.equal(Object.keys(session.receipts).length,8)
    for(let i=0;i<8;i++)assert.equal(session.receipts[i].snapshot.rounds[0].entries[0].text,'小组'+i)
    await post(host,'lan/settings',{id:live.id,ai:false})
    await post(guest,'writing',{token:clients[0].token,task:'polish',text:'测试'},403)
    assert.equal(calls,8)
  }finally{app.closeAllConnections();app.close()}
})
