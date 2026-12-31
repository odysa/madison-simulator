import * as T from 'three/webgpu';
import {terrainGeo} from '../ground.js';
import {horizonGeometry} from '../horizon.js';

// Match the reserved area in ground.js. The seating and stair geometry
// owns that part of the survey, including the transition into Alumni Park.
export function site(scene,w,shaders){
  for(let x=-256;x<=256;x+=128)for(let z=-128;z<=256;z+=128){
    const g=terrainGeo(w,x,z,x===0&&z===0?1:4,1);
    if(!g)continue;
    const p=g.attributes.position;
    const tint=new T.BufferAttribute(new Float32Array(3*p.count),3);
    for(let i=0;i<p.count;i++){
      const a=p.getX(i),b=p.getZ(i);
      if(w.roadway(a,b))tint.setXYZ(i,.37,.37,.36);
      else if(w.onLawn(a,b))tint.setXYZ(i,.41,.5,.24);
      else tint.setXYZ(i,.76,.74,.67)
    }
    g.setAttribute('tint',tint);
    const ground=new T.Mesh(g,shaders.terrain);
    ground.receiveShadow=true;
    scene.add(ground)
  }
  const g=horizonGeometry(w),pos=g.attributes.position;
  // Sink the coarse skyline below the surveyed local site (horizon.js).
  for(let i=0;i<pos.count;i++){
    const r=Math.hypot(pos.getX(i)-41,pos.getZ(i)-30);
    if(r<400)pos.setY(i,T.MathUtils.lerp(-3,pos.getY(i),T.MathUtils.smoothstep(r,300,400)))
  }
  const bank=new T.Mesh(g,shaders.solid);
  bank.name='Mendota far shore';
  scene.add(bank)
}
