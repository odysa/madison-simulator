// Reprojection exercise including close foliage, sailing boat rigging,
// a pan, a short move, an immediate teleport and a change in quality.
import {launch} from './screen.mjs';
import {writeFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
const {browser,page,errors}=await launch(1040,610);
const out=process.env.OUT||'../scratch';
try{
  await page.waitForFunction(()=>window.tour,null,{timeout:60000});
  const capture=async id=>{
    const data=await page.evaluate(id=>{
      const {game:g,atlas,settings,state}=tour;
      const p=k=>atlas.pins.find(x=>x.place.id===k).place;
      if(id==='first'){
        settings.quality='1';g.place({x:66,z:208,yaw:179,pitch:35})
      }else if(id==='averaged')for(let j=0;j<8;j++)g.render(.016);
      else if(id==='turn')for(let j=0;j<7;j++){state.yaw+=1.9;state.x+=.045;g.render(.016)}
      else if(id==='reset')g.place(p('terrace'));
      else if(id==='terrace')for(let j=0;j<8;j++)g.render(.016);
      else if(id==='low'){settings.quality='0';g.place(p('terrace'))}
      return {
        frame:g.optics.temporal.frames,
        weight:g.optics.u.historyMix.value,
        gl:g.renderer.getContext().getError(),textures:g.renderer.info.memory.textures,
        jpeg:g.canvas.toDataURL('image/jpeg',.973)
      }
    },id);
    const {jpeg,...stats}=data;
    console.log(id,stats);
    assert.equal(data.gl,0);
    if(['reset','first','low'].includes(id))assert.equal(data.weight,0);
    else assert.ok(data.weight>.6);
    writeFileSync(out+'/temporal-'+id+'.jpg',Buffer.from(jpeg.split(',')[1],'base64'))
  };
  for(const id of ['first','averaged','turn','reset','terrace','low'])await capture(id);
  assert.deepEqual(errors,[])
}finally{await browser.close()}
