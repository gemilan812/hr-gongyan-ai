// Optional end-to-end check. Use an isolated, temporary server and two fresh
// browser profiles; no saved meetings or API keys are used.
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {makeServer} from '../server.mjs'
import {interfaces} from '../lan.mjs'
import {createRequire} from 'node:module'
const {chromium}=createRequire(import.meta.url)('playwright')
const ip=interfaces()[0]?.ip
assert.ok(ip,'Connect to a private LAN for the HTTP test')
const app=makeServer()
app.listen(0,'127.0.0.1')
await once(app,'listening')
const port=app.address().port
const hostURL='http://127.0.0.1:'+port
let browser
try{
  browser=await chromium.launch({headless:true,channel:'chrome'})
  const host=await browser.newPage({viewport:{width:1440,height:920}})
  const user=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
  const errors=[]
  for(const p of [host,user]){
    p.setDefaultTimeout(8000)
    p.on('pageerror',e=>errors.push(e.message))
  }
  const snapshot=async(page,name)=>{
    if(process.env.GONGYAN_PREVIEW)await page.screenshot({path:process.env.GONGYAN_PREVIEW+'/'+name+'.png'})
  }
  await host.goto(hostURL)
  await host.getByPlaceholder('请输入本机操作人姓名').fill('现场主持')
  await host.getByText('登记并进入').click()
  await snapshot(host,'chat')
  await host.locator('.room').nth(3).click()
  await host.getByTitle('内网协作').click()
  await host.getByText('开启共享').click()
  const code=await host.locator('.lan-code').innerText()
  const url=await host.locator('.lan-address').innerText()
  await snapshot(host,'invite')
  await host.getByText('返回研讨').click()
  await user.goto(url+'#join='+code)
  await snapshot(user,'guest-entry')
  await user.getByPlaceholder('请使用本组登记的姓名').fill('临时成员')
  await snapshot(user,'join')
  await user.locator('form button.primary').click()
  await user.locator('.participant').waitFor()
  assert.equal(await user.locator('h1').innerText(),'优质服务 · 第七组')
  await user.locator('textarea').fill('请在改约后主动通知客户')
  await user.locator('.send').click()
  await host.locator('.bubble').filter({hasText:'主动通知'}).waitFor()
  await host.locator('.composer textarea').fill('如何确认客户收到了通知？')
  await host.locator('.send').click()
  await user.locator('.bubble').filter({hasText:'如何确认'}).waitFor()
  assert.equal(await user.locator('.mine').count(),1)
  assert.equal(await user.locator('.message:not(.mine)').count(),1)
  await user.locator('.react').first().click()
  await host.locator('.react').filter({hasText:'1'}).waitFor()
  await snapshot(user,'mobile')
  await host.locator('.next').click()
  await user.getByText(/客户旅程/).waitFor()
  assert.equal(await user.locator('.bubble').count(),0)
  await user.reload()
  await user.getByText(/客户旅程/).waitFor()
  await user.getByText('引导表达').click()
  await user.locator('.choice').first().click()
  await user.getByText('生成个人观点').click()
  await user.getByText('采用并返回输入框').click()
  await user.locator('.send').click()
  await host.locator('.bubble').waitFor()
  await host.locator('.summary-btn').click()
  await host.getByText('确认本轮小结').click()
  await user.locator('.summary-message').waitFor()
  await host.reload()
  await host.locator('.summary-message').waitFor()
  await host.getByTitle('内网协作').click()
  await host.getByText('结束共享').click()
  await host.getByText('开启共享').waitFor()
  assert.deepEqual(errors,[])
  console.log('OK: invitations, profile isolation, phone join, two-way chat, voting, round change, reload, writing, summary, stop')
}finally{await browser?.close();app.closeAllConnections();app.close()}
