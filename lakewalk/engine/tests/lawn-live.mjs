// Use the live Vite game. OUT is the capture folder. Optional arguments
// are name[,lateAfternoon[,quality[,compareWithBareGround]]].
import {launch} from './screen.mjs';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const presets={
  lakeshore:{id:'lakeshore'},
  west:{id:'lakeshore',yaw:252,pitch:-11},
  bank:{id:'lakeshore',yaw:349,pitch:-27},
  bascom:{id:'bascom'},
  hill:{id:'bascom',x:-265,z:195,yaw:129,pitch:-25},
  sod:{id:'bascom',pitch:-58},
  garden:{id:'garden',yaw:317,pitch:-18},
  picnic:{id:'picnic',pitch:-26}
};
const args=process.argv.slice(2);
const out=process.env.OUT||'../scratch';
const {page,browser,errors}=await launch(Number(process.env.WIDTH||937),Number(process.env.HEIGHT||548));
try{
  await page.waitForFunction(()=>window.tour,null,{timeout:65000});
  for(const spec of args.length?args:['lakeshore,0,1,1','lakeshore,1','west,1','bascom,0','hill,0,1,1','sod,0,0']){
    const [name,late=0,q=1,compare=0]=spec.split(',');
    assert(Object.hasOwn(presets,name));
    const data=await page.evaluate(async ({target,q,late,compare})=>{
      const {game:g,settings,atlas}=tour,gl=g.renderer.getContext();
      const where=atlas.pins.find(p=>p.place.id===target.id).place;
      const clock=performance.now();
      settings.quality=String(q);
      g.time=12;
      g.relocate({...where,...target});
      await g.setAfternoon(late);
      function render(){
        g.optics.temporal.reset();
        g.render(0,{force:true,photo:true});
        const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
        const pixels=new Uint8Array(w*h*4);
        gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
        return pixels
      }
      const full=render(),jpeg=g.canvas.toDataURL('image/jpeg',.972);
      const fields=[...g.landscape.cells.values()].filter(m=>m?.name==='Lawn');
      const tris=fields.reduce((n,m)=>n+m.geometry.index.count/3*m.count,0);
      const strips=g.landscape.turf.uniforms.tufts.value.image;
      const texture=strips.getContext('2d').getImageData(0,0,512,512).data;
      let upper=0,lower=0;
      for(let i=3;i<texture.length;i+=4){
        const row=Math.floor(i/2048)%128;
        if(row>77&&row<116)lower+=texture[i]/255;
        if(row>8&&row<55)upper+=texture[i]/255
      }
      const mask=[lower/(2048*38),upper/(2048*46)];
      let difference;
      if(compare){
        fields.forEach(m=>m.visible=false);
        const bare=render();
        fields.forEach(m=>m.visible=true);
        let sum=0,pixels=0,contrast=0;
        for(let i=0;i<full.length/2;i+=4){
          const delta=(full[i]-bare[i])*.2126+(full[i+1]-bare[i+1])*.7152+(full[i+2]-bare[i+2])*.0722;
          if(Math.abs(delta)>3){
            sum+=delta;pixels++;contrast+=Math.abs(delta)
          }
        }
        difference={pixels,bias:sum/pixels,mean:contrast/pixels}
      }
      return {jpeg,ms:Math.round(performance.now()-clock),mask,difference,gl:gl.getError(),
        calls:fields.length,tris,tile:g.landscape.grade.corner.toArray(),late:g.light.afternoon}
    },{target:presets[name],late:!!Number(late),q:Number(q),compare:!!Number(compare)});
    const {jpeg,...summary}=data;
    console.log(spec,summary);
    const file=(process.env.TAG||'lawn-')+name+'-'+late+'-q'+q+'.jpg';
    writeFileSync(out+'/'+file,Buffer.from(jpeg.split(',')[1],'base64'));
    assert.equal(errors.length,0);
    assert.equal(data.gl,0);
    assert.equal(data.late,!!Number(late));
    assert(data.calls>0&&data.tris>500&&jpeg.length>20000);
    const [feet,tips]=data.mask;
    assert(feet>.46&&tips>.022&&tips<feet-.12,'grass mask must taper');
    if(data.difference){
      assert(data.difference.pixels>600,'no visible blades');
      assert(Math.abs(data.difference.bias)<28,'blade lighting diverged from underlying lawn')
    }
  }
}finally{await browser.close()}
