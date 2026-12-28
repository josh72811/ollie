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
