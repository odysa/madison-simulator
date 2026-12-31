import assert from 'node:assert/strict';
import {Scene,MeshBasicMaterial} from 'three';
import {HuntProps} from '../src/hunt-props.js';

const paint=new MeshBasicMaterial(),depth=new MeshBasicMaterial(),surface=new MeshBasicMaterial();
const game={scene:new Scene(),time:0,terrace:{paint,depth},life:{street:{surface}}};
const props=new HuntProps(game),pose={x:20.2,y:3.5,z:17.5,yaw:90};
const chair=props.show('a',1,pose),lamp=props.show('b',2,pose),pot=props.show('c',3,pose);
assert.equal(chair.material,paint);
assert.equal(chair.userData.depth,depth);
assert.equal(lamp.material,surface);
assert.equal(pot.material,surface);
assert.equal(chair.rotation.y,Math.PI/2);
assert.equal(game.scene.children.length,3);
const geometries=new Set();
for(const [mesh,h] of [[chair,1],[lamp,5.1],[pot,.81]]){
  assert(mesh.isMesh);
  assert.deepEqual(mesh.position.toArray(),[20.2,3.5,17.5]);
  const g=mesh.geometry;
  geometries.add(g);
  g.computeBoundingBox();
  assert(Math.abs(g.boundingBox.max.y-h)<.02);
  assert(Math.abs(g.boundingBox.min.y)<.07);
  assert(g.index.count>=1500);
  for(const field of ['position','normal','uv','tint','tile']){
    assert.equal(g.attributes[field].count,g.attributes.position.count);
    assert(g.attributes[field].array.every(Number.isFinite))
  }
}
for(const tile of [30,31])assert(chair.geometry.attributes.tile.array.includes(tile));
const second=props.show('d',1,pose);
assert.equal(second.geometry,chair.geometry);
game.time=1;game.force=false;
props.show('a',1,pose);
assert(chair.layers.isEnabled(1)&&game.force);
game.force=false;
props.show('a',1,pose);
assert(!game.force);
props.show('a',1,{...pose,x:21});
assert(!chair.layers.isEnabled(1)&&game.force);
for(let i=0;i<120;i++){
  game.time+=1/60;game.force=false;
  assert.equal(props.show('a',1,{...pose,x:22+i/10}),chair);
  assert(!game.force)
}
assert.equal(props.show('d',2,pose),second);
assert.equal(second.geometry,lamp.geometry);
assert.equal(second.material,surface);
assert(!second.userData.depth);
let released=0;
for(const g of geometries)g.addEventListener('dispose',()=>released++);
for(const m of [paint,surface,depth])m.addEventListener('dispose',()=>assert.fail('shared material disposed'));
props.prune(new Set(['b']));
assert.deepEqual(game.scene.children,[lamp]);
assert.equal(released,0);
props.dispose();
props.dispose();
assert.equal(game.scene.children.length,0);
assert.equal(released,3);
console.log('Prop hunt checked real chair, lamp and planter meshes, scene transforms, shadow caching and cleanup.');
