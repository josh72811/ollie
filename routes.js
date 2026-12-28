const el=id=>document.getElementById(id)
const routes=el('routes'),editor=el('editor'),strip=el('strip')
let constructionTools=false
const toolsList={
 h:['Low beam','M8 0H10V5H28V0H30V5H36V12H2V5H8Z'],
 r:['Ramp','M0 21L36 3V21Z'],
 t:['Stairs','M0 17H11V22H0ZM13 10H24V15H13ZM26 3H37V8H26Z'],
 b:['Release','M0 15H9V21H0ZM10 9H19V15H10ZM20 3H29V9H20ZM30 21L34 11L38 21Z'],
 s:['Cone','M8 20L16 1H21L30 20Z'],
 d:['Double','M1 20L8 2H12L19 20ZM20 20L27 2H31L38 20Z'],
 g:['Gap','M0 10H13V21H0ZM25 10H38V21H25Z'],
 p:['Pit','M0 10H7V21H0ZM31 10H38V21H31Z'],
 u:['Up','M0 15H13V21H0ZM24 3H38V21H24Z'],
 v:['Down','M0 3H13V21H0ZM24 15H38V21H24Z']
}
const distances={'-':'CHAIN','.':'CLOSE','':'NORMAL','+':'WIDE'}
const drafts=[[],[],[]],historyBySlot=[[],[],[]]
let slot=0,cursor=-1,stored=true
function heights(tokens){
 let h=0
 for(const t of tokens){
  if(typeof t!=='string'||!/^[sdgpuvhtrb][.+-]?$/.test(t))return -1
  if(h&&'tbr'.includes(t[0]))return -1
  h+=t[0]==='u'?1:t[0]==='v'?-1:0
  if(h<0||h>2)return -1
 }
 return h
}
for(let i=0;i<3;i++){
 try{
  const data=JSON.parse(localStorage.getItem('ollieDraft'+i))
  if(Array.isArray(data)&&data.length<=96&&heights(data)>=0)drafts[i]=data
 }catch{stored=false}
}
function readBest(key){
 try{return Number(localStorage[key])||0}catch{return 0}
}
function useCourse(title,key,notes,custom=false){
 unlock().catch(()=>{})
 routes.close()
 courseTitle=title;bestKey=key;best=readBest(key);customRide=custom
 endless=!notes
 if(!endless)loadCourse(notes)
 attempt=1;reset()
}
function button(parent,text,action,style=''){
 const b=document.createElement('button')
 b.innerHTML=text;b.className=style;b.onclick=action;parent.append(b)
 return b
}
function openRoutes(){
 if(mode==='run')pause()
 if(!['ready','pause','won'].includes(mode))return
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
 button(list,'<strong>ENDLESS</strong><small>BEST '+readBest('ollieEndlessV3')+' M</small>',()=>useCourse('ENDLESS','ollieEndlessV3',null),'dark')
 button(list,'<strong>LEVEL CREATOR</strong><small>BUILD &amp; RIDE / 3 SLOTS</small>',()=>openEditor(slot),'dark')
 if(!routes.open)routes.showModal()
}
function openEditor(i){
 if(!routes.open)openRoutes()
 slot=i;cursor=drafts[i].length-1
 el('levels').hidden=true;editor.hidden=false
 el('routeTitle').textContent='LEVEL CREATOR'
 renderEditor()
}
function edit(next,index,undo=false){
 const h=historyBySlot[slot]
 if(heights(next)<0){
  el('hint').textContent='Keep platforms between ground and two steps high.'
  return
 }
 if(!undo){
  h.push([drafts[slot],cursor])
  if(h.length>96)h.shift()
 }
 drafts[slot]=next;cursor=index
 try{
  localStorage.setItem('ollieDraft'+slot,JSON.stringify(next))
  if(bestKey==='ollieCustom'+slot){customRide=false;mode='ready';endless=false;bestKey='ollieYardV3';best=readBest(bestKey);courseTitle='01 / THE YARD';loadCourse(levels[0].notes);p=fresh();prevX=prevY=0;dust=[]}
  localStorage.removeItem('ollieCustom'+slot)
  stored=true
 }catch{stored=false}
 renderEditor()
}
function icon(k){
 return '<svg viewBox="0 0 38 22"><path d="'+toolsList[k][1]+'"/></svg>'
}
function renderEditor(){
 const line=drafts[slot],selected=line[cursor]
 for(const key of ['slots','strip','tools'])el(key).replaceChildren()
 drafts.forEach((d,i)=>button(el('slots'),'LINE '+(i+1)+' / '+d.length,()=>openEditor(i),slot===i?'active':''))
 button(strip,'START',()=>{cursor=-1;renderEditor()},cursor===-1?'active':'')
 line.forEach((t,i)=>{
  const b=button(strip,icon(t[0])+'<small>'+distances[t.slice(1)]+'</small>',()=>{cursor=i;renderEditor()},cursor===i?'active':'')
  b.setAttribute('aria-label',(i+1)+' '+toolsList[t[0]][0]+' '+distances[t.slice(1)])
 })
 const active=strip.children[cursor+1]
 strip.scrollLeft=active.offsetLeft-strip.offsetLeft-strip.clientWidth/2+25
 for(const k of (constructionTools?'hrtb':'sdgpuv')){
  const next=line.slice()
  next.splice(cursor+1,0,k)
  button(el('tools'),icon(k)+toolsList[k][0],()=>edit(next,cursor+1)).disabled=heights(next)<0||line.length>=96
 }
 button(el('tools'),constructionTools?'BASIC':'MORE +',()=>{constructionTools=!constructionTools;renderEditor()},'dark')
 el('hint').textContent=constructionTools?
  'Build ramps and stairs at street level. Release adds a cone after the stairs.':
  (stored?'Autosaved here':'Session only')+' / '+(line.length===96?'Line full': 'Tap a tile, then add after it.')+' / '+(heights(line)?'Auto descent at end':'Up to 96 tiles')
 el('remove').disabled=!selected
 el('spacing').disabled=!selected||selected[0]==='v'||(cursor===line.length-1&&!heights(line))
 el('undo').disabled=!historyBySlot[slot].length
 el('testRide').disabled=!line.length
}
el('remove').onclick=()=>edit(drafts[slot].filter((_,i)=>i!==cursor),cursor-1)
el('spacing').onclick=()=>{
 const next=drafts[slot].slice(),t=next[cursor],keys=Object.keys(distances)
 next[cursor]=t[0]+keys[(keys.indexOf(t.slice(1))+1)%keys.length]
 edit(next,cursor)
}
el('undo').onclick=()=>edit(...historyBySlot[slot].pop(),true)
el('testRide').onclick=()=>{
 const line=drafts[slot],out=line.concat(Array(heights(line)).fill('v'))
 useCourse('LINE '+(slot+1),'ollieCustom'+slot,phrase(out.join(' ')),true)
}
el('back').onclick=()=>editor.hidden?routes.close():openRoutes()
routes.oncancel=e=>{e.preventDefault();el('back').click()}
