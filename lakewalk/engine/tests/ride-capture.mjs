import assert from 'node:assert/strict'
import {beginRideProfile,summarize} from '../src/ride-capture.js'
Object.assign(globalThis,{innerWidth:393,innerHeight:682,devicePixelRatio:3})
const dims={width:1179,height:2046}
const game={canvas:{...dims},optics:{image:{...dims}},settings:{weather:'sunny',hour:9},
  native:{adapter:{vendor:'test'},errors:[],timer:{}},renderer:{info:{render:{calls:1,triangles:99}}},q:2}
const run=beginRideProfile(game,'test','webgpu',0)
run.draw(2999,0,0)
assert.equal(run.seconds(3000),0)
run.draw(3000,0,0)
for(let i=1;i<=900;i++){
  const now=3000+i*1000/60
  if(i%30===0)game.native.timer.latest={passes:{scene:8}}
  run.draw(now,2,0)
}
assert.equal(run.seconds(18000),15)
const a=run.finish()
assert.equal(a.queries.length,30)
assert.equal(a.first.count,300)
assert.equal(a.last.count,300)
assert.equal(a.all.fps,60)
assert.equal(a.all.p95,16.67)
assert.deepEqual(a.issues,[])
assert.equal(run.finish(),undefined)
assert.equal(summarize([]),null)
const bad=beginRideProfile({...game,native:null,software:true},'test','webgpu',0)
bad.draw(3000,1,0)
game.canvas.width=393
bad.draw(3480,1,1)
const b=bad.finish('interrupted')
for(const issue of ['interrupted','backend fallback','software','resolution or quality'])assert(b.issues.includes(issue))
assert.equal(b.all.max,480)
assert.equal(b.all.over20,1)
assert.equal(b.queries.length,0)
console.log('Timing, real elapsed motion, unique timestamps and disqualification flags passed')
