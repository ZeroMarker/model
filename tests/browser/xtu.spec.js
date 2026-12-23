import { test, expect } from '@playwright/test'
import { existsSync } from 'node:fs'

test.skip(!existsSync('dist/xtu/index.html'), 'Run npm run xtu:build and npm run build first')
const state = (page,key)=>expect(page.locator('body')).toHaveAttribute('data-state',key,{timeout:15000})

test('XTU overview, ray picking, search, six tiles and cached navigation',async({page})=>{
  await page.setViewportSize({width:1250,height:800})
  const loads=[]
  page.on('request',r=>{if(r.url().endsWith('.glb'))loads.push(r.url())})
  await page.goto('xtu/')
  await state(page,'overview')
  expect(loads).toHaveLength(1)
  await page.locator('#labels').click()
  await page.locator('canvas').click({position:{x:747,y:389}})
  await expect(page.locator('h1')).toHaveText('图书馆')
  await state(page,'center')
  await page.locator('#home').click()
  await state(page,'overview')
  for(const [name,key] of Object.entries({'图书馆':'center','二教':'west','三教':'north','拱门':'plaza','办公楼':'center','一教':'center','回望':'plaza','广场':'plaza'})){
    await page.locator('nav').getByText(name,{exact:true}).click()
    await state(page,key)
  }
  for(const [name,key] of [['体育馆','east'],['校医院','south']]){
    await page.locator('#search').fill(name)
    await page.locator('#search').press('Enter')
    await state(page,key)
    await expect(page.locator('h1')).toHaveText(name)
  }
  expect(loads).toHaveLength(7)
})

test('XTU failed tiles retain overview and retry; late results do not replace home',async({page})=>{
  await page.route('**/overview-*.glb',r=>r.abort(),{times:1})
  await page.goto('xtu/')
  await state(page,'error')
  await page.locator('#retry').click()
  await state(page,'overview')
  await page.route('**/center-*.glb',r=>r.abort(),{times:1})
  await page.locator('nav button').nth(1).click()
  await state(page,'error')
  await expect(page.locator('#status')).toContainText('已保留简模')
  await page.locator('#retry').click()
  await state(page,'center')
  let release
  const hold=new Promise(resolve=>{release=resolve})
  await page.route('**/west-*.glb',async r=>{await hold; await r.continue()})
  const loading=page.waitForRequest('**/west-*.glb')
  await page.locator('nav').getByText('二教').click()
  await loading
  await page.locator('#home').click()
  const done=page.waitForResponse('**/west-*.glb')
  release()
  await done
  await state(page,'overview')
  await expect(page.locator('h1')).toHaveText('校园全景')
})

test('XTU mobile offline',async({page})=>{
  await page.setViewportSize({width:390,height:844})
  await page.context().setOffline(true)
  await page.goto(new URL('../../output/xtu-release/index.html',import.meta.url).href)
  await state(page,'overview')
  await page.locator('#pins').getByText('图书馆').click()
  await state(page,'center')
  await page.locator('#plus').click()
  await page.locator('#minus').click()
  await page.locator('#home').click()
  await state(page,'overview')
})
