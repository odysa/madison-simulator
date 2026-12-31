// Compare two captures of the same WebGPU route and guard against dropped
// content, different camera paths, resolution changes and silent fallback.
// node tests/native-cost.mjs before/ after/ [--strict]
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'

const [before,after]=process.argv.slice(2,4).map(dir=>JSON.parse(readFileSync(join(dir,'samples.json'))))
assert.equal(before.backend,'native')
assert.equal(after.backend,'native')
assert(before.benchmark&&after.benchmark&&!before.profile&&!after.profile)
assert.deepEqual(before.driver,after.driver)
assert.equal(before.software,after.software)
assert.equal(before.results.length,after.results.length)
assert(before.results.length>0)
function stats(a){
  assert(a.length>=5&&a.every(n=>Number.isFinite(n)&&n>0))
  const s=[...a].sort((x,y)=>x-y),mid=Math.floor(s.length/2)
  return {median:(s[mid]+s[a.length-1-mid])/2,p95:s[Math.ceil(.95*s.length)-1],raw:a}
}
const rows=before.results.map((a,i)=>{
  const b=after.results[i]
  for(const k of ['id','eye','rot','fov','hour','weather','mode','time','quality','scale','pixels','scene','lights']){
    assert.deepEqual(a[k],b[k],a.id+' '+k)
  }
  assert.equal(a.scale,1)
  assert.deepEqual(a.scene,a.pixels)
  assert.equal(a.quality,2)
  assert.equal(a.ms.length,b.ms.length)
  assert.deepEqual(a.errs,[])
  assert.deepEqual(b.errs,[])
  const prev=stats(a.ms),next=stats(b.ms)
  return {scene:a.id,resolution:a.pixels,prev,next,percentSaved:100*(1-next.median/prev.median)}
})
const faster=rows.every(r=>r.percentSaved>0&&r.next.p95<=r.prev.p95)
const deviceTest=!before.software&&!!before.driver?.name&&!before.driver.fallback&&rows.every(r=>r.prev.raw.length>=120)
console.log(JSON.stringify({driver:before.driver,software:before.software,rows,faster,deviceTest},null,2))
if(process.argv.includes('--strict')){
  assert(deviceTest,'Insufficient hardware data for a device decision')
  assert(faster,'Median or tail latency did not improve')
}
