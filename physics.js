const speed=400, flight=.7, peak=101, cones=[], roads=[], cues=[], beams=[], ramps=[], signs=[]
const dt=1/120, bufferTime=.05
let start,height,mark,finish,random,chunk
// One symbol per obstacle or construction sequence. The suffix selects the run-up to the next jump.
const types={s:'single',d:'pair',p:'pit',g:'gap',u:'up',v:'down',h:'beam',t:'stairs',b:'release',r:'ramp'}
function phrase(pattern){
 return pattern.split(' ').map(t=>types[t[0]]+(t[0]==='v'?380:({'+':420,'-':280,'.':300}[t[1]]||340)))
}
const levels=[
 {name:'THE YARD',notes:phrase('s s. d+ p h s r t s u g v h d+ b p s- s u d v r d')},
 {name:'OVERPASS',notes:phrase('s u- s g u. d v p v t s. d+ h u g- u s- s v g v r d+ p t h s- d g+ u. d v d')},
 {name:'DOUBLE TIME',notes:phrase('s- s- d+ h d. p d b s- d. g d+ u- d. s- d v h d- s. p d+ r d. g- d b s- s- d+ d- d')},
 {name:'LAST TRAIN',notes:phrase('p. s- d r h u- g. u- d v s- p v b d. d+ t h u- u- g. d v p. d v s- d- d+ r b h d. p- d- d')}
]
// The step spacing matches the first falling physics tick at the new height.
function landingDistance(rise){
 const seconds=flight*(1+Math.sqrt(1-rise/peak))/2
 return Math.ceil(seconds/dt-1e-8)*dt*speed
}
function construction(kind,spacing){
 if(kind==='beam'){
  beams.push({x:mark,h:height})
  mark+=spacing+80
  return
 }
 if(kind==='ramp'){
  const lip=mark+76
  ramps.push({a:lip-160,b:lip,h:height,rise:38})
  roads.push({a:start,b:lip,h:height,ramp:true})
  start=lip+268
  mark=lip+landingDistance(-38)+spacing-80
  return
 }
 // Three crane loads over a single open pit. Land on each before rebounding.
 const release=kind==='release'
 const takeoff=mark-140
 signs.push({x:takeoff+16,h:height,text:'HOLD'})
 roads.push({a:start,b:takeoff+53,h:height})
 let x=takeoff
 for(let i=1;i<=3;i++){
  cues.push(x)
  x+=landingDistance(20)
  roads.push({a:x-52,b:x+52,h:height+20*i,box:i})
 }
 cues.push(x)
 const landing=x+landingDistance(-60)
 start=landing-81
 if(release){
  signs.push({x:landing-76,h:height,text:'RELEASE'})
  cones.push({x:landing+280,h:height})
  cues.push(landing+140)
  mark=landing+280+spacing
 }else mark=landing+spacing-40
}
function append(notes){
 for(const token of notes){
  const kind=token.slice(0,-3)
  if(['beam','ramp','stairs','release'].includes(kind)){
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
 const patterns=['s h s p s','u s g v r','s t s d','h g u s v d','r d h p s','s b d','d h t r','b s u d v h']
 const n=Math.min(patterns.length,3+chunk)
 const block=patterns[Math.floor(random()*n)].split(' ')
 const tight=Math.min(.65,chunk*.07)
 append(phrase(block.map(c=>c+(random()<tight?'-':random()<.4?'.':'')).join(' ')))
 chunk++
}
function loadCourse(notes,rng=Math.random){
 start=-800;height=0;mark=540;chunk=0;random=rng
 roads.length=cones.length=cues.length=beams.length=ramps.length=signs.length=0
 if(notes){append(notes);finish=mark}
 else{extend();finish=Infinity}
 roads.push({a:start,b:finish+1200,h:height})
}
function grow(x){
 if(mark-x>1400 && cues.at(-1)>x+500)return
 roads.pop()
 extend()
 roads.push({a:start,b:Infinity,h:height})
 while(roads.length>1&&roads[0].b<x-900)roads.shift()
 while(cones.length&&cones[0].x<x-900)cones.shift()
 for(const list of [beams,ramps,signs]){
  while(list.length&&(list[0].x??list[0].b)<x-900)list.shift()
 }
 while(cues.length&&cues[0]<x-900)cues.shift()
}
loadCourse(levels[0].notes)
// Estimate the phone's actual frame interval. Limit isolated stalls and repay
// the small delay across subsequent frames instead of lurching a full frame.
function frameClock(){
 let cadence=0,debt=0
 return (ms,playing)=>{
  if(!playing){
   debt=cadence=0
   return Math.min(.08,Math.max(0,ms/1000))
  }
  if(ms<=0)return 0
  if(!cadence)cadence=Math.min(ms,1000/60)
  const elapsed=Math.min(ms+debt,cadence*1.12)
  cadence+=.16*(Math.min(ms,2*cadence)-cadence)
  cadence=Math.min(50,cadence)
  debt=Math.min(40,ms+debt-elapsed)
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
 let ground=roads.find(r=>p.x+18>=r.a&&p.x-18<=r.b)
 const ramp=ramps.find(r=>p.x>=r.a&&p.x<r.b+speed*dt)
 const surface=ramp?ramp.h+ramp.rise*Math.min(1,(p.x-ramp.a)/(ramp.b-ramp.a)):ground?.h
 if(p.on&&ramp){
  p.y=surface
  if(p.x>=ramp.b){
   p.on=false;p.t=0;p.base=p.y;fx('pop')
  }
 }
 if(p.on&&!ground){p.on=false;p.t=flight/2;p.base=p.y-peak}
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
  // The bottom of the I-beam clears the 112-unit rider by 16 units.
  if(Math.abs(p.x-beam.x)<86&&p.y-beam.h>16){
   p.state='crash';return
  }
 }
 for(let c of cones){
  let dy=Math.max(0,p.y-c.h)
  if(dy<60&&Math.abs(c.x-p.x)<32+25-20*dy/60){p.state='crash';return}
 }
 if(p.y< -85)p.state='crash'
 if(p.x>=finish)p.state='won'
}
if(typeof module!=='undefined')module.exports={frameClock,beams,ramps,signs,fresh,step,cues,cones,roads,get finish(){return finish},loadCourse,levels,phrase,blend,dt,bufferTime,speed}
