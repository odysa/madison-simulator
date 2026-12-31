import * as T from 'three'
import assert from 'node:assert/strict'
import {LampAtlas,lampCamera,faces,lampShadowUniforms} from '../src/lamp-shadows.js'
const origin=new T.Vector3(8,5,-4)
for(const spot of [false,true])for(let i=0;i<6;i++){
 const cam=lampCamera(spot,i,origin)
 const p=origin.clone().addScaledVector(new T.Vector3(...faces[spot?3:i]),3).project(cam)
 assert(Math.hypot(p.x,p.y)<1e-6&&Math.abs(p.z)<1)
}
const scene=new T.Scene(),depth=new T.MeshBasicMaterial(),mesh=new T.Mesh()
const original=mesh.material
mesh.layers.enable(1);scene.add(mesh)
const atlas=new LampAtlas(true),u={...lampShadowUniforms(),lampCount:{value:2},twilight:{value:1},
 highQuality:{value:2},shadows:{value:null},pathLights:{value:[origin,origin.clone().addScalar(1)]}}
u.lampSlot.value[1].y=1
let target=null
const renderer={info:{render:{calls:0}},autoClear:true,
 getRenderTarget(){return target},setRenderTarget(t){target=t},clear(){},
 render(){assert.equal(mesh.material,depth);assert(depth.polygonOffset);this.info.render.calls++}}
for(const expected of [6,1,0]){
 atlas.update({u,depth,renderer},scene,1)
 assert.equal(atlas.passes,expected);assert.equal(target,null);assert(renderer.autoClear)
 assert.equal(mesh.material,original);assert.equal(depth.polygonOffset,false)
}
assert.equal(atlas.target.width,384);assert.equal(atlas.target.height,576)
assert.notEqual(u.lampSlot.value[0].x,u.lampSlot.value[1].x)
for(const expected of [2,2,2,0]){
 atlas.update({u,depth,renderer},scene,1.5)
 assert.equal(atlas.passes,expected)
}
renderer.render=()=>{throw Error('interrupt')}
assert.throws(()=>atlas.update({u,depth,renderer},scene,2),/interrupt/)
assert.equal(mesh.material,original);assert(!depth.polygonOffset);assert(!target)
