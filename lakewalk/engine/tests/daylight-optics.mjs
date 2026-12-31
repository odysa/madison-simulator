import assert from 'node:assert/strict';
import {daylight,sunEffects} from '../src/daylight-optics.js';

assert.equal(sunEffects(''),true);
assert.equal(sunEffects('?sunfx=0&scale=.8'),false);
assert.equal(daylight(-.1,.15,0),0);
assert.equal(daylight(.7,0,1),0);
assert.equal(daylight(.7,1,0),0);
assert.equal(daylight(.4,0,0),1);
assert.ok(daylight(.3,0,.7)<daylight(.3,0,.2));
console.log('Daylight and weather gates passed');

if(process.env.URL){
  const {launch}=await import('./screen.mjs');
  const {browser,page,errors}=await launch(361,542,true);
  try{
    await page.waitForFunction(()=>window.tour,null,{timeout:90000});
    const result=await page.evaluate(async()=>{
      const {game:g,settings}=tour;
      settings.quality='2';
      g.place({x:66,z:208,yaw:179,pitch:35});
      const {renderer:r,optics:o}=g;
      const gl=r.getContext();
      const {sunVertex,lensShader,forestShader}=await import('/src/daylight-optics.js');
      // Use the actual WebGL render targets. Substitute a uniform bright
      // sky and a solid occluder to isolate the optical response.
      const mat=new o.final.constructor({depthTest:false,depthWrite:false});
      mat.uniforms=o.u;mat.vertexShader=sunVertex;
      mat.fragmentShader=`
        uniform vec3 sunUV;
        uniform vec2 plane,jitter;
        uniform float afternoon,sunlight;
        varying vec2 st;
        ${lensShader}
        ${forestShader}
        void main(){
          gl_FragColor=vec4(lensGlare().r,forestBeam(1.,.8,27.,.99).r,forestBeam(.2,.4,27.,.99).r,1.);
        }`;
      o.layer.material=mat;
      o.u.plane.value.set(.665,1);
      o.u.jitter.value.set(0,0);
      const pixel=new Uint8Array(4);
      const test=(light,depth,sky,px=.8,front=.94,x=289,y=379)=>{
        o.u.sunUV.value.set(px,.7,front);
        o.u.sunlight.value=light;
        r.setRenderTarget(o.image);
        r.setClearColor(sky);
        r.state.buffers.depth.setClear(depth);
        r.clear();
        r.state.buffers.depth.setClear(1);
        r.setRenderTarget(null);r.render(o.pass,o.flat);
        gl.readPixels(x,y,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
        return Array.from(pixel)
      };
      return {open:test(1,1,0xffffff),ghost:test(1,1,0xffffff,.8,.94,127,217),
        wall:test(1,.9,0xffffff),dark:test(1,1,0x111111),
        night:test(0,1,0xffffff),outside:test(1,1,0xffffff,1.08),
        behind:test(1,1,0xffffff,.8,-.9),error:gl.getError()}
    });
    console.log(result);
    assert.ok(result.open[0]>28);
    assert.ok(result.ghost[0]>5);
    assert.equal(result.open[1],0);
    assert.ok(result.open[2]>90);
    for(const key of ['wall','dark','night','outside','behind'])assert.equal(result[key][0],0,key);
    assert.equal(result.night[2],0);
    assert.equal(result.error,0);
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
}
