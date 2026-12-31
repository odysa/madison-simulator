// Resolve individual atlas panes so a passing check cannot hide a buried
// basement behind a safe upper row. Optional --v22 repeats on the shipped worker.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {runInNewContext} from 'node:vm';
import {Campus} from '../src/geo.js';
import {Batch} from '../src/mesh.js';
import {building} from '../src/architecture.js';
import {districtSeed,openDistrict} from '../src/district-packets.js';

const read=n=>gunzipSync(readFileSync(new URL('../public/world/'+n+'.gz',import.meta.url)));
const h=read('height'),w=new Campus(JSON.parse(read('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2));
const worker=openDistrict(structuredClone(districtSeed(w)));
const targets=[[870590639,166],[-2649615,46],[366245391,30],[107465448,0]];
let shipped;
if(process.argv.includes('--v22')){
  const url=path=>new URL('../../'+path,import.meta.url);
  const [, ,file]=JSON.parse(readFileSync(url('tools/console/active.json')));
  let packet;
  const self={postMessage:m=>packet=m.packet};
  runInNewContext(readFileSync(url('dist/assets/'+file),'utf8'),{self,console,performance,TextEncoder,TextDecoder,URL});
  self.onmessage({data:{seed:structuredClone(districtSeed(w))}});
  shipped=(b,lod)=>{
    self.onmessage({data:{items:[structuredClone(b)],kind:'b',lod}});
    const {position:pos,uv,tile}=Object.fromEntries(packet.list);
    return {pos,uv,tile}
  }
}

function check(b,edge,{tile,uv,pos},lod){
  const p=b[6][0],j=(edge+p.length-2)%p.length,x=p[edge],z=p[edge+1];
  const X=p[j]-x,Z=p[j+1]-z,length=Math.hypot(X,Z),dx=X/length,dz=Z/length;
  let panes=0,focus=0,lower=0,minimum=Infinity;
  for(let i=0;i<tile.length;i++){
    const t=tile[i],a=3*i,v=2*i;
    const casa=b[0]===366245391;
    if(casa?t!==-14:t<100||t>142)continue;
    const y=pos[a+1],u=pos[a],r=pos[a+2],U=pos[a+3]-u,R=pos[a+5]-r,H=pos[a+10]-y;
    assert(t===tile[i+3]&&H>0);
    const wide=uv[v+2]-uv[v],high=uv[v+7]-uv[v+1],style=Math.floor(t)%4;
    const strip=casa||t%1===.25;
    const count=strip?1:Math.round(wide),rows=strip?1:Math.round(high);
    const margin=strip?0:[127,95,17][style]/512,low=strip?0:[110,103,98][style]/512;
    assert(Number.isFinite(margin)&&Number.isFinite(low)&&count>0&&rows>0);
    for(let c=0;c<count;c++){
      const cx=u+U*(c+.5)/count,cz=r+R*(c+.5)/count;
      const along=(cx-x)*dx+(cz-z)*dz,side=(cz-z)*dx-(cx-x)*dz;
      const sill=y+low*H/rows;
      let grade=-Infinity;
      for(let k=0;k<=24;k++){
        const f=(c+margin+(1-2*margin)*k/24)/count;
        grade=Math.max(grade,w.altitude(u+f*U,r+f*R))
      }
      const clearance=sill-grade;
      assert(clearance>.05,`${b[0]} LOD ${lod} at ${cx},${cz} clearance ${clearance}`);
      minimum=Math.min(minimum,clearance);
      panes+=rows;
      if(Math.abs(side)<.3&&along>0&&along<length){
        focus+=rows;
        if(sill<b[3]+(casa?2.9:b[0]===107465448?0:1.5))lower++;
      }
    }
    i+=3
  }
  assert(focus>=2&&panes>10,`${b[0]} LOD ${lod} lost window bays`);
  if(b[0]===107465448||b[0]===366245391)assert(lower>0,'lost clear lower windows');
  return {panes,focus,lower,minimum:+minimum.toFixed(3)}
}

for(const [id,edge] of targets){
  const b=w.buildings.find(b=>b[0]===id);
  for(let lod=0;lod<=2;lod++){
    const m=new Batch(),other=new Batch();
    building(m,b,w,lod);
    building(other,worker.buildings.find(t=>t[0]===id),worker,lod);
    for(const key of ['pos','idx','tile','uv'])assert.deepEqual(m[key],other[key]);
    const source=check(b,edge,m,lod);
    const live=shipped&&check(b,edge,shipped(b,lod),lod);
    console.log(id,lod,source,live||'')
  }
}
