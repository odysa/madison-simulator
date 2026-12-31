// Render Bascom Hall's actual pole and cloth from landmark-kit.js.
// Require the cloth motion and stationary pole to follow src/light.js objVert
// even when the caller rotates or rescales the building.
import assert from 'node:assert/strict';
import {Batch} from '../src/mesh.js';
import {flag} from '../src/landmark-kit.js';
import {objVert} from '../src/light.js';
import {actorPage,launch} from './webgpu-actor-driver.mjs';
const batch=new Batch();
flag(batch,0,-11.281,0,11.281);
const browser=await launch();
try{
  const {page,errors}=await actorPage(browser);
  const result=await page.evaluate(async({objVert,points})=>{
    const gl=await import('three'),gpu=await import('three/webgpu');
    const {uniform,vec4,attribute,float}=await import('three/tsl');
    const {flagPosition,hasFlag}=await import('/src/webgpu/game-facades.js');
    const w=320,h=210;
    async function setup(T,native){
      const canvas=document.createElement('canvas');
      const r=native?new T.WebGPURenderer({canvas,alpha:false}):new T.WebGLRenderer({canvas,alpha:false});
      if(native){await r.init();if(!r.backend.isWebGPUBackend)throw Error('Fallback')}
      r.setSize(w,h);
      const scene=new T.Scene(),cam=new T.OrthographicCamera(-2,2,1.3125,-1.3125,.1,40);
      cam.position.set(1.1,.3,4.2);cam.lookAt(-1.51,-1,0);
      const target=native?new T.RenderTarget(w,h):new T.WebGLRenderTarget(w,h);
      const g=new T.BufferGeometry();
      for(const [name,a,size] of [['position',points.pos,3],['normal',points.ns,3],
        ['uv',points.uv,2],['tile',points.tile,1],['tint',points.col,3]]){
        g.setAttribute(name,new T.Float32BufferAttribute(a,size))
      }
      g.setIndex(points.idx);
      const time=native?uniform(0):{value:0};
      let mat;
      if(native){
        const cloth=attribute('tile','float').sub(21).abs().lessThan(.2);
        mat=new T.MeshBasicNodeMaterial({side:T.DoubleSide});
        mat.positionNode=flagPosition(time);
        mat.outputNode=vec4(cloth.select(float(1),float(0)),cloth.select(float(0),float(1)),0,1)
      }else{
        mat=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{time},vertexShader:objVert,
          fragmentShader:'varying float vTile;void main(){gl_FragColor=abs(vTile-21.)<.2?vec4(1.,0.,0.,1.):vec4(0.,1.,0.,1.);}'})
      }
      const mesh=new T.Mesh(g,mat);
      scene.add(mesh);
      if(!hasFlag(mesh,{vertexShader:objVert})||hasFlag(mesh,{vertexShader:''}))throw Error('Invalid variant');
      return async(t,turned=false)=>{
        time.value=t;
        mesh.rotation.y=turned?.33:0;
        mesh.scale.set(turned?.84:1,1,turned?1.3:1);
        r.setRenderTarget(target);
        r.render(scene,cam);
        r.setRenderTarget(null);
        const raw=native?await r.readRenderTargetPixelsAsync(target,0,0,w,h):new Uint8Array(w*h*4);
        if(!native)r.readRenderTargetPixels(target,0,0,w,h,raw);
        const result=new Uint8Array(w*h);
        for(let i=0;i<w*h;i++){
          const j=4*(native?i:((h-1-Math.floor(i/w))*w+i%w));
          result[i]=raw[j]===255?1:raw[j+1]===255?2:0
        }
        return result
      }
    }
    const a=await setup(gl,false),b=await setup(gpu,true);
    const rows=[];
    for(const turned of [false,true]){
      let before;
      for(const time of [0,.234,1.2,12]){
        const ref=await a(time,turned),test=await b(time,turned);
        let cloth=0,pole=0,changed=0,error=0;
        for(let i=0;i<w*h;i++){
          if(ref[i]===1)cloth++;
          if(ref[i]===2)pole++;
          if(before&&before[i]!==ref[i])changed++;
          if(ref[i]!==test[i])error++
        }
        rows.push({turned,time,changed,cloth,pole,error});
        before=ref
      }
    }
    return rows
  },{objVert,points:{pos:batch.pos,ns:batch.ns,uv:batch.uv,tile:batch.tile,col:batch.col,idx:batch.idx}});
  console.table(result);
  assert.deepEqual(errors,[]);
  for(const s of result){
    assert(s.cloth>8000&&s.pole>10);
    if(s.time>0)assert(s.changed>200);
    assert(s.error<16)
  }
}finally{await browser.close()}
