// Vite-only photo checks, e.g. URL=http://127.0.0.1:5174/ OUT=../scratch
// node tests/shallows-live.mjs step approach afternoon swim. Optionally
// pass BASELINE with an earlier material's vertexShader and fragmentShader
// as JSON to compare the compositions from the same camera and game time.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {launch} from './screen.mjs';
import {swim,waterline} from '../src/waterfront.js';

const out=process.env.OUT||'../scratch',tag=process.env.TAG||'shelf-';
const previous=process.env.BASELINE?JSON.parse(readFileSync(process.env.BASELINE,'utf8')):null;
const low=waterline(45.2)+.2;
const views={
  step:[45.2,low,0,-61],
  afternoon:[45.2,low,0,-61,true],
  slope:[45.2,low,301,-35],
  steps:[45.2,2.49,265,-10],
  leaf:[45.2,low,314,-65,false,false,4.8],
  approach:[143.77,-4,265,-58],
  pier:[144.64,-37,258,-47],
  pierlate:[144.64,-37,248,-30,true],
  grove:[-681,-104,359,-48],
  swim:[...swim.point(-.69,6.57),282,-59,false,true],
  bend:[121,waterline(121)+.24,349,-53],
  dock:[147.8,-36.8,245,-4]
};
const shots=process.argv.slice(2);
if(!shots.length)shots.push('step','afternoon','steps','approach','pier','swim');
for(const key of shots)assert(views[key],'Unknown camera '+key);
const mobile=process.env.MOBILE==='1';
const {browser,page,errors}=await launch(Number(process.env.WIDTH||(mobile?405:976)),Number(process.env.HEIGHT||(mobile?700:610)),mobile);
try{
  await page.waitForFunction(()=>window.tour,null,{timeout:90000});
  for(const key of shots){
    const [x,z,yaw,pitch,late=false,summer=false,zoom=1]=views[key];
    for(const old of previous?[previous,null]:[null]){
      const result=await page.evaluate(async ({target,late,summer,zoom,old,q})=>{
        const {game:g,state,settings}=tour;
        const {water,leaves,waterUniforms}=g.weather,mat=water.material;
        const layers=leaves.mesh.layers.mask;
        const {vertexShader,fragmentShader}=mat;
        settings.quality=q;
        g.setPiers(summer);
        await g.setAfternoon(late);
        g.time=12;g.relocate(target);
        if(old){
          leaves.mesh.layers.mask=0;
          mat.vertexShader=old.vertexShader;mat.fragmentShader=old.fragmentShader;mat.needsUpdate=true
        }
        try{
          g.render(0,{force:true,photo:true,zoom});
          const gl=g.renderer.getContext(),W=g.canvas.width,H=g.canvas.height;
          const bytes=new Uint8Array(W*H*4);
          gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
          let n=0,total=0,clip=0,diff=0;
          for(let i=0;i<bytes.length;i+=52){
            const l=bytes[i]*.213+bytes[i+1]*.715+bytes[i+2]*.072;
            total+=l;clip+=l>=252;n++;
            if(!old&&window.shelfBytes)for(let j=0;j<3;j++)diff+=Math.abs(bytes[i+j]-window.shelfBytes[i+j])
          }
          window.shelfBytes=old?bytes:null;
          const jpeg=g.canvas.toDataURL('image/jpeg',.973);
          return {jpeg,gl:gl.getError(),size:[W,H],mean:total/n,clip:clip/n,diff:diff/(3*n),
            leaves:old?0:leaves.mesh.geometry.drawRange.count/24,mirror:waterUniforms.hasMirror.value,
            draws:g.renderer.info.render.calls,foot:state.foot,at:[state.x,state.z],
            summer:g.world.summerPiers,late:g.light.afternoon,deck:g.world.deck(state.x,state.z)}
        }finally{
          if(old){
            leaves.mesh.layers.mask=layers;
            mat.vertexShader=vertexShader;mat.fragmentShader=fragmentShader;mat.needsUpdate=true
          }
        }
      },{target:{x,z,yaw,pitch},late,summer,zoom,old,q:process.env.Q||(mobile?'0':'1')});
      const id=tag+key+(old?'-prior':'');
      const {jpeg,...info}=result;
      writeFileSync(out+'/'+id+'.jpg',Buffer.from(jpeg.split(',')[1],'base64'));
      console.log(id,JSON.stringify(info));
      assert.equal(info.gl,0);
      assert.deepEqual(info.at,[x,z]);
      assert.equal(info.summer,summer);assert.equal(info.late,late);
      assert(info.mean>17&&info.mean<238&&info.clip<.27);
      assert(info.foot>.14&&info.foot<2);
      if(summer)assert.equal(info.deck,swim.level);
      if(!old){
        assert(info.leaves>=0&&info.leaves<55);
        if(['step','approach','pier'].includes(key)){
          assert(info.leaves>0);
          if(previous)assert(info.diff>.8)
        }
      }
    }
  }
  assert.deepEqual(errors,[])
}finally{
  await browser.close()
}
