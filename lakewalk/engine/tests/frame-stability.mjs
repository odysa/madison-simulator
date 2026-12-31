// Re-render exactly the same scene, including water, foliage, exposure and
// people. Compare the temporal image to a four-sample photograph and to
// its consecutive frames. The readback itself is deliberately untimed.
import {launch} from './screen.mjs';
import {strict as assert} from 'node:assert';
import {writeFileSync} from 'node:fs';
const mobile=process.env.MOBILE==='1';
const {browser,page,errors}=await launch(+process.env.WIDTH||710,+process.env.HEIGHT||428,mobile);
const out=process.env.OUT||'../scratch';
const prefix=process.env.TAG||'stability-';
try{
  await page.waitForFunction(()=>window.tour,null,{timeout:90000});
  for(const id of process.argv.length>2?process.argv.slice(2):['terrace','lakeshore','bascom']){
    const stats=await page.evaluate(({id,quality})=>{
      const {game:g,settings,atlas}=tour;
      const {camera,scene,renderer,canvas,optics}=g;
      const gl=renderer.getContext();
      settings.quality=quality;
      g.place(atlas.pins.find(a=>a.place.id===id).place);
      g.render(0);
      const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
      const fetch=()=>{
        const pixels=new Uint8Array(w*h*4);
        gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
        const data=new Float32Array(w*h);
        for(let i=0;i<data.length;i++)data[i]=(.238*pixels[i*4]+.655*pixels[i*4+1]+.107*pixels[i*4+2]);
        return data
      };
      const compare=(a,b)=>{
        let sum=0,large=0,e2=0,g0=0,g1=0;
        for(let i=0;i<a.length;i++){
          const d=Math.abs(a[i]-b[i]);
          sum+=d;e2+=d*d;
          if(d>17)large++;
          if(i>=w){g0+=Math.abs(a[i]-a[i-w]);g1+=Math.abs(b[i]-b[i-w])}
        }
        return {mean:sum/a.length,rms:Math.sqrt(e2/a.length),large:large/a.length,detail:g0/g1}
      };
      optics.photograph(scene,camera,g.time);
      const exact=fetch();
      const still=canvas.toDataURL('image/jpeg',.989);
      let previous,initial,last;
      const moving=[];
      for(let k=0;k<13;k++){
        optics.render(scene,camera,g.time,g.q);
        const p=fetch();
        if(k===0)initial=compare(p,exact);
        if(k>=5)moving.push(compare(p,previous));
        previous=p;last=compare(p,exact)
      }
      const resolved=canvas.toDataURL('image/jpeg',.989);
      return {initial,last,variance:moving.reduce((a,t)=>a+t.rms,0)/moving.length,
        drift:moving.reduce((a,t)=>a+t.large,0)/moving.length,gl:gl.getError(),still,resolved}
    },{id,quality:process.env.Q||'1'});
    const {still,resolved,...numbers}=stats;
    for(const [key,image] of Object.entries({still,resolved})){
      writeFileSync(out+'/'+prefix+id+'-'+key+'.jpg',Buffer.from(image.split(',')[1],'base64'))
    }
    writeFileSync(out+'/'+prefix+id+'.json',JSON.stringify(numbers,null,2));
    console.log(id,JSON.stringify(numbers));
    assert.equal(stats.gl,0);
    assert(stats.last.detail>.5&&stats.last.detail<1.85);
    assert.deepEqual(errors,[])
  }
}finally{await browser.close()}
