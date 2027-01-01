// Regression for WebGPU vegetation fade parity with WebGL 2:
// woodland grow-in (kind 20), landscape shrub dissolve (kind 3),
// terrace switchgrass retraction (kind 21) and twig cull parity.
import assert from 'node:assert/strict';
import {BoxGeometry,Color,InstancedMesh,Mesh,ShaderMaterial,Vector2} from 'three';
import {classify,surfaceWGSL} from '../src/native-surface.js';
import {sceneWGSL} from '../src/native-shader.js';

const geo=new BoxGeometry(1,1,1);

// 1. Woodland (kind 20) forwards woodReach.xy into obj.extra.xy.
{
  const reach=new Vector2(39,24);
  const mat=new ShaderMaterial({uniforms:{nature:{value:{}},woodReach:{value:reach}}});
  const mesh=new InstancedMesh(geo,mat,2);
  for(const [r,c] of [[29,16],[39,24],[51,30]]){
    reach.set(r,c);
    const info=classify(mat,geo,mesh);
    assert.equal(info.kind,20);
    assert.equal(info.extra[0],r);
    assert.equal(info.extra[1],c);
  }
  const plain=new ShaderMaterial({uniforms:{nature:{value:{}}}});
  const info=classify(plain,geo,mesh);
  assert.equal(info.kind,20);
  assert.equal(info.extra[0],0);
  assert.equal(info.extra[1],0);
  mat.dispose();plain.dispose();mesh.dispose();
}

// 2. Terrace botany (kind 21) marks uncolored instanced switchgrass blades for retraction.
{
  const mat=new ShaderMaterial({uniforms:{florets:{value:{}}}});
  const blades=new InstancedMesh(geo,mat,2);
  const mums=new InstancedMesh(geo,mat,2);
  mums.setColorAt(0,new Color(1,1,1));
  const bed=new Mesh(geo,mat);
  assert.deepEqual(classify(mat,geo,blades).extra.slice(0,2),[1,0]);
  assert.deepEqual(classify(mat,geo,mums).extra.slice(0,2),[0,0]);
  assert.deepEqual(classify(mat,geo,bed).extra.slice(0,2),[0,0]);
  mat.dispose();blades.dispose();mums.dispose();bed.dispose();
}

// 3. WGSL shaders implement smooth fades with valid WGSL smoothstep ordering (low < high).
assert.match(sceneWGSL,/kind==20\.&&obj\.fade\.w>0\.&&obj\.extra\.x>0\./);
assert.match(sceneWGSL,/1\.-smoothstep\(max\(3\.,cap-5\.5\),max\(3\.001,cap\),instDist\)/);
assert.match(sceneWGSL,/kind==21\.[\s\S]*1\.-smoothstep\(5\.96,8\.83,d\)/);
assert.match(sceneWGSL,/let life=twigLife\(v\);\s*if\(life<\.012\)/);
assert.match(surfaceWGSL,/\(i\.tile>39\.5&&i\.tile<43\.5\)\|\|\(i\.tile>73\.5&&i\.tile<75\.5\)/);
assert.match(surfaceWGSL,/let shrubEnd=select\(select\(75\.,55\.,q<1\.5\),35\.,q<\.5\);\s*leaf\*=1\.-smoothstep\(shrubEnd-10\.,shrubEnd,rawDist\)/);

geo.dispose();
console.log('WebGPU vegetation fade classification and WGSL parity passed');
