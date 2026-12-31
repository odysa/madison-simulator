// Geometry generated offline with @dgreenheck/ez-tree 1.1.0, MIT.
// See scripts/ez-grove.mjs and ez-tree-LICENSE.txt. No second Three.js
// runtime, generator or EZ-Tree texture maps ship with the game.
import * as T from 'three/webgpu';
import {identity} from '../foliage.js';
import {inflate,random,TAU} from '../geo.js';
import {grove} from './forest.js';

function unpack(bytes){
  const data=new DataView(bytes);
  let start=0;
  function part(){
    const vertices=data.getUint16(start,true),indices=data.getUint16(start+2,true);
    const at=start+4,index=at+11*vertices;
    start=index+2*indices;
    return {data,vertices,indices,at,index}
  }
  const models=Array.from({length:4},()=>[part(),part()]);
  if(start!==bytes.byteLength)throw Error('Incomplete EZ-Tree model pack');
  return models
}

// Batch all four variants by material, retaining world-space branch and
// leaf positions for the same wind and sun shadow passes as regular foliage.
function batch(placements,layer,material){
  const count=placements.reduce((n,t)=>n+t.model[layer].vertices,0);
  const elements=placements.reduce((n,t)=>n+t.model[layer].indices,0);
  const position=new Float32Array(count*3),normal=new Float32Array(count*3);
  const uv=new Float32Array(count*2),tint=new Float32Array(count*3),tile=new Float32Array(count);
  const ids=count>=65536?new Uint32Array(elements):new Uint16Array(elements);
  let base=0,out=0;
  for(const {tree,model,wide,s,species,ground} of placements){
    const {data,vertices,indices,at,index}=model[layer];
    const [x,z,height]=tree,angle=(random(s)()+1/6)*TAU,cs=Math.cos(angle),sn=Math.sin(angle);
    const paint=random(s+5149),flush=random(s+9821);
    const color=species===0?[1.054,.855+paint()*.325,.77+paint()*.314]:
      [1.165,.957+paint()*.361,.869+paint()*.263];
    // Keep the lowest branch tips clear of pedestrians and bury the root
    // collar slightly without moving the apex away from the surveyed height.
    const yScale=height+.1;
    let atlas,brightness,gold,red;
    for(let j=0,k=at;j<vertices;j++,k+=11){
      const i=base+j,u=data.getInt16(k,true)/32767,v=data.getInt16(k+2,true)/32767,w=data.getInt16(k+4,true)/32767;
      position[3*i]=x+wide*(cs*u-sn*w);
      position[3*i+1]=ground+v*yScale-.1;
      position[3*i+2]=z+wide*(sn*u+cs*w);
      const a=data.getInt8(k+6)/wide,b=data.getInt8(k+7)/yScale,c=data.getInt8(k+8)/wide;
      const d=Math.hypot(a,b,c)||1;
      normal[3*i]=(cs*a-sn*c)/d;normal[3*i+1]=b/d;normal[3*i+2]=(sn*a+cs*c)/d;
      uv[2*i]=data.getUint8(k+9)/255;
      uv[2*i+1]=data.getUint8(k+10)/255;
      if(layer===1){
        // One photographed autumn shoot per four-vertex leaf card.
        if(j%4===0){
          atlas=61+3*species+Math.floor(flush()*3);
          brightness=.73+.24*flush()+.17*v;
          gold=.83+.45*flush();
          red=flush()<.15?.71:1;
          if(red<1)gold*=1.17
        }
        tile[i]=atlas;
        tint[3*i]=color[0]*brightness*red;
        tint[3*i+1]=color[1]*brightness*gold;
        tint[3*i+2]=color[2]*brightness
      }else{
        tile[i]=11;
        const bark=.85-.25*Math.min(1,v*2.3);
        tint[3*i]=bark;tint[3*i+1]=bark*.95;tint[3*i+2]=bark*.89
      }
    }
    for(let j=0;j<indices;j++)ids[out++]=base+data.getUint16(index+j*2,true);
    base+=vertices
  }
  const g=new T.BufferGeometry();
  for(const [key,array,size] of [['position',position,3],['normal',normal,3],['uv',uv,2],['tint',tint,3],['tile',tile,1]]){
    g.setAttribute(key,new T.BufferAttribute(array,size))
  }
  g.setIndex(new T.BufferAttribute(ids,1));
  const m=new T.Mesh(g,material);
  m.name=layer?'EZ-Tree autumn shoots':'EZ-Tree branches';
  m.castShadow=m.receiveShadow=true;
  return m
}

export async function ezGrove(w,nearby,shaders,pack){
  const models=unpack(pack??await fetch(new URL('./ez-grove.bin.gz',import.meta.url)).then(inflate));
  const group=new T.Group(),placements=[],other=[];
  for(const tree of nearby){
    const {species,s,wide}=identity(tree);
    if(species>1){other.push(tree);continue}
    const model=models[species*2+(s&1)];
    placements.push({tree,model,wide,s,species,ground:w.altitude(tree[0],tree[1])})
  }
  if(placements.length)group.add(batch(placements,0,shaders.textured),batch(placements,1,shaders.leaves));
  if(other.length)group.add(grove(w,other,shaders));
  group.userData.ezTrees=placements.length;
  return group
}
