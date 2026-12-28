const assert=require('node:assert/strict')
const {fresh,step,cues,roads,bufferTime,dt,speed}=require('./physics')
function play(shift,hold=false){
 const p=fresh()
 let i=0
 while(p.state==='run'){
  if(p.x>=cues[i]+shift){p.buffer=bufferTime;i++}
  step(p,hold&&i>0)
 }

 return p.state
}
for(const shift of [-10,0,10])assert.equal(play(shift),'won')
for(const shift of [-30,30])assert.equal(play(shift),'crash')
assert.equal(play(0,true),'crash')
for(const x of [0,roads[0].b-10]){
 const p=fresh();p.x=x
 for(let i=0;i<2/dt;i++)step(p,false)
 assert.equal(p.state,'crash')
}
const held=fresh();held.x=-500
let pops=0
for(let i=0;i<230;i++)step(held,true,k=>{if(k==='pop')pops++})
assert.equal(pops,3)
console.log('Collision, pit, finish and hold checks passed')

const engine=require('./physics')
for(const level of engine.levels){
 engine.loadCourse(level.notes)
 assert.equal(roads.at(-1).h,0)
 for(const shift of [-10,0,10])assert.equal(play(shift),'won')
}
for(const a of 'sdpgu'){
 for(const b of 'sdpguv'){
  if(b==='v'&&a!=='u')continue
  const suffix=' v'.repeat(Number(a==='u')+Number(b==='u')-Number(b==='v'))
  engine.loadCourse(engine.phrase(a+'- '+b+suffix))
  assert.equal(play(0),'won')
 }
}
let seed=9
engine.loadCourse(null,()=>((seed=seed*16807%2147483647)/2147483647))
const runner=fresh()
let previous=-1,count=0
while(count<2500){
 const next=cues.find(x=>x>previous)
 assert.ok(Number.isFinite(next))
 if(runner.x>=next){runner.buffer=bufferTime;previous=next;count++}
 step(runner,false)
 assert.equal(runner.state,'run','Endless jump '+count)
 assert.ok(roads.length<40&&cues.length<40&&engine.cones.length<60)
}
console.log('Endless section generation and trimming passed')
for(const hz of [60,90,120,144]){
 let x=0,old=0,acc=0
 for(let frame=1;frame<500;frame++){
  acc+=1/hz
  while(acc>=dt){old=x;x+=speed*dt;acc-=dt}
  assert.ok(Math.abs(engine.blend(old,x,acc/dt)-speed*Math.max(0,frame/hz-dt))<1e-6)
 }
}
console.log('Display interpolation passed at 60, 90, 120 and 144 Hz')

function trial(pattern,input){
 engine.loadCourse(engine.phrase(pattern))
 const p=fresh()
 let jumps=0
 while(p.state==='run'){
  step(p,input(p.x),event=>{if(event==='pop')jumps++})
 }
 return {result:p.state,jumps}
}
assert.equal(trial('h',()=>false).result,'won')
assert.equal(trial('h',x=>x>=400).result,'crash')
assert.deepEqual(trial('r',()=>false),{result:'won',jumps:1})
assert.deepEqual(trial('t',x=>x>=400&&x<1290),{result:'won',jumps:4})
assert.equal(trial('t',x=>x>=400&&x<450).result,'crash')
assert.equal(trial('b',x=>x>=400).result,'crash')
assert.deepEqual(trial('b',x=>x>=400&&x<1290||x>=1660&&x<1710),{result:'won',jumps:5})
for(const a of 'sdpgthbr'){
 for(const b of 'sdpgthbr'){
  engine.loadCourse(engine.phrase(a+'- '+b))
  assert.equal(play(0),'won',a+' then '+b)
 }
}
console.log('Crate rebounds, early release, overholding, low beams and auto ramps passed')

for(const hz of [60,90,120,144]){
 const tick=engine.frameClock(),interval=1000/hz
 let elapsed=0
 for(let i=0;i<100;i++){
  const ms=tick(i===20?2*interval:interval,true)*1000
  assert.ok(ms<=1.31*interval,'missed frame produced a lurch')
  elapsed+=ms
 }
 assert.ok(Math.abs(elapsed-101*interval)<1e-6)
 assert.equal(tick(0,false),0)
}
const tick=engine.frameClock()
let simulated=0,real=0
for(let frame=0;frame<300;frame++){
 const ms=1000/(frame<60||frame>180?120:60)
 real+=ms
 simulated+=1000*tick(ms,true)
}
assert.ok(Math.abs(real-simulated)<1e-6)
console.log('Frame pacing recovers dropped frames and refresh-rate changes')
