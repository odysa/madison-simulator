// Exercise the hardware-selected post-processing branches even when running
// the suite under Mesa or SwiftShader. This checks compatibility, not speed.
import {launch} from './screen.mjs';
import {strict as assert} from 'node:assert';
import {writeFileSync} from 'node:fs';
const phone=process.env.MOBILE==='1';
const {browser,page,errors}=await launch(...(phone?[371,624,true]:[633,366,false]));
try{
  await page.waitForFunction(()=>window.tour,null,{timeout:60000});
  const stat=await page.evaluate(phone=>{
    const {game:g,settings,atlas}=tour;
    const {renderer:r,camera:c,scene:s,optics}=g,gl=r.getContext();
    const where=id=>atlas.pins.find(a=>a.place.id===id).place;
    const detected=g.software;
    g.software=g.optics.software=g.light.software=false;
    const facts={detected,hdr:optics.highlightSupport,maxSamples:gl.getParameter(gl.MAX_SAMPLES),
      units:gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS),compact:g.compact};
    settings.quality='auto';g.place(where('terrace'));
    g.render(.016);
    facts.auto={q:g.q,wide:optics.wide,frames:optics.temporal.frames,error:gl.getError()};
    settings.quality='2';
    g.place(where('steps'));
    const m=c.projectionMatrix.clone();
    const n=r.domElement.width,h=r.domElement.height;
    const exposure=g.optics.u.exposure.value;
    const mirror=g.weather.waterUniforms.hasMirror.value;
    g.optics.photograph(s,c,g.time);
    const shot=g.canvas.toDataURL('image/jpeg',.985);
    const bytes=new Uint8Array(n*h*4);
    gl.readPixels(0,0,n,h,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
    let value=0,light=0,dark=0;
    for(let i=0;i<bytes.length;i+=4){
      const lum=.213*bytes[i]+.715*bytes[i+1]+.072*bytes[i+2];
      value+=lum;
      if(lum>200)light++;
      if(lum<78)dark++
    }
    facts.high={size:[n,h],wide:optics.wide,exposure,mirror,samples:optics.samples,error:gl.getError(),
      brightness:value/(n*h),light,dark,frames:optics.temporal.frames,restore:m.equals(c.projectionMatrix)};
    settings.quality='0';g.place(where('capitol'));
    g.render(0,{photo:true,zoom:8});
    facts.performance={wide:optics.wide,samples:optics.samples,error:gl.getError(),history:!!optics.temporal.buffers,
      size:[g.canvas.width,g.canvas.height],fov:c.fov};
    return {facts,shot}
  },phone);
  const {facts:f,shot}=stat;
  console.log(f);
  assert.equal(f.compact,phone);
  assert.equal(f.auto.q,phone?0:1);assert.equal(f.auto.frames,2);assert.equal(f.auto.error,0);
  assert.equal(f.high.samples,phone?0:4);
  assert.equal(f.auto.wide,!phone&&f.hdr.single);
  assert.equal(f.high.wide,!phone&&f.hdr.multi);
  assert(!f.performance.wide);
  assert.ok(f.high.mirror>0);
  assert.ok(f.high.brightness>65&&f.high.brightness<230&&f.high.light>75&&f.high.dark>75);
  assert.equal(f.high.frames,0);assert.equal(f.high.error,0);assert(f.high.restore);
  assert.equal(f.performance.error,0);assert.equal(f.performance.samples,0);
  assert(!f.performance.history);assert(f.performance.fov<13);
  assert.deepEqual(errors,[]);
  writeFileSync((process.env.OUT||'../scratch')+'/graphics-'+(phone?'mobile':'desktop')+'.jpg',Buffer.from(shot.split(',')[1],'base64'))
}finally{await browser.close()}

