const speed=400, flight=.7, peak=101, cones=[], roads=[], cues=[]
const dt=1/120, bufferTime=.05
let start,height,mark,finish,random,chunk
// Distances after each obstacle. A 280-unit interval allows an immediate rebound.
const score=[
 'single360 single300 pair400 pit340 up320 single300 gap360 down400',
 'pair280 single360 pit300 pair380 up300 gap280 single340 down420',
 'single280 single320 pair360 up280 pair340 up300 gap340 down360 single320 down400',
 'pit300 pair340 single280 pair400 up280 gap320 pair360 down380 pit300 pair420'
]
// One symbol per jump. The suffix selects the run-up to the next jump.
const types={s:'single',d:'pair',p:'pit',g:'gap',u:'up',v:'down'}
function phrase(pattern){
 return pattern.split(' ').map(t=>types[t[0]]+(t[0]==='v'?380:({'+':420,'-':280,'.':300}[t[1]]||340)))
}
const levels=[
 {name:'THE YARD',notes:score.join(' ').split(' ')},
 {name:'OVERPASS',notes:phrase('s u- s g u. d v p v s. d+ u g- u s- s v g v d+ p u- g. d v u u- p v d v s- d g+ u. d v d')},
 {name:'DOUBLE TIME',notes:phrase('s- s- d+ d. p d s- d. g d+ u- d. s- d v d- s. p d+ d. g- d u- d g. d v s- d- s d. d+ p- d. s- s- d+ d- d')},
 {name:'LAST TRAIN',notes:phrase('p. s- d u- g. u- d v s- p v d. d+ u- u- g. d v p. d v s- d- d+ g. u- p d. u- d v d v p- s. d- s- d. g u- d- g v d. p- d- d')}
]
function append(notes){
 for(const token of notes){
  const kind=token.slice(0,-3)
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
 const patterns=['s g s p s','u s g v s','s d s p g','u g u s v g v','d g d p s','s u d p v d','d d g u d v','u d u g d v d v']
 const n=Math.min(patterns.length,3+chunk)
 const block=patterns[Math.floor(random()*n)].split(' ')
 const tight=Math.min(.65,chunk*.07)
 append(phrase(block.map(c=>c+(random()<tight?'-':random()<.4?'.':'')).join(' ')))
 chunk++
}
function loadCourse(notes,rng=Math.random){
 start=-800;height=0;mark=540;chunk=0;random=rng
 roads.length=cones.length=cues.length=0
 if(notes){append(notes);finish=mark}
 else{extend();finish=Infinity}
 roads.push({a:start,b:finish+1200,h:height})
}
function grow(x){
 if(mark-x>1400)return
 roads.pop()
 extend()
 roads.push({a:start,b:Infinity,h:height})
 while(roads.length>1&&roads[0].b<x-900)roads.shift()
 while(cones.length&&cones[0].x<x-900)cones.shift()
 while(cues.length&&cues[0]<x-900)cues.shift()
}
loadCourse(levels[0].notes)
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
 if(p.on&&!ground){p.on=false;p.t=flight/2;p.base=p.y-peak}
 if(!p.on){
  p.t+=dt
  let f=p.t/flight
  p.y=p.base+4*peak*f*(1-f)
 }
 if(ground&&p.y<=ground.h+1e-7){
  if(prev<ground.h-.01){p.state='crash';return}
  if(!p.on){fx('land')}
  p.y=ground.h;p.on=true
 }
 for(let c of cones){
  let dy=Math.max(0,p.y-c.h)
  if(dy<60&&Math.abs(c.x-p.x)<32+25-20*dy/60){p.state='crash';return}
 }
 if(p.y< -85)p.state='crash'
 if(p.x>=finish)p.state='won'
}
if(typeof module!=='undefined')module.exports={fresh,step,cues,cones,roads,get finish(){return finish},loadCourse,levels,phrase,blend,dt,bufferTime,speed}
