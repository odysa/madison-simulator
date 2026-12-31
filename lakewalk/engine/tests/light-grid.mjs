import {strict as assert} from 'node:assert';
import * as T from 'three';
import {followSun} from '../src/light-grid.js';
let worst=0,untreated=0,steps=0;
for(const [az,el] of [[125,37],[244,16]]){
  const a=az*Math.PI/180,e=el*Math.PI/180;
  const sun=new T.Vector3(Math.sin(a)*Math.cos(e),Math.sin(e),-Math.cos(a)*Math.cos(e));
  for(const [edge,range,cell,sizes] of [[36,140,9,[1536,2048,3072]],[195,350,40,[1024,1536,2048]]]){
    const cam=new T.OrthographicCamera(-edge,edge,edge,-edge,1,range*2);
    const sample=new T.Vector3(-701.1,3.1,-100.5);
    for(const width of sizes){
      const target={width,height:width};
      let ref=null,old=null;
      for(let i=-20;i<=20;i++){
        const x=-701+i*cell,z=-105+Math.round(i*.47)*cell,y=1+Math.round(Math.sin(i*.714)*5);
        cam.position.set(x,y,z).addScaledVector(sun,range);cam.lookAt(x,y,z);cam.updateMatrixWorld();
        const anchor=cam.position.clone();
        const unsnapped=sample.clone().project(cam).multiplyScalar(width*.5);
        followSun(cam,target,sun,x,y,z,range);
        const snapped=sample.clone().project(cam).multiplyScalar(width*.5);
        assert(cam.position.distanceTo(anchor)<1.42*edge/width);
        if(!ref){ref=snapped;old=unsnapped;continue}
        for(const axis of ['x','y']){
          const delta=snapped[axis]-ref[axis],original=unsnapped[axis]-old[axis];
          untreated=Math.max(untreated,Math.abs(original-Math.round(original)));
          worst=Math.max(worst,Math.abs(delta-Math.round(delta)));steps++
        }
      }
    }
  }
}
assert(untreated>.3);assert(worst<1e-7);
console.log('World anchor drift in shadow texels',{steps,worst,untreated});
