// Real browser with a mobile-sized viewport. This is not a physical phone test.
import { chromium } from '@playwright/test'
import { writeFileSync } from 'node:fs'
const browser=await chromium.launch({channel:process.env.XTU_BROWSER||'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const viewport={width:390,height:844}
 const page=await browser.newPage({viewport,deviceScaleFactor:2})
 await page.goto(new URL('../output/xtu-release/index.html',import.meta.url).href)
 await page.waitForSelector('body[data-state=overview]')
 const measurements=[]
 for(const [view,zone] of [['图书馆','center'],['拱门','plaza'],['全校','overview']]){
   await page.locator('nav').getByText(view,{exact:true}).click()
   await page.waitForSelector('body[data-state='+zone+']')
   await page.mouse.move(195,400)
   await page.mouse.down()
   const sample=await page.evaluate(async()=>{
     const canvas=document.querySelector('canvas')
     const gl=canvas.getContext('webgl2')||canvas.getContext('webgl')
     const info=gl.getExtension('WEBGL_debug_renderer_info')
     const renderer=info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):'unknown'
     const draw=gl.drawElements, times=[]
     let last=-1
     gl.drawElements=function(...args){
       if(last!==performance.timeOrigin){
         times.push(performance.now())
         last=performance.timeOrigin
       }
       return draw.apply(this,args)
     }
     const start=performance.now()
     await new Promise(resolve=>{
       function move(){
         const elapsed=performance.now()-start
         if(elapsed>=10000){resolve();return}
         last=-1
         canvas.dispatchEvent(new PointerEvent('pointermove',{pointerId:1,pointerType:'mouse',
           isPrimary:true,buttons:1,clientX:195+75*Math.sin(elapsed/480),clientY:400,bubbles:true}))
         requestAnimationFrame(move)
       }
       move()
     })
     gl.drawElements=draw
     const intervals=times.slice(1).map((v,i)=>v-times[i]).sort((a,b)=>a-b)
     if(intervals.length<2)throw Error('No rendered frames')
     const round=x=>Math.round(x*10)/10
     return {renderer,buffer:[canvas.width,canvas.height],frames:times.length,
       averageFPS:round(1000*(times.length-1)/(times.at(-1)-times[0])),
       medianFPS:round(1000/intervals[Math.floor(intervals.length*.5)]),
       p95FrameMs:round(intervals[Math.floor(intervals.length*.95)])}
   })
   await page.mouse.up()
   measurements.push({view,...sample})
 }
 const report={chrome:browser.version(),viewport,secondsPerView:10,measurements}
 console.log(report)
 writeFileSync('output/xtu-release/benchmark.json',JSON.stringify(report,null,2))
}finally{await browser.close()}
