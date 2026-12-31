// URL=http://127.0.0.1:5197/ OUT=../foliage-qa node tests/v10-grass-live.mjs
// Optional names use preset[,quality]. TOUCH=1 tests the compact material set.
import {launch} from './screen.mjs';
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
const touch=process.env.TOUCH==='1',out=process.env.OUT||'../scratch';
const presets={
  bascom:['bascom',{}],
  slope:['bascom',{x:-265,z:195,yaw:129,pitch:-25}],
  lower:['bascom',{x:-173,z:203,yaw:276,pitch:3}],
  sod:['bascom',{pitch:-58}],
  temin:['lakeshore',{yaw:252,pitch:-11}],
  east:['lakeshore',{x:-742.2,z:-117.2,yaw:129,pitch:-8}],
  late:['bascom',{},true],
  west:['lakeshore',{yaw:252,pitch:-11},true]
};
const args=process.argv.slice(2),tests=args.length?args:touch?['bascom','temin']:
  ['bascom,0','bascom,1','slope','temin','east','west','late','sod,2'];
const {page,browser,errors}=await launch(touch?393:946,touch?812:546,touch);
try{
  await page.waitForFunction(()=>window.tour,null,{timeout:75000});
  for(const test of tests){
    const [name,tier]=test.split(','),q=Number(tier??(touch?0:1));
    assert(Object.hasOwn(presets,name));
    const {image,...stats}=await page.evaluate(async({preset,name,q,check})=>{
      const [id,extra,late=false]=preset;
      const {game:g,state,atlas,settings}=tour;
      const where=atlas.pins.find(p=>p.place.id===id).place;
      const gl=g.renderer.getContext(),start=performance.now();
      if(late!==g.light.afternoon)await g.setAfternoon(late);
      settings.quality=String(q);state.mode='walk';g.time=12;
      g.relocate({...where,...extra});
      g.render(0,{force:true});
      const image=g.canvas.toDataURL('image/jpeg',.982).split(',')[1];
      const fields=[...g.landscape.cells.values()].filter(m=>m?.name==='Lawn'&&m.count);
      const triangles=fields.reduce((n,m)=>n+m.geometry.index.count/3*m.count,0);
      const stats={q:g.q,compact:g.compact,calls:fields.length,triangles};
      if(name==='bascom'){
        const width=g.canvas.width,height=g.canvas.height;
        const read=()=>{
          const p=new Uint8Array(width*height*4);
          gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,p);
          return p
        };
        const full=read();
        const luma=(p,i)=>.2126*p[i]+.7152*p[i+1]+.0722*p[i+2];
        // Central open grass on the uphill side. No paths or people.
        const sample=(a,b,other)=>{
          const sum=[0,0,0];
          let count=0,l=0,l2=0,delta=0,mag=0;
          for(let y=Math.floor(a*height);y<b*height;y++)for(let x=Math.floor(width*.21);x<width*.79;x++){
            const i=4*((height-y-1)*width+x),v=luma(full,i);
            for(let k=0;k<3;k++)sum[k]+=full[i+k];
            count++;l+=v;l2+=v*v;
            if(other){const d=v-luma(other,i);delta+=d;mag+=Math.abs(d)}
          }
          return other?{bias:+(delta/count).toFixed(3),mae:+(mag/count).toFixed(3)}:
            {rgb:sum.map(c=>Math.round(c/count)),luma:Math.round(l/count),spread:Math.round(Math.sqrt(l2/count-(l/count)**2))}
        };
        stats.mid=sample(.612,.692);stats.near=sample(.8,.995);
        if(check){
          // Recover world coordinates on the measured slope. Look for the
          // two conspicuous 40 cm and diagonally rotated 62 cm repeats.
          // Use luminance after the game's full display pipeline.
          const {camera,world}=g,eye=camera.position,ray=eye.clone();
          const bands=[[0,2.53],[.677*1.626,-.736*1.626]];
          const sums=bands.map(()=>[0,0]);
          const left=Math.ceil(.17*width),right=Math.floor(.83*width);
          let n=0;
          for(let j=Math.ceil(.585*height);j<Math.floor(.715*height);j++){
            const row=(height-j-1)*width;
            let mean=0;
            for(let i=left;i<right;i++)mean+=luma(full,4*(row+i))/(right-left);
            for(let i=left;i<right;i++){
              ray.set(2*(i+.5)/width-1,1-2*(j+.5)/height,.2).unproject(camera).sub(eye).normalize();
              let near=0,far=56;
              for(let k=0;k<17;k++){
                const d=.5*(near+far);
                if(world.altitude(eye.x+d*ray.x,eye.z+d*ray.z)>eye.y+d*ray.y)far=d;else near=d
              }
              const x=eye.x+ray.x*near,z=eye.z+ray.z*near,v=luma(full,4*(row+i))-mean;
              for(let k=0;k<bands.length;k++){
                const angle=2*Math.PI*(bands[k][0]*x+bands[k][1]*z);
                sums[k][0]+=v*Math.sin(angle);sums[k][1]+=v*Math.cos(angle)
              }
              n++
            }
          }
          stats.grid=sums.map(([a,b])=>+(2*Math.hypot(a,b)/n).toFixed(3));
          fields.forEach(m=>m.visible=false);
          g.optics.temporal.reset();
          g.optics.render(g.scene,g.camera,g.time,g.q);
          stats.blades=sample(.8,.995,read());
          fields.forEach(m=>m.visible=true);
          g.time+=.41;
          g.optics.temporal.reset();
          g.render(0,{force:true});
          stats.still=sample(.602,.663,read())
        }
      }
      return {image,...stats,gl:gl.getError(),ms:Math.round(performance.now()-start)}
    },{name,preset:presets[name],q,check:q===1&&!touch});
    const label='grass-'+(process.env.TAG||'')+(touch?'touch-':'')+name+'-q'+q;
    console.log(label,JSON.stringify(stats));
    writeFileSync(out+'/'+label+'.jpg',Buffer.from(image,'base64'));
    assert.deepEqual(errors,[]);assert.equal(stats.gl,0);assert.equal(stats.q,q);
    if(touch)assert(stats.compact);
    assert(stats.triangles>150&&stats.calls>0&&image.length>20000);
    if(stats.still){
      assert(Math.max(...stats.grid)<1.35,'visible regular grid in turf');
      assert(stats.still.mae<3,'grass scintillating without camera movement');
      assert(stats.blades.mae>2&&Math.abs(stats.blades.bias)<16,'blade lighting diverged from turf');
      for(const sample of [stats.mid,stats.near]){
        const [r,g,b]=sample.rgb;
        assert(g>r&&r>b&&b/g>.36&&sample.luma>89&&sample.luma<139&&sample.spread>=5)
      }
    }
  }
}finally{await browser.close()}
