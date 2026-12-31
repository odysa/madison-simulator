// URL=<Vite URL> OUT=<capture folder> node tests/tree-live.mjs lakeshore terrace
// Each camera accepts optional ,afternoon,quality,seconds values.
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {launch} from './screen.mjs';

const cameras={
  lakeshore:{id:'lakeshore'},
  terrace:{id:'terrace'},
  bascom:{id:'bascom'},
  pine:{id:'bascom',x:-253,z:212,yaw:219.8,pitch:23.68},
  bank:{id:'picnic',yaw:287,pitch:29},
  picnic:{id:'picnic'},
  canopy:{id:'lakeshore',yaw:256,pitch:24,zoom:1.74},
  trail:{id:'lakeshore',x:-707.48,z:-104.493,yaw:287,pitch:7},
  reverse:{id:'lakeshore',x:-724.33,z:-110.086,yaw:108,pitch:10},
  golden:{id:'terrace',yaw:329,pitch:18,zoom:1.87},
  maple:{id:'terrace',yaw:36,pitch:12,zoom:1.87}
};
const mobile=process.env.MOBILE==='1',out=process.env.OUT||'../scratch';
const tag=process.env.TAG||'live';
assert(/^[a-zA-Z0-9-]+$/.test(tag));
const args=process.argv.slice(2);
const width=Number(process.env.WIDTH||(mobile?398:1088)),height=Number(process.env.HEIGHT||(mobile?702:612));
const {page,browser,errors}=await launch(width,height,mobile);
try{
  await page.waitForFunction(()=>window.tour,null,{timeout:90000});
  const check=await page.evaluate(()=>{
    const {light}=tour.game;
    const f=light.plants.uniforms.shoots.value;
    const {data,width:n}=f.image;
    const {data:pixels,width:s}=light.u.palette.value.image;
    let retained=0,leaves=0,overlap=0;
    for(let i=0;i<9;i++)for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const U=Math.floor((x+.5)*s/n),V=Math.floor((y+.5)*s/n);
      const full=pixels[((61+i)*s*s+V*s+U)*4+3]>127;
      const sparse=data[(i*n*n+y*n+x)*4+3]>127;
      leaves+=full;retained+=sparse;overlap+=full&&sparse
    }
    return {size:n,matched:overlap/retained,remaining:overlap/leaves,
      shared:f===light.plantDepth.uniforms.shoots.value}
  });
  console.log('Projected specimens',check);
  assert(check.matched>.76&&check.remaining>.36&&check.remaining<.62&&check.shared);
  for(const spec of args.length?args:['lakeshore','terrace','trail','canopy,1','golden,1']){
    const [name,late='0',quality=mobile?'0':'1',time='12']=spec.split(',');
    assert(Object.hasOwn(cameras,name));
    const data=await page.evaluate(async ({pose,quality,late,time})=>{
      const {game:g,settings,atlas}=tour;
      settings.quality=quality;
      const from=atlas.pins.find(p=>p.place.id===pose.id).place;
      await g.setAfternoon(late);
      g.time=time;g.relocate({...from,...pose});
      const at=performance.now();
      g.render(0,{force:true,photo:true,zoom:pose.zoom||1});
      const gl=g.renderer.getContext(),W=g.canvas.width,H=g.canvas.height;
      const pixels=new Uint8Array(W*H*4);
      gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
      const ms=Math.round(performance.now()-at);
      let sum=0,clip=0,n=0,twigs=0,tris=0;
      for(let i=pixels.length>>1;i<pixels.length-4;i+=36){
        const l=pixels[i]*.2126+pixels[i+1]*.7152+pixels[i+2]*.0722;
        sum+=l;clip+=l>251;n++
      }
      g.scene.traverse(m=>{
        if(m.visible&&m.isInstancedMesh&&m.material===g.light.plants){
          twigs+=m.count;tris+=m.count*m.geometry.index.count/3
        }
      });
      return {ms,mean:Math.round(sum/n),blown:clip/n,twigs,tris,gl:gl.getError(),
        late:g.light.afternoon,q:g.q,jpeg:g.canvas.toDataURL('image/jpeg',.977)}
    },{pose:cameras[name],quality,late:!!Number(late),time:Number(time)});
    const {jpeg,...summary}=data;
    const file='tree-'+tag+'-'+name+'-'+late+'-q'+quality+'-t'+time;
    writeFileSync(out+'/'+file+'.jpg',Buffer.from(jpeg.split(',')[1],'base64'));
    console.log(file,JSON.stringify(summary));
    assert.equal(data.gl,0);assert.equal(data.q,Number(quality));
    assert.equal(data.late,!!Number(late));
    assert.deepEqual(errors,[]);
    assert(data.mean>25&&data.mean<225&&data.blown<.39&&jpeg.length>25000)
  }
}finally{await browser.close()}
