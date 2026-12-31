import {skipLetterDepth} from './shadow-proxy.js';
import {material} from './light.js';
import {writeBlocker} from './penumbra.js';

// Only the positive layers used by armory-vines. Their negative
// counterparts are brick and stone in the very same partitions.
const leaves=[33,34,41];
const vertex=`
attribute float tile;
varying vec3 vIvy;
void main(){
  ${skipLetterDepth}
  bool leaf=${leaves.map(id=>'tile=='+id+'.').join('||')};
  vIvy=vec3(uv,leaf?tile:0.);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
const fragment=writeBlocker+`
uniform highp sampler2DArray palette;
varying vec3 vIvy;
void main(){
  if(vIvy.z>.5&&texture(palette,vIvy).a<.4)discard;
  gl_FragColor=blockerDepth(0.);
}`;

// The Union shares this block and its vertex arrays. Check the local
// indices once after subdivision, for synchronous and worker-built blocks.
export function bindArmoryDepth(root,items,light){
  const gym=items.find(b=>b[0]===37804098);
  if(!gym||!light.u?.palette)return;
  root.traverse(mesh=>{
    if(!mesh.isMesh||mesh.userData.depth)return;
    const {boundingSphere:s,attributes,index}=mesh.geometry;
    if(Math.hypot(s.center.x-gym.x,s.center.z-gym.z)>s.radius+gym.r)return;
    const tile=attributes.tile.array,ids=index.array;
    for(let i=0;i<ids.length;i+=3){
      if(!leaves.includes(tile[ids[i]]))continue;
      light.armoryDepth??=material({palette:light.u.palette},vertex,fragment);
      mesh.userData.depth=light.armoryDepth;
      break
    }
  })
}
