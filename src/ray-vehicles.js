import * as T from 'three';
import {rigidModel} from './ray-people.js';
import {rgb} from './mesh.js';
import {carPaint} from './life-motor.js';
import {onGrade} from './life-traffic.js';
import {plainBody} from './bus-paint.js';

// Reuse the complete far geometry, including the tyres. Behind the player
// the traffic simulator still updates even if it has culled the body draw.
const colorways=new WeakMap();
function streetModel(traffic,v){
  const g=traffic.geometryFor(v,false),key=v.bus?0:carPaint(v.seed);
  if(!colorways.has(g))colorways.set(g,new Map());
  const library=colorways.get(g);
  if(library.has(key))return library.get(key);
  const {tile,position,tint}=g.attributes;
  const colors=tint.array.slice(),tone=v.bus?[1,1,1]:rgb(key);
  for(let j=0;j<tile.count;j++){
    const id=Math.round(-tile.getX(j));
    if(id===2||id===9||id===10||id===12){
      for(let k=0;k<3;k++)colors[j*3+k]*=tone[k]
    }
    if(id===1||id===8||id===13||id===19){
      colors[j*3]=.154;colors[j*3+1]=.207;colors[j*3+2]=.246
    }
  }
  const model=rigidModel(position.array,colors,g.index.array);
  library.set(key,model);
  return model
}

// Rays cannot bend a mesh, so each body of a long bus is a model of its own.
const coaches=new WeakMap();
function coachModel({all,kind},i){
  const g=all.shape(kind,false),list=coaches.get(g)??[];coaches.set(g,list);
  if(!list[i]){
    const {position,color,ids}=plainBody(g,kind,i>0);
    list[i]=rigidModel(position,color,ids)
  }
  return list[i]
}

// Preserve the largest panels of sail and gelcoat, taking the cut from the
// actual moving hull instead of tracing a bounding box around its rigging.
const vessels=new WeakMap();
function sloopModel(g){
  if(vessels.has(g))return vessels.get(g);
  const {position,tint}=g.attributes,a=new T.Vector3(),b=a.clone(),c=a.clone();
  const src=g.index.array,scores=[];
  for(let i=0;i<src.length;i+=3){
    a.fromBufferAttribute(position,src[i]);
    b.fromBufferAttribute(position,src[i+1]);
    c.fromBufferAttribute(position,src[i+2]);
    const projected=b.sub(a).cross(c.sub(a)).lengthSq();
    if(projected>.0000001)scores.push({i,projected})
  }
  scores.sort((a,b)=>b.projected-a.projected);
  const ids=[];
  for(const {i} of scores.slice(0,1736))ids.push(src[i],src[i+1],src[i+2]);
  const model=rigidModel(position.array,tint.array,ids);
  vessels.set(g,model);
  return model
}
export function vehicleLimit(game){
  return game.compact||game.q===0?0:game.q===2?2:1
}
export class VehicleField{
  constructor(){
    this.slots=[new T.Object3D(),new T.Object3D()]
  }
  update(game,limit){
    const ships=game.weather.waterUniforms.nearSails.value;
    for(const s of ships)s.w=0;
    if(!limit)return [];
    const eye=game.camera.position;
    const near=[],traffic=game.life.traffic;
    if(traffic?.group.visible){
      for(const v of traffic.flow.units){
        const d=(eye.x-v.x)**2+(eye.z-v.z)**2;
        if(d<(v.bus?28:21)**2&&Math.min(v.s,v.lane.length-v.s)>4.5)near.push({d,v})
      }
    }
    for(const {skin,boxes,fade} of traffic?.buses?.near??[])
      if(skin&&fade>.5)for(const [i,o] of boxes.entries()){
        const d=(eye.x-o.x)**2+(eye.z-o.z)**2;
        if(d<28*28)near.push({d,skin,i})
      }
    if(eye.y<16)for(const unit of game.lake.fleet){
      const d=unit.boat.position.distanceToSquared(eye);
      if(d<33*33)near.push({d,unit})
    }
    near.sort((a,b)=>a.d-b.d);
    const pieces=[];
    for(let j=0;j<Math.min(near.length,limit);j++){
      const {v,skin,i,unit}=near[j];
      if(skin){
        const slot=this.slots[j];skin.along(i,slot);slot.updateMatrix();
        pieces.push({matrix:slot.matrix,model:coachModel(skin,i)})
      }else if(v){
        const slot=this.slots[j];
        onGrade(traffic.world,v,slot);slot.updateMatrix();
        pieces.push({matrix:slot.matrix,model:streetModel(traffic,v)})
      }else{
        const {boat,L}=unit;
        boat.updateWorldMatrix(true,false);
        ships[j].set(boat.position.x,boat.position.z,.52*L,1);
        pieces.push({matrix:boat.matrixWorld,model:sloopModel(boat.geometry)})
      }
    }
    return pieces
  }
}
