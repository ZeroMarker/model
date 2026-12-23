import {test,expect} from '@playwright/test'
import {existsSync} from 'node:fs'

for(const phone of [false,true]){
 test('Lighting '+(phone?'offline phone':'desktop'),async({page})=>{
  test.setTimeout(90000)
  const file=new URL('../../output/xtu-lighting/index.html',import.meta.url)
  test.skip(!existsSync(phone?file:'dist/xtu-lighting/index.html'),'Build lighting first')
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,900))})
  await page.setViewportSize(phone?{width:390,height:844}:{width:1320,height:820})
  if(phone)await page.context().setOffline(true)
  await page.goto(phone?file.href+'#night':process.env.LIGHT_URL||'xtu-lighting/#night')
  const body=page.locator('body')
  const zone=k=>expect(body).toHaveAttribute('data-state',k,{timeout:20000})
  const capture=async key=>{
   if(process.env.LIGHT_URL)await page.screenshot({path:'output/xtu-lighting/'+key+(phone?'Phone':'Web')+'.png'})
   expect(errors).toEqual([])
  }
  await zone('center')
  await expect(body).toHaveAttribute('data-time','night')
  await capture('night')
  await page.locator('#time').click()
  await expect(body).toHaveAttribute('data-time','day')
  await capture('day')
  await page.locator('#mirror').click()
  await zone('east')
  await capture('water')
  await page.locator('#time').click()
  await capture('blue')
  await page.locator('#dsm').click()
  await expect(page.locator('#time')).toBeDisabled()
  await page.locator('#model').click()
  await expect(page.locator('#time')).toBeEnabled()
  await page.locator('#home').click()
  await zone('overview')
  if(!phone){
   await page.goto((process.env.LIGHT_URL||'xtu-lighting/#night').replace('#night','#lake-night'))
   await page.reload()
   await zone('east')
   await expect(body).toHaveAttribute('data-time','night')
   await expect(page.locator('#title')).toHaveText('琴湖倒影')
  }
  expect(errors).toEqual([])
 })
}
