// Keep continuous motion on the browser's animation timeline. Touch events can
// delay canvas presentation on iOS even if the game finishes drawing on time.
const stage=document.getElementById('stage')
const scene=document.getElementById('scene')
const layers=(()=>{
 const stride=1280 // wider than the widest viewport, with room to repaint offscreen
 const nodes=new Map(),scrolls=[],tiles=[]
 let enabled=!!(scene.animate&&document.timeline)&&!new URLSearchParams(location.search).has('canvas')
 let layout,airTime,arc,dustVisible=false

 function layer(name,x,y,w,h){
  let node=nodes.get(name)
  if(!node){
   node=document.createElement('canvas')
   node.dataset.layer=name
   nodes.set(name,node)
   scene.append(node)
  }
  const pw=Math.ceil(w*scale),ph=Math.ceil(h*scale)
  if(node.width!==pw)node.width=pw
  if(node.height!==ph)node.height=ph
  Object.assign(node.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'})
  const context=node.getContext('2d')
  if(!context)throw new Error('No canvas available for '+name)
  context.setTransform(pw/w,0,0,ph/h,0,0)
  context.clearRect(0,0,w,h)
  return node
 }
 function paint(node,fn){
  const previous=g
  g=node.getContext('2d')
  g.save()
  try{fn()}finally{g.restore();g=previous}
 }
 function scroll(node,start,length,rate,phase,now){
  const ms=1000/(speed*rate)
  const animation=node.animate([
   {transform:'translate3d('+start+'px,0,0)'},
   {transform:'translate3d('+(start-length)+'px,0,0)'}
  ],{duration:length*ms,iterations:Infinity,delay:-(phase%length)*ms})
  scrolls.push(animation)
  animation.startTime=now
 }
 function background(name,draw,now){
  const {strip,width,y,height,rate}=draw
  const node=layer(name,0,y,Math.ceil(width+W)+1,height)
  paint(node,()=>{
   g.drawImage(strip,0,0,width+.5,height)
   g.drawImage(strip,width,0,width+.5,height)
  })
  scroll(node,0,width,rate,viewX*rate,now)
 }
 function start(now){
  layout=viewport
  scene.style.width=W+'px'
  scene.style.height=H+'px'
  scene.style.transform='scale('+viewport.css+')'
  scene.hidden=false
  background('sky',skyline,now)
  background('wall',wall,now)
  for(let i=0;i<2;i++){
   const node=layer('road'+i,-1,0,stride+2,H)
   tiles.push({node,index:-1})
   scroll(node,stride,2*stride,1,viewX+(1-i)*stride,now)
  }
  layer('rider',X-74,floor-112,118,112)
  layer('dust',X-132,0,176,H)
  const button=layer('pause',W-51,0,51,51)
  paint(button,()=>{g.translate(51-W,0);hud()})
 }
 function refreshTerrain(){
  // The two canvases alternate. Redraw each only after it has moved off
  // the left edge. One unit of overlap hides fractional pixel seams.
  const first=Math.floor(viewX/stride)
  for(let i=first;i<=first+1;i++){
   const tile=tiles[i%2]
   if(tile.index===i)continue
   tile.index=i
   if(endless)grow(p.x,(i+1)*stride-p.x+400)
   paint(tile.node,()=>{
    g.clearRect(0,0,stride+2,H)
    terrain(roads,beams,cones,finish,X-i*stride+1,stride+2)
   })
  }
 }
 function lift(y){return 'translate3d(0,'+(-y)+'px,0)'}
 function updateRider(now){
  const node=nodes.get('rider')
  const t=p.on?-1:p.t
  const newFlight=t>=0&&(airTime===undefined||airTime<0||t<airTime)
  const grounded=p.on&&airTime!==t
  if(newFlight||grounded||(airTime<flight&&t>=flight)){
   paint(node,()=>{
    g.clearRect(0,0,118,112)
    drawRider(74,112,t>=0&&t<flight)
   })
  }
  if(newFlight){
   arc?.cancel()
   // Two quadratic segments match the simulation, including a fall from
   // a ledge. Stop at the predicted surface while waiting for the next tick.
   const rise=landingRise(p),duration=flight*(1+Math.sqrt(1-rise/peak))/2
   node.style.transform=lift(p.base+rise)
   arc=node.animate([
    {transform:lift(p.base),easing:'cubic-bezier(.333333,.666667,.666667,1)'},
    {transform:lift(p.base+peak),offset:flight/(2*duration),easing:'cubic-bezier(.333333,0,.666667,.333333)'},
    {transform:lift(p.base+rise)}
   ],{duration:1000*duration,fill:'backwards'})
   arc.startTime=now-1000*(t-dt+acc)
  }else if(grounded){
   // At the first grounded tick the interpolated rider can still be a
   // fraction of a frame above the deck. Finish that fraction smoothly.
   node.style.transform=lift(p.y)
  }
  airTime=t
 }
 function stop(){
  if(!layout)return
  for(const animation of scrolls)animation.cancel()
  arc?.cancel();arc=null
  scrolls.length=tiles.length=0
  airTime=undefined;dustVisible=false;layout=null
  scene.hidden=true
 }
 function render(now){
  if(!enabled)return false
  try{
   if(layout!==viewport){stop();start(now)}
   refreshTerrain()
   updateRider(now)
   if(dustVisible||dust.length){
    paint(nodes.get('dust'),()=>{
     g.clearRect(0,0,176,H)
     g.translate(132-X,0)
     drawDust()
    })
    dustVisible=dust.length>0
   }
   return true
  }catch(error){
   console.warn('Using single-canvas rendering',error)
   stop();enabled=false
   scene.replaceChildren();nodes.clear()
   return false
  }
 }
 return {render,stop,get active(){return !!layout}}
})()
