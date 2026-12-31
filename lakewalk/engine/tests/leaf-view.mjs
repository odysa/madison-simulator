// Focus on an actual ground specimen. Find a sunburst-coloured leaf that
// stands clear of its neighbours before composing a close photograph.
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {launch} from './screen.mjs';
const phone=process.env.MOBILE==='1',q=process.env.Q||(phone?'0':'2');
const {browser,page,errors}=await launch(+process.env.WIDTH||(phone?392:976),+process.env.HEIGHT||(phone?684:558),phone);
const out=process.env.OUT||'../scratch',tag=process.env.TAG||(phone?'phone-leaf-':'leaf-');
try{
  await page.waitForFunction(()=>window.tour,null,{timeout:60000});
  for(const id of process.argv.length>2?process.argv.slice(2):['lakeshore','terrace']){
    const stats=await page.evaluate(({q,id})=>{
      const {game:g,atlas,settings,state}=tour;
      const pin=atlas.pins.find(v=>v.place.id===id).place;
      settings.quality=q;g.relocate(pin);
      g.landscape.update(state.x,state.z,g.q,true);
      const leaves=[];
      for(const m of g.landscape.cells.values()){
        if(m?.name!=='Fallen leaves')continue;
        const a=m.userData.patch.source;
        for(let i=0;i<a.length;i+=16){
          const x=a[i],y=a[i+1],z=a[i+2],D=Math.hypot(x-state.x,z-state.z);
          if(D>3.6||D<.54)continue;
          leaves.push({x,y,z,D,len:a[i+3],kind:a[i+6],curl:a[i+11],age:a[i+15]%1})
        }
      }
      let best=-Infinity,chosen;
      for(const L of leaves){
        const yaw=Math.atan2(L.x-state.x,state.z-L.z)*180/Math.PI;
        const pitch=-Math.atan2(g.player.eye-L.y-.011,L.D)*180/Math.PI;
        if(pitch< -72||pitch> -39)continue;
        const opening=leaves.reduce((v,t)=>t===L?v:Math.min(v,Math.hypot(L.x-t.x,L.z-t.z)),1);
        const brightness=([48,49,52,53].includes(L.kind)?1:0)+L.age*-.189;
        const value=L.len*5.81+L.curl*2.49-.59*Math.abs(L.D-1.38)+Math.min(opening,.4)+brightness-.382*(1-Math.cos((yaw-state.yaw)*Math.PI/180));
        if(value>best){best=value;chosen={...L,pitch,yaw}}
      }
      if(!chosen)throw Error('Missing close leaf');
      state.yaw=chosen.yaw;state.pitch=chosen.pitch;
      const photo=focus=>{
        g.focus=focus?{x:.5,y:.5}:null;g.optics.temporal.reset();
        g.render(0,{photo:true,force:true,zoom:7});
        const gl=g.renderer.getContext();
        const raw=new Uint8Array(44*44*4);
        gl.readPixels((g.canvas.width-44)>>1,(g.canvas.height-44)>>1,44,44,gl.RGBA,gl.UNSIGNED_BYTE,raw);
        let warmth=0;
        for(let i=0;i<raw.length;i+=4)warmth+=raw[i]-raw[i+2];
        return {warmth:warmth/(44*44),error:gl.getError(),jpeg:g.canvas.toDataURL('image/jpeg',.989)}
      };
      const findings=[photo(false),photo(true)];
      return {chosen,candidates:leaves.length,findings}
    },{q,id});
    const {chosen,candidates,findings}=stats;
    console.log(id,JSON.stringify({chosen,candidates}));
    for(const [k,{error,warmth,jpeg}] of findings.entries()){
      console.log('Center red minus blue',warmth);
      writeFileSync(out+'/'+tag+id+'-'+k+'.jpg',Buffer.from(jpeg.split(',')[1],'base64'));
      assert.equal(error,0);assert(warmth>16)
    }
    assert.deepEqual(errors,[])
  }
}finally{await browser.close()}
