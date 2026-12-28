const speed=400, flight=.7, peak=101, cones=[], roads=[], cues=[]
const dt=1/120, bufferTime=.05
let start=-800,height=0,mark=540
// Distances after each obstacle. A 280-unit interval allows an immediate rebound.
const score=[
 'single360 single300 pair400 pit340 up320 single300 gap360 down400',
 'pair280 single360 pit300 pair380 up300 gap280 single340 down420',
 'single280 single320 pair360 up280 pair340 up300 gap340 down360 single320 down400',
 'pit300 pair340 single280 pair400 up280 gap320 pair360 down380 pit300 pair420'
]
for(const phrase of score){
 for(const token of phrase.split(' ')){
  const kind=token.slice(0,-3)
  cues.push(mark-speed*flight/2)
  if(kind==='single'||kind==='pair'){
   for(let offset of kind==='pair'?[-32,32]:[0])cones.push({x:mark+offset,h:height})
  }else{
   const half={pit:125,gap:113,up:91,down:105}[kind]
   roads.push({a:start,b:mark-half,h:height})
   start=mark+half
   height+=kind==='up'?38:kind==='down'?-38:0
  }
  mark+=Number(token.slice(-3))
 }
}
const finish=mark
roads.push({a:start,b:finish+1200,h:height})
function fresh(){return {x:0,y:0,t:0,base:0,on:true,buffer:0,state:'run'}}
function step(p,held,fx=()=>{}){
 if(p.state!=='run')return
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
if(typeof module!=='undefined')module.exports={fresh,step,cues,cones,roads,finish,dt,bufferTime,speed}
