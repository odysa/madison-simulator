// Compare the same camera, time, temporal sample and exposure. In addition
// to the resolved image, inspect both components of the local light target.
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {launch} from './screen.mjs';
const out=process.env.OUT||'../scratch';
const phone=process.env.MOBILE==='1';
const {browser,page,errors}=await launch(+process.env.WIDTH||(phone?355:846),+process.env.HEIGHT||(phone?636:474),phone);
try{
  await page.waitForFunction(()=>window.tour,null,{timeout:75000});
  const subjects=process.argv.length>2?process.argv.slice(2):['terrace','steps','lakeshore','redgym'];
  for(const code of subjects){
    const {name,enabled,diff,black,lit,depth,first,last,err}=await page.evaluate(({code,q})=>{
      const {game:g,atlas,settings}=tour;
      const [name,...args]=code.split(',');
      const [x,z,yaw,pitch,zoom=1]=args.map(Number);
      const place=args.length?{x,z,yaw,pitch}:atlas.pins.find(p=>p.place.id===name).place;
      const {renderer:r,optics,scene,camera,canvas}=g;
      settings.quality=q;
      g.relocate(place);
      const gl=r.getContext();
      optics.u.localStrength.value=0;
      g.render(0,{force:true,photo:true,zoom});
      const first=canvas.toDataURL('image/jpeg',.982);
      const rgb=()=>{
        const p=new Uint8Array(canvas.width*canvas.height*4);
        gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,p);
        return p
      };
      const p=rgb(),low=optics.low;
      const enabled=optics.local;
      const samples=low.width*low.height;
      let lit=0,depth=0,black=0,diff=0;
      if(enabled){
        const aux=new Uint8Array(samples*4);
        r.readRenderTargetPixels(low,0,0,low.width,low.height,aux,undefined,1);
        for(let i=0;i<aux.length;i+=4){
          if(aux[i]+aux[i+1]+aux[i+2]>2)lit++;
          if(aux[i+3]>8)depth++
        }
      }
      optics.u.localStrength.value=1;
      optics.temporal.reset();
      optics.render(scene,camera,g.time,g.q);
      const last=canvas.toDataURL('image/jpeg',.982);
      const a=rgb();
      for(let i=0;i<a.length;i+=4){
        if(a[i]+a[i+1]+a[i+2]<9)black++;
        for(let k=0;k<3;k++)diff+=Math.abs(a[i+k]-p[i+k])
      }
      return {name,enabled,black:black*4/p.length,lit:lit/samples,depth:depth/samples,diff:diff*4/(3*a.length),first,last,err:gl.getError()}
    },{code,q:process.env.Q||'2'});
    console.log(name,JSON.stringify({enabled,diff,black,lit,depth,err}));
    for(const [k,data] of [first,last].entries())writeFileSync(out+'/'+(process.env.TAG||'near-')+name+'-'+k+'.jpg',Buffer.from(data.split(',')[1],'base64'));
    assert.equal(err,0);assert.equal(enabled,!phone&&(process.env.Q||'2')!=='0');
    if(enabled){
      assert(lit>.00015&&depth>0,'empty local light output');
      assert(diff>.001&&diff<7,'unexpected change in scene brightness')
    }else assert(diff<.05);
    assert(black<.05);assert.deepEqual(errors,[])
  }
}finally{await browser.close()}
