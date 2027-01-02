// URL=http://127.0.0.1:5174/ OUT=../scratch node tests/human-visitor-live.mjs
import {CHARACTERS} from '../src/characters.js';
import {heroKeyForCharacter} from '../src/hero-avatars.js';
import {launch} from './screen.mjs';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const out=process.env.OUT||'../scratch',touch=process.env.TOUCH==='1';
// These daytime crowd fixtures need a predictable population. Madison's
// live clock removes many of the target visitors at night.
const url=new URL(process.env.URL||'http://127.0.0.1:5174/');
url.searchParams.set('light','noon');
url.searchParams.set('weather','clear');
url.searchParams.set('season','fall');
process.env.URL=url.href;
const {page,browser,errors}=await launch(touch?393:984,touch?812:574,touch,'webgl2');
const cases=[
  ['temin',33.78,-697.51,-99.75,299.97,-11.4,8,1.93],
  ['hillside',7.68,-217.84,173.2,267,-6.5,5,1.77],
  ['avenue',92.64,-7.89,399.13,100.77,-11.76,8,1.93],
  ['red',15.25,42.62,17.4,259.58,-12.65,18,1.47],
  ['cycling',157.25,-695.04,-101.26,249.6,-10.9,10,1.87],
  ['rider',58.5,-695.25,-101.33,249.6,-8.2,5,2.18],
  ['mall',176.25,-36.37,225.48,231.42,-10.15,8,1.92],
  ['shore',62,42.48,6.491,101.14,-12,11,1.87],
  ['shore-east',112.5,37.512,5.512,101.14,-12,14,1.87],
  ['friends',5,35.1,4.52,174,-12,9,1.73],
  ['table',6.65,44.55,8.4,4,-12,3,2.19],
  ['dusk',6.65,44.55,8.4,4,-12,3,1.63,true],
  ['sunset',33.97,-697.51,-99.75,299.97,-12.33,8,1.61,true]
];
try{
  await page.waitForFunction(()=>window.tour,null,{timeout:65000});
  // A forced photo right after a teleport can capture the streaming placeholder.
  // Wait for the detailed meshes on desktop. Compact mode must never request them.
  const keys=CHARACTERS.map(({id})=>heroKeyForCharacter(id));
  const compact=await page.evaluate(async keys=>{
    const g=tour.game;
    await g.ensureVisitors();
    const models=await g.ensureHeroAvatars();
    if(!models.compact)for(const id of keys)models.request(id);
    return models.compact
  },keys);
  if(!compact)await page.waitForFunction(keys=>keys.every(key=>tour.game.light.heroVisitors.has(key)),keys,{timeout:60000});
  for(const [name,...args] of cases){
    if(process.argv.length>2&&!process.argv.includes(name))continue;
    const {image,...info}=await page.evaluate(async({args,touch})=>{
      const {game:g,state,settings}=tour,{people}=g.life;
      const [t,x,z,yaw,pitch,style,zoom,late=false]=args;
      settings.quality=touch?'0':'1';state.mode='walk';
      if(g.light.afternoon!==late)await g.setAfternoon(late);
      g.time=t;g.relocate({x,z,yaw,pitch});
      g.render(0,{force:true,photo:true,zoom:touch?1:zoom});
      const live=[...people.active.values()].filter(a=>a.mesh.visible);
      const near=live.filter(a=>a.close);
      const target=near.find(a=>a.style===style);
      let calls=0,tris=0;
      const shared=live.every(a=>a.visitor&&a.mesh.material.uniforms.sun.value===g.light.sun&&
        a.mesh.geometry===(a.close||a.source.low?a.source.geometry:a.source.distant));
      const width=target?.source.map.image.width;
      const fullSize=['hero-f','hero-m'].includes(target?.source.id)?2048:1024;
      const expected=target?.source.low?256:target?.source.hero?fullSize:(g.compact?512:1024);
      const body=target?.mesh.geometry.index.count/3;
      for(const a of near)a.mesh.traverseVisible(obj=>{calls++;tris+=obj.geometry.index.count/3});
      return {gl:g.renderer.getContext().getError(),asset:target?.visitor?.asset.id,shared,width,expected,body,
        count:live.length,near:near.length,calls,tris,shadows:people.shadows.g.drawRange.count,
        image:g.canvas.toDataURL('image/jpeg',.985).split(',')[1]}
    },{args,touch});
    console.log(name,JSON.stringify(info));
    writeFileSync(out+'/people-'+name+'.jpg',Buffer.from(image,'base64'));
    assert.equal(info.gl,0);assert.deepEqual(errors,[]);
    assert.equal(info.shared,true);assert.equal(info.width,info.expected);
    assert(info.asset&&info.calls<=info.near*2);
    if(name==='cycling'||name==='friends'){
      const [low,full]=name==='cycling'?['f14','hero-f']:['m16','hero-m'];
      assert.equal(info.asset,compact?low:full);
      assert.equal(info.body,compact?2600:30000);
      if(name==='cycling')assert(info.tris>info.body,'rider must also draw the bike');
    }else if(info.width===256){
      // A lone compact visitor now draws just the compact body. There
      // need not be any larger packed model in the same photo.
      assert(info.body>1500&&info.body<=2700);
      assert(info.tris>=info.body);
    }else assert(info.tris>=6700);
    assert.equal(info.shadows,info.count*(args[7]?360:54))
  }
  if(compact)assert.equal(await page.evaluate(()=>tour.game.light.heroVisitors.requested.size),0);
}finally{await browser.close()}
