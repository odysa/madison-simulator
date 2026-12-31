// Compare full depth, foreground and background at the same instant. The
// Vite-only tour API holds time, camera and actors still between renders.
import {launch} from './screen.mjs';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const mobile=process.env.MOBILE==='1';
const w=mobile?371:841,h=mobile?609:488;
const {page,browser,errors}=await launch(w,h,mobile);
const out=process.env.OUT||'../scratch';
try{
  await page.waitForFunction(()=>window.tour,null,{timeout:80000});
  const stops=process.argv.slice(2);
  for(const raw of stops.length?stops:[mobile?'bark,-698,-98.9,197.4,7,3.2':'bark,-698,-98.9,205,7,3.2']){
    const id=raw.split(',')[0];
    const view=await page.evaluate(({raw,quality,mobile})=>{
      const {game:g,settings}=tour;
      const [x,z,yaw,pitch,zoom=3]=raw.split(',').slice(1).map(Number);
      settings.quality=quality;g.apply();g.relocate({x,z,yaw,pitch});
      const sizes=[g.light.u.closeTex.value.image.depth,g.light.u.reliefMap.value.image.depth];
      const results=[];
      const gl=g.renderer.getContext();
      for(const u of [-1,mobile?.79:.573,.11]){
        g.focus=u>=0?{x:u,y:.478}:null;
        g.optics.temporal.reset();
        g.render(0,{photo:true,force:true,zoom});
        const jpeg=g.canvas.toDataURL('image/jpeg',.965);
        const depth=g.camera.near;
        const name=g.optics.layer.material===g.optics.focused;
        const width=g.canvas.width,height=g.canvas.height;
        const p=new Uint8Array(4*width*height);
        gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,p);
        if(u<0)window.original=p;
        let diff=0,max=0,edges=0;
        for(let i=128;i<p.length;i+=4){
          const d=Math.abs(p[i]-window.original[i]);
          diff+=d;max=Math.max(d,max);
          edges+=Math.abs(p[i]-p[i-4]);
        }
        results.push({u,jpeg,active:name,diff:diff*4/p.length,max,edges:edges*4/p.length,depth,error:gl.getError()})
      }
      g.focus=null;
      g.render(0,{photo:false});
      return {results,off:g.optics.layer.material!==g.optics.focused,near:g.camera.near,sizes}
    },{raw,quality:process.env.Q||(mobile?'0':'1'),mobile});
    const {results,off,near,sizes}=view;
    assert.deepEqual(sizes,[8,24]);assert(off);assert.equal(near,.065);
    for(const [i,{jpeg,...frame}] of results.entries()){
      console.log(id,JSON.stringify(frame));
      const file=(process.env.TAG||'focus-')+id+'-'+i+'.jpg';
      writeFileSync(out+'/'+file,Buffer.from(jpeg.split(',')[1],'base64'));
      assert.equal(frame.error,0);assert.equal(frame.active,i!==0);
      assert.ok(frame.depth>.065&&frame.depth<.25);
    }
    const [base,a,b]=results;
    assert.ok(Math.max(a.diff,b.diff)>.31&&Math.max(a.max,b.max)>22);
    assert.ok(Math.min(a.edges,b.edges)<base.edges*.97)
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
