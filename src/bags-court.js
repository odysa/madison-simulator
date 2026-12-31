// The walk-up display uses the same court coordinates, materials, bag poses
// and real opening as the throwing view. It never registers a solid on the
// public walkway. A player can step right over it.
import * as T from 'three';
import {Kit} from './bags-art.js';
import {BOARD,COURT,top} from './bags-sim.js';

const yaw=COURT.yaw*Math.PI/180,c=Math.cos(yaw),s=Math.sin(yaw);
const half=BOARD.gap/2;
const target=new T.Sphere(new T.Vector3(COURT.x-half*s,COURT.y+.15,COURT.z+half*c),half+1.42);
const opposite=new T.Matrix4().makeRotationY(Math.PI).setPosition(0,0,BOARD.gap);
const lens=new T.Frustum(),matrix=new T.Matrix4();
const resting=[
  [-.155,.784,0,-.3],[.067,.54,1,.12],[.165,1.04,0,.32],[-.202,.326,1,-.454]
].map(([x,p,side,angle])=>({x,p,y:top(p)+.0205,side,angle,phase:'board'}));

// Bake the individual poses once. Wood and canvas each take one opaque
// draw. The third draw is the contact and sun shadow on the actual lawn.
function pack(items,field){
  let size=0,indices=0;
  for(const {geometry:g} of items){
    size+=g.attributes.position.count;indices+=g.index.count
  }
  const p=new Float32Array(3*size),n=new Float32Array(3*size),part=new Uint8Array(size);
  const index=new Uint16Array(indices);
  const uv=field==='team'?new Float32Array(2*size):null;
  let i=0,k=0;
  for(const m of items){
    m.updateMatrix();
    const g=m.geometry,a=g.attributes,end=i+a.position.count;
    const pos=new T.BufferAttribute(p.subarray(3*i,3*end),3);
    const normal=new T.BufferAttribute(n.subarray(3*i,3*end),3);
    pos.copyArray(a.position.array).applyMatrix4(m.matrix);
    normal.copyArray(a.normal.array).applyNormalMatrix(new T.Matrix3().getNormalMatrix(m.matrix));
    if(uv)uv.set(a.uv.array,2*i);
    if(field)part.fill(+m.material.uniforms[field].value,i,end);
    for(const j of g.index.array)index[k++]=i+j;
    i=end
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(p,3));
  g.setAttribute('normal',new T.BufferAttribute(n,3));
  g.setAttribute('courtPart',new T.BufferAttribute(part,1));
  g.setIndex(new T.BufferAttribute(index,1));
  if(uv)g.setAttribute('uv',new T.BufferAttribute(uv,2));
  const material=items[0].material;
  material.defines.WALK_UP=1;
  // Two targets face each other, exactly 15 feet apart. One draw for
  // each material covers both ends of the lane.
  const mesh=new T.InstancedMesh(g,material,2);
  mesh.setMatrixAt(1,opposite);
  mesh.matrixAutoUpdate=false;
  return mesh
}

export class BagsCourt{
  constructor(game){this.game=game}
  build(){
    const {scene,light}=this.game;
    const kit=new Kit(new T.Group(),light.sun,{
      campusDepth:light.u.shadows,courtVP:light.u.sunVP
    },resting.length);
    kit.update(resting);
    this.u=kit.u;
    const group=this.group=new T.Group();
    group.name='Alumni Park cornhole';
    group.position.set(COURT.x,COURT.y,COURT.z);
    group.rotation.set(COURT.tilt,-yaw,COURT.bank,'YXZ');
    group.matrixAutoUpdate=false;group.updateMatrix();
    // The western and eastern ends cast shadows in opposite local
    // directions. Leave room for the back legs at both sun angles.
    kit.plane.scale.set(.538,.82,1);
    kit.plane.position.set(0,.013,-.948);
    const floor=pack([kit.plane]);
    Object.assign(floor.material,{polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2});
    floor.renderOrder=-6;
    group.add(pack([kit.deck,kit.frame],'face'),pack(kit.items,'team'),floor);
    scene.add(group)
  }
  update(camera=this.game.camera){
    const {game}=this;
    if(this.paused||game.interior){this.clear();return}
    // At walking height the targets are specks from the upper terrace.
    // A zoom lens can pick them up from farther away.
    const reach=Math.min(72,Math.max(34,24*camera.projectionMatrix.elements[5]));
    const range=camera.position.distanceToSquared(target.center);
    if(range>(reach+12)**2){this.clear();return}
    if(!this.group){
      // Defer even the geometry until the display enters the view. A wider
      // release radius avoids rebuilding while walking along the lake edge.
      if(range>reach*reach)return;
      matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
      if(!lens.setFromProjectionMatrix(matrix,camera.coordinateSystem,camera.reversedDepth).intersectsSphere(target))return;
      this.build()
    }
    this.u.warm.value=game.light.sun.y<.4?1:0
  }
  suspend(paused){
    this.paused=paused;
    if(paused)this.clear()
  }
  clear(){
    if(!this.group)return;
    this.group.removeFromParent();
    for(const m of this.group.children){
      m.dispose();m.geometry.dispose();m.material.dispose()
    }
    this.u=this.group=null
  }
}
