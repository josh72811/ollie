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
// A cone tip can fit between the wheels but must hit either wheel or the deck.
const aboveTip={x:0,y:58}
assert.equal(engine.hitsCone(aboveTip,{x:0,h:0}),false)
for(const x of [-22,23])assert.ok(engine.hitsCone(aboveTip,{x,h:0}))
assert.ok(engine.hitsCone({x:0,y:52},{x:0,h:0}))
assert.equal(engine.hitsCone({x:0,y:62},{x:23,h:0}),false)
assert.equal(engine.hitsBox(fresh(),-10,10,0,7),false)
assert.ok(engine.hitsBox(fresh(),-10,10,0,12))
assert.equal(engine.hitsBox(fresh(),-74,-48,0,30),false)
assert.equal(engine.hitsBox(fresh(),36,45,0,9),false)
assert.ok(engine.hitsBox(fresh(),36,45,0,21))
// The back of the crouched rider clears the flange before the hat does.
assert.equal(engine.hitsBeam(fresh(),{x:-25,w:40,h:150}),false)
assert.ok(engine.hitsBeam(fresh(),{x:-15,w:40,h:150}))
console.log('Wheel, deck, tail marks and hat silhouette checks passed')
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
for(const hz of [30,60,90,120,144]){
 const paired=engine.frameClock(),period=1000/hz
 for(let i=0;i<35;i++)paired(period,true)
 for(const jitter of [.5,-.5,.85,-.85]){
  const first=paired(period*(1+jitter),true)*1000
  const second=paired(period*(1-jitter),true)*1000
  assert.ok(Math.abs(first-period)<=period*.101)
  assert.ok(Math.abs(second-period)<=period*.101)
  assert.ok(Math.abs(first+second-2*period)<1e-6)
 }
}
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
assert.deepEqual(trial('t',x=>x>=400&&x<1290),{result:'won',jumps:4})
assert.equal(trial('t',x=>x>=400&&x<450).result,'crash')
assert.equal(trial('b',x=>x>=400).result,'crash')
assert.deepEqual(trial('b',x=>x>=400&&x<1290||x>=1660&&x<1710),{result:'won',jumps:5})
for(const a of 'sdpgthbw'){
 for(const b of 'sdpgthbw'){
  engine.loadCourse(engine.phrase(a+'- '+b))
  assert.equal(play(0),'won',a+' then '+b)
 }
}
console.log('Crate rebounds, early release, overholding, and beams passed')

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

// Compare the horizontal camera path for a held jump and a roll on the
// same road, including short/long tap intervals and a missed callback.
engine.loadMap([{type:'platform',x:12000,w:200,h:40}])
for(const hz of [30,60,90,120]){
 const roll=fresh(),jump=fresh(),clock=engine.frameClock()
 let acc=0,landings=0
 for(let frame=0;frame<hz*4;frame++){
  const ratio=[.5,1.5,1,1,2][frame%hz]??1
  acc+=clock(ratio*1000/hz,true)
  while(acc>=dt){
   acc-=dt
   step(roll,false)
   step(jump,true,k=>{if(k==='land')landings++})
   assert.equal(jump.x,roll.x)
  }
 }
 assert.ok(landings>=5)
}
console.log('Jump and landing effects preserve horizontal travel')

const construction=[
 {type:'pit',x:700,w:650,h:0},
 {type:'crate',x:570,w:104,h:20},
 {type:'crate',x:840,w:104,h:40},
 {type:'platform',x:1390,w:260,h:50},
 {type:'cone',x:1410,w:58,h:0},
 {type:'beam',x:1850,w:126,h:0}
]
const upgraded=construction.map(engine.upgradePiece)
assert.deepEqual(upgraded.map(engine.upgradePiece),upgraded)
const layout=engine.compileMap(upgraded)
assert.equal(layout.cones[0].h,50)

assert.deepEqual(layout.beams,[
 {x:570,w:104,h:20},{x:840,w:104,h:40},{x:1850,w:126,h:172}
])
assert.equal(engine.compileMap([...upgraded,{type:'cone',x:570,w:58,h:0}]).cones[1].h,20)
function passBeam(h,w,jumpAt=Infinity){
 engine.loadMap([{type:'girder',x:540,w,h}])
 const player=fresh()
 let landed=false
 while(player.state==='run'){
  step(player,player.x>=jumpAt&&player.x<jumpAt+10)
  if(player.on&&player.y===h)landed=true
 }
 return [player.state,landed]
}
assert.deepEqual(passBeam(156,320),['won',false])
assert.deepEqual(passBeam(155,320),['crash',false])
assert.deepEqual(passBeam(172,320,500),['crash',false])
assert.deepEqual(passBeam(70,120,330),['won',true])
assert.deepEqual(passBeam(70,420,330),['crash',false])
assert.deepEqual(passBeam(309,420,330),['won',false])
assert.equal(engine.compileMap([...upgraded,{type:'cone',x:700,w:58,h:0}]).cones.length,1)
engine.loadMap(upgraded.slice(0,3))
const ride=fresh()
while(ride.state==='run')step(ride,ride.x>=300&&ride.x<900)
assert.equal(ride.state,'won')
engine.loadMap([{type:'platform',x:600,h:50,w:200}])
const blocked=fresh()
while(blocked.state==='run')step(blocked,false)
assert.equal(blocked.state,'crash')
console.log('Custom terrain, crate chain, platform collisions and cone support passed')

assert.deepEqual(trial('w',x=>x>=400&&x<700),{result:'won',jumps:2})
assert.equal(trial('w',()=>false).result,'crash')
assert.equal(trial('w',x=>x>=400&&x<450).result,'crash')
const oldCrate=engine.upgradePiece({type:'wood',x:640,w:78,h:0})
assert.equal(oldCrate.w,64)
engine.loadMap([oldCrate])
const crateSpan=roads.find(r=>r.wood)
assert.equal(crateSpan.b-crateSpan.a,crateSpan.h)
const crateRide=fresh()
let landed=false
while(crateRide.state==='run'){
 step(crateRide,crateRide.x>=410&&crateRide.x<450)
 if(crateRide.on&&crateRide.y===64)landed=true
}
assert.ok(landed)
assert.equal(crateRide.state,'won')
console.log('Wooden crate landing and rebound passed')

const loadedBeam=[
 {type:'girder',id:1,x:600,w:300,h:180},
 {type:'wood',mount:1,x:530,w:64,h:0},
 {type:'cone',mount:1,x:680,w:58,h:0}
]
const underpass=engine.compileMap(loadedBeam)
assert.equal(underpass.beams[1].h,244)
assert.equal(underpass.cones[0].h,180)
assert.equal(underpass.roads.length,1)
engine.loadMap(loadedBeam)
const under=fresh()
while(under.state==='run')step(under,false)
assert.equal(under.state,'won')
const low={...loadedBeam[0],id:2,h:25}
const gap={type:'pit',x:600,w:310,h:0}
const box={...loadedBeam[1],mount:2}
const spike={...loadedBeam[2],mount:2}
const stacked=engine.compileMap([...loadedBeam,low,gap,box,spike])
assert.deepEqual(stacked.cones.map(c=>c.h),[180,25])
assert.equal(stacked.supports.get(box),25)
assert.equal(stacked.roads.length,2)
assert.equal(engine.compileMap([{...low,w:60,x:530},box,gap]).supports.has(box),false)
engine.loadMap([low,gap,box,spike])
const crossing=fresh()
crossing.x=530;crossing.y=90;crossing.on=false;crossing.t=.47
step(crossing,false)
assert.equal(crossing.y,89)
assert.ok(crossing.on)
while(crossing.state==='run')step(crossing,false)
assert.equal(crossing.state,'crash')
assert.ok(crossing.x<spike.x)
console.log('Beam cargo, underpasses, crate landings and raised cones passed')

const sharing=require('./library')
const single=[{type:'cone',x:540,w:58,h:0,mount:null}]
const activeFinish=engine.finish
const link=sharing.encodeLine('Café',single,[120])
assert.deepEqual(sharing.decodeLine(link),{name:'Café',items:single})
for(const jumps of [[],[1],[120,121],[120,9999]]){
 assert.throws(()=>sharing.decodeLine(sharing.encodeLine('Incomplete',single,jumps)))
}
assert.equal(engine.finish,activeFinish)
assert.ok(sharing.wins(loadedBeam,[]))
assert.throws(()=>sharing.unpack([[0,600,58,0,17]]))
assert.throws(()=>sharing.unpack([[2,200000,300,0,0]]))
const part=sharing.sliceLine(loadedBeam,660,700)
assert.equal(part.length,3)
const twice=sharing.appendItems(loadedBeam,part,()=>42)
assert.equal(twice[5].mount,42)
assert.equal(engine.compileMap(twice).supports.size,4)
engine.loadCourse(null,()=>0,[underpass])
const approach=fresh()
approach.x=cues.at(-1)+1000
step(approach,false)
assert.ok(engine.beams.some(b=>b.h===180&&b.w===300))
console.log('Section extraction, assembly, verified links and custom Endless passed')

const stack=[{...oldCrate},{...oldCrate}]
const tower=engine.compileMap(stack)
assert.deepEqual([...tower.supports.values()],[0,64])
assert.equal(tower.roads.find(r=>r.wood).h,128)
const deckStack=engine.compileMap([...stack,{type:'platform',x:640,w:200,h:40}])
assert.deepEqual([...deckStack.supports.values()],[40,104])
const drop=fresh()
Object.assign(drop,{x:640,y:129,base:30,t:.41,on:false})
step(drop,false,undefined,tower)
assert.ok(drop.on&&drop.y===128)
const highStack=[...loadedBeam,{...loadedBeam[1]}]
const copy=sharing.decodeLine(sharing.encodeLine('Stacks',highStack,[]))
assert.deepEqual(engine.compileMap(copy.items).beams.filter(b=>b.wood).map(b=>b.h),[244,308])
console.log('Crate stacks on streets, decks and shared beams passed')
