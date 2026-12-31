// Run this on a Vite server. The surrounding campus and camera stay fixed
// for each pair. Test GPU resources, four shadow cascades and exposure.
import {launch} from './screen.mjs';
import {writeFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
const mobile=process.env.MOBILE==='1',out=process.env.OUT||'../scratch';
const {browser,page,errors}=await launch(Number(process.env.WIDTH||(mobile?405:937)),Number(process.env.HEIGHT||(mobile?700:548)),mobile);
try{
  await page.waitForFunction(()=>window.tour,null,{timeout:90000});
  const stops=process.argv.slice(2);
  let first=true;
  for(const raw of stops.length?stops:['lakeshore','steps','terrace','avenue']){
    const id=raw.split(',')[0];
    const check=async mode=>{
      const sample=await page.evaluate(async ({mode,raw,q})=>{
        const {game:g,state,settings,atlas}=tour;
        const [id,...numbers]=raw.split(','),[x,z,yaw,pitch,zoom=1]=numbers.map(Number);
        const target=numbers.length?{x,z,yaw,pitch}:atlas.pins.find(e=>e.place.id===id).place;
        const {light:l,renderer:r}=g,u=l.u;
        const layers=[u.sun,u.skyField,u.skyDome,l.crowns.uniforms.crowns];
        if(mode===0){
          settings.quality=q;
          g.relocate(target)
        }
        const old=layers.map(p=>p.value),cam=[state.x,state.z,state.yaw,state.pitch];
        // Match changeSunlight in main.js. updateAtmosphere reads the
        // fixed clock preference on every frame, including the return trip.
        settings.clock='fixed';
        settings.afternoon=mode===1;
        await g.setAfternoon(settings.afternoon);
        const changed=old.map((t,i)=>t!==layers[i].value);
        if(mode===0)window.baseline=layers.map(p=>p.value);
        const resets=[g.optics.temporal.frames,l.last];
        g.render(0,{force:true,photo:true,zoom});
        const gl=r.getContext();
        const jpeg=g.canvas.toDataURL('image/jpeg',.971);
        // Compare samples in a linear sequence of screen pixels.
        const bytes=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4);
        gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
        if(mode===0)window.earlier=bytes;
        let deviation=0,clip=0,count=0,L=0;
        for(let j=0;j<bytes.length;j+=52){
          for(let k=0;k<3;k++)deviation+=Math.abs(bytes[j+k]-window.earlier[j+k]);
          if(bytes[j]+bytes[j+1]+bytes[j+2]>744)clip++;
          L+=.2126*bytes[j]+.7152*bytes[j+1]+.0722*bytes[j+2];
          count++
        }
        const hash=m=>m.elements.slice(0,10).map(n=>Math.round(1e6*n)).join(',');
        return {jpeg,gl:gl.getError(),late:l.afternoon,direction:l.sun.toArray(),
          changed,resets,restored:layers.every((u,i)=>u.value===window.baseline[i]),
          memory:r.info.memory.textures,
          shape:[g.canvas.width,g.canvas.height],exposure:g.optics.u.exposure.value,
          move:Math.hypot(...[state.x,state.z,state.yaw,state.pitch].map((a,k)=>a-cam[k])),
          mean:L/count,clip:clip/count,deviation:deviation/(3*count),
          near:hash(u.cascadeVP.value[0]),far:hash(u.cascadeVP.value[3])}
      },{raw,mode,q:process.env.Q||(mobile?'0':'1')});
      const {jpeg,near,far,direction,...info}=sample;
      console.log(id,mode,JSON.stringify(info));
      assert.equal(info.gl,0);
      assert.equal(info.late,mode===1);
      assert.ok(info.mean>29&&info.mean<224);
      assert.ok(info.clip<.28);
      assert.equal(info.move,0);
      assert.ok(Math.abs(direction[1]-(mode===1?.27563736:.601815))<.0001);
      assert.ok(mode===1?direction[0]<-.8:direction[0]>.62);
      if(mode!==0){
        assert.deepEqual(info.changed,[false,true,true,true]);
        assert.deepEqual(info.resets,[0,null])
      }
      if(mode===1)assert.ok(info.deviation>4);
      else assert.ok(info.restored);
      if(mode<2)writeFileSync(out+'/'+(process.env.TAG||'sky-')+id+'-'+mode+'.jpg',Buffer.from(jpeg.split(',')[1],'base64'));
      return {near,far,memory:info.memory}
    };
    const a=await check(0),b=await check(1);
    assert.notEqual(a.near,b.near);assert.notEqual(a.far,b.far);
    if(first){
      const c=await check(2);
      assert.equal(c.near,a.near);assert.equal(c.far,a.far);
      assert.ok(Math.abs(c.memory-b.memory)<7);
      first=false
    }
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
