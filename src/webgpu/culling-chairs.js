import {Color,Matrix4} from 'three';
import {Batch} from '../mesh.js';
import {chair} from '../terrace-seats.js';

// Share each frame and detail level. Keep the armrest predicate in sync
// with terrace-seats.js. Coastal chairs have a wire perforation instead.
export function terraceChairBatch(sets){
  const count=sets.reduce((sum,set)=>sum+set.seats.length,0);
  const matrices=new Float32Array(count*16),colors=new Float32Array(count*3);
  const arms=new Uint8Array(count);
  const matrix=new Matrix4(),paint=new Color();
  let i=0;
  for(const {y,seats} of sets)for(const [x,z,angle,color] of seats){
    // Batch.at() rotates in the opposite direction to Three's positive yaw.
    matrix.makeRotationY(-angle).setPosition(x,y,z).toArray(matrices,i*16);
    paint.setHex(color).toArray(colors,i*3);
    arms[i]=color!==0x343533&&Math.cos(x*7.283+z*12.14)<-.254?1:0;
    i++
  }
  function model(lod,armrests=false){
    const batch=new Batch();
    chair(batch,0xeeeeee,lod,armrests);
    return batch.geometry()
  }
  return {near:model(0),far:model(1),armNear:model(0,true),armFar:model(1,true),arms,matrices,colors}
}
