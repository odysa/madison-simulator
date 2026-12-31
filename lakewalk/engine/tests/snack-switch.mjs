// Zero changed pixels are required on a hidden or empty first-person
// frame. Compare the complete canvas and check resource release as well.
import assert from 'node:assert/strict';
import {launch} from './screen.mjs';

const {browser,page,errors}=await launch(816,486);
try{
  await page.waitForFunction(()=>window.tour,null,{timeout:120000});
  const result=await page.evaluate(async quality=>{
    const {SnackFrames}=await import('/tests/snack-frame.mjs');
    const {Snack}=await import('/src/snack.js');
    const {game:g,settings,atlas,state}=tour;
    // A bookmarked counter can be the first frame of a new session.
    // Neither world comparison texture has a WebGL allocation yet.
    const room=[],direct=new Snack(g),world=g.light.u;
    const near=world.shadows.value,far=world.outsideMap.value;
    try{
      for(const key of ['open-book/cider','stiftskeller/tap']){
        if(!direct.hold(key))throw Error(key);
        g.renderer.clear();
        if(!direct.render(g.renderer,g.camera,0,{indoor:true}))throw Error('Empty interior');
        const {u}=direct.paint;
        if(u.shadows.value!==u.snackMap.value||u.outsideMap.value!==u.snackMap.value||
          world.shadows.value!==near||world.outsideMap.value!==far)throw Error('Interior shadow alias');
        room.push(g.renderer.getContext().getError());
        await direct.ready
      }
    }finally{direct.dispose()}
    settings.quality=quality;settings.reduce=false;state.mode='walk';
    g.relocate(atlas.pins.find(p=>p.place.id==='terrace').place);
    g.render(0,{photo:true,force:true});
    const {renderer:r,camera}=g;
    const memory=()=>[r.info.memory.geometries,r.info.memory.textures];
    const initial=memory(),auto=r.autoClear,target=r.getRenderTarget();
    const f=new SnackFrames(g),snack=f.view;
    const clear=[],shown=[],still=[],counts=[];
    let cross=0;
    function empty(options={}){
      if(f.draw(.14,options))throw Error('Unexpected overlay');
      clear.push(f.delta(f.pixels()))
    }
    function draw(dt=0,options={}){
      if(!f.draw(dt,options))throw Error('Missing overlay');
      const frame=f.pixels();
      shown.push(f.delta(frame));return frame
    }
    try{
      empty();
      if(!snack.hold('canes/box')||!await snack.ready)throw Error('No snack assets');
      const standing=draw();
      empty({visible:false});
      const saved=draw(0,{save:true});
      still.push(f.delta(saved,standing),f.delta(draw(.36,{photo:true}),saved));
      for(let i=0;i<4;i++){
        if(!snack.taste()||snack.taste())throw Error('Taste lock');
        const step=snack.rig.duration/5.98;
        for(let j=0;j<6;j++)f.draw(step,{seated:j>=2});
        counts.push(snack.active?snack.rig.remaining:0);
        if(i<3)draw();else empty()
      }
      if(!snack.hold('stiftskeller/tap'))throw Error('Re-equip');
      const daylight=draw(0,{photo:true,seated:true});
      const indoor=draw(0,{photo:true,indoor:true,seated:true});
      cross=f.delta(daylight,indoor);
      still.push(f.delta(daylight,draw(0,{photo:true,seated:true})));
      const orientation=camera.quaternion.clone();
      camera.rotation.y+=1.54;camera.updateMatrixWorld(true);
      draw(.1,{seated:true});
      camera.quaternion.copy(orientation);camera.updateMatrixWorld(true);
      still.push(f.delta(daylight,draw(0,{photo:true,seated:true})));
      snack.taste();draw(.47);empty({visible:false});
      snack.clear();empty();
      snack.hold('colectivo/latte');draw();snack.taste();draw(.25);
      snack.hold('ians/mac',2);draw();
      snack.hold('book-store/tee');empty();
      settings.reduce=true;
      snack.hold('peets/havana');const quiet=draw();draw(.23);
      still.push(f.delta(quiet,draw(.21)));
      snack.clear();empty()
    }finally{
      f.dispose()
    }
    return {room,clear,shown,still,counts,cross,initial,end:memory(),gl:f.gl.getError(),
      clean:target===r.getRenderTarget()&&auto===r.autoClear}
  },process.env.Q||'0');
  console.log(JSON.stringify(result));
  assert.deepEqual(result.room,[0,0]);
  assert.deepEqual(result.counts,[3,2,1,0]);
  assert(result.clear.length>4&&result.clear.every(k=>k===0));
  assert(result.shown.every(k=>k>2000));
  assert(result.still.every(k=>k===0));
  assert(result.cross>2000&&result.clean);
  assert.equal(result.end[0],result.initial[0]);
  assert(result.end[1]<=result.initial[1]+1);
  assert.equal(result.gl,0);assert.deepEqual(errors,[])
}finally{await browser.close()}
