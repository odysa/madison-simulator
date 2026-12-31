import * as T from 'three';
import {rigidModel} from './ray-people.js';

// The same deck and paddle as in the player's view, without fingers,
// straps or sub-centimetre fasteners. Finish the normally hidden lower
// chines so a ray hitting the hull from the lake gets the correct colour.
function hull(deck){
  const {position:p,tint}=deck.attributes;
  const {along,across}=deck.userData.foredeck;
  const count=(along+1)*(across+1);
  const positions=Array.from(p.array.subarray(0,3*count));
  const colors=Array.from(tint.array.subarray(0,3*count));
  const ids=Array.from(deck.index.array.subarray(0,6*along*across));
  let previous;
  for(let i=0;i<=along;i++){
    const base=i*(across+1),t=i/along;
    const bottom=positions.length/3;
    for(const index of [base,base+across]){
      positions.push(.91*p.getX(index),-.817+.032*t,p.getZ(index));
      colors.push(.566,.068,.099)
    }
    const ring=[base,bottom,bottom+1,base+across];
    if(i)for(let j=0;j<3;j++){
      ids.push(previous[j],ring[j],ring[j+1],previous[j],ring[j+1],previous[j+1])
    }
    previous=ring
  }
  return rigidModel(positions,colors,ids)
}
function paddle(gear){
  const {position:p,tint,tile}=gear.attributes;
  const idx=gear.index.array,ids=[];
  for(let i=0;i<idx.length;i+=3){
    const material=tile.getX(idx[i]);
    if(material===18||material===4||material===1)ids.push(idx[i],idx[i+1],idx[i+2])
  }
  return rigidModel(p.array,tint.array,ids)
}
export class KayakField{
  constructor(){
    this.world=new T.Matrix4()
  }
  update(boat){
    if(!boat?.afloat)return [];
    if(!this.parts){
      this.parts=[{model:hull(boat.hull.geometry),matrix:new T.Matrix4()},
        {model:paddle(boat.paddle.geometry),matrix:new T.Matrix4()}]
    }
    // Match toWorld() in the first-person material. The player camera's
    // pitch and zoom must not rotate the boat out of the water.
    const u=boat.mat.uniforms,{x,y,z}=u.rider.value,heading=u.direction.value;
    this.world.makeRotationY(-Math.atan2(heading.y,heading.x));
    this.world.setPosition(x,y-.20,z);
    boat.root.updateMatrixWorld(true);
    this.parts[0].matrix.multiplyMatrices(this.world,boat.hull.matrixWorld);
    this.parts[1].matrix.multiplyMatrices(this.world,boat.paddle.matrixWorld);
    return this.parts
  }
}
