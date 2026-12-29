const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const {resolve}=require('node:path')
const {webkit}=require('playwright')
const base=process.argv[2]||pathToFileURL(resolve('Ollie.html'))

async function run(browser){
 const page=await browser.newPage({viewport:{width:760,height:340},isMobile:true,hasTouch:true})
 const errors=[]
 page.on('pageerror',error=>errors.push(error.message))
 const url=new URL(base)
 url.search='?motion'
 await page.goto(url.href)
 await page.waitForFunction(()=>!!wall)
 await page.touchscreen.tap(210,220)
 await page.waitForFunction(()=>mode==='run'&&!pad.onclick)
 await page.touchscreen.tap(210,220)
 await page.waitForFunction(()=>riderLift>40)
 await page.touchscreen.tap(210,220)
 await page.waitForFunction(()=>p.on&&!held)
 assert.deepEqual(await page.evaluate(()=>[motion.jumps,motion.resizes,document.elementFromPoint(210,220).id]),[1,0,'inputPad'])
 await page.touchscreen.tap(735,24)
 await page.waitForFunction(()=>mode==='pause')
 await page.touchscreen.tap(300,180)
 await page.waitForFunction(()=>mode==='run')
 console.log('Jump, midair tap, pause and resume passed')

 url.search='?probe'
 await page.goto(url.href)
 await page.waitForFunction(()=>probe.phase===1)
 for(let i=0;i<8;i++){
  await page.touchscreen.tap(230,210)
  await page.waitForTimeout(200)
 }
 assert.deepEqual(await page.evaluate(()=>[motion.jumps,contact,held,!!ac]),[0,null,false,false])
 await page.waitForFunction(()=>probe.phase===3)
 assert.ok(await page.evaluate(()=>motion.jumps>=5&&probe.results.every(series=>series.length>0)))
 assert.deepEqual(errors,[])
 console.log('Touch probe ignored taps and completed all three phases')
}
async function test(){
 const browser=await webkit.launch()
 try{await run(browser)}finally{await browser.close()}
}
test().catch(error=>{console.error(error);process.exitCode=1})
