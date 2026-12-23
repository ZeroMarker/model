import { test, expect } from '@playwright/test'
import { existsSync } from 'node:fs'

test.skip(!existsSync('dist/xtu-terrain/index.html'),'Build the phase 6 tiles first')
for(const width of [1250,390]){
 test('XTU relief · '+width,async({page})=>{
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.setViewportSize({width,height:width===390?844:800})
  await page.goto('xtu-terrain/#terrain')
  await expect(page.locator('body')).toHaveAttribute('data-state','overview')
  await expect(page.locator('#factor')).toHaveValue('4')
  await expect(page.locator('#grade')).toHaveAttribute('aria-pressed','true')
  await page.mouse.click(width===390?180:720,440)
  await expect(page.locator('#readout')).toContainText('展示高程 ≈')
  await page.locator('#dsm').click()
  await expect(page.locator('#hide')).toBeDisabled()
  await page.mouse.click(width===390?180:720,440)
  await expect(page.locator('#readout')).toContainText('地表插值 ≈')
  await page.locator('#model').click()
  await page.locator('#factor').selectOption('1')
  await page.locator('nav').getByText('图书馆').click()
  await expect(page.locator('body')).toHaveAttribute('data-state','center')
  await page.locator('#factor').selectOption('2')
  await page.locator('#home').click()
  await expect(page.locator('body')).toHaveAttribute('data-state','overview')
  expect(errors).toEqual([])
 })
}
