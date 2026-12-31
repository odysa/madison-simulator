import assert from 'node:assert/strict';
import {launch} from './screen.mjs';
const {browser,page,errors}=await launch(128,128,true);
try{
  const stats=await page.evaluate(async()=>{
    const {updateLampProxies}=await import('/src/lamp-proxies.js');
    const {atmosphereUniforms}=await import('/src/atmosphere.js');
    const T=await import('/scripts/three.mjs');
    const r=new T.WebGLRenderer(),scene=new T.Scene(),camera=new T.PerspectiveCamera(50,1,.1,600);
    r.setSize(128,128);
    const gl=r.getContext(),bytes=new Uint8Array(128*128*4);
    const source={kind:'street_lamp',x:0,y:0,z:0,a:0};
    const u={...atmosphereUniforms(),haze:{value:.00058}};
    const game={camera,scene,light:{u},life:{street:{tiles:{near:()=>[source]}}}};
    const wall=new T.Mesh(new T.PlaneGeometry(22,22),new T.MeshBasicMaterial({color:0}));
    wall.position.set(0,4.64,5);scene.add(wall);
    function level(z,night,hide){
      camera.position.set(0,4.64,z);u.twilight.value=night;wall.visible=hide;
      updateLampProxies(game,new Map());
      r.render(scene,camera);gl.readPixels(0,0,128,128,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
      let net=0;for(let i=0;i<bytes.length;i+=4)net+=bytes[i];
      return net
    }
    const stats=[level(40,1,false),level(40,1,true),level(40,0,false),level(180,1,false),level(505,1,false),gl.getError()];
    r.dispose();return stats
  });
  console.log('visible, hidden, day, distant, culled, GL',stats);
  assert(stats[0]>0&&stats[3]>0);assert.equal(stats[1]+stats[2]+stats[4]+stats[5],0);
  assert.deepEqual(errors,[])
}finally{await browser.close()}
