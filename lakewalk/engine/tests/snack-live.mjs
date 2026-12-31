// dev server only. URL=http://127.0.0.1:5174/ OUT=../scratch node tests/snack-live.mjs chicken mac
import {strict as assert} from 'node:assert';
import {writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {launch} from './screen.mjs';

// Exercise the isolated view over actual game frames. UI/inventory is
// intentionally outside this test, so an action never debits the bag.
const cases=[
  ['chicken','canes/box','terrace',326,-8],
  ['mac','ians/mac','terrace',343,-7,{seated:true}],
  ['latte','peets/havana','steps',291,-13,{seated:true,photo:true}],
  ['beer','stiftskeller/tap','steps',338,-7,{photo:true}],
  ['sip','stiftskeller/tap','terrace',323,-8,{at:.32,remaining:2}],
  ['take','globe/chicken','terrace',312,-9,{seated:true,at:.705}],
  ['slice','ians/mac','lakeshore',282,-11,{remaining:2}],
  ['shake','daily-scoop/turtle','lakeshore',284,-2,{reduce:true}],
  ['brat','brat-stand/brat','terrace',359,-6,{portrait:true,afternoon:true}],
  ['cola','stiftskeller/soda','mendota',251,-3,{afternoon:true}],
  ['cafe','colectivo/latte','library',96,-15,{indoor:true,portrait:true,afternoon:true}]
];
const width=Number(process.env.WIDTH)||1184,height=Number(process.env.HEIGHT)||666;
const subset=cases.filter(([id])=>process.argv.length===2||process.argv.includes(id));
assert(subset.length,'No matching case');
const {browser,page,errors}=await launch(width,height,process.env.MOBILE==='1');
const output=process.env.OUT||'../scratch';
try{
  await page.waitForFunction(()=>window.tour,null,{timeout:120000});
  const before=await page.evaluate(()=>{
    performance.setResourceTimingBufferSize(2000);
    return performance.getEntriesByType('resource')
      .filter(e=>/\/snack\/(pantry.webp|contact.gz)/.test(e.name)).length
  });
  assert.equal(before,0,'asset requested before equipping a snack');
  for(const [id,key,place,yaw,pitch,o={}] of subset){
    await page.setViewportSize(o.portrait?{width:393,height:852}:{width,height});
    const {summary,data}=await page.evaluate(async ({key,place,yaw,pitch,o,quality})=>{
      const {Snack}=await import('/src/snack.js');
      const {game:g,settings,state,atlas}=tour;
      settings.quality=quality;settings.reduce=!!o.reduce;
      state.mode='walk';
      if(g.light.afternoon!==!!o.afternoon)await g.setAfternoon(!!o.afternoon);
      const r=g.renderer,gl=r.getContext(),snack=window.testSnack??=new Snack(g);
      if(!snack.hold(key,o.remaining)||!await snack.ready)throw Error('Cannot equip '+key);
      const from=atlas.pins.find(p=>p.place.id===place).place;
      g.relocate({...from,yaw,pitch});
      g.render(0,{force:true,photo:!!o.photo});
      const {opaque,clear}=snack.model;
      const current=r.getRenderTarget(),auto=r.autoClear;
      const memory=()=>[r.info.memory.geometries,r.info.memory.textures];
      const start=memory();
      let calls=0,triangles=0;
      for(const node of [...snack.scene.children,snack.caster]){
        node.onAfterRender=()=>{
          calls++;
          triangles+=Math.min(node.geometry.drawRange.count,node.geometry.index.count)/3
        }
      }
      if(o.at){
        if(!snack.taste())throw Error('Could not start taste');
        const dt=o.at*snack.rig.duration/8;
        for(let k=0;k<8;k++)snack.rig.tick(dt,false)
      }
      if(!snack.render(r,g.camera,0,o))throw Error('No meal');
      const data=g.canvas.toDataURL('image/jpeg',.988).split(',')[1];
      const summary={calls,triangles,width:g.canvas.width,height:g.canvas.height,
        mapped:opaque.attributes.enclosure.array.some(v=>v>0),
        restore:auto===r.autoClear&&current===r.getRenderTarget(),
        ready:snack.paint.u.pantry.value.image.width,
        lit:snack.paint.u.inside.value,late:snack.paint.u.late.value,
        cold:!!clear,sharing:snack.paint.u.sun.value===g.light.sun,
        start,shown:memory(),gpu:gl.getError()};
      const hidden=snack.render(r,g.camera,.14,{visible:false});
      summary.hidden=!hidden&&summary.calls===calls;
      snack.clear();
      summary.end=memory();
      return {summary,data}
    },{key,place,yaw,pitch,o,quality:process.env.Q||'1'});
    console.log(id,JSON.stringify(summary));
    assert.equal(summary.gpu,0);assert.deepEqual(errors,[]);
    assert(summary.mapped&&summary.sharing&&summary.restore&&summary.hidden);
    assert.equal(summary.ready,384);
    assert.equal(summary.lit,+!!o.indoor);
    assert.equal(summary.late,+(!!o.afternoon&&!o.indoor));
    assert(summary.calls>=2&&summary.calls<=4&&summary.triangles<50500);
    assert.equal(summary.end[0],summary.start[0],'held geometry leaked');
    assert(summary.end[1]<=summary.start[1]+2,'shadow textures leaked');
    writeFileSync(join(output,(process.env.TAG||'snack-')+id+'.jpg'),Buffer.from(data,'base64'))
  }
  const after=await page.evaluate(()=>{
    window.testSnack.dispose();
    return performance.getEntriesByType('resource')
      .filter(e=>/\/snack\/(pantry.webp|contact.gz)/.test(e.name)).length
  });
  assert.equal(after,2);assert.deepEqual(errors,[])
}finally{await browser.close()}
