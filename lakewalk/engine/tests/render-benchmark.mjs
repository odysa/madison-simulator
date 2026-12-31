// Compare stopped-clock step times from render-parity.mjs BENCH=1. This is
// deliberately separate from visual error and from on-screen frame cadence.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
const [gl,gpu]=process.argv.slice(2,4).map(dir=>JSON.parse(readFileSync(join(dir,'samples.json'))))
assert(gl.benchmark && gpu.benchmark)
assert.equal(gl.backend,'webgl2')
assert.equal(gpu.backend,'native')
assert.equal(gl.software,gpu.software)
assert.equal(gl.results.length,gpu.results.length)
assert(gl.results.length>0)
function stats(values) {
  assert(values.length>=5 && values.every(x=>x>0&&Number.isFinite(x)))
  const a=[...values].sort((a,b)=>a-b),mid=Math.floor(a.length/2)
  return {p50:(a[mid]+a[a.length-1-mid])/2,p95:a[Math.ceil(.95*a.length)-1]}
}
const rows=gl.results.map((a,i)=>{
  const b=gpu.results[i]
  for(const key of ['id','eye','rot','fov','time','hour','mode','weather','quality','pixels','scene','scale'])assert.deepEqual(a[key],b[key],key)
  assert.deepEqual(a.scene,a.pixels)
  for(const t of [a,b])assert.deepEqual(t.errs,[])
  assert.equal(a.ms.length,b.ms.length)
  const one=stats(a.ms),two=stats(b.ms)
  return {id:a.id,count:a.ms.length,pixels:a.scene,gl:one,gpu:two,medianRatio:two.p50/one.p50}
})
const faster=rows.every(r=>r.medianRatio<1 && r.gpu.p95<=r.gl.p95)
const sufficient=!gl.software&&rows.every(r=>r.count>=120)
console.log(JSON.stringify({software:gl.software,drivers:[gl.driver,gpu.driver],rows,faster,sufficient},null,2))
if(process.argv.includes('--strict')){
  assert(sufficient,'Hardware and >=120 samples per scene required')
  assert(faster,'Check slower median or tail latency')
}
