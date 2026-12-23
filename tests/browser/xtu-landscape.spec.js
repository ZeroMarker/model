import { test, expect } from '@playwright/test'
import { existsSync } from 'node:fs'

for (const mobile of [false,true]) {
 const url = mobile ? new URL('../../output/xtu-landscape/index.html',import.meta.url) : 'dist/xtu-landscape/index.html'
 test('XTU landscape '+(mobile?'offline mobile':'desktop'),async({page})=>{
  test.skip(!existsSync(url),'Generate landscape first')
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.setViewportSize(mobile?{width:390,height:844}:{width:1320,height:830})
  if(mobile) await page.context().setOffline(true)
  await page.goto(mobile?url.href+'#qin':(process.env.XTU_URL||'xtu-landscape/#qin'))
  const state=zone=>expect(page.locator('body')).toHaveAttribute('data-state',zone,{timeout:12000})
  await state('east')
  const plants=page.locator('#plants')
  for(const [key,zone] of Object.entries({pond:'west',lotus:'west',magnolia:'center',mount:'north',qin:'east'})){
   await page.locator('#scenery [data-place="'+key+'"]').click()
   await state(zone)
  }
  await plants.click()
  await expect(plants).toHaveAttribute('aria-pressed','false')
  await plants.click()
  await page.locator('#factor').selectOption('4')
  for(const id of ['grade','dsm','model']){
   await page.locator('#'+id).click()
   await expect(plants).toHaveAttribute('aria-pressed',String(id==='model'))
  }
  await page.locator('#home').click()
  await state('overview')
  expect(errors).toEqual([])
 })
}
