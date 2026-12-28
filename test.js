const assert=require('node:assert/strict')
const {fresh,step,cues,roads,bufferTime,dt,speed}=require('./physics')
function play(shift,hold=false){
 const p=fresh()
 let i=0
 while(p.state==='run'){
  if(p.x>=cues[i]+shift){p.buffer=bufferTime;i++}
  step(p,hold&&i>0)
 }
 console.log({shift,hold,jumps:i,state:p.state,time:p.x/speed})
 return p.state
}
for(const shift of [-10,0,10])assert.equal(play(shift),'won')
for(const shift of [-30,30])assert.equal(play(shift),'crash')
assert.equal(play(0,true),'crash')
for(const x of [0,roads[0].b-10]){
 const p=fresh();p.x=x
 for(let i=0;i<2/dt;i++)step(p,false)
 assert.equal(p.state,'crash')
}
const held=fresh();held.x=-500
let pops=0
for(let i=0;i<230;i++)step(held,true,k=>{if(k==='pop')pops++})
assert.equal(pops,3)
console.log('Collision, pit, finish and hold checks passed')
