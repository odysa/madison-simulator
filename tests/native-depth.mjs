// #526. Sweep the motorcycle camera past a South Park Street facade.
// Adjacent 12 mm window and wall layers must stay ordered in float32.
import assert from 'node:assert/strict';
import {Matrix4,PerspectiveCamera,OrthographicCamera} from 'three';
import {cameraBytes,writeDepthProjection,sceneWGSL} from '../src/native-shader.js';

const camera=new PerspectiveCamera(69,1920/992,.065,11200);
camera.position.set(-90,2.2,1061.9);
const frame=new Float32Array(cameraBytes/4);
writeDepthProjection(frame,0,camera.projectionMatrix.elements);
const [scale,bias]=frame.slice(152);
assert.match(sceneWGSL,/depth\.x\*c\.w\+depth\.y/);
const f=Math.fround;
let failures=0;
for(let j=-100;j<=100;j++){
  camera.rotation.set(6.3*Math.PI/180,(40.5+j*.01)*Math.PI/180,0,'YXZ');
  camera.updateMatrixWorld();
  const m=new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).elements.map(f);
  for(let x=-129;x<=-102;x+=3)for(let y=6;y<21;y+=3){
    function depth(z,stable){
      const row=i=>f(f(f(f(m[i]*x)+f(m[4+i]*y))+f(m[8+i]*f(z)))+m[12+i]);
      const w=row(3);
      return f((stable?f(f(scale*w)+bias):f(row(2)+w)*.5)/w)
    }
    if(depth(1027,false)<=depth(1027.012,false))failures++;
    assert.ok(depth(1027,true)>depth(1027.012,true));
  }
}
assert.ok(failures>0,'the original transform should reproduce the reported overlap');
for(const projection of [new OrthographicCamera().projectionMatrix,camera.projectionMatrix.clone()]){
  if(projection.elements[11]===-1)projection.elements[6]=.05;
  frame.fill(1);
  writeDepthProjection(frame,0,projection.elements);
  assert.equal(frame[152],0);
}
console.log('South Park Street window ordering passed. Original depth failures:',failures);
