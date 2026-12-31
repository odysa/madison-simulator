// URL=http://127.0.0.1:5174/ OUT=../scratch node tests/human-visitor-live.mjs
import {launch} from './screen.mjs';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const out=process.env.OUT||'../scratch',touch=process.env.TOUCH==='1';
const {page,browser,errors}=await launch(touch?393:984,touch?812:574,touch);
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
        a.mesh.geometry===(a.close?a.source.geometry:a.source.distant));
      const width=target?.source.map.image.width;
      for(const a of near)a.mesh.traverseVisible(obj=>{calls++;tris+=obj.geometry.index.count/3});
      return {gl:g.renderer.getContext().getError(),asset:target?.visitor?.asset.id,shared,width,
        count:live.length,near:near.length,calls,tris,shadows:people.shadows.g.drawRange.count,
        image:g.canvas.toDataURL('image/jpeg',.985).split(',')[1]}
    },{args,touch});
    console.log(name,JSON.stringify(info));
    writeFileSync(out+'/people-'+name+'.jpg',Buffer.from(image,'base64'));
    assert.equal(info.gl,0);assert.deepEqual(errors,[]);
    assert.equal(info.shared,true);assert.equal(info.width,touch?512:1024);
    assert(info.asset&&info.calls<=info.near*2&&info.tris>=6700);
    assert.equal(info.shadows,info.count*(args[7]?360:54))
  }
}finally{await browser.close()}
