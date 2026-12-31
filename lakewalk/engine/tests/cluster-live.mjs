// Verify the actual integer list lookup, support and front plane in WebGL2.
import assert from 'node:assert/strict';
import {launch} from './screen.mjs';
const {browser,page,errors}=await launch(240,160,true);
try{
  await page.waitForFunction(()=>window.tour?.game?.ready,null,{timeout:240000});
  const result=await page.evaluate(async()=>{
    const T=await import('/scripts/three.mjs');
    const {ClusterLight,clusterShader}=await import('/src/cluster-light.js');
    const r=tour.game.renderer,c=new ClusterLight(),scene=new T.Scene();
    const cam=new T.PerspectiveCamera(60,1,.05,200);
    cam.updateMatrixWorld();
    const source={x:0,y:2,z:-20,nx:0,nz:1,h:2,width:2,seed:.75,top:2.2,floor:0};
    const game={light:{u:{twilight:{value:1}}},stream:{apertures:new Map([[0,[source]]])},q:2};
    const tex=new T.DataTexture(new Uint8Array([55,55,55,255]),1,1);
    tex.needsUpdate=true;
    const uniforms={...c.uniforms,eyeWorld:{value:cam.matrixWorld},colorBuffer:{value:tex},z:{value:-18}};
    const mat=new T.ShaderMaterial({uniforms,
      vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:'uniform mat4 eyeWorld;uniform float z;uniform sampler2D colorBuffer;varying vec2 st;'+
        clusterShader+'void main(){gl_FragColor=vec4(clustered(vec3(0.,0.,z),vec3(0.,1.,0.)),1.);}'});
    const quad=new T.Mesh(new T.PlaneGeometry(2,2),mat);
    quad.frustumCulled=false;scene.add(quad);
    const target=new T.WebGLRenderTarget(16,16);
    const prev=r.getRenderTarget();r.setRenderTarget(target);
    const sample=(z,t)=>{
      uniforms.z.value=z;game.light.u.twilight.value=t;
      c.update(game,cam,800,800);r.render(scene,cam);
      const rgba=new Uint8Array(4);
      r.readRenderTargetPixels(target,8,8,1,1,rgba);return [...rgba]
    };
    const rows=[sample(-18,1),sample(-21,1),sample(-13,1),sample(-18,0),r.getContext().getError()];
    r.setRenderTarget(prev);
    target.dispose();quad.geometry.dispose();mat.dispose();tex.dispose();
    return rows
  });
  console.log('Spill, behind wall, out of reach, daylight, GL',result);
  assert(result[0][0]>30&&result[0][0]>result[0][1]&&result[0][1]>result[0][2]);
  for(const pixel of result.slice(1,4))assert.deepEqual(pixel,[0,0,0,255]);
  assert.equal(result[4],0);assert.deepEqual(errors,[]);
}finally{await browser.close()}
