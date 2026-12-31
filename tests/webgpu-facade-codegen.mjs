// Check Three's emitted shader, not the input TSL expression graph. A single
// expression in a TSL select can otherwise expand again at every use.
// The mocked renderer provides the API needed by Three r188's node builder.
// This test performs no browser timing or graphics-device validation.
import * as T from 'three/webgpu';
import {lights} from 'three/tsl';
import assert from 'node:assert/strict';
import {Light} from '../src/light.js';
import {facadeMaterial} from '../src/landmark-surfaces.js';
import {distantFacade} from '../src/landmark-distance.js';
import {gameMaterials} from '../src/webgpu/game-materials.js';

globalThis.Path2D=class {};
globalThis.document={createElement:()=>({getContext:()=>new Proxy({}, {get:()=>()=>({
  actualBoundingBoxLeft:1,actualBoundingBoxRight:1,actualBoundingBoxAscent:1,actualBoundingBoxDescent:1,addColorStop:()=>{}
})})})};
const renderer=new T.WebGPURenderer({canvas:{}});
renderer.hasCompatibility=()=>true;
renderer.hasFeature=()=>true;
renderer._bindings={getSharedBindGroup:g=>g};
const image=n=>n?new T.DataArrayTexture(new Uint8Array(4*n),1,1,n):new T.DataTexture(new Uint8Array(4),1,1);
const map=image(76);
Object.assign(map.userData,{closeTex:image(8),reliefMap:image(24),skies:image()});
const light=new Light(renderer,map,2);
light.plants={uniforms:{trees:{value:image()}}};
light.u.rayReflection.value=image();light.u.lampMap.value=image();light.u.skyField.value=image();
for(const slot of [light.u.skyField,light.u.palette,light.u.reliefMap,light.u.closeTex,light.u.skyDome,light.plants.uniforms.trees,light.u.lampMap])slot.value.minFilter=slot.value.magFilter=T.LinearFilter;
const near=facadeMaterial(light,{trees:[],buildings:[]});
const plain=distantFacade(light,false);
const distant=distantFacade(light,true,near.uniforms.letterMask.value);
const solid=light.solid;
const camera=new T.PerspectiveCamera(),scene=new T.Scene(),sun=new T.DirectionalLight(),fill=new T.HemisphereLight();
scene.add(sun,fill);
const convert=gameMaterials();
for(const [name,material] of Object.entries({near,plain,distant,solid})){
  const g=new T.PlaneGeometry();
  g.setAttribute('opening',new T.Float32BufferAttribute(Array(16).fill(.4),4));
  g.setAttribute('tile',new T.Float32BufferAttribute([0,0,0,0],1));g.setAttribute('tint',new T.Float32BufferAttribute(Array(12).fill(.41),3));
  const mesh=new T.Mesh(g,material);mesh.material=convert(mesh,mesh.material);
  const builder=new T.WGSLNodeBuilder(mesh,renderer);
  builder.camera=camera;builder.scene=scene;builder.lightsNode=lights([sun,fill]);builder.build();
  const code=builder.fragmentShader;
  const textures=(code.match(/@binding.*texture_/g)||[]).length;
  assert(textures<=16,'WebGPU baseline texture limit exceeded in '+name);
  if(name==='near'){
    for(const fn of ['surveyVisibility','projectedOffice','windowDisplay','windowProjection','paneGlass']){
      const calls=code.split(fn+'(').length-1;
      // wgslFn definitions keep a space before the opening parenthesis.
      // Match calls only, excluding definitions even if formatting changes.
      const definitions=code.split('fn '+fn+'(').length-1;
      assert.equal(calls-definitions,1,fn+' should have one call site')
    }
  }
  console.log(name,Buffer.byteLength(code),'fragment bytes,',textures,'sampled textures')
}
