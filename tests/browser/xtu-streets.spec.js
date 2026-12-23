import {test,expect} from '@playwright/test'
import {existsSync} from 'node:fs'
for(const mobile of [false,true]){
 test('Campus streets '+(mobile?'offline mobile':'desktop'),async({page})=>{
  const file=new URL('../../output/xtu-streets/index.html',import.meta.url)
  test.skip(!existsSync(mobile?file:'dist/xtu-streets/index.html'),'Build streets first')
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.setViewportSize(mobile?{width:390,height:844}:{width:1360,height:850})
  if(mobile)await page.context().setOffline(true)
  await page.goto(mobile?file.href+'#street':process.env.STREET_URL||'xtu-streets/#street')
  const state=zone=>expect(page.locator('body')).toHaveAttribute('data-state',zone,{timeout:15000})
  await state('center')
  await expect(page.locator('#title')).toHaveText('图书馆路口')
  for(const key of ['parking','lane','street']){
   await page.locator('[data-place="'+key+'"]').click()
   await state(key==='parking'?'south':'center')
   if(process.env.STREET_URL)await page.screenshot({path:'output/xtu-streets/'+key+(mobile?'Mobile':'Web')+'.png'})
  }
  const roads=page.locator('#roads')
  await roads.click()
  await expect(roads).toHaveAttribute('aria-pressed','false')
  await roads.click()
  await page.locator('#factor').selectOption('4')
  await page.locator('#dsm').click()
  await expect(roads).toHaveAttribute('aria-pressed','false')
  await page.locator('[data-place="street"]').click()
  await expect(roads).toHaveAttribute('aria-pressed','true')
  await expect(page.locator('#factor')).toHaveValue('1')
  expect(errors).toEqual([])
 })
}
