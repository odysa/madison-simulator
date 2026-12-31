// Exercise the real WebGL draw callbacks and depth writes. On the first
// frame, all samples should be old. At halfway, no sky should leak through.
import assert from 'node:assert/strict';
import {launch} from './screen.mjs';
const {browser,page,errors}=await launch(192,192,true);
try{
  const states=await page.evaluate(async()=>{
    const {LevelFades,enableFade}=await import('/src/lod-fade.js');
    const T=await import('/scripts/three.mjs');
    const r=new T.WebGLRenderer(),scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.01,20);
    r.setSize(96,96);
    const gl=r.getContext(),bytes=new Uint8Array(96*96*4);
    const tile=color=>{
      const m=enableFade(new T.ShaderMaterial({
        vertexShader:'void main(){gl_Position=vec4(position,1.);}',
        fragmentShader:'void main(){gl_FragColor=vec4('+color+',1.);}'
      }));
      const o=new T.Mesh(new T.PlaneGeometry(2,2),m);
      o.layers.enable(1);
      o.frustumCulled=false;
      scene.add(o);return o
    };
    const old=tile('1.,0.,0.'),next=tile('0.,1.,0.');
    const fade=new LevelFades();fade.start('g',old,next);
    const passes=[];
    for(const dt of [0,.21,.21]){
      fade.update(dt);r.render(scene,cam);
      gl.readPixels(0,0,96,96,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
      let red=0,green=0;
      for(let i=0;i<bytes.length;i+=4){red+=bytes[i]/255;green+=bytes[i+1]/255}
      passes.push([red,green,scene.children.length,old.layers.isEnabled(1),next.material.uniforms.levelCoverage.value]);
    }
    r.dispose();return passes
  });
  console.log(states);
  assert.deepEqual(states[0],[9216,0,2,false,0]);
  assert.equal(states[1][0]+states[1][1],9216);
  assert(Math.abs(states[1][0]-4608)<50);
  assert.deepEqual(states[2],[0,9216,1,true,0]);
  assert.deepEqual(errors,[])
}finally{await browser.close()}
