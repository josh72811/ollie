const canvas=document.querySelector('canvas')
let g=canvas.getContext('2d',{alpha:false})
const H=340,floor=309,ink='#161514',cream='#fff4e6',orange='#fc6907'
let W,X,scale,p=fresh(),mode='ready',held=false,attempt=1,best=0,timer=0,dust=[],muted=false
try{best=Number(localStorage.ollieYardV3)||0;muted=localStorage.ollieMuted==='yes'}catch{}
let portrait=false,courseTitle='01 / THE YARD',bestKey='ollieYardV3',endless=false,customRide=false
let prevX=0,prevY=0,viewX=0,riderLift=0
let viewport,idleFrame,touchScreen=navigator.maxTouchPoints>0
// Optional local phone check. Sample callback gaps without reading canvas
// pixels or updating the DOM while riding. Only summarize on pause.
const flags=new URLSearchParams(location.search)
const slide=flags.has('slide')
const probe=flags.has('probe')?{
 start:0,phase:-1,previous:0,results:[[],[],[]],
 titles:['HANDS OFF','TAP REPEATEDLY','AUTO JUMPS  /  HANDS OFF']
}:null
const motion=flags.has('motion')||probe?
 {intervals:new Float32Array(1800),frames:0,jumps:0,resizes:0,previous:0}:null
function motionReport(){
 const times=motion.intervals.slice(0,Math.min(motion.frames,motion.intervals.length)).sort()
 if(!times.length)return
 const typical=times[Math.floor(times.length/2)]
 const slow=times.filter(ms=>ms>typical*1.5).length
 rect(W/2-175,38,350,52,ink)
 label(motion.jumps+' JUMPS   /   '+motion.resizes+' RESIZES   /   '+Math.round(1000/typical)+' FPS MEDIAN',W/2,59,12,cream)
 label(slow+' LONG FRAMES OF '+times.length+'   /   '+Math.round(times.at(-1))+' MS MAX GAP',W/2,78,12,orange)
}
// In this test there are no playfield listeners, no audio context and no
// controls. Compare physical taps with the same road and automatic jumps.
function startProbe(){
 pad.hidden=true
 probe.start=performance.now()
 probe.phase=-1;probe.previous=0
 for(const samples of probe.results)samples.length=0
 reset()
}
function sampleProbe(){
 const now=performance.now()
 const phase=Math.floor((now-probe.start-1500)/5000)
 if(phase>=3){
  probe.phase=3
  pause()
  return
 }
 if(phase>=0&&phase===probe.phase)probe.results[phase].push(now-probe.previous)
 probe.previous=now
 probe.phase=phase
 held=phase===2
}
function probeHud(){
 if(probe.phase<3){
  rect(W/2-135,16,270,32,ink)
  label(probe.titles[probe.phase]||'GET READY',W/2,37,15,cream)
  return
 }
 const names=['ROLL','TAP ONLY','AUTO JUMPS']
 rect(W/2-181,60,362,204,ink)
 label('TOUCH TEST',W/2,93,23,cream)
 label('5 SEC EACH',W/2-155,122,11,orange,'left')
 label('LATE / TOTAL',W/2+20,122,11,orange)
 label('MAX GAP',W/2+116,122,11,orange)
 const baseline=probe.results[0].slice().sort((a,b)=>a-b)
 const median=baseline[Math.floor(baseline.length/2)]
 probe.results.forEach((samples,i)=>{
  const y=148+i*25
  const late=samples.filter(ms=>ms>median*1.5).length
  label(names[i],W/2-155,y,14,cream,'left')
  label(late+' / '+samples.length,W/2+20,y,14,cream)
  label(Math.round(Math.max(0,...samples))+' ms',W/2+116,y,14,cream)
 })
 label('BASELINE '+Math.round(median)+' ms   /   '+motion.resizes+' RESIZES',W/2,235,12,orange)
}
function resetTransform(){
 g.setTransform(canvas.width/W,0,0,canvas.height/H,0,0)
}
function resize(){
 const w=innerWidth,h=innerHeight
 if(!w||!h)return
 const rotated=w<h
 // Safari can change the viewport when its toolbars move. On touch screens
 // keep the same backing store and screen origin through the entire ride.
 if(viewport&&rotated===portrait){
  const dx=Math.abs(w-viewport.w),dy=Math.abs(h-viewport.h)
  if(!dx&&!dy&&viewport.dpr===devicePixelRatio)return
  if(['run','exit','crash'].includes(mode)&&(touchScreen||!dx))return
 }
 idleFrame=null
 if(motion&&mode==='run')motion.resizes++
 portrait=rotated
 const width=Math.max(innerWidth,innerHeight),height=Math.min(innerWidth,innerHeight)
 const style=document.documentElement.style
 style.setProperty('--turn',portrait?'90deg':'0deg')
 style.setProperty('--editfit',Math.min(2,width/658,height/329))
 style.setProperty('--fit',Math.min(1.35,width/575,height/333))
 W=Math.max(570,Math.min(880,H*width/height))
 X=W*.254
 const css=Math.min(width/W,height/H)
 scale=Math.min(1.6,css*devicePixelRatio)
 const pixelsW=Math.round(W*scale),pixelsH=Math.round(H*scale)
 if(canvas.width!==pixelsW)canvas.width=pixelsW
 if(canvas.height!==pixelsH)canvas.height=pixelsH
 canvas.style.width=W*css+'px';canvas.style.height=H*css+'px'
 const cw=css*(portrait?H:W),ch=css*(portrait?W:H)
 viewport={w,h,dpr:devicePixelRatio,left:(w-cw)/2,top:(h-ch)/2,cw,ch}
 canvas.style.left=w/2+'px';canvas.style.top=h/2+'px'
 resetTransform()
}
resize();onresize=resize
const art=new Image(),ride=new Image()
art.src='ollie-preview.png';ride.src='ride.png'
const soundFiles={pop:'takeoffs.wav',air:'air.wav',land:'land.wav',roll:'roll.wav'}
let ac,music,rolling,buffers={}
const songs=[
 ['SIDEWALK KEYS','Piano / 90 BPM','music/sidewalk-keys.mp3'],
 ['THE YARD','Lo-fi / 96 BPM','music/yard-variation.mp3'],
 ['MUSIC OFF','Skate sounds only',null]
]
const options=document.querySelector('dialog'),tracks=document.querySelector('#tracks')
let selected=0,choice=0,playing=-1,track,request=0,preview=false
try{
 // Legacy indices 2 and 3 were the demo and Music Off.
 const legacyChoice=[0,1,1,2][Number(localStorage.ollieSong)]
 const saved=localStorage.ollieSongTitle
 selected=saved?Math.max(0,songs.findIndex(([title])=>title===saved)):(legacyChoice??0)
}catch{}
const decoded=new Map()
async function switchSong(i){
 const token=++request
 if(playing===i)return
 const file=songs[i][2]
 if(file&&!decoded.has(i)){
  decoded.set(i,fetch(file).then(r=>r.arrayBuffer()).then(data=>ac.decodeAudioData(data)))
 }
 const b=file?await decoded.get(i):null
 if(token!==request)return
 if(track){track.stop();track.disconnect();track=null}
 playing=i;buffers.beat=b
 if(!b)return
 track=ac.createBufferSource()
 track.buffer=b;track.loop=true
 track.connect(music);track.start()
}
function highlight(){
 Array.from(tracks.children).forEach((button,i)=>button.setAttribute('aria-pressed',String(i===choice)))
}
function openOptions(){
 if(mode==='run')pause()
 if(!['ready','pause','won'].includes(mode))return
 options.querySelector('header small').textContent=muted?'SOUND MUTED':'SOUNDTRACK'
 choice=selected;preview=false;highlight()
 options.showModal()
 tracks.children[choice].focus()
}
function closeOptions(commit){
 if(commit){
  selected=choice
  try{localStorage.ollieSongTitle=songs[selected][0]}catch{}
 }
 preview=false;options.close()
 if(ac)switchSong(selected)
}
songs.forEach(([title,description],i)=>{
 const button=document.createElement('button')
 button.innerHTML=title+'<small>'+description+'</small>'
 button.onclick=()=>{
  unlock();choice=i;preview=true;highlight()
  switchSong(i)
 }
 tracks.append(button)
})
options.oncancel=e=>{e.preventDefault();closeOptions(false)}
document.querySelector('#cancel').onclick=()=>closeOptions(false)
document.querySelector('#done').onclick=()=>closeOptions(true)
async function unlock(){
 if(!window.AudioContext)return
 if(ac){if(ac.state!=='running')ac.resume();return}
 ac=new AudioContext();ac.resume()
 music=ac.createGain();music.gain.value=0;music.connect(ac.destination)
 switchSong(selected)
 for(let k of ['roll','pop','land','air']){
  let b=buffers[k]=await ac.decodeAudioData(await (await fetch(soundFiles[k])).arrayBuffer())

  if(k==='roll'){
   let s=ac.createBufferSource();s.buffer=b;s.loop=true;s.loopStart=2.99;s.loopEnd=4.66
   rolling=ac.createGain();rolling.gain.value=0;s.connect(rolling).connect(ac.destination);s.start(0,3.1)
  }else prepareSample(k)
 }
}
const pops=[.192,1.952,3.962]
let previousPop=-1,wind
// Build one-shot voices after decoding or playback, outside the jump frame.
const voices={}
function prepareSample(key){
 const source=ac.createBufferSource(),gain=ac.createGain()
 source.buffer=buffers[key]
 source.connect(gain).connect(ac.destination)
 source.onended=()=>{
  source.disconnect();gain.disconnect()
  if(!voices[key])prepareSample(key)
 }
 voices[key]={source,gain}
}
function sample(key,offset,length,rate,level){
 if(!buffers[key]||muted)return
 if(!voices[key])prepareSample(key)
 const {source,gain}=voices[key]
 voices[key]=null
 source.playbackRate.value=rate
 gain.gain.value=level
 source.start(0,offset,length)
 return gain
}
function quietWind(){
 if(wind)wind.gain.setTargetAtTime(0,ac.currentTime,.012)
 wind=null
}
function effect(k){
 quietWind()
 if(k==='pop'){
  const skip=previousPop<0?3:2
  previousPop=(previousPop+1+Math.floor(Math.random()*skip))%pops.length
  sample('pop',pops[previousPop],.18,.86+Math.random()*.2,.34+Math.random()*.09)
  // Place the strongest part of the breeze near the top of the arc.
  wind=sample('air',.11,.54,.87+Math.random()*.13,.63+Math.random()*.16)
 }else sample('land',.148,.28,.95+Math.random()*.09,.59)
}
function spray(n){
 for(let i=0;i<n;i++)dust.push({x:riderX()+Math.random()*70-36,y:floor-p.y-6,vx:Math.random()*170-210,vy:-Math.random()*120,r:Math.random()*2+.4,life:.15+Math.random()*.23})
}
function fx(k){
 if(motion&&k==='pop')motion.jumps++
 effect(k);spray(k==='pop'?6:11)
}
function save(){try{localStorage[bestKey]=best;localStorage.ollieMuted=muted?'yes':'no'}catch{}}
function reset(){
 pad.onclick=null
 quietWind();clock(0,false);acc=0;prevX=prevY=viewX=riderLift=0
 if(endless)loadCourse(null)
 p=fresh();mode='run';held=false;dust=[];timer=0
}
function pause(){
 if(mode==='run'){quietWind();mode='pause';held=false;resize()}
 else if(mode==='pause'){last=performance.now();mode='run'}
 if(!probe)pad.onclick=mode==='pause'?menuPress:null
}
function overLevels(x,y){return ['ready','pause','won'].includes(mode)&&Math.abs(x-W*.6)<91&&Math.abs(y-(mode==='ready'?266:237))<22}
function pauseAction(x,y){
 if(mode!=='pause'||Math.abs(y-281)>19||Math.abs(x-W*.6)>103)return null
 return x<W*.6?'sound':'options'
}
function toggleSound(){
 muted=!muted
 if(muted)quietWind()
 save()
}
function press(x,y){
 if(mode==='run'){
  if(y<51&&x>W-51)pause()
  else{held=true;p.buffer=bufferTime}
  return
 }
 if(pauseAction(x,y))return
 if(!ac||ac.state!=='running')unlock().catch(()=>{})
 if(overLevels(x,y))return
 if(mode==='ready'||mode==='won'){attempt=1;reset();return}
 if(mode==='pause'){pause();return}
}
function coords(e){
 const {left,top,cw,ch}=viewport
 const u=(e.clientX-left)/cw,v=(e.clientY-top)/ch
 return portrait?[v*W,(1-u)*H]:[u*W,v*H]
}
function menuPress(e){
 if(menuMode!==mode)return
 menuMode=null
 const [x,y]=coords(e)
 const action=pauseAction(x,y)
 if(action==='options'){openOptions();return}
 if(action==='sound'){toggleSound();return}
 if(overLevels(x,y)){
  if(customRide)openEditor(slot);else openRoutes()
 }else press(x,y)
}
// The drawing surface never participates in hit testing. Only menu screens
// use native click activation, so a release can't click through a new dialog.
const pad=document.getElementById('inputPad')
let contact=null,menuMode=null,anchor=0
function slideY(e){return portrait?-e.clientX:e.clientY}
function inputDown(e){
 if(e.target!==pad||!e.isPrimary||e.button!==0||contact!==null)return
 if(e.pointerType==='touch')touchScreen=true
 menuMode=mode==='run'?null:mode
 if(menuMode)return
 contact=e.pointerId
 const {left,top,cw,ch}=viewport
 const inPause=portrait?
  e.clientY>top+ch*(1-51/W)&&e.clientX>left+cw*(1-51/H):
  e.clientX>left+cw*(1-51/W)&&e.clientY<top+ch*51/H
 if(inPause){pause();return}
 if(slide){anchor=slideY(e);return}
 held=true
 p.buffer=bufferTime
}
function inputEnd(e){
 if(contact!==e.pointerId)return
 contact=null
 held=false
}
function inputSlide(e){
 if(e.pointerId!==contact||mode!=='run'||menuMode)return
 const y=slideY(e)
 if(held){
  anchor=Math.min(anchor,y)
  if(y-anchor>=24){held=false;anchor=y}
 }else{
  anchor=Math.max(anchor,y)
  if(anchor-y>=24){held=true;p.buffer=bufferTime;anchor=y}
 }
}
if(!probe){
 addEventListener('pointerdown',inputDown,{passive:true})
 addEventListener('pointerup',inputEnd,{passive:true})
 addEventListener('pointercancel',inputEnd,{passive:true})
 if(slide)addEventListener('pointermove',inputSlide,{passive:true})
}
onkeydown=e=>{
 if(probe||e.repeat||options.open||routes.open)return
 if(e.code==='KeyL'){unlock();openRoutes();return}
 if(e.code==='KeyO'){openOptions();return}
 if(['Space','ArrowUp','KeyW','Enter'].includes(e.code)){e.preventDefault();press(0,100)}
 if(e.code==='Escape'||e.code==='KeyP'){ac?.resume();pause()}
 if(e.code==='KeyM')toggleSound()
 if(e.code==='KeyR'){unlock().catch(()=>{});attempt++;reset()}
}
onkeyup=e=>{if(['Space','ArrowUp','KeyW','Enter'].includes(e.code))held=false}
onblur=()=>{if(mode==='run')pause();contact=menuMode=null;held=false;if(rolling){rolling.gain.value=0;volume=-1}}
if(probe)onfocus=()=>{if(mode==='pause'&&probe.phase<3)startProbe()}
document.onvisibilitychange=()=>{if(document.hidden){onblur();ac?.suspend()}}
function rect(x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h)}
function label(s,x,y,size,c=ink,align='center'){
 g.fillStyle=c;g.textAlign=align;g.font='900 italic '+size+'px Arial, sans-serif';g.fillText(s,x,y)
}
// Clip each source only once. Blit the small transparent sprite at subpixel coordinates.
const sprites=new Map()
function cut(img,path,sx,sy,sw,sh,x,y,w,h){
 if(!sprites.has(path)){
  const c=document.createElement('canvas')
  c.width=sw;c.height=sh
  const ctx=c.getContext('2d')
  ctx.translate(-sx,-sy);ctx.clip(path);ctx.drawImage(img,0,0)
  sprites.set(path,c)
 }
 g.drawImage(sprites.get(path),x,y,w,h)
}
const rider=new Path2D('M307 648 Q304 618 342 575 L375 540 Q366 490 451 496 Q462 433 525 441 Q568 447 581 502 L600 516 575 540 551 572 507 585 532 594 Q588 584 564 668 L547 712 571 748 Q605 733 602 760 L555 789 Q554 826 528 823 Q502 824 500 792 L401 792 Q397 825 376 823 Q351 822 351 790 Q299 779 306 749 L349 749 352 731 Q307 719 307 648Z')
const hazard=new Path2D('M608 869 L611 844 625 842 674 672 Q681 660 711 669 L778 843 794 846 797 869 Z')
const flicks=new Path2D('M-48 -17 Q-66 -28 -69 -25 Q-70 -22 -48 -17 M-49 -13 Q-72 -16 -72 -12 Q-71 -9 -49 -13 M-48 -9 Q-67 -5 -65 -2 Q-63 1 -48 -9')
const jumpMarks=document.createElement('canvas')
jumpMarks.width=84;jumpMarks.height=96
const marks=jumpMarks.getContext('2d')
marks.setTransform(3,0,0,3,74*3,30*3)
marks.fillStyle=ink;marks.fill(flicks)
function riderX(){return X+(mode==="exit"?speed*timer:0)}
function skater(){
 g.save();g.translate(riderX(),floor-riderLift)

 cut(ride,rider,306,441,296,382,-43,-112,86,112)
 if(!p.on&&p.t<flight)g.drawImage(jumpMarks,-74,-30,28,32)
 g.restore()
}
function cone(x,h=0){cut(art,hazard,608,666,189,203,x-29,floor-h-62,58,62)}
// Compose the entire two-panel repeat once, including the cover over the mirrored tag.
function backdrop(sx,sy,sw,sh,y,h,rate,cover=false){
 const strip=document.createElement('canvas')
 strip.width=sw*2;strip.height=sh
 const ctx=strip.getContext('2d')
 // Leave headroom above the buildings and exclude the old logo's underline.
 const sky=cover?0:60
 if(sky){
  strip.height=sh+sky
  for(let x=0;x<strip.width;x+=280)ctx.drawImage(art,717,62,280,47,x,0,280,sky)
  ctx.translate(0,sky)
 }
 ctx.drawImage(art,sx,sy,sw,sh,0,0,sw,sh)
 if(sky)ctx.drawImage(art,710,100,98,14,0,0,98,14)
 ctx.save();ctx.translate(2*sw,0);ctx.scale(-1,1)
 ctx.drawImage(art,sx,sy,sw,sh,0,0,sw,sh)
 if(sky)ctx.drawImage(art,710,100,98,14,0,0,98,14)
 ctx.restore()
 if(cover)ctx.drawImage(art,744,413,416,247,sw,72,416,248)
 const width=2*sw*h/(sh+sky), drawHeight=cover?H-y:h
 return distance=>{
  const offset=(distance*rate)%width
  for(let x=-offset;x<W;x+=width){
   g.drawImage(strip,x,y,width+.5,drawHeight+.5)
  }
 }
}
let skyline,wall
// Print once at high resolution so the grain stays attached to the scenery.
const prints=new Map()
function print(key,x,y,w,h,paint){
 g.drawImage(stencil(key,w,h,paint),x,y,w,h)
}
function stencil(key,w,h,paint){
 if(!prints.has(key)){
  const c=document.createElement('canvas')
  c.width=w*3;c.height=h*3
  const ctx=c.getContext('2d')
  ctx.scale(3,3)
  let seed=817
  const rnd=()=>((seed=seed*16807%2147483647)/2147483647)
  function fill(path,color=ink){ctx.fillStyle=color;ctx.fill(new Path2D(path))}
  ctx.save();paint(ctx,fill,rnd);ctx.restore()
  ctx.globalCompositeOperation='destination-out'
  for(let i=0;i<w*h*.15;i++){
   ctx.globalAlpha=.25+rnd()*.65
   ctx.fillRect(rnd()*w,rnd()*h,rnd()*.8,rnd()*1.2)
  }
  prints.set(key,c)
 }
 return prints.get(key)
}
function brokenEdge(x,y,flip){
 g.save();g.translate(x,y);g.scale(flip,1)
 print('ledge',-33,-4,66,116,(c,fill,rnd)=>{
  fill('M32 4 L37 6 35 10 41 14 38 18 39 24 45 29 42 35 49 42 46 50 54 62 49 75 59 99 59 116 32 116Z')
  fill('M34 9 L35 14 38 15 36 20 35 17Z M35 29 L42 40 38 38 39 46Z M42 50 L48 59 45 57Z',cream)
  fill('M37 15 L59 19 58 21 46 18 40 19Z M42 31 L56 36 63 42 55 38 42 34Z')
  c.fillStyle=ink
  for(let i=0;i<100;i++){
   c.fillRect(38+rnd()*25,9+rnd()*90,rnd()*1.9,rnd()*2.2)
  }
 })
 g.restore()
}

function finishMural(x){
 print('finish',x-93,floor-198,196,212,(c,fill,rnd)=>{
  // Worn checkered paint runs down the concrete and onto the curb.
  for(let i=0;i<4;i++)for(let j=0;j<17;j++){
   const a=77+i*8,b=75+j*8
   c.fillStyle=(i+j)%2?ink:cream
   c.fillRect(a+rnd()-.5,b,8.4,8.3)
  }
  c.save();c.translate(5,38);c.rotate(-.105)
  fill('M2 8 L181 3 169 12 186 11 172 46 180 48 6 57 16 50 0 52 9 16Z',cream)
  fill('M6 10 L178 6 166 11 182 13 166 44 174 46 10 54 19 49 4 49 13 15Z')
  c.save();c.translate(22,15);c.transform(1,0,0,1,-4,0)
  // Hand-cut block letters with a forward lean.
  c.transform(1,0,-.22,1,6,0)
  fill('M0 0H25V7H9V13H22V19H9V31H0Z M28 0H37V31H28Z M42 0H51L61 17V0H69V31H60L50 15V31H42Z M74 0H83V31H74Z M89 0H114V7H96V12H112V31H86V24H104V19H88Z M117 0H126V12H137V0H146V31H137V19H126V31H117Z',cream)
  c.restore()
  fill('M7 63 Q58 48 180 54 L133 57 156 59 Q69 57 7 63Z')
  const crown=new Path2D('M69 2 L60 -20 80 -10 91 -28 98 -11 119 -21 108 2 103 1 110 -13 96 -5 90 -19 82 -5 68 -12 73 2Z')
  c.strokeStyle=cream;c.lineJoin='round';c.lineWidth=4;c.stroke(crown);c.fillStyle=ink;c.fill(crown)
  for(let i=0;i<18;i++){
   const a=18+rnd()*140
   c.fillStyle=ink;c.fillRect(a,55, .6+rnd()*1.4,3+rnd()**3*25)
  }
  c.restore()
  for(let i=0;i<600;i++){
   c.fillStyle=ink
   c.fillRect(3+rnd()*187,65+rnd()**2*37,rnd()*1.5,rnd()*1.4)
  }
 })
}
// Worn construction stencils share the same fixed grain as the finish mural.
function rigging(x,y,span){
 g.save()
 g.strokeStyle=ink;g.lineWidth=2
 g.beginPath()
 for(const side of [-1,1]){
  g.moveTo(x+side*span,y)
  g.lineTo(x+side*3,y-56)
  g.lineTo(x+side*3,0)
 }
 g.stroke()
 print('pulley',x-11,y-78,22,29,(c,fill)=>{
  fill('M1 0H21V14L14 23H8L1 14Z')
  fill('M4 3H9L4 11ZM11 3H16L7 16L5 13ZM18 5V12L12 20L9 18Z',cream)
  c.strokeStyle=ink;c.lineWidth=3
  c.beginPath();c.arc(11,23,4,0,Math.PI*2);c.stroke()
 })
 g.restore()
}
function woodenCrate(x,y,w){
 print('wood',x,y,w,crateSize,(c,fill,rnd)=>{
  fill('M0 0H64V64H0Z')
  // Recessed slats, weathered grain and two nailed battens.
  for(let i=0;i<4;i++){
   const a=5+i*14
   c.save();c.translate(a,13)
   c.fillStyle=i%2?'#d3b994':'#e6d1ae'
   c.fillRect(0,0,12,38)
   fill('M0 0H12V2L2 3V38H0Z','#897356')
   fill('M10 3H12V37H11Z',cream)
   c.fillStyle='#745f48'
   for(let n=0;n<9;n++)c.fillRect(2+rnd()*8,4+rnd()*23,.4+rnd()*.6,2+rnd()*9)
   if(i===1||i===3){
    c.translate(0,i===1?10:24)
    fill('M5 -4Q11 2 6 8Q1 3 5 -4 M6 -1Q4 3 6 5Q8 3 6 -1','#58452f')
   }
   c.restore()
  }
  for(const v of [3,53]){
   c.fillStyle=cream;c.fillRect(3,v,58,8)
   c.fillStyle='#b89b77';c.fillRect(3,v+6,58,2)
   c.fillStyle=ink
   for(const u of [7,56]){c.beginPath();c.arc(u,v+3.5,1.65,0,Math.PI*2);c.fill()}
   for(let i=0;i<6;i++)c.fillRect(12+rnd()*30,v+1+rnd()*4,3+rnd()*9,.65)
  }
 })
}
function suspendedBeam(x,top,w){
 rigging(x,top+2,w*.38)
 const body=stencil('beam',126,50,(c,fill)=>{
  fill('M0 3H126V12H121V37H126V47H0V37H5V12H0Z')
  fill('M4 5H122V7H4Z M5 43H121V45H5Z',cream)
  c.save();c.beginPath();c.rect(9,13,108,23);c.clip()
  for(let i=-1;i<7;i++){
   c.save();c.translate(10+i*20,13)
   fill('M0 23L13 0H23L10 23Z','#fff')
   c.restore()
  }
  c.restore()

  for(const edge of [4,118])for(const v of [8,39]){c.fillStyle=cream;c.fillRect(edge,v,3,3)}
 })
 // Keep the end plates fixed and repeat the five-stripe center on long spans.
 const left=x-w/2,y=top-3
 if(w===126){g.drawImage(body,left,y,w,50);return}
 const tiles=Math.max(1,Math.round((w-26)/100)),stride=(w-26)/tiles
 g.drawImage(body,0,0,39,150,left,y,13.5,50)
 for(let i=0;i<tiles;i++)g.drawImage(body,39,0,300,150,left+13+i*stride,y,stride+.5,50)
 g.drawImage(body,339,0,39,150,left+w-13,y,13,50)
}
function terrain(roads,beams,cones,finish,origin,width,preview=false){
 for(const r of roads){
  let l=origin+r.a,b=r.b===Infinity?width+800:origin+r.b,y=floor-r.h
  if(b< -4||l>width+4)continue
  if(r.wood){woodenCrate(l,y,b-l);y+=crateSize}
  g.save();g.beginPath();g.rect(l,y,b-l,H-y);g.clip()
  rect(0,y,width,H,ink)
  for(let i=l+Math.max(0,Math.floor(-l/520))*520;i<b&&i<width;i+=520)if(i+520>0)g.drawImage(art,0,876,1672,65,i,y,521,28)
  if(y<floor){
   for(let v=y+14;v<H;v+=90)g.drawImage(art,690,429,610,201,l,v,b-l,90.5)
   rect(l,y+13,b-l,3,ink)
   rect(l,y,4,H,ink);rect(b-4,y,4,H,ink)
  }
  rect(l,y,b-l,2,ink)
  g.restore()
 }
 for(let i=1;i<roads.length;i++){
  const a=roads[i-1],b=roads[i],x=origin+a.b,w=b.a-a.b
  if(w<.1||x>width+36||x+w< -36)continue
  brokenEdge(x,floor-a.h+(a.wood?crateSize:0),1)
  brokenEdge(x+w,floor-b.h+(b.wood?crateSize:0),-1)
 }
 for(const b of beams){
  const x=origin+b.x
  if(x< -b.w/2||x>width+b.w/2)continue
  if(b.wood)woodenCrate(x-b.w/2,floor-b.h,b.w)
  else suspendedBeam(x,floor-b.h,b.w)
 }
 if(preview){cone(X+104);cone(width-130);cone(width-66)}
 else for(let c of cones){let x=origin+c.x;if(x>-35&&x<width+35)cone(x,c.h)}
 let end=origin+finish
 if(end<width+94)finishMural(end)
}
function world(distance){
 // One horizontal coordinate drives every layer. The rider alone moves vertically.
 skyline(distance);wall(distance)
 terrain(roads,beams,cones,finish,X-distance,W,mode==='ready')
}
// Generate the high-grain stencils once before play, never on an approach.
function warmArtwork(){
 g.save()
 g.beginPath();g.rect(0,0,0,0);g.clip()
 cone(0);skater();g.drawImage(jumpMarks,0,0);brokenEdge(0,0,1);suspendedBeam(0,0,126);woodenCrate(0,0,crateSize)
 finishMural(0);crashPrint()
 g.restore()
}
function hud(){
 if(probe){probeHud();return}
 if(mode==='run'){
  g.save()
  g.translate(W-25,24)
  g.fillStyle=ink;g.beginPath();g.arc(0,0,16,0,Math.PI*2);g.fill()
  for(const left of [-6,2])rect(left,-7,4,14,cream)
  g.restore()
 }
 if(['ready','won','pause'].includes(mode)){
  g.save();g.translate(W*.6,mode==='ready'?198:169);g.rotate(-.032)
  rect(-115,-44,230,86,ink)
  label(mode==='ready'?courseTitle:mode==='won'?'LINE CLEARED':'PAUSED',0,-12,25,cream)
  label(mode==='ready'?'TAP TO RIDE':mode==='won'?'TAP TO REPLAY':'TAP TO RESUME',0,15,18,orange)
  const hint=slide?'SLIDE UP TO JUMP / DOWN TO ROLL':'TAP TO JUMP'
  label(mode==='ready'?hint:(endless?Math.floor(p.x/100)+' M':courseTitle)+'  /  BEST '+best+(endless?' M':'%'),0,33,10,cream)
  g.restore()
  const by=mode==='ready'?266:237
  rect(W*.6-82,by-17,164,34,ink)
  label(customRide?'EDIT LINE':'LEVELS + CREATOR',W*.6,by+5,14,cream)
  if(mode==='pause'){
   if(motion)motionReport()
   const mid=W*.6
   rect(mid-103,264,99,34,ink);rect(mid+4,264,99,34,ink)
   label(muted?'SOUND OFF':'SOUND ON',mid-53,286,13,cream)
   label('OPTIONS',mid+53,286,13,cream)
  }
 }
}
// A single printed splat expands on impact, then trails wet ink down the wall.
function crashPrint(){
 const t=timer
 const fall=p.y < -10
 const y=fall?H-43:floor-p.y-54
 const burst=1-Math.pow(1-Math.min(t/.14,1),3)
 g.save()
 g.translate(X,y)
 g.globalAlpha=Math.min(1,Math.max(0,(.58-t)/.16))
 g.save()
 const size=.32+.68*burst
 g.scale(size,size)
 g.rotate(-.16)
 print('splat',-110,-110,220,220,(c,fill,rnd)=>{
  c.translate(110,110)
  c.fillStyle=ink
  function dot(x,y,r){
   c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()
  }
  dot(0,0,38)
  for(let i=0;i<42;i++){
   c.save();c.rotate(i*2.4)
   dot(31,0,7+12*rnd())
   if(i%2===0){
    const length=53+rnd()*40
    c.beginPath();c.moveTo(30,-10)
    c.quadraticCurveTo(42,-1,length,0)
    c.quadraticCurveTo(43,2,31,12);c.fill()
    dot(length,0,1+rnd()*3)
   }
   for(let j=0;j<19;j++)dot(40+60*rnd()**2,15*rnd()-8,.3+3*rnd()**4)
   c.restore()
  }
  c.fillStyle=cream
  for(const x of [-16,15]){
   c.save();c.translate(x,-8)
   fill('M-10 -7 L-5 -11 1 -3 9 -9 11 -5 5 1 9 9 5 11 -1 5 -9 10 -11 6 -5 0Z',cream)
   c.restore()
  }
  fill('M-18 13 Q-2 24 20 10 Q2 34 -18 13Z',cream)
 })
 g.restore()
 g.fillStyle=ink
 for(const [x,len,r] of [[-25,19,1],[6,37,1.8],[17,15,1]]){
  const l=len*Math.min(1,Math.max(0,(t-.1)*2.7))
  if(!l)continue
  rect(x,27,r*1.6,14+l,ink)
  g.beginPath();g.arc(x+r*.8,41+l,r*1.5,0,Math.PI*2);g.fill()
 }
 g.restore()
}
function update(){
 if(mode==='run'){
  timer+=dt;step(p,held,fx)
  if(p.state!=='run'){
   mode=p.state==='won'?'exit':p.state;timer=0;held=false;best=Math.max(best,endless?Math.floor(p.x/100):Math.floor(Math.min(1,p.x/finish)*100));save()
   if(mode==='crash'){effect('land');dust=[]}
  }
 }else if(mode==='exit'){
  // Keep the camera at the line and finish any jump already in progress.
  timer+=dt
  if(!p.on){
   p.t+=dt
   const f=p.t/flight
   p.y=Math.max(0,p.base+4*peak*f*(1-f))
   if(!p.y){p.on=true;fx('land')}
  }
  if(riderX()>W+52){mode='won';timer=0}
 }else if(mode==='crash'&&(timer+=dt)>.58){attempt++;reset()}
 if(mode!=='pause')for(let i=dust.length-1;i>=0;i--){
  const d=dust[i]
  d.x+=d.vx*dt;d.y+=d.vy*dt;d.vy+=500*dt
  if((d.life-=dt)<=0)dust.splice(i,1)
 }
}
let last=0,acc=0,volume=-1,musicLevel=-1
const clock=frameClock()
function draw(now){
 requestAnimationFrame(draw)
 if(probe&&mode==='run')sampleProbe()
 else if(motion){
  if(mode==='run'&&motion.previous&&now>motion.previous){
   motion.intervals[motion.frames++%motion.intervals.length]=now-motion.previous
  }
  motion.previous=mode==='run'?now:0
 }
 if(routes.open)edgePan(now)
 const elapsed=clock(now-last,mode==='run'||mode==='exit')
 last=now
 if(mode!=='pause'&&mode!=='ready'&&mode!=='won')acc+=elapsed
 while(acc>=dt){
  acc-=dt
  prevX=p.x;prevY=p.y
  update()
 }
 // Freeze the interpolated frame on pause, including its fractional tick.
 if(mode!=='pause'){
  const alpha=mode==='run'||mode==='exit'?acc/dt:1
  viewX=blend(prevX,p.x,alpha)
  riderLift=blend(prevY,p.y,alpha)
 }
 const target=(mode==='run'||mode==='exit')&&p.on&&!muted ? .35 : 0
 if(rolling&&volume!==target){volume=target;rolling.gain.setTargetAtTime(target,ac.currentTime,.012)}
 const level=options.open
  ? (!muted&&preview&&songs[choice][2] ? .42 : 0)
  : (muted||mode==='pause'||mode==='ready'||!songs[selected][2] ? 0 : .42)
 if(music&&musicLevel!==level){
  musicLevel=level;music.gain.setTargetAtTime(level,ac.currentTime,.04)
 }
 // Avoid redrawing an unchanged full-screen texture behind menus and idle screens.
 const idle=mode==='ready'||mode==='pause'||mode==='won'
 if(!probe&&idle!==!!pad.onclick)pad.onclick=idle?menuPress:null
 const key=idle?[mode,muted,best,attempt,courseTitle,canvas.width,canvas.height].join('|'):null
 if(routes.open||options.open||(idle&&idleFrame===key))return
 idleFrame=key
 resetTransform()
 world(viewX)
 g.save()
 if(mode==='crash')crashPrint();else if(mode!=='won')skater()
 for(let d of dust)rect(d.x,d.y,d.r,d.r,ink)
 g.restore()
 hud()
}
// The editor shares this loop, so wait for its script as well as the art.
const scriptsReady=new Promise(resolve=>document.addEventListener('DOMContentLoaded',resolve,{once:true}))
Promise.all([art.decode(),ride.decode(),scriptsReady]).then(()=>{
 skyline=backdrop(0,111,1672,227,0,115,.13)
 wall=backdrop(650,341,1022,320,115,194,.48,true)
 warmArtwork()
 if(probe)startProbe()
 draw(performance.now())
})
