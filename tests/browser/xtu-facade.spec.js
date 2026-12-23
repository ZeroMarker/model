import {test,expect} from '@playwright/test'
import {existsSync} from 'node:fs'

for(const mobile of [false,true]){
 test('XTU facade '+(mobile?'offline phone':'desktop'),async({page})=>{
  const file=new URL('../../output/xtu-facade/index.html',import.meta.url)
  test.skip(!existsSync(mobile?file:'dist/xtu-facade/index.html'),'Generate phase 8 first')
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.setViewportSize(mobile?{width:390,height:844}:{width:1360,height:850})
  if(mobile)await page.context().setOffline(true)
  await page.goto(mobile?file.href+'#lib':process.env.FACADE_URL||'xtu-facade/#lib')
  const entry=page.locator('#entry')
  for(const [key,zone] of Object.entries({lib:'center',office:'center',teach1:'center',teach2:'west',teach3:'north'})){
   if(key!=='lib')await page.locator('nav [data-key="'+key+'"]').click()
   await expect(page.locator('body')).toHaveAttribute('data-state',zone,{timeout:12000})
   await entry.click()
   await expect(entry).toHaveText('查看全楼')
   if(process.env.FACADE_CAPTURE)await page.screenshot({path:'output/xtu-facade/'+key+(mobile?'Phone':'Web')+'.png'})
   await entry.click()
   await expect(entry).toHaveText('门厅近景')
  }
  await page.locator('#home').click()
  await expect(entry).toBeHidden()
  expect(errors).toEqual([])
 })
}
