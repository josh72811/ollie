const el=id=>document.getElementById(id)
const routes=el('routes'),editor=el('editor'),board=el('map')
const pen=board.getContext('2d')
const toolsList={
 cone:['Cone',58,'M6 21L15 1H21L30 21Z'],
 wood:['Crate',crateSize,'M9 1H29V21H9ZM12 5V17H15V5ZM17 5V17H21V5ZM23 5V17H26V5Z'],
 platform:['Platform',200,'M1 7H37V12H1ZM4 14H34V22H4Z'],
 pit:['Pit',220,'M0 7H10V21H0ZM28 7H38V21H28Z'],
 girder:['Beam',126,'M7 0H10V6H28V0H31V6H37V14H1V6H7Z']
}
const drafts=[[],[],[]],undoStack=[[],[],[]],offsets=[-120,-120,-120]
let nextBeamId=1
let slot=0,sel=-1,gesture=null,stored=true,zoomScale=.4,tool=null
const zooms=[.12,.18,.28,.4,.47,.6,.8,1,1.25,1.6]
const elevations=[0,0,0]
function minWidth(o){return o.type==='girder'?40:80}
function resizable(o){return o&&['platform','pit','girder'].includes(o.type)}
function legacy(line){
 if(!Array.isArray(line)||!line.length||line.length>96||!line.every(t=>typeof t==='string'&&/^[sdgpuvhtrb][.+-]?$/.test(t)))return []
 const out=[]
 const rise=line.reduce((h,t)=>h+(t[0]==='u'?1:t[0]==='v'?-1:0),0)
 // Rebuild the previous routes once. A former launcher becomes a normal jumpable pit.
 loadCourse(phrase(line.map(t=>t.replace(/^r/,'g')).concat(Array(Math.max(0,rise)).fill('v')).join(' ')))
 let prev
 for(const r of roads){
  if(prev)out.push({type:'pit',x:(prev.b+r.a)/2,w:r.a-prev.b,h:0})
  if(r.h)out.push({type:'platform',x:(r.a+r.b)/2,w:r.b-r.a,h:r.h})
  prev=r
 }
 for(const c of cones)out.push({...c,w:58,type:'cone'})
 for(const b of beams)out.push({...b,type:'girder'})
 return out
}
for(let i=0;i<3;i++){
 try{
  const saved=JSON.parse(localStorage.getItem('ollieMap'+i))
  const data=Array.isArray(saved)?saved.map(upgradePiece):null
  if(Array.isArray(data)&&data.every(o=>o&&Object.hasOwn(toolsList,o.type)&&[o.x,o.h,o.w].every(Number.isFinite)&&o.w>0))drafts[i]=data
  else drafts[i]=legacy(JSON.parse(localStorage.getItem('ollieDraft'+i)))
  const line=drafts[i]
  for(const o of line)if(o.type==='girder'&&o.id)nextBeamId=Math.max(nextBeamId,o.id+1)
  for(const o of line)if(o.type==='girder'&&!o.id)o.id=nextBeamId++
  const map=compileMap(line)
  for(const o of line)if(o.type==='cone'&&o.mount===undefined){
   const beam=line.find(b=>b.type==='girder'&&b.h===map.supports.get(o)&&Math.abs(o.x-b.x)<=b.w/2)
   o.mount=beam?.id??null
  }
 }catch{stored=false}
}
loadCourse(levels[0].notes)
function readBest(key){
 try{return Number(localStorage[key])||0}catch{return 0}
}
function useCourse(title,key,notes,custom=false,entry=null){
 beginRecording(custom?notes:null,entry)
 unlock().catch(()=>{})
 routes.close()
 courseTitle=title;bestKey=key;best=readBest(key);customRide=custom
 endless=!notes
 if(custom)loadMap(notes)
 else if(!endless)loadCourse(notes)
 attempt=1;reset()
}
function button(parent,text,action,style=''){
 const b=document.createElement('button')
 b.innerHTML=text;b.className=style;b.onclick=action;parent.append(b)
 return b
}
function openRoutes(){
 gesture=null
 if(mode==='run')pause()
 if(!['ready','pause','won'].includes(mode))return
 routes.classList.remove('editing')
 editor.hidden=true
 const list=el('levels')
 list.hidden=false;list.replaceChildren()
 el('routeTitle').textContent='CHOOSE A LINE'
 levels.forEach((level,i)=>{
  const key=i?'ollieV3Level'+i:'ollieYardV3'
  const title='0'+(i+1)+' / '+level.name
  button(list,'<strong>'+title+'</strong><small>'+level.notes.length+' SECTIONS &nbsp; / &nbsp; BEST '+readBest(key)+'%</small>',
   ()=>useCourse(title,key,level.notes),key===bestKey?'active':'')
 })
 const mixed=sections.filter(s=>s.mix).length
 const key=mixed?'ollieMixBest':'ollieEndlessV3'
 button(list,'<strong>ENDLESS</strong><small>'+(mixed?mixed+' CUSTOM / ':'')+'BEST '+readBest(key)+' M</small>',()=>useCourse('ENDLESS',key,null),'dark')
 button(list,'<strong>LEVEL CREATOR</strong><small>BUILD &amp; RIDE / 3 SLOTS</small>',()=>openEditor(slot),'dark')
 if(!routes.open)routes.showModal()
}
function openEditor(i){
 if(!routes.open)openRoutes()
 slot=i;sel=-1;tool=null;gesture=null
 routes.classList.add('editing')
 el('levels').hidden=true;editor.hidden=false
 el('routeTitle').textContent='MAP EDITOR'
 paintMap()
}
function snapshot(){return drafts[slot].map(o=>({...o}))}
function commit(before){
 if(JSON.stringify(before)===JSON.stringify(drafts[slot]))return
 const stack=undoStack[slot]
 stack.push(before)
 if(stack.length>60)stack.shift()
 persist()
}
function persist(){
 forgetClear(slot)
 if(bestKey==='ollieCustom'+slot){
  customRide=false;mode='ready';endless=false;bestKey='ollieYardV3'
  best=readBest(bestKey);courseTitle='01 / THE YARD'
  loadCourse(levels[0].notes);p=fresh();prevX=prevY=0;dust=[]
 }
 try{
  localStorage.setItem('ollieMap'+slot,JSON.stringify(drafts[slot]))
  localStorage.removeItem('ollieCustom'+slot)
  stored=true
 }catch{stored=false}
}
const mapW=644,mapH=164,street=146
function maxElevation(z){return z<=.47?0:floor-(street-22)/z}
function panHeight(h,z){elevations[slot]=Math.max(0,Math.min(maxElevation(z),h))}
function groundLine(z){return street+Math.min(elevations[slot],maxElevation(z))*z}
function handleY(y,height){return (Math.max(0,y)+Math.min(mapH,y+height))/2}
function mapPoint(e){
 const r=board.getBoundingClientRect()
 const u=(e.clientX-r.left)/r.width,v=(e.clientY-r.top)/r.height
 return {x:(portrait?v:u)*mapW,y:(portrait?1-u:v)*mapH}
}
function bounds(o,map){
 const left=o.x-o.w/2
 if(o.type==='pit')return [left,-43,o.w,52]
 if(o.type==='girder')return [left,o.h-beamDepth,o.w,beamDepth]
 if(o.type==='wood'||o.type==='cone')return [left,map.supports.get(o)??o.h,o.w,o.type==='wood'?crateSize:62]
 return [left,0,o.w,o.h]
}
function paintMap(){
 if(editor.hidden||!wall)return
 const items=drafts[slot],map=compileMap(items)
 const z=zoomScale,offset=offsets[slot],span=mapW/z
 const baseline=groundLine(z)
 const current=items[sel]
 const scene=g
 g=pen;g.save()
 try{
  g.setTransform(2,0,0,2,0,0)
  rect(0,0,mapW,mapH,'#e8dece')
  g.save()
  g.scale(1.15,.50)
  wall(Math.max(0,offset))
  g.restore()
  rect(0,0,mapW,mapH,'rgba(255,248,234,.54)')
  for(let i=Math.ceil(offset/100)*100;i<offset+span;i+=100){
   const x=(i-offset)*z
   rect(x,0,.7,mapH,'#16151435')
  }
  for(let i=0;i<=floor;i+=z<.28?50:20)rect(0,baseline-i*z,mapW,.6,'#16151429')
  g.save();g.translate(0,baseline-floor*z);g.scale(z,z)
  terrain(map.roads,map.beams,map.cones,map.finish,-offset,span)
  cut(ride,rider,306,441,296,382,-offset-43,floor-112,86,112)
  g.restore()
  for(const o of items){
   const [l,b,w,h]=bounds(o,map)
   const x=(l-offset)*z,y=baseline-(b+h)*z
   const unsupported=(o.type==='cone'||o.type==='wood')&&!map.supports.has(o)
   if(unsupported){rect(x,y,w*z,h*z,'#d02a2655');label('!',x+w*z/2,y+16,16,ink)}
   if(o.type==='pit'){
    rect(x,baseline+1,w*z,26,'#16151420')
    rect(x+3,baseline+8,Math.max(0,w*z-6),2,'#16151470')
   }
   if(o===current){
    g.strokeStyle=ink;g.lineWidth=4;g.strokeRect(x-2,y-2,w*z+4,h*z+4)
    g.strokeStyle=orange;g.lineWidth=2;g.strokeRect(x-2,y-2,w*z+4,h*z+4)
    if(resizable(o)){
     const mid=handleY(y,h*z)
     for(const edge of [x,x+w*z]){
      rect(edge-5,mid-9,10,18,ink);rect(edge-2,mid-5,4,10,orange)
     }
    }
   }
  }
  // Keep the ruler usable as a pan strip even when a platform fills the view.
  if(maxElevation(z))rect(0,0,mapW,16,'#fff4e6ed')
  const step=z<.18?400:z<.4?200:100
  for(let i=Math.max(0,Math.ceil(offset/step)*step);i<offset+span;i+=step){
   label(i/100+'m',(i-offset)*z+3,12,10,ink,'left')
  }
  if(maxElevation(z)){
   const thumb=(street-22)/z/floor*(mapH-16)
   rect(mapW-4,16,4,mapH-16,'#16151438')
   rect(mapW-4,mapH-thumb-(baseline-street)/z/floor*(mapH-16),4,thumb,ink)
  }
 }finally{pen.restore();g=scene}
 const unstable=items.some(o=>o.type==='wood'&&!map.supports.has(o))
 const missing=map.cones.length!==items.filter(o=>o.type==='cone').length
 const canResize=resizable(current)
 el('shorter').disabled=!canResize||current.w<=minWidth(current)
 el('longer').disabled=!canResize
 el('zoomOut').disabled=z<=zooms[0]
 el('zoomIn').disabled=z>=zooms.at(-1)
 el('remove').disabled=!current
 el('undo').disabled=!undoStack[slot].length
 el('testRide').disabled=!items.length||missing||unstable
 el('lineShare').disabled=!lineClears[slot]
 el('lineShare').textContent=lineClears[slot]?'SHARE':'BEAT TO SHARE'
 const tip=maxElevation(z)?'Drag empty space or the ruler to pan.':'Drag a piece onto the map. Swipe empty space to scroll.'
 const hint=unstable?'Widen the beam or place the crate fully on one surface.':missing?'Move the red cone onto a solid surface.':
  (stored?'Autosaved':'Session only')+' / '+(current?toolsList[current.type][0]+' at '+(current.x/100).toFixed(1)+'m  /  '+(canResize?'Width '+(current.w/100).toFixed(2)+'m / Drag ends':current.mount?'On beam':'Drag to move'):tip)
 el('hint').textContent=Math.round(z/.4*100)+'% / '+hint
 Array.from(el('slots').children).forEach((b,i)=>b.classList.toggle('active',i===slot))
 for(const b of el('tools').children)b.classList.toggle('active',b.dataset.tool===tool)
}
function pick(pos){
 const z=zoomScale,list=drafts[slot],map=compileMap(list)
 if(maxElevation(z)&&pos.y<16)return null
 const baseline=groundLine(z)
 const x=pos.x/z+offsets[slot],y=(baseline-pos.y)/z
 let hit=null
 for(let i=0;i<list.length;i++){
  const o=list[i],[l,b,w,h]=bounds(o,map)
  const margin=5/z
  if(i===sel&&resizable(o)&&Math.abs(pos.y-handleY(baseline-(b+h)*z,h*z))<14){
   for(const side of [-1,1])if(Math.abs(x-o.x-side*w/2)*z<Math.min(10,w*z*.3))return {i,side}
  }
  if(x<l-margin||x>l+w+margin||y<b-margin||y>b+h+margin)continue
  const rank=['pit','platform','girder','wood','cone'].indexOf(o.type)
  if(!hit||rank>=hit.rank)hit={i,rank}
 }
 return hit
}
function snap(x){return Math.round(x/10)*10}
function minX(w){return 200+w/2}
function fingers(points){
 const [a,b]=points.values()
 return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))}
}
function startPinch(e){
 e.preventDefault()
 board.setPointerCapture(e.pointerId)
 const {id,before,pos,previous}=gesture
 // Preserve the draft reference used by a paused ride and its clear check.
 drafts[slot].splice(0,drafts[slot].length,...before)
 sel=previous
 const points=new Map([[id,pos],[e.pointerId,mapPoint(e)]])
 const {x,y,d}=fingers(points)
 gesture={points,d,z:zoomScale,x:offsets[slot]+x/zoomScale,y:(groundLine(zoomScale)-y)/zoomScale}
 paintMap()
}
function pinch(e){
 if(!gesture.points.has(e.pointerId))return
 gesture.points.set(e.pointerId,mapPoint(e))
 const {x,y,d}=fingers(gesture.points)
 zoomScale=Math.max(zooms[0],Math.min(zooms.at(-1),gesture.z*d/gesture.d))
 zoomScale=zooms.find(v=>Math.abs(v-zoomScale)<.00001)??zoomScale
 offsets[slot]=Math.max(-120,gesture.x-x/zoomScale)
 panHeight(gesture.y+(y-street)/zoomScale,zoomScale)
 paintMap()
}
function begin(e,kind){
 if(gesture?.onMap&&!kind&&e.pointerType==='touch'&&e.pointerId!==gesture.id)return startPinch(e)
 if(gesture||!e.isPrimary||e.button!==0)return
 e.preventDefault()
 const pos=mapPoint(e),hit=kind||tool?null:pick(pos)
 const before=snapshot()
 const newType=kind||(!hit&&tool)
 const startOffset=offsets[slot]
 gesture={id:e.pointerId,pos,start:pos,before,kind:newType,hit,startOffset,startHeight:elevations[slot],
  onMap:!kind&&e.pointerType==='touch',previous:sel}
 e.currentTarget.setPointerCapture(e.pointerId)
 if(newType){
  const w=toolsList[newType][1]
  sel=before.length
  drafts[slot].push({type:newType,w,x:0,h:0})
  if(newType==='girder')drafts[slot][sel].id=nextBeamId++
  place(pos)
 }else sel=hit?.i??-1
 paintMap()
}
function fitOnBeam(o,b,x){
 const limit=Math.max(0,(b.w-o.w)/2)
 o.x=b.x+Math.max(-limit,Math.min(limit,x-b.x))
 o.h=b.h
 o.mount=b.id
}
function moveCargo(b,before,resize){
 const dx=resize?0:b.x-before[sel].x
 drafts[slot].forEach((o,i)=>{
  if(o.mount===b.id)fitOnBeam(o,b,before[i].x+dx)
 })
}
function stackTarget(item,y){
 // Ignore the moving crate so its previous position cannot support itself.
 gesture.supports??=compileMap(drafts[slot].filter(o=>o!==item)).supports
 let target,distance=Infinity
 for(const [o,base] of gesture.supports){
  if(o.type!=='wood'||Math.abs(o.x-item.x)>crateSize/2+5)continue
  const top=base+crateSize
  const delta=Math.abs(y-top)
  if(delta<=crateSize&&delta<distance){target=o;distance=delta}
 }
 return target
}
function place(pos){
 const {before,kind,hit,start,startOffset}=gesture
 const z=zoomScale
 const dx=(pos.x-start.x)/z
 if(!kind&&!hit){
  offsets[slot]=Math.max(-120,startOffset-dx)
  panHeight(gesture.startHeight+(pos.y-start.y)/z,z)
  return
 }
 const item=drafts[slot][sel],old=before[sel]
 const x=offsets[slot]+Math.min(mapW,Math.max(0,pos.x))/z
 const y=(groundLine(z)-pos.y)/z
 if(hit?.side){
  const anchor=old.x-hit.side*old.w/2
  const end=Math.max(200,snap(x))
  item.w=Math.max(minWidth(item),(end-anchor)*hit.side)
  item.x=anchor+hit.side*item.w/2
 }else{
  item.x=Math.max(minX(item.w),snap(kind?x:old.x+dx+offsets[slot]-startOffset))
  const rise=kind?y:old.h+(start.y-pos.y)/z+(elevations[slot]-gesture.startHeight)
  if(item.type==='platform'){
   // Leave a small touch target for the ceiling even at maximum zoom.
   item.h=(floor-rise)*z<=5?floor:Math.max(20,snap(rise))
  }
  if(item.type==='girder')item.h=Math.min(floor,Math.max(floor-H+beamDepth,Math.round(rise+(kind?beamDepth/2:0))))
  if(item.type==='wood'||item.type==='cone'){
   const crate=item.type==='wood'&&stackTarget(item,y)
   if(crate){
    item.x=crate.x;item.mount=crate.mount||null;item.h=crate.h
    return
   }
   // Aim at the beam or just above it. A drop below the beam targets the street.
   let target
   for(const b of drafts[slot]){
    if(b.type!=='girder'||Math.abs(item.x-b.x)>b.w/2+5||y<b.h-beamDepth||y>b.h+82)continue
    if(!target||Math.abs(y-b.h)<Math.abs(y-target.h))target=b
   }
   if(target)fitOnBeam(item,target,item.x)
   else{item.mount=null;item.h=0}
  }
 }
 if(item.type==='girder'&&old)moveCargo(item,before,hit?.side)
}
// Continue scrolling while a dragged piece is held at either edge.
function edgePan(now){
 if(!gesture||!gesture.scrolling)return
 const pos=gesture.pos
 const dir=pos.x<24?-1:pos.x>mapW-24?1:0
 const vertical=gesture.hit?.side||!maxElevation(zoomScale)?0:pos.y<18?1:pos.y>mapH-12?-1:0
 if((!dir&&!vertical)||pos.y<0||pos.y>mapH){gesture.scrolling=false;return}
 const dt=Math.max(0,Math.min(40,now-gesture.last))
 gesture.last=now
 offsets[slot]=Math.max(-120,offsets[slot]+dir*dt*.34/zoomScale)
 panHeight(elevations[slot]+vertical*dt*.2/zoomScale,zoomScale)
 place(pos);paintMap()
}
function move(e){
 if(gesture?.points)return pinch(e)
 if(gesture?.id!==e.pointerId)return
 gesture.pos=mapPoint(e)
 if(Math.hypot(gesture.pos.x-gesture.start.x,gesture.pos.y-gesture.start.y)<4)return
 gesture.moved=true
 if(sel>=0&&!gesture.scrolling&&(gesture.pos.x<24||gesture.pos.x>mapW-24||
    maxElevation(zoomScale)&&(gesture.pos.y<18||gesture.pos.y>mapH-12))){
  gesture.scrolling=true;gesture.last=performance.now()
 }
 place(gesture.pos);paintMap()
}
function end(e){
 if(gesture?.points?.has(e.pointerId)){
  gesture=null
  return
 }
 if(gesture?.id!==e.pointerId)return
 const {before,kind,moved,startOffset}=gesture,pos=mapPoint(e)
 if(e.type==='pointercancel'||(kind&&(pos.y>mapH+5||pos.y< -5))){
  drafts[slot]=before;sel=-1
  offsets[slot]=startOffset
  elevations[slot]=gesture.startHeight
  tool=!moved&&e.type!=='pointercancel'&&tool!==kind?kind:null
 }else{
  if(moved)place(pos)
  commit(before);tool=null
 }
 gesture=null;paintMap()
}
function bindDrag(target,kind){
 target.onpointerdown=e=>begin(e,kind)
 target.onpointermove=move
 target.onpointerup=target.onpointercancel=end
}
bindDrag(board,null)
board.onwheel=e=>{
 e.preventDefault()
 offsets[slot]=Math.max(-120,offsets[slot]+(e.deltaX||e.deltaY)/zoomScale)
 paintMap()
}
for(let i=0;i<3;i++)button(el('slots'),'LINE '+(i+1),()=>openEditor(i))
for(const [type,[title,,shape]] of Object.entries(toolsList)){
 const b=button(el('tools'),'<svg viewBox="0 0 38 22"><path d="'+shape+'"/></svg>'+title,e=>{
  if(!e.detail){tool=type;paintMap()}
 })
 b.dataset.tool=type;bindDrag(b,type)
}
function zoom(by){
 const next=by>0?zooms.find(v=>v>zoomScale):zooms.findLast(v=>v<zoomScale)
 if(gesture||!next)return
 const z=zoomScale,piece=drafts[slot][sel]
 let center=offsets[slot]+mapW/2/z
 let focus=elevations[slot]?(groundLine(z)-mapH/2)/z:0
 if(piece){
  const [,b,,h]=bounds(piece,compileMap(drafts[slot]))
  center=piece.x
  focus=piece.type==='platform'?b+h:b+h/2
 }
 zoomScale=next
 for(let i=0;i<elevations.length;i++)elevations[i]=Math.min(elevations[i],maxElevation(next))
 offsets[slot]=Math.max(-120,center-mapW/2/next)
 panHeight(focus-(street-mapH/2)/next,next)
 paintMap()
}
el('zoomIn').onclick=()=>zoom(1)
el('zoomOut').onclick=()=>zoom(-1)
function lengthen(amount){
 const before=snapshot(),o=drafts[slot][sel]
 o.w=Math.max(minWidth(o),o.w+amount)
 o.x=Math.max(minX(o.w),o.x)
 if(o.type==='girder')moveCargo(o,before,true)
 commit(before);paintMap()
}
el('shorter').onclick=()=>lengthen(-40)
el('longer').onclick=()=>lengthen(40)
el('remove').onclick=()=>{
 const before=snapshot()
 const [removed]=drafts[slot].splice(sel,1)
 if(removed.type==='girder')for(const o of drafts[slot]){
  if(o.mount===removed.id){o.mount=null;o.h=0}
 }
 sel=-1;commit(before);paintMap()
}
el('undo').onclick=()=>{drafts[slot]=undoStack[slot].pop();sel=-1;persist();paintMap()}
el('testRide').onclick=()=>useCourse('LINE '+(slot+1),'ollieCustom'+slot,drafts[slot],true)
el('back').onclick=()=>editor.hidden?routes.close():openRoutes()
routes.oncancel=e=>{e.preventDefault();el('back').click()}

// Some phones suppress the next synthesized click after a drag. Use pointer
// release for the editor controls, retaining native clicks for keyboard/mouse.
for(const group of [el('actions'),el('slots'),el('lineTools')]){
 group.addEventListener('pointerup',event=>{
  if(event.pointerType!=='touch')return
  const b=event.target.closest('button')
  if(b&&document.elementFromPoint(event.clientX,event.clientY)===b)b.click()
 })
 group.addEventListener('click',event=>{
  if(event.pointerType==='touch'||event.sourceCapabilities?.firesTouchEvents)event.stopImmediatePropagation()
 },true)
}
