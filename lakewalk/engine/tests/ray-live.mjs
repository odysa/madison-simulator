import {launch} from './screen.mjs';
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
const {browser,page,errors}=await launch(+process.env.WIDTH||890,+process.env.HEIGHT||510,!!process.env.MOBILE);
try{
  await page.waitForFunction(()=>window.tour,null,{timeout:90000});
  for(const raw of process.argv.slice(2).length?process.argv.slice(2):['terrace','lakeshore','union,42,33,176,8']){
    const out=await page.evaluate(async({raw,frames,q,hardware})=>{
      const {game:g,settings,atlas}=tour;
      const [id,...argv]=raw.split(','),[x,z,yaw,pitch]=argv.map(Number);
      const location=argv.length?{x,z,yaw,pitch}:atlas.pins.find(p=>p.place.id===id).place;
      const {renderer:r,camera,canvas,optics:o,scene}=g;
      if(hardware)o.software=false;
      const gl=r.getContext();
      const report={id,views:{},gl:[]};
      settings.rays='on';settings.quality=q;
      g.place(location);
      if(!await g.rays.ready())throw new Error('Ray field was not prepared');
      const stats=g.rays.stats,header=g.light.u.rayHeader.value,end=header.x;
      console.log('BVH',id,stats.count,stats.textureBytes,Math.round(stats.totalMs));
      const pixels=new Uint8Array(canvas.width*canvas.height*4);
      function read(){
        gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
        report.gl.push(gl.getError())
      }
      read();
      let baseline;
      function capture(name,active,strength){
        header.x=active?end:0;
        o.rays.strength=strength;
        o.rays.reset();o.temporal.reset();
        const times=[];
        for(let i=0;i<frames;i++){
          const start=performance.now();
          o.render(scene,camera,g.time,g.q);read();
          times.push(Math.round(performance.now()-start))
        }
        if(!active)baseline=pixels.slice();
        let sum=0,total=0,peak=0,dark=0,bright=0;
        for(let i=0;i<pixels.length;i+=4){
          const delta=(pixels[i]-baseline[i]+pixels[i+1]-baseline[i+1]+pixels[i+2]-baseline[i+2])/3;
          sum+=Math.abs(delta);if(Math.abs(delta)>.8)total++;
          peak=Math.max(Math.abs(delta),peak);
          if(delta<-.8)dark++;if(delta>.8)bright++
        }
        const fraction=(n)=>+(n/(canvas.width*canvas.height)).toFixed(4);
        console.log(name,times.join(),fraction(total),fraction(sum),peak,fraction(dark),fraction(bright));
        report.views[name]={times,data:canvas.toDataURL('image/jpeg',.985),changed:fraction(total),mae:fraction(sum),peak}
      }
      capture('off',false,0);
      capture('glass',true,0);
      capture('on',true,1);
      report.frames=o.rays.frames;
      report.size=o.rays.targets?.[0]?[o.rays.targets[0].width,o.rays.targets[0].height]:null;
      return report
    },{raw,frames:+process.env.FRAMES||4,q:process.env.Q||'1',hardware:!!process.env.HARDWARE});
    console.log(out.id,out.size,out.frames,out.gl.join());
    for(const [name,{data}] of Object.entries(out.views)){
      writeFileSync((process.env.OUT||'../scratch')+'/'+(process.env.TAG||'ray-')+out.id+'-'+name+'.jpg',Buffer.from(data.split(',')[1],'base64'));
    }
    assert.ok(out.gl.every(v=>!v),'WebGL errors');
    assert.equal(out.frames,+process.env.FRAMES||4);
    assert.ok(out.views.on.changed>.003,'lighting unchanged');
    if(out.id==='union')assert.ok(out.views.glass.changed>.0001,'glass unchanged')
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
