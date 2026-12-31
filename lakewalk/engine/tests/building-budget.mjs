// This is a cost report, not a hard-coded snapshot of every city mesh.
// Check the arithmetic against the generated geometry and keep the
// published UW survey independent of purely decorative city changes.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {audit,detailBudget,report} from '../scripts/campus-buildings.mjs';

const result=audit();
const {rows,budget}=result;
const levels=detailBudget(result);
assert.deepEqual(Object.keys(levels),['near','middle','distant']);
for(const [i,level] of Object.values(levels).entries()){
  const counts=rows.map(r=>r.triangles[i]);
  assert(counts.every(n=>n>0&&Number.isSafeInteger(n)));
  assert.equal(level.triangles,counts.reduce((sum,n)=>sum+n,0));
  assert.equal(level.buildings,counts.length);
  const sorted=counts.slice().sort((a,b)=>b-a);
  assert.deepEqual(level.largest.map(r=>r.triangles),sorted.slice(0,12));
  for(const r of level.largest)assert(rows.some(b=>b.name===r.name&&b.id===r.id&&b.triangles[i]===r.triangles));
}
const original=readFileSync(new URL('../docs/campus-buildings.md',import.meta.url),'utf8');
assert.equal(report(result),original);
const city=rows.find(r=>!r.source);
city.triangles[0]+=84;budget[0]+=84;
assert.equal(report(result),original);
assert.equal(detailBudget(result).near.triangles,levels.near.triangles+84);
const roof=rows.find(r=>r.reliable);
roof.after+=50;
assert.notEqual(report(result),original,'changes in the survey must remain visible');
console.log('All three levels, totals and top twelve checked for',rows.length,'buildings.');
