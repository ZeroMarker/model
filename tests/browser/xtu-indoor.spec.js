import {test,expect} from '@playwright/test'
import {existsSync} from 'node:fs'
for(const id of ['lib','teach1','office']){
 test('Interior '+id,async({page})=>{
  const mobile=id==='teach1'
  test.setTimeout(150000)
  const file=new URL('../../output/xtu-indoor/index.html',import.meta.url)
  test.skip(!existsSync(mobile?file:'dist/xtu-indoor/index.html'),'Build interiors first')
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,400))})
  await page.setViewportSize(mobile?{width:390,height:844}:{width:1320,height:820})
  if(mobile)await page.context().setOffline(true)
  await page.goto((mobile?file.href:process.env.INDOOR_URL||'xtu-indoor/')+'#inside-'+id)
  const hud=page.locator('#walkHUD'),guide=page.locator('#guide')
  async function visit(key,level){
    if(key!=='hall'){
     await page.locator('#destination').selectOption(id+'-'+key)
     await page.locator('#follow').click()
    }
    await expect(guide).toContainText('已到达',{timeout:40000})
    await expect(hud).toHaveAttribute('data-level',String(level))
    if(process.env.INDOOR_URL)await page.screenshot({path:'output/xtu-indoor/'+id+'-'+key+'.png'})
    expect(errors).toEqual([])
  }
  await visit('hall',1)
  if(id==='lib'){
    await page.keyboard.down('w')
    await expect(page.locator('#roomName')).toContainText('楼梯',{timeout:16000})
    await page.keyboard.up('w')
  }
  await visit('0',1)
  await visit('upper',2)
  await visit('3',2)
  if(id==='office')await page.locator('#time').click()
  await visit('exit',1)
  await page.locator('#walk').click()
  await expect(hud).toBeHidden()
 })
}
