import {test,expect} from '@playwright/test'
import {existsSync} from 'node:fs'
for(const phone of [false,true]){
 test('Living campus '+(phone?'offline mobile':'desktop'),async({page})=>{
  test.setTimeout(90000)
  const file=new URL('../../output/xtu-life/index.html',import.meta.url)
  test.skip(!existsSync(phone?file:'dist/xtu-life/index.html'),'Build dynamic campus first')
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,400))})
  await page.setViewportSize(phone?{width:390,height:844}:{width:1320,height:820})
  if(phone){
    await page.context().setOffline(true)
    await page.emulateMedia({reducedMotion:'reduce'})
  }
  await page.goto(phone?file.href+'#bus':process.env.LIFE_URL||'xtu-life/#bus')
  const button=page.locator('#animate'),follow=page.locator('#busCam')
  await expect(button).toHaveAttribute('data-people','194',{timeout:15000})
  await expect(follow).toHaveAttribute('aria-pressed','true')
  const time=async()=>Number(await button.getAttribute('data-elapsed'))
  if(phone){
    await expect(button).toHaveAttribute('aria-pressed','false')
    expect(await time()).toBe(0)
    await button.click()
  }
  const snapshot=async name=>{
   if(process.env.LIFE_URL)await page.screenshot({path:'output/xtu-life/'+name+(phone?'Phone':'Web')+'.png'})
  }
  await expect.poll(time,{timeout:15000}).toBeGreaterThan(1.2)
  await button.click()
  const paused=await time()
  await snapshot('bus')
  expect(await time()).toBe(paused)
  await page.locator('#time').click()
  await snapshot('evening')
  await page.locator('#mirror').click()
  await expect(follow).toHaveAttribute('aria-pressed','false')
  await expect(page.locator('body')).toHaveAttribute('data-state','east',{timeout:15000})
  await button.click()
  await expect.poll(time,{timeout:15000}).toBeGreaterThan(paused+.3)
  await snapshot('lake')
  await page.locator('#walk').click()
  await expect(page.locator('#walkHUD')).toBeVisible()
  await page.locator('#walk').click()
  await page.locator('#dsm').click()
  await expect(button).toBeDisabled()
  await page.locator('#model').click()
  await expect(button).toBeEnabled()
  expect(errors).toEqual([])
 })
}
