const canvas=document.querySelector('canvas'),g=canvas.getContext('2d',{alpha:false})
const H=340,floor=309,ink='#161514',cream='#fff4e6',orange='#fc6907'
let W,X,scale,p=fresh(),mode='ready',held=false,attempt=1,best=0,timer=0,dust=[],muted=false
try{best=Number(localStorage.ollieYardV3)||0;muted=localStorage.ollieMuted==='yes'}catch{}
let portrait=false,courseTitle='01 / THE YARD',bestKey='ollieYardV3',endless=false,customRide=false
let prevX=0,prevY=0,viewX=0,viewY=0
let viewport
function resize(){
 const w=innerWidth,h=innerHeight
 if(!w||!h)return
 const rotated=w<h
 // Mobile browser bars can resize the visual area mid-tap. Keep the playing
 // surface anchored until a rotation, a substantial resize, or the next pause.
 if(viewport&&rotated===portrait){
  const dx=Math.abs(w-viewport.w),dy=Math.abs(h-viewport.h)
  if(!dx&&!dy&&viewport.dpr===devicePixelRatio)return
  if(['run','exit','crash'].includes(mode)&&dx<viewport.w*.18&&dy<viewport.h*.25)return
 }
 portrait=rotated
 const width=Math.max(innerWidth,innerHeight),height=Math.min(innerWidth,innerHeight)
 const style=document.documentElement.style
 style.setProperty('--turn',portrait?'90deg':'0deg')
 style.setProperty('--fit',Math.min(1.35,width/575,height/333))
 W=Math.max(570,Math.min(880,H*width/height))
 X=W*.254
 const css=Math.min(width/W,height/H)
 scale=Math.min(2,css*devicePixelRatio)
 canvas.width=Math.round(W*scale);canvas.height=Math.round(H*scale)
 canvas.style.width=W*css+'px';canvas.style.height=H*css+'px'
 const cw=css*(portrait?H:W),ch=css*(portrait?W:H)
 viewport={w,h,dpr:devicePixelRatio,left:(w-cw)/2,top:(h-ch)/2,cw,ch}
 canvas.style.left=w/2+'px';canvas.style.top=h/2+'px'
 g.setTransform(canvas.width/W,0,0,canvas.height/H,0,0)
}
resize();onresize=resize
const art=new Image(),ride=new Image()
art.src='ollie-preview.png';ride.src='ride.png'
const soundFiles={pop:'takeoffs.wav',air:'air.wav',land:'land.wav',roll:'roll.wav'}
let ac,music,rolling,buffers={}
const songs=[
 ['SIDEWALK KEYS','Piano / 90 BPM','music/sidewalk-keys.mp3'],
 ['THE YARD','Lo-fi / 96 BPM','music/yard-variation.mp3'],
 ['THE YARD DEMO','Original / 96 BPM','music/yard-original/yard.mp3'],
 ['MUSIC OFF','Skate sounds only',null]
]
const options=document.querySelector('dialog'),tracks=document.querySelector('#tracks')
let selected=0,choice=0,playing=-1,track,request=0,preview=false
try{
 const saved=Number(localStorage.ollieSong)
 if(songs[saved])selected=saved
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
  try{localStorage.ollieSong=String(selected)}catch{}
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
  }
 }
}
const pops=[.192,1.952,3.962]
let previousPop=-1,wind
function sample(key,offset,length,rate,level){
 if(!buffers[key]||muted)return
 const source=ac.createBufferSource(),gain=ac.createGain()
 source.buffer=buffers[key]
 source.playbackRate.value=rate
 gain.gain.value=level
 source.connect(gain).connect(ac.destination)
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
function fx(k){effect(k);spray(k==='pop'?6:11)}
function save(){try{localStorage[bestKey]=best;localStorage.ollieMuted=muted?'yes':'no'}catch{}}
function reset(){quietWind();clock(0,false);prevX=prevY=0;if(endless)loadCourse(null);p=fresh();mode='run';held=false;dust=[];timer=0}
function pause(){if(mode==='run'){quietWind();mode='pause';held=false;resize()}else if(mode==='pause')mode='run'}
function overLevels(x,y){return ['ready','pause','won'].includes(mode)&&Math.abs(x-W*.6)<91&&Math.abs(y-(mode==='ready'?266:237))<22}
function press(x,y){
 if(y<48&&x>W-157&&x<=W-92)return
 if(!ac||ac.state!=='running')unlock().catch(()=>{})
 if(y<51&&x>W-92){
  if(x<W-46){muted=!muted;if(muted)quietWind();save()}else pause()
  return
 }
 if(overLevels(x,y))return
 if(mode==='ready'||mode==='won'){attempt=1;reset();return}
 if(mode==='pause'){pause();return}
 if(mode==='run'){held=true;p.buffer=bufferTime}
}
function coords(e){
 const {left,top,cw,ch}=viewport
 const u=(e.clientX-left)/cw,v=(e.clientY-top)/ch
 return portrait?[v*W,(1-u)*H]:[u*W,v*H]
}
// Keep play taps out of the browser's click, double-tap and pan handling.
// Leave menu taps alone so the dialog buttons keep their native click events.
canvas.addEventListener('touchstart',e=>{
 if(mode!=='run'||!e.cancelable)return
 const [x,y]=coords(e.changedTouches[0])
 if(y>=51||x<=W-157)e.preventDefault()
},{passive:false})
canvas.addEventListener('contextmenu',e=>e.preventDefault())
canvas.onpointerdown=e=>{
 if(!e.isPrimary)return
 if(e.pointerType!=='touch')canvas.setPointerCapture(e.pointerId)
 press(...coords(e))
}
canvas.onclick=e=>{
 const [x,y]=coords(e)
 if(y<48&&x>W-157&&x<=W-92){openOptions();return}
 if(overLevels(x,y)){
  if(customRide)openEditor(slot);else openRoutes()
 }
}
onpointerup=onpointercancel=e=>{if(e.isPrimary)held=false}
onkeydown=e=>{
 if(e.repeat||options.open||routes.open)return
 if(e.code==='KeyL'){unlock();openRoutes();return}
 if(e.code==='KeyO'){openOptions();return}
 if(['Space','ArrowUp','KeyW','Enter'].includes(e.code)){e.preventDefault();press(0,100)}
 if(e.code==='Escape'||e.code==='KeyP'){ac?.resume();pause()}
 if(e.code==='KeyM')press(W-70,18)
 if(e.code==='KeyR'){unlock().catch(()=>{});attempt++;reset()}
}
onkeyup=e=>{if(['Space','ArrowUp','KeyW','Enter'].includes(e.code))held=false}
onblur=()=>{if(mode==='run')pause();held=false;if(rolling){rolling.gain.value=0;volume=-1}}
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
function riderX(){return X+(mode==="exit"?speed*timer:0)}
function skater(){
 g.save();g.translate(riderX(),floor-viewY)
 if(p.on){
  const slope=ramps.find(r=>viewX>=r.a&&viewX<=r.b)
  if(slope)g.rotate(-Math.atan(slope.rise/(slope.b-slope.a)))
 }
 cut(ride,rider,306,441,296,382,-43,-112,86,112)
 if(!p.on && p.t<flight){
  g.fillStyle=ink;g.fill(flicks)
 }
 g.restore()
}
function cone(x,h=0){cut(art,hazard,608,666,189,203,x-29,floor-h-62,58,62)}
// Compose the entire two-panel repeat once, including the cover over the mirrored tag.
function backdrop(sx,sy,sw,sh,y,h,rate,cover=false){
 const strip=document.createElement('canvas')
 strip.width=sw*2;strip.height=sh
 const ctx=strip.getContext('2d')
 ctx.drawImage(art,sx,sy,sw,sh,0,0,sw,sh)
 ctx.save();ctx.translate(2*sw,0);ctx.scale(-1,1)
 ctx.drawImage(art,sx,sy,sw,sh,0,0,sw,sh);ctx.restore()
 if(cover)ctx.drawImage(art,744,413,416,247,sw,72,416,248)
 const width=2*sw*h/sh, drawHeight=cover?H-y:h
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
  for(let i=0;i<w*h*.32;i++){
   ctx.globalAlpha=.25+rnd()*.65
   ctx.fillRect(rnd()*w,rnd()*h,rnd()*.8,rnd()*1.2)
  }
  prints.set(key,c)
 }
 g.drawImage(prints.get(key),x,y,w,h)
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
  g.lineTo(x+side*3,36)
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
function craneBox(x,y,n){
 rigging(x,y,43)
 print('cargo'+n,x-54,y-4,108,52,(c,fill)=>{
  fill('M1 4H107V48H1Z')
  fill('M5 10H103V44H5Z','#68635b')
  for(let i=0;i<7;i++){
   const a=7+i*14
   c.fillStyle=ink;c.fillRect(a,11,9,31)
   c.fillStyle=cream;c.fillRect(a,11,2,31)
  }
  fill('M0 3H108V7H0ZM0 44H108V49H0Z')
  fill('M4 4H104V6H4Z M5 46H103V47H5Z',cream)
  for(const edge of [1,95]){
   c.fillStyle=ink;c.fillRect(edge,5,12,42)
   c.fillStyle=cream
   for(const v of [10,38])c.fillRect(edge+4,v,4,4)
  }
  fill('M33 13H75V40H33Z',cream)
  c.fillStyle=ink;c.font='bold 21px monospace';c.fillText('0'+n,41,34)
 })
}
function lowBeam(x,y){
 rigging(x,y-41,48)
 print('beam',x-63,y-47,126,50,(c,fill)=>{
  fill('M0 3H126V12H121V37H126V47H0V37H5V12H0Z')
  fill('M4 5H122V7H4Z M5 43H121V45H5Z',cream)
  c.save();c.beginPath();c.rect(9,13,108,23);c.clip()
  for(let i=-1;i<7;i++){
   c.save();c.translate(10+i*20,13)
   fill('M0 23L13 0H23L10 23Z',orange)
   c.restore()
  }
  c.restore()
  fill('M29 10H97V39H29Z')
  c.fillStyle=cream;c.font='italic 900 16px Arial';c.textAlign='center';c.fillText('LOW',63,30)
  for(const edge of [4,118])for(const v of [8,39]){c.fillStyle=cream;c.fillRect(edge,v,3,3)}
 })
}
function kicker(x,y){
 print('kicker',x,y-40,162,43,(c,fill)=>{
  fill('M0 39L160 2V42H0Z')
  fill('M45 34L157 8V37H45Z',cream)
  fill('M65 33L102 24L88 34Z M98 34L112 22L127 34Z M120 20L151 13L136 33Z M152 20L152 34H143Z')
  fill('M2 39L157 3V5L2 41Z',cream)
 })
}
function instruction(x,y,text){
 print(text,x-47,y-14,94,30,(c,fill)=>{
  fill('M2 6L93 1L89 6L93 24L0 29L4 22Z')
  c.rotate(-.05);c.fillStyle=cream;c.textAlign='center';c.font='900 italic 15px Arial';c.fillText(text,46,23)
 })
}
function world(){
 rect(0,0,W,H,cream)
 skyline(viewX);wall(viewX)

 for(let r of roads){
  let l=X+r.a-viewX,b=X+r.b-viewX,y=floor-r.h
  if(b<0||l>W)continue
  if(r.box){craneBox((l+b)/2,y,r.box);continue}
  g.save();g.beginPath();g.rect(l,y,b-l,H-y);g.clip()
  rect(0,y,W,H,ink)
  for(let i=l+Math.max(0,Math.floor(-l/520))*520;i<b&&i<W;i+=520)if(i+520>0)g.drawImage(art,0,876,1672,65,i,y,521,28)
  if(r.h){
   g.drawImage(art,690,429,610,201,l,y+14,b-l,90)
   rect(l,y+13,b-l,3,ink)
   rect(l,y,4,H,ink);rect(b-4,y,4,H,ink)
  }
  rect(l,y,b-l,2,ink)
  g.restore()
 }
 for(let i=1;i<roads.length;i++){
  const a=roads[i-1],b=roads[i],x=X+a.b-viewX,w=b.a-a.b
  if(x>W||x+w<0)continue
  if(!a.box)brokenEdge(x,floor-a.h,1)
  if(!b.box)brokenEdge(x+w,floor-b.h,-1)
 }
 for(const r of ramps){
  const x=X+r.a-viewX
  if(x>-170&&x<W)kicker(x,floor-r.h)
 }
 for(const b of beams){
  const x=X+b.x-viewX
  if(x>-70&&x<W+70)lowBeam(x,floor-b.h-128)
 }
 for(const sign of signs){
  const x=X+sign.x-viewX
  if(x>-55&&x<W+55)instruction(x,floor-sign.h-43,sign.text)
 }
 if(mode==='ready'){cone(X+104);cone(W-130);cone(W-66)}
 else for(let c of cones){let x=X+c.x-viewX;if(x>-35&&x<W+35)cone(x,c.h)}
 let end=X+finish-viewX
 if(end<W+94)finishMural(end)
}
function hud(){
 g.drawImage(art,300,0,195,91,0,0,W,39)
 g.drawImage(art,0,0,295,110,0,0,105,39)
 const part=Math.min(1,p.x/finish),w=W*.31,l=(W-w)*.5-14
 if(endless)label(Math.floor(p.x/100)+' M   /   BEST '+best+' M',W*.46,25,13)
 else{
 rect(l,15,w,10,ink);rect(l+2,17,w-4,6,cream);rect(l,15,w*part,10,ink)
 label(Math.floor(part*100)+'%',l+w+7,26,15,ink,'left')
 }
 if(['ready','pause','won','run'].includes(mode)){
  rect(W-156,9,63,22,ink)
  label('OPTIONS',W-124.5,24,11,cream)
 }
 g.save();g.translate(W-69,20)
 g.fillStyle=ink;g.fill(new Path2D('M-10 -4 H-6 L1 -10 V10 L-6 4 H-10Z'))
 g.strokeStyle=ink;g.lineWidth=2
 if(muted)g.stroke(new Path2D('M5 -4 L13 4 M13 -4 L5 4'))
 else g.stroke(new Path2D('M5 -5 Q10 0 5 5 M9 -8 Q17 0 9 8'))
 g.restore()
 if(mode==='pause'){g.fillStyle=ink;g.fill(new Path2D('M'+(W-30)+' 11 l15 9 -15 9Z'))}
 else for(let i of [30,21])rect(W-i,12,5,17,ink)
 if(['ready','won','pause'].includes(mode)){
  g.save();g.translate(W*.6,mode==='ready'?198:169);g.rotate(-.032)
  rect(-115,-44,230,86,ink)
  label(mode==='ready'?courseTitle:mode==='won'?'LINE CLEARED':'PAUSED',0,-12,25,cream)
  label(mode==='ready'?'TAP TO RIDE':mode==='won'?'TAP TO REPLAY':'TAP TO RESUME',0,15,18,orange)
  label(mode==='ready'?'TAP TO JUMP   /   HOLD TO REPEAT':courseTitle+'  /  BEST '+best+(endless?' M':'%'),0,33,10,cream)
  g.restore()
  const by=mode==='ready'?266:237
  rect(W*.6-82,by-17,164,34,ink)
  label(customRide?'EDIT LINE':'LEVELS + CREATOR',W*.6,by+5,14,cream)
 }else if(mode==='crash'||(mode==='run'&&timer<.86&&attempt>1)){
  label('ATTEMPT '+attempt+'   /   BEST '+best+(endless?' M':'%'),W/2,71,14)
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
 if(mode!=='pause')dust=dust.filter(d=>{d.x+=d.vx*dt;d.y+=d.vy*dt;d.vy+=500*dt;return (d.life-=dt)>0})
}
let last=0,acc=0,volume=-1,musicLevel=-1
const clock=frameClock()
function draw(now){
 acc+=clock(now-last,mode==='run'||mode==='exit');last=now
 while(acc>=dt){
  prevX=p.x;prevY=p.y
  update();acc-=dt
 }
 // Render between fixed physics ticks, keeping every foreground layer in phase.
 const alpha=mode==='run'||mode==='exit'?acc/dt:1
 viewX=blend(prevX,p.x,alpha)
 viewY=blend(prevY,p.y,alpha)
 const target=(mode==='run'||mode==='exit')&&p.on&&!muted ? .35 : 0
 if(rolling&&volume!==target){volume=target;rolling.gain.setTargetAtTime(target,ac.currentTime,.012)}
 const level=options.open
  ? (!muted&&preview&&songs[choice][2] ? .42 : 0)
  : (muted||mode==='pause'||mode==='ready'||!songs[selected][2] ? 0 : .42)
 if(music&&musicLevel!==level){
  musicLevel=level;music.gain.setTargetAtTime(level,ac.currentTime,.04)
 }
 world()
 if(mode==='crash')crashPrint();else if(mode!=='won')skater()
 for(let d of dust)rect(d.x,d.y,d.r,d.r,ink)
 hud();requestAnimationFrame(draw)
}
Promise.all([art.decode(),ride.decode()]).then(()=>{
 skyline=backdrop(0,111,1672,227,39,76,.13)
 wall=backdrop(650,341,1022,320,115,194,.48,true)
 requestAnimationFrame(draw)
})
