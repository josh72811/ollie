const speed=400, flight=.7, peak=101, cones=[], roads=[], cues=[], beams=[]
const crateSize=64, beamDepth=44, riderHeight=112
const dt=1/120, bufferTime=.05
let start,height,mark,finish,random,chunk
// One symbol per obstacle or construction sequence. The suffix selects the run-up to the next jump.
const types={s:'single',d:'pair',p:'pit',g:'gap',u:'up',v:'down',h:'beam',t:'stairs',b:'release',w:'wood'}
function phrase(pattern){
 return pattern.split(' ').map(t=>types[t[0]]+(t[0]==='v'?380:({'+':420,'-':280,'.':300}[t[1]]||340)))
}
const levels=[
 {name:'THE YARD',notes:phrase('s s. d+ p h w g t s u g v h d+ b p s- s u d v g d')},
 {name:'OVERPASS',notes:phrase('s u- s g u. d v p v t w. d+ h u g- u s- s v g v g d+ p t h s- d g+ u. d v d')},
 {name:'DOUBLE TIME',notes:phrase('s- s- d+ h d. p d b w- d. g d+ u- d. s- d v h d- s. p d+ g d. g- d b s- s- d+ d- d')},
 {name:'LAST TRAIN',notes:phrase('p. s- d g h u- g. u- d v s- p v w b d. d+ t h u- u- g. d v p. d v s- d- d+ g b h d. p- d- d')}
]
// The step spacing matches the first falling physics tick at the new height.
function landingDistance(rise){
 const seconds=flight*(1+Math.sqrt(1-rise/peak))/2
 return Math.ceil(seconds/dt-1e-8)*dt*speed
}
// Find where to end the visual arc if a browser frame is delayed at touchdown.
// A fall off a ledge starts at t=flight/2. Use the same tick and wheel bounds
// as step(), without advancing the player or triggering any effects.
function landingRise(p){
 const origin=p.x-speed*p.t
 let rise=-3*peak
 function consider(left,right,h){
  const dy=h-p.base
  if(dy<=rise||dy>peak)return
  const x=origin+landingDistance(dy)
  if(x>=left-18&&x<=right+18)rise=dy
 }
 for(const r of roads)consider(r.a,r.b,r.h)
 for(const b of beams)consider(b.x-b.w/2,b.x+b.w/2,b.h)
 return rise
}
function construction(kind,spacing){
 if(kind==='beam'){
  beams.push({x:mark,h:height+172,w:126})
  mark+=spacing+80
  return
 }

 // Land on a solid crate, then jump the gap beyond it.
 if(kind==='wood'){
  const launch=mark-140
  const center=launch+landingDistance(crateSize)
  roads.push({a:start,b:center-crateSize/2,h:height})
  roads.push({a:center-crateSize/2,b:center+crateSize/2,h:height+crateSize,wood:true})
  cues.push(launch,center)
  start=center+248
  mark=center+landingDistance(-crateSize)+spacing-140
  return
 }
 // Three crane loads over a single open pit. Land on each before rebounding.
 const release=kind==='release'
 const takeoff=mark-140
 roads.push({a:start,b:takeoff+53,h:height})
 let x=takeoff
 for(let i=1;i<=3;i++){
  cues.push(x)
  x+=landingDistance(20)
  beams.push({x,h:height+20*i,w:104})
 }
 cues.push(x)
 const landing=x+landingDistance(-60)
 start=landing-81
 if(release){
  cones.push({x:landing+280,h:height})
  cues.push(landing+140)
  mark=landing+280+spacing
 }else mark=landing+spacing-40
}
function append(notes){
 for(const token of notes){
  const kind=token.slice(0,-3)
  if(['beam','stairs','release','wood'].includes(kind)){
   construction(kind,Number(token.slice(-3)))
   continue
  }
  cues.push(mark-speed*flight/2)
  if(kind==='single'||kind==='pair'){
   for(const offset of kind==='pair'?[-32,32]:[0])cones.push({x:mark+offset,h:height})
  }else{
   const half={pit:125,gap:113,up:91,down:105}[kind]
   roads.push({a:start,b:mark-half,h:height})
   start=mark+half
   height+=kind==='up'?38:kind==='down'?-38:0
  }
  mark+=Number(token.slice(-3))
 }
}
// Endless sections all begin and end at street height.
function extend(){
 const patterns=['s h w p s','u s g v p','s t s d','h g u s v d','g d h p s','s b d','d h t w','b s u d v h']
 const n=Math.min(patterns.length,3+chunk)
 const block=patterns[Math.floor(random()*n)].split(' ')
 const tight=Math.min(.65,chunk*.07)
 append(phrase(block.map(c=>c+(random()<tight?'-':random()<.4?'.':'')).join(' ')))
 chunk++
}
function loadCourse(notes,rng=Math.random){
 start=-800;height=0;mark=540;chunk=0;random=rng
 roads.length=cones.length=cues.length=beams.length=0
 if(notes){append(notes);finish=mark}
 else{extend();finish=Infinity}
 roads.push({a:start,b:finish+1200,h:height})
}
function grow(x,ahead=1400){
 if(mark-x>ahead && cues.at(-1)>x+500)return
 roads.pop()
 do{extend()}while(mark-x<=ahead)
 roads.push({a:start,b:Infinity,h:height})
 while(roads.length>1&&roads[0].b<x-900)roads.shift()
 while(cones.length&&cones[0].x<x-900)cones.shift()
 while(beams.length&&beams[0].x<x-900)beams.shift()
 while(cues.length&&cues[0]<x-900)cues.shift()
}
// The editor and game share the exact same terrain and obstacle coordinates.
// Old overhead beams stored an offset from the standard overhead position.
function upgradePiece(o){
 if(o?.type==='wood')return {...o,w:crateSize}
 if(o?.type==='crate')return {...o,type:'girder'}
 if(o?.type==='beam')return {...o,type:'girder',h:o.h+172}
 return o
}
function coneSupport(x,spans,bars){
 let h=spans.find(r=>r.a<=x&&r.b>=x)?.h
 for(const b of bars){
  if(Math.abs(x-b.x)>b.w/2)continue
  if(h===undefined||b.h>h&&b.h-h<riderHeight+beamDepth)h=b.h
 }
 return h
}
function compileMap(items){
 const regions=items.filter(o=>o.type==='platform'||o.type==='pit'||o.type==='wood'&&!o.mount)
 const end=Math.max(900,...items.map(o=>o.x+o.w/2+460))
 const cuts=[...new Set([-800,end+1200,...regions.flatMap(o=>[o.x-o.w/2,o.x+o.w/2])])].sort((a,b)=>a-b)
 const spans=[],traffic=[],bars=[]
 for(let i=1;i<cuts.length;i++){
  const a=cuts[i-1],b=cuts[i],mid=(a+b)/2
  let open=false,deck,wood
  for(const o of regions){
   if(Math.abs(o.x-mid)>=o.w/2)continue
   if(o.type==='wood')wood=o
   else if(o.type==='pit')open=true
   else if(!deck||o.h>deck.h)deck=o
  }
  if(!deck&&open)continue
  const h=(deck?.h||0)+(wood?crateSize:0)
  const id=wood?.x??deck?.x
  const last=spans.at(-1)
  if(last&&last.b===a&&last.h===h&&last.wood===!!wood&&(!wood||last.id===id))last.b=b
  else spans.push({a,b,h,id,wood:!!wood})
 }
 const mounts=new Map(),supports=new Map()
 for(const o of items)if(o.type==='girder'){
  bars.push({x:o.x,h:o.h,w:o.w})
  if(o.id)mounts.set(o.id,o)
 }
 for(const o of items){
  if(o.type!=='cone'&&o.type!=='wood')continue
  let h
  if(o.mount){
   const b=mounts.get(o.mount)
   if(b&&Math.abs(o.x-b.x)+(o.type==='wood'?o.w/2:0)<=b.w/2+.001)h=b.h
  }else if(o.type==='wood'){
   const r=spans.find(r=>r.wood&&r.id===o.x&&r.b-r.a>=o.w-.01)
   if(r)h=r.h-crateSize
  }else{
   // Older maps chose the cone's surface automatically.
   h=coneSupport(o.x,spans,o.mount===undefined?bars:[])
  }
  if(h===undefined)continue
  supports.set(o,h)
  if(o.type==='cone')traffic.push({x:o.x,h})
 }
 // Suspended crates have a solid top and sides, with empty space below.
 for(const o of items)if(o.type==='wood'&&o.mount&&supports.has(o)){
  bars.push({x:o.x,w:o.w,h:supports.get(o)+crateSize,wood:true})
 }
 return {roads:spans,cones:traffic,beams:bars,finish:end,supports}
}
function loadMap(items){
 const map=compileMap(items)
 roads.length=cones.length=beams.length=cues.length=0
 roads.push(...map.roads);cones.push(...map.cones);beams.push(...map.beams)
 finish=map.finish
}
loadCourse(levels[0].notes)
// A tap can be followed by a short/long pair of animation frames. Filter
// both halves, carrying signed time so a normal pair still totals two frames.
function frameClock(){
 let cadence=0,debt=0,trend=0
 return (ms,playing)=>{
  if(!playing){
   debt=cadence=trend=0
   return Math.min(.08,Math.max(0,ms/1000))
  }
  if(ms<=0)return 0
  if(!cadence)cadence=Math.min(ms,1000/60)
  const direction=ms<cadence*.8?-1:ms>cadence*1.2?1:0
  trend=direction*trend>0?trend+direction:direction
  // Switch quickly when the display actually changes refresh rate.
  if(Math.abs(trend)>=3){
   cadence=Math.min(ms,50)
   trend=0
  }else if(!direction)cadence+=.1*(ms-cadence)
  const elapsed=Math.max(cadence*.9,Math.min(ms+debt,cadence*1.1))
  debt=Math.max(-40,Math.min(40,ms+debt-elapsed))
  return elapsed/1000
 }
}
function blend(from,to,t){return from+(to-from)*t}
function fresh(){return {x:0,y:0,t:0,base:0,on:true,buffer:0,state:'run'}}
function step(p,held,fx=()=>{}){
 if(p.state!=='run')return
 if(finish===Infinity)grow(p.x)
 if(p.on&&(held||p.buffer>0)){
  p.on=false;p.t=0;p.base=p.y;p.buffer=0;fx('pop')
 }
 p.buffer-=dt;
 let prev=p.y
 p.x+=speed*dt
 let ground
 for(const r of roads){
  if(r.a>p.x+18)break
  if(r.b>=p.x-18&&(!ground||r.h>ground.h))ground=r
 }
 // A beam supports the wheels only when approached from above.
 for(const b of beams){
  if(Math.abs(p.x-b.x)<=b.w/2+18&&prev>=b.h-.01&&(!ground||b.h>ground.h))ground=b
 }
 const surface=ground?.h
 if(p.on&&ground&&surface>p.y+.01){p.state='crash';return}
 if(p.on&&(!ground||surface<p.y-.01)){p.on=false;p.t=flight/2;p.base=p.y-peak}
 if(!p.on){
  p.t+=dt
  let f=p.t/flight
  p.y=p.base+4*peak*f*(1-f)
 }
 if(!p.on&&ground&&p.y<=surface+1e-7){
  if(prev<surface-.01){p.state='crash';return}
  fx('land')
  p.y=surface;p.on=true
 }
 for(const beam of beams){
  if(Math.abs(p.x-beam.x)<=beam.w/2+18&&p.y<beam.h-.01&&p.y+riderHeight>beam.h-(beam.wood?crateSize:beamDepth)){
   p.state='crash';return
  }
 }
 for(let c of cones){
  if(p.y+riderHeight<=c.h)continue
  let dy=Math.max(0,p.y-c.h)
  if(dy<60&&Math.abs(c.x-p.x)<32+25-20*dy/60){p.state='crash';return}
 }
 if(p.y< -85)p.state='crash'
 if(p.x>=finish)p.state='won'
}
if(typeof module!=='undefined')module.exports={landingRise,upgradePiece,frameClock,beams,compileMap,loadMap,fresh,step,cues,cones,roads,get finish(){return finish},loadCourse,levels,phrase,blend,dt,bufferTime,speed}
