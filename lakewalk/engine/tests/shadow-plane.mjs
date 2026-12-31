// Check the analytic PCF receiver gradient on sloping planes for the two
// sun presets. Compare projected depth to a separately intersected ray.
import assert from 'node:assert/strict';
import * as T from 'three';
import {ranges,shadowLayout} from '../src/cascades.js';
import {followSun} from '../src/light-grid.js';
let count=0,largest=0;
for(const dir of [[.654203,.601815,.458079],[-.86397629,.27563736,.42138939]]){
  const sun=new T.Vector3(...dir).normalize();
  for(const layout of [shadowLayout(1),shadowLayout(2,2048),shadowLayout(2)])for(const [i,[,,side]] of layout.tiles.entries()){
    const radius=Math.ceil(ranges[i]*1.012+[1,2,6,32][i]),range=radius+150;
    const cam=new T.OrthographicCamera(-radius,radius,radius,-radius,1,range*2);
    followSun(cam,{width:side,height:side},sun,41,5,31,range);
    const vp=new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
    const p=new T.Vector3(42,3.55,29);
    for(const x of [0,.04,-.07])for(const z of [0,.09,-.06]){
      const n=new T.Vector3(x,1,z).normalize();
      if(n.dot(sun)<.22)continue;
      const plane=new T.Plane().setFromNormalAndCoplanarPoint(n,p);
      const grad=n.clone().applyMatrix3(new T.Matrix3().setFromMatrix4(vp)).multiplyScalar(radius/n.dot(sun));
      const clip=p.clone().applyMatrix4(vp);
      for(const u of [-1.49,-.5,0,.5,1.49])for(const v of [-1.49,-.5,0,.5,1.49]){
        const origin=new T.Vector3(clip.x+2*u/side,clip.y+2*v/side,-1).unproject(cam);
        const hit=new T.Ray(origin,sun.clone().negate()).intersectPlane(plane,new T.Vector3());
        const expected=hit.project(cam).z*.5;
        const actual=clip.z*.5+(grad.x*u+grad.y*v)*(2*radius/side)/(range*2-1);
        largest=Math.max(largest,Math.abs(actual-expected));
        count++;
      }
    }
  }
}
assert(count>=600&&largest<1e-10);
console.log({count,largest});
