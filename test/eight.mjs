import {once} from 'node:events'
import assert from 'node:assert/strict'
import {makeServer} from '../server.mjs'
import {createRequire} from 'node:module'
const {chromium}=createRequire(import.meta.url)('playwright')
const app=makeServer()
app.listen(0,'127.0.0.1')
await once(app,'listening')
const hostURL='http://127.0.0.1:'+app.address().port+'/'
const browser=await chromium.launch({headless:true,channel:'chrome'})
const labels=['存量客户如何稳住用气？','投产节点如何核实？','园区样板如何复制？','收益怎样复盘？','如何识别客户真实需求？','如何跟踪交付质量？','客户改约怎样减少空等？','怎样验证整改成果？']
const roles=['行动学习讨论组员','记录员','催化师']
const host=await browser.newPage({viewport:{width:1370,height:880}})
host.setDefaultTimeout(10000)
const click=(p,s)=>p.getByText(s,{exact:true}).last().click()
try{
  await host.goto(hostURL)
  await host.getByPlaceholder('请输入本机操作人姓名').fill('现场主持')
  await host.getByText('登记并进入').click()
  await host.getByTitle('内网协作').click();await click(host,'开启共享')
  const url=await host.locator('.lan-address').innerText()
  const codes=[]
  for(let i=0;i<8;i++){
    await host.getByLabel('邀请小组').selectOption(String(i))
    codes.push(await host.locator('.lan-code').innerText())
  }
  assert.equal(new Set(codes).size,8)
  await click(host,'返回研讨')
  await click(host,'八组汇总')
  const pages=await Promise.all(codes.map(async(code,i)=>{
    const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true})
    p.setDefaultTimeout(12000)
    await p.goto(i%2?url:url+'#join='+code)
    if(i%2)await p.locator('form input').first().fill(code)
    await p.locator('form select').selectOption(roles[i%3])
    await p.locator('form input').last().fill('演练代号'+(i+1))
    await p.locator('form button.primary').click()
    await p.locator('.desk-link button').click()
    await click(p,'设置本组议题')
    await p.locator('dialog input').first().fill(labels[i])
    await click(p,'保存本组议题')
    await p.locator('dialog [aria-label=关闭]').click()
    await p.locator('.composer textarea').fill(labels[i])
    await p.locator('.send').click()
    await p.locator('.bubble').filter({hasText:labels[i]}).waitFor()
    await p.locator('.desk-link button').click()
    await click(p,'提交本组成果');await click(p,'确认提交')
    await p.locator('.desk-link').filter({hasText:'已提交'}).waitFor()
    assert.equal(await p.locator('.bubble').count(),1)
    return p
  }))
  await host.locator('.mast-meta').filter({hasText:'已提交 8 / 8'}).waitFor()
  for(const label of labels)await host.locator('.overview-grid').getByText(label,{exact:false}).waitFor()
  if(process.env.GONGYAN_PREVIEW)await host.screenshot({path:process.env.GONGYAN_PREVIEW+'/eight.png'})
  await pages[3].locator('dialog [aria-label=关闭]').click()
  await pages[3].locator('.composer textarea').fill('补充一条待核材料')
  await pages[3].locator('.send').click()
  await host.locator('.overview-grid').getByText('提交后有修改',{exact:true}).waitFor()
  assert.equal(await host.locator('.overview-grid .pending').count(),1)
  console.log('PASS: 8 simultaneous mobile browser profiles, 3 roles, QR and typed numbers, independent subjects and collection, revised status')
}finally{await browser.close();app.closeAllConnections();app.close()}
