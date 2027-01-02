import {writeFileSync} from 'node:fs';
import {availableParallelism} from 'node:os';
import {gzipSync} from 'node:zlib';
import {bake} from './venue-bake.mjs';
import {assemble} from '../src/venue-build.js';
import {encodeLight} from '../src/venue-light.js';
import {neighborModel} from '../src/neighbor-visit.js';
import {neighbors} from '../src/union-neighbors.js';

const threads=Math.max(1,availableParallelism()-1);
for(const site of neighbors){
  if(process.argv.length>2&&!process.argv.slice(2).includes(site.slug))continue;
  const start=performance.now();
  const model=assemble(neighborModel(site));
  const file=gzipSync(encodeLight(model,await bake(model,{rays:128,bounces:2,threads})),{level:9});
  writeFileSync('public/inside/'+site.slug+'.bin',file);
  console.log(site.slug,model.vertices,'verts',model.triangles,'tris',file.length,'bytes',((performance.now()-start)/1000).toFixed(1)+'s')
}
