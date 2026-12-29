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
// Custom sections start with their original run-up and leave a flat run-out.
// Join the two street spans to avoid drawing a seam at the boundaries.
let endlessSections=[]
function appendSection(map){
 const offset=mark
 for(let i=0;i<map.roads.length;i++){
  const r=map.roads[i]
  const a=i?r.a+offset:start
  if(i===map.roads.length-1)start=a
  else roads.push({...r,a,b:r.b+offset})
 }
 for(const c of map.cones)cones.push({...c,x:c.x+offset})
 for(const b of map.beams)beams.push({...b,x:b.x+offset})
 mark=offset+map.finish+140
}
// Endless sections all begin and end at street height.
function extend(){
 if(endlessSections.length&&chunk%3===1){
  appendSection(endlessSections[Math.floor(random()*endlessSections.length)])
  chunk++
  return
 }
 const patterns=['s h w p s','u s g v p','s t s d','h g u s v d','g d h p s','s b d','d h t w','b s u d v h']
 const n=Math.min(patterns.length,3+chunk)
 const block=patterns[Math.floor(random()*n)].split(' ')
 const tight=Math.min(.65,chunk*.07)
 append(phrase(block.map(c=>c+(random()<tight?'-':random()<.4?'.':'')).join(' ')))
 chunk++
}
function loadCourse(notes,rng=Math.random,sections=[]){
 endlessSections=sections
 start=-800;height=0;mark=540;chunk=0;random=rng
 roads.length=cones.length=cues.length=beams.length=0
 if(notes){append(notes);finish=mark}
 else{extend();finish=Infinity}
 roads.push({a:start,b:finish+1200,h:height})
}
function grow(x){
 if(mark-x>1400 && (endlessSections.length||cues.at(-1)>x+500))return
 roads.pop()
 extend()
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
 // A column is encoded by ordinary crates sharing a center and support.
 // Their order in the line is bottom to top, including after a link round trip.
 const stacks=new Map(),level=new Map()
 for(const o of items)if(o.type==='wood'){
  const key=(o.mount||0)+':'+o.x
  const n=stacks.get(key)||0
  level.set(o,n)
  stacks.set(key,n+1)
 }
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
  const depth=wood?(level.get(wood)+1)*crateSize:0
  const h=(deck?.h||0)+depth
  const id=wood?.x??deck?.x
  const last=spans.at(-1)
  if(last&&last.b===a&&last.h===h&&last.wood===!!wood&&(!wood||last.id===id))last.b=b
  else spans.push({a,b,h,id,wood:!!wood,depth})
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
   if(r)h=r.h-r.depth
  }else{
   // Older maps chose the cone's surface automatically.
   h=coneSupport(o.x,spans,o.mount===undefined?bars:[])
  }
  if(h===undefined)continue
  if(o.type==='wood')h+=level.get(o)*crateSize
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
// Source-pixel contours shared with the sprite clips in game.js.
const riderOutline=[
 190,0,206,1,220,6,233,11,244,20,249,28,253,27,258,32,269,53,269,60,
 266,62,280,69,287,69,287,72,282,75,272,75,287,86,285,88,274,88,269,86,
 276,93,274,97,265,95,254,87,253,90,258,99,258,103,255,107,249,109,
 248,116,243,122,241,130,237,134,227,135,207,126,204,127,201,139,193,148,
 190,153,174,171,198,161,220,154,236,153,251,159,259,168,264,179,265,194,
 262,206,249,234,249,254,245,262,236,268,232,268,231,277,239,282,240,287,
 250,292,256,297,260,306,261,315,282,305,289,305,294,309,296,316,290,326,
 282,335,274,342,263,347,250,349,252,358,251,364,248,370,240,377,233,380,
 223,380,215,376,209,370,205,362,205,351,94,352,94,361,91,370,85,376,
 78,380,71,382,62,380,55,375,49,367,47,358,49,351,38,350,22,344,12,336,
 6,328,1,318,2,312,6,308,13,308,33,316,44,318,47,303,52,294,45,290,
 43,286,35,284,33,275,24,269,19,259,15,258,11,252,10,241,14,232,6,224,
 2,214,1,202,4,190,11,175,23,158,26,143,34,130,44,120,59,113,80,107,
 70,104,68,96,75,78,82,73,94,74,92,66,97,60,112,56,133,57,143,60,
 145,41,150,28,163,13,177,6
]
const coneOutline=[76,0,99,0,105,3,108,8,168,177,179,177,187,182,189,203,
 0,203,0,193,3,181,7,178,16,177,65,9,71,2]
// Convert the same vertices used by the canvas to game units once. Each
// edge stores its bounds so distant edges need no intersection math.
function outline(points,sw,sh,w,h){
 const edges=[]
 for(let i=0,j=points.length-2;i<points.length;j=i,i+=2){
  const x=(points[j]/sw-.5)*w,y=(1-points[j+1]/sh)*h
  const endX=(points[i]/sw-.5)*w,endY=(1-points[i+1]/sh)*h
  edges.push({x,y,dx:endX-x,dy:endY-y,left:Math.min(x,endX),right:Math.max(x,endX),
   bottom:Math.min(y,endY),top:Math.max(y,endY)})
 }
 return edges
}
const riderEdges=outline(riderOutline,296,382,86,riderHeight)
const coneEdges=outline(coneOutline,189,203,58,62)
function inside(edges,x,y){
 let odd=false
 for(const e of edges){
  if(y>=e.bottom&&y<e.top&&x<e.x+(y-e.y)*e.dx/e.dy)odd=!odd
 }
 return odd
}
function hitsBox(p,left,right,bottom,top){
 left-=p.x;right-=p.x;bottom-=p.y;top-=p.y
 if(right<=-43||left>=43||top<=0||bottom>=riderHeight)return false
 for(const e of riderEdges){
  if(e.right<=left||e.left>=right||e.top<=bottom||e.bottom>=top)continue
  // Clip the edge to the box's vertical range, then test horizontal overlap.
  if(!e.dy)return true
  const a=e.x+(Math.max(bottom,e.bottom)-e.y)*e.dx/e.dy
  const b=e.x+(Math.min(top,e.top)-e.y)*e.dx/e.dy
  if(Math.max(a,b)>left&&Math.min(a,b)<right)return true
 }
 return inside(riderEdges,(left+right)/2,(bottom+top)/2)
}
function hitsCone(p,c){
 const dx=c.x-p.x,dy=c.h-p.y
 if(Math.abs(dx)>=72||dy<=-62||dy>=riderHeight)return false
 for(const a of riderEdges){
  if(a.top<=dy||a.bottom>=dy+62||a.right<=dx-29||a.left>=dx+29)continue
  for(const b of coneEdges){
   if(a.top<dy+b.bottom||a.bottom>dy+b.top||a.right<dx+b.left||a.left>dx+b.right)continue
   // Intersect the two finite edge segments in rider-local coordinates.
   const det=a.dx*b.dy-a.dy*b.dx
   if(!det)continue
   const x=dx+b.x-a.x,y=dy+b.y-a.y
   const t=(x*b.dy-y*b.dx)/det,u=(x*a.dy-y*a.dx)/det
   if(t>=0&&t<=1&&u>=0&&u<=1)return true
  }
 }
 return inside(riderEdges,dx,dy+30)
}
function hitsBeam(p,b){
 const l=b.x-b.w/2,r=b.x+b.w/2
 if(b.wood)return hitsBox(p,l,r,b.h-crateSize,b.h)
 return hitsBox(p,l,r,b.h-9,b.h)||hitsBox(p,l,r,b.h-beamDepth,b.h-34)||
  hitsBox(p,l+5,r-5,b.h-34,b.h-9)
}
const rearWheel=(71/296-.5)*86,frontWheel=(228/296-.5)*86
const liveCourse={roads,beams,cones,get finish(){return finish}}
function step(p,held,fx=()=>{},course=liveCourse){
 const {roads,beams,cones,finish}=course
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
  if(r.a>p.x+frontWheel)break
  if(r.b>=p.x+rearWheel&&r.h<=prev+.01&&(!ground||r.h>ground.h))ground=r
 }
 // A beam supports the wheels only when approached from above.
 for(const b of beams){
  if(b.x-b.w/2<=p.x+frontWheel&&b.x+b.w/2>=p.x+rearWheel&&prev>=b.h-.01&&(!ground||b.h>ground.h))ground=b
 }
 const surface=ground?.h
 if(p.on&&(!ground||surface<p.y-.01)){p.on=false;p.t=flight/2;p.base=p.y-peak}
 if(!p.on){
  p.t+=dt
  let f=p.t/flight
  p.y=p.base+4*peak*f*(1-f)
 }
 if(!p.on&&ground&&p.y<=surface+1e-7){
  fx('land')
  p.y=surface;p.on=true
 }
 for(const r of roads){
  if(r.a>=p.x+43)break
  if(hitsBox(p,r.a,r.b,-Infinity,r.h)){p.state='crash';return}
 }
 for(const b of beams)if(hitsBeam(p,b)){p.state='crash';return}
 for(const c of cones)if(hitsCone(p,c)){p.state='crash';return}
 if(p.y< -85)p.state='crash'
 if(p.x>=finish)p.state='won'
}
if(typeof module!=='undefined')module.exports={crateSize,hitsBox,hitsCone,hitsBeam,upgradePiece,frameClock,beams,compileMap,loadMap,fresh,step,cues,cones,roads,get finish(){return finish},loadCourse,levels,phrase,blend,dt,bufferTime,speed}
