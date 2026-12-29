// Optional WebKit test. Hold the game's callback after takeoff while the
// browser is still presenting frames. Compare actual screenshots, not just
// requestAnimationFrame timestamps or the simulation's camera coordinates.
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const {resolve}=require('node:path')
const {webkit}=require('playwright')

async function compare(browser,fallback){
 const page=await browser.newPage({viewport:{width:760,height:340},isMobile:true,hasTouch:true})
 const url=new URL(process.argv[2]||pathToFileURL(resolve('Ollie.html')))
 url.search=fallback?'?motion&canvas':'?motion'
 await page.addInitScript(()=>{
  const schedule=window.requestAnimationFrame.bind(window)
  window.requestAnimationFrame=fn=>schedule(t=>{
   if(window.freeze&&fn.name==='draw')window.pendingDraw=fn
   else fn(t)
  })
 })
 await page.goto(url.href)
 await page.waitForFunction(()=>!!wall)
 await page.touchscreen.tap(280,200)
 await page.waitForFunction(()=>p.x>120)
 await page.touchscreen.tap(280,180)
 await page.waitForFunction(()=>riderLift>10)
 await page.evaluate(()=>{window.freeze=true})
 await page.waitForFunction(()=>!!window.pendingDraw)
 const position=()=>page.evaluate(()=>[viewX,riderLift])
 const start=await position()
 const shot=()=>page.screenshot({scale:'css'})
 const before=await shot()
 await page.waitForTimeout(110)
 const after=await shot()
 assert.deepEqual(await position(),start)
 const changes=await page.evaluate(async images=>{
  const surface=document.createElement('canvas')
  surface.width=760;surface.height=340
  const ctx=surface.getContext('2d')
  const frames=[]
  for(const png of images){
   const pic=new Image()
   pic.src='data:image/png;base64,'+png
   await pic.decode()
   ctx.drawImage(pic,0,0)
   // Sample away from the skater, particles and pause button.
   frames.push(ctx.getImageData(340,0,260,340).data)
  }
  return [[10,110],[125,300],[311,336]].map(([top,bottom])=>{
   let changed=0
   for(let i=top*260*4;i<bottom*260*4;i+=4){
    if(Math.abs(frames[0][i]-frames[1][i])>8)changed++
   }
   return changed
  })
 },[before,after].map(png=>png.toString('base64')))
 if(fallback)assert.deepEqual(changes,[0,0,0])
 else assert.ok(changes.every(count=>count>100),'Sky, wall and street should keep moving')
 await page.evaluate(()=>{window.freeze=false;requestAnimationFrame(window.pendingDraw)})
 await page.waitForFunction(()=>p.on&&mode==='run')
 await page.close()
}
async function test(){
 const browser=await webkit.launch()
 try{
  await compare(browser,true)
  await compare(browser,false)
  console.log('WebKit continued presenting all three scenery layers during a missed game callback')
 }finally{await browser.close()}
}
test().catch(error=>{console.error(error);process.exitCode=1})
