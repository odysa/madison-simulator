import assert from 'node:assert/strict';
import {Batch} from '../src/mesh.js';
import {ensign} from '../src/flag.js';

// Both handednesses keep the canton beside the mast and the two sides of
// the fabric stitched together across every LOD. A missing strip, flipped
// triangle or duplicate face breaks the directed edge pairing.
for(const width of [3.16,-3.497]){
  let cost=Infinity;
  for(const lod of [0,1,2]){
    const m=new Batch(),height=Math.abs(width)*.53;
    ensign(m,0,13,0,width,height,lod,-3,width<0);
    assert(m.idx.length<cost);
    cost=m.idx.length;
    const edges=new Set(),clips=new Set(),corners=new Set();
    for(let i=0;i<m.tile.length;i++){
      const [x,y,z]=m.pos.slice(3*i,3*i+3);
      const extension=x*Math.sign(width);
      if(m.tile[i]===-3&&extension>.092){
        clips.add(y>13-height/2?'top':'bottom');
      }
      if(m.tile[i]!==21)continue;
      const [u,v]=m.uv.slice(2*i,2*i+2);
      assert(Math.abs(Math.hypot(...m.ns.slice(3*i,3*i+3))-1)<1e-5);
      assert(u>=0&&u<=1&&v>=0&&v<=1);
      if(u===0){
        assert(Math.abs(extension-.092)<1e-6&&Math.abs(z)<.003);
        assert(Math.abs(y-(13-height*(1-v)))<1e-6)
      }
      if(u===1)assert(extension>.9*Math.abs(width));
      if(Number.isInteger(u)&&Number.isInteger(v))corners.add(u+','+v);
    }
    assert.equal(corners.size,4);
    assert.equal(clips.size,2);
    for(let i=0;i<m.idx.length;i+=3){
      if(m.tile[m.idx[i]]!==21)continue;
      for(let j=0;j<3;j++){
        const a=m.idx[i+j],b=m.idx[i+(j+1)%3];
        assert(a!==b&&!edges.has(a+','+b));
        edges.add(a+','+b)
      }
    }
    for(const edge of edges)assert(edges.has(edge.split(',').reverse().join(',')))
  }
}
console.log('Street and Bascom cloth LOD, UV, hoist and closure checks passed.');
