import {test,expect} from '@playwright/test'
import {existsSync} from 'node:fs'
for(const phone of [false,true])test('Landmarks '+(phone?'offline mobile':'desktop'),async({page})=>{
 test.setTimeout(120000)
 const file=new URL('../../output/xtu-match/index.html',import.meta.url)
 test.skip(!existsSync(file)||(!phone&&!process.env.MATCH_URL&&!existsSync('dist/xtu-match/index.html')),'Build phase 15')
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.setViewportSize(phone?{width:390,height:844}:{width:1320,height:820})
 await page.emulateMedia({reducedMotion:'reduce'})
 if(phone)await page.context().setOffline(true)
 await page.goto((phone?file.href:process.env.MATCH_URL||'xtu-match/')+'#gate')
 for(const key of ['gate','lib','teach1','office']){
   if(key!=='gate')await page.locator('[data-key="'+key+'"]').first().click()
   await expect(page.locator('body')).toHaveAttribute('data-state',key==='gate'?'plaza':'center',{timeout:20000})
   await expect(page.locator('#description')).toContainText('校方')
   await expect(page.locator('#quality')).toHaveAttribute('data-loaded','4',{timeout:20000})
   await page.waitForTimeout(650)
   if(process.env.MATCH_URL)await page.screenshot({path:'output/xtu-match/'+key+(phone?'Phone':'Web')+'.png'})
   expect(errors).toEqual([])
 }
})
