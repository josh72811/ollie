// A line is shared as piece coordinates plus the takeoff ticks of a winning
// run. Re-simulate in isolation, never touching the active editor or course.
const pieces=['cone','wood','pit','platform','girder']
const replayPhysics=typeof module!=='undefined'?require('./physics'):{compileMap,crateSize,fresh,step,speed,dt}
function pack(items){
 return items.map(o=>[pieces.indexOf(o.type),o.x,o.w,o.h,o.type==='girder'?o.id:o.mount||0])
}
function unpack(rows){
 const {compileMap,crateSize}=replayPhysics
 if(!Array.isArray(rows)||!rows.length||rows.length>600)throw Error('Invalid piece count')
 const ids=new Set()
 const items=rows.map(row=>{
  if(!Array.isArray(row)||row.length!==5||!row.every(Number.isFinite))throw Error('Invalid piece')
  const [kind,x,w,h,id]=row,type=pieces[kind]
  if(!type||w<=0||x-w/2<199.99||x+w/2>100000||h<0||h>309||
     !Number.isSafeInteger(id)||id<0)throw Error('Invalid coordinates')
  const o={type,x,w,h}
  if(type==='girder'){
   if(!id||ids.has(id)||w<40||h<13)throw Error('Invalid beam')
   ids.add(id);o.id=id
  }else if(type==='cone'||type==='wood'){
   if(w!==(type==='wood'?crateSize:58))throw Error('Invalid piece size')
   o.mount=id||null
  }else if(id||type==='platform'&&h<1||type==='pit'&&h!==0)throw Error('Invalid terrain')
  return o
 })
 const map=compileMap(items)
 if(items.some(o=>(o.type==='cone'||o.type==='wood')&&!map.supports.has(o)))throw Error('A piece needs support')
 return items
}
function wins(items,jumps){
 const {compileMap,fresh,step,speed,dt}=replayPhysics
 if(!Array.isArray(jumps)||jumps.length>2000)return false
 const map=compileMap(items),r=fresh()
 let next=0
 for(let tick=0;tick<=Math.ceil(map.finish/(speed*dt))+1&&r.state==='run';tick++){
  const jump=jumps[next]===tick
  if(jump){
   if(!r.on)return false
   next++
  }
  step(r,jump,undefined,map)
 }
 return next===jumps.length&&r.state==='won'
}
function encodeLine(name,items,jumps){
 const bytes=new TextEncoder().encode(JSON.stringify([1,name,pack(items),jumps]))
 let binary=''
 for(const b of bytes)binary+=String.fromCharCode(b)
 return btoa(binary).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
}
function decodeLine(code){
 if(!code||code.length>100000)throw Error('Invalid length')
 const binary=atob(code.replaceAll('-','+').replaceAll('_','/'))
 const [version,name,rows,jumps]=JSON.parse(new TextDecoder().decode(Uint8Array.from(binary,c=>c.charCodeAt(0))))
 if(version!==1||typeof name!=='string'||!name.trim()||name.length>32)throw Error('Invalid line')
 const items=unpack(rows)
 if(!wins(items,jumps))throw Error('Incomplete replay')
 return {name,items}
}
const sections=[],lineClears=[null,null,null]
let recording=null
function beginRecording(items,entry){
 recording=items?{items,entry,slot,jumps:[]}:null
}
function resetRecording(){if(recording)recording.jumps=[]}
function recordEffect(kind){
 if(kind==='pop')recording.jumps.push(Math.round(p.x/(speed*dt)))
 fx(kind)
}
function recordClear(){
 const {entry,items,jumps,slot:i}=recording
 if(entry){
  entry.jumps=jumps
  if(sections.includes(entry))storeSections()
 }else if(items===drafts[i]){
  lineClears[i]=jumps
  try{localStorage.setItem('ollieClear'+i,JSON.stringify([pack(items),jumps]))}catch{}
 }
}
function forgetClear(i){
 lineClears[i]=null
 try{localStorage.removeItem('ollieClear'+i)}catch{}
}
function mixedSections(){return sections.filter(s=>s.mix&&s.jumps).map(s=>compileMap(s.items))}
function storeSections(){
 try{
  localStorage.setItem('ollieSections1',JSON.stringify(sections.map(s=>[s.name,pack(s.items),s.jumps,s.mix])))
  return true
 }catch{return false}
}
function loadLibrary(){
 for(let i=0;i<3;i++){
  try{
   const [rows,jumps]=JSON.parse(localStorage.getItem('ollieClear'+i))
   if(JSON.stringify(rows)===JSON.stringify(pack(drafts[i]))&&wins(drafts[i],jumps))lineClears[i]=jumps
  }catch{}
 }
 try{
  const saved=JSON.parse(localStorage.getItem('ollieSections1')||'[]')
  for(const [name,rows,replay,mix] of saved){
   const items=unpack(rows)
   const jumps=wins(items,replay)?replay:null
   sections.push({name,items,jumps,mix:!!(mix&&jumps)})
  }
 }catch{}
}
function returnLabel(){return recording?.entry?'SECTIONS':'EDIT LINE'}
function returnToEditor(){
 const entry=recording?.entry
 openEditor(slot)
 if(entry&&!sections.includes(entry))incoming(entry)
 else if(entry)showSections()
}
function rideEntry(entry){
 library.close()
 useCourse(entry.name.toUpperCase().slice(0,20),'ollieSectionRun',entry.items,true,entry)
 best=0
}
function appendItems(list,items,nextId){
 const first=Math.min(...items.map(o=>o.x-o.w/2))
 const offset=list.length?Math.max(...list.map(o=>o.x+o.w/2))+500-first:0
 const ids=new Map()
 for(const o of items)if(o.id)ids.set(o.id,nextId())
 return list.concat(items.map(o=>{
  const copy={...o,x:o.x+offset}
  if(o.id)copy.id=ids.get(o.id)
  if(o.mount)copy.mount=ids.get(o.mount)
  return copy
 }))
}
function addToMap(entry,replace=false){
 const before=snapshot()
 if(replace&&before.length&&!confirm('Replace Line '+(slot+1)+'? You can undo this in the editor.'))return
 const base=replace?[]:before
 drafts[slot]=appendItems(base,entry.items,()=>nextBeamId++)
 const added=drafts[slot].slice(base.length)
 offsets[slot]=Math.max(-120,Math.min(...added.map(o=>o.x-o.w/2))-120)
 elevations[slot]=0;sel=-1;tool=null
 commit(before);library.close();paintMap()
}
function sliceLine(items,from,to){
 // Keep the whole beam assembly even when a range starts at its cargo.
 const ids=new Set()
 const within=o=>o.x>=from&&o.x<=to
 for(const o of items)if(within(o)&&(o.id||o.mount))ids.add(o.id||o.mount)
 const selected=items.filter(o=>within(o)||ids.has(o.id||o.mount))
 // A long platform may have its center outside the selection.
 const cargo=selected.filter(o=>!o.mount&&(o.type==='cone'||o.type==='wood'))
 const slice=items.filter(o=>selected.includes(o)||
  ((o.type==='platform'||o.type==='wood'&&!o.mount)&&cargo.some(c=>Math.abs(o.x-c.x)<=o.w/2)))
 if(!slice.length)throw Error('No pieces in this range.')
 const first=Math.min(...slice.map(o=>o.x-o.w/2))
 const shift=Math.min(from,first-200)
 return unpack(pack(slice.map(o=>({...o,x:o.x-shift}))))
}

let library,body
function panel(title,markup){
 el('closeLibrary').onclick=()=>library.close()
 el('libraryTitle').textContent=title
 body.innerHTML=markup
 if(!library.open)library.showModal()
}
function showSections(message=''){
 const items=drafts[slot]
 const end=Math.ceil(Math.max(0,...items.map(o=>o.x+o.w/2))/100)
 panel('SECTIONS  /  LINE '+(slot+1),`
  <p>Save a line or a range in meters. Select by center. Supports come along.</p>
  <form class="row" id="saveSection">
   <input id="sectionName" type="text" maxlength="24" placeholder="Section name" aria-label="Section name" required>
   <label for="fromM">FROM</label><input id="fromM" type="number" min="0" step="any" value="0" required>
   <label for="toM">TO</label><input id="toM" type="number" min="0" step="any" value="${end}" required>
   <button class="accent" ${items.length?'':'disabled'}>SAVE</button>
  </form>
  <div class="shelf" id="shelf"></div>
  <div id="notice" class="status" role="status"></div>`)
 const notice=el('notice')
 notice.textContent=message||'Beat a section to unlock Share and Endless. Append adds it after the last piece.'
 if(!sections.length)el('shelf').innerHTML='<p style="padding:18px 0">No saved sections yet. Your sections stay in this browser.</p>'
 for(const entry of sections){
  const row=document.createElement('div')
  row.className='entry'
  const name=document.createElement('span')
  name.textContent=entry.name
  const info=document.createElement('small')
  info.textContent=entry.items.length+(entry.items.length===1?' PC / ':' PCS / ')+(entry.jumps?'CLEARED':'UNBEATEN')
  name.append(info);row.append(name)
  el('shelf').append(row)
  if(items.length)button(row,'APPEND',()=>addToMap(entry))
  button(row,'LOAD',()=>addToMap(entry,true))
  button(row,'RIDE',()=>rideEntry(entry),'solid')
  button(row,'SHARE',()=>shareLine(entry,showSections)).disabled=!entry.jumps
  const mix=button(row,entry.mix?'ENDLESS ON':'ENDLESS OFF',()=>{
   entry.mix=!entry.mix
   if(!storeSections()){entry.mix=!entry.mix;notice.textContent='Could not save this change.';return}
   mix.textContent=entry.mix?'ENDLESS ON':'ENDLESS OFF'
   mix.classList.toggle('accent',entry.mix)
   notice.textContent=entry.mix?'Included in future Endless runs on this device.':'Removed from the Endless rotation.'
  },entry.mix?'accent':'')
  mix.disabled=!entry.jumps
  button(row,'&times;',()=>{
   if(!confirm('Delete saved section “'+entry.name+'”?'))return
   const i=sections.indexOf(entry)
   sections.splice(i,1)
   if(!storeSections()){sections.splice(i,0,entry);notice.textContent='Could not delete the section.';return}
   showSections('Section deleted.')
  }).setAttribute('aria-label','Delete '+entry.name)
 }
 el('saveSection').onsubmit=e=>{
  e.preventDefault()
  const name=el('sectionName').value.trim(),from=el('fromM').valueAsNumber*100,to=el('toM').valueAsNumber*100
  if(!name||from>to){notice.textContent='Enter a name and a valid range.';return}
  try{
   const part=sliceLine(items,from,to)
   const same=JSON.stringify(pack(items))===JSON.stringify(pack(part))
   sections.unshift({name,items:part,jumps:same?lineClears[slot]:null,mix:false})
   if(!storeSections()){sections.shift();notice.textContent='Storage full or unavailable. Section was not saved.';return}
   showSections('Saved in this browser. '+(same&&lineClears[slot]?'Ready to share.':'Beat this section to unlock Share and Endless.'))
  }catch(error){notice.textContent=error.message}
 }
}
function shareLine(entry,back){
 if(!entry.jumps)return
 const link=new URL(location.protocol==='file:'?'https://josh72811.github.io/ollie/':location.href)
 link.search=''
 try{
  const code=encodeLine(entry.name,entry.items,entry.jumps)
  decodeLine(code)
  link.hash='ollie='+code
 }catch{
  panel('CANNOT SHARE','<p>Check the replay and piece placement. Links support up to 600 pieces and 1,000 meters.</p>')
  return
 }
 panel('SHARE  /  CLEARED',`
  <p>Send this playable link to a friend or paste it into chat as a section design.</p>
  <textarea id="shareUrl" aria-label="Playable link" readonly></textarea>
  <div class="row"><button id="copyLine" class="solid">COPY LINK</button><button id="sendLine" class="accent">SHARE</button></div>
  <div class="status" role="status" id="copyStatus"></div>`)
 const field=el('shareUrl')
 field.value=link.href
 el('copyLine').onclick=async()=>{
  const status=el('copyStatus')
  try{await navigator.clipboard.writeText(field.value);status.textContent='Link copied.'}
  catch{field.focus();field.select();status.textContent='Select Copy to copy the link.'}
 }
 if(!navigator.share)el('sendLine').remove()
 else el('sendLine').onclick=async()=>{
  try{await navigator.share({title:'Ollie / '+entry.name,url:field.value})}
  catch(error){if(error.name!=='AbortError')el('copyStatus').textContent='Use Copy Link instead.'}
 }
 if(back)el('closeLibrary').onclick=()=>showSections()
}
function incoming(entry){
 panel('SHARED LINE',`
  <p id="incomingName"></p>
  <p>Winning ride verified. Save a copy to Sections to reuse it in the editor.</p>
  <div class="row"><button id="saveCopy" class="solid">SAVE SECTION</button><button id="rideCopy" class="accent">RIDE</button></div>
  <div id="received" class="status" role="status"></div>`)
 el('incomingName').textContent=entry.name+' / '+entry.items.length+' pieces'
 el('rideCopy').onclick=()=>rideEntry(entry)
 el('saveCopy').onclick=()=>{
  sections.unshift(entry)
  if(!storeSections()){sections.shift();el('received').textContent='Could not save in this browser.';return}
  el('saveCopy').disabled=true
  el('received').textContent='Saved in Sections. Your three lines are unchanged.'
 }
}
function receiveLink(){
 if(!location.hash.startsWith('#ollie='))return
 if(mode==='run')pause()
 try{incoming(decodeLine(location.hash.slice(7)))}
 catch{panel('LINK UNAVAILABLE','<p>This link is incomplete or its replay did not finish the course.</p>')}
}
if(typeof module!=='undefined'){
 module.exports={pack,unpack,wins,encodeLine,decodeLine,appendItems,sliceLine}
}else{
 library=el('library');body=library.querySelector('main')
 loadLibrary()
 el('sections').onclick=()=>showSections()
 el('lineShare').onclick=()=>shareLine({name:'Line '+(slot+1),items:drafts[slot],jumps:lineClears[slot]})
 window.addEventListener('hashchange',receiveLink)
 receiveLink()
}
