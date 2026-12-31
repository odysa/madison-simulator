// URL=http://127.0.0.1:5195/ OUT=../shallows node tests/human-shots.mjs [case...]
// Set TOUCH=1 for compact assets and a portrait viewport.
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {launch} from './screen.mjs';

const out=resolve(process.env.OUT||'../shallows');
process.env.OUT=out;
const touch=process.env.TOUCH==='1';
const width=touch?393:948,height=touch?812:554;
const cases=[
  ['temin',33.78,-697.51,-99.75,299.97,-12.33,8],
  ['temin-back',9.2,-706.5,-104.06,297.5,-10.75,19],
  ['bascom',7.68,-217.84,173.2,267,-5.48,5],
  ['bascom-cross',53.52,-221.63,167.89,186.74,-8.77,15,1],
  ['avenue',92.64,-7.89,399.13,100.77,-11.76,8],
  ['avenue-back',6.32,.2,399.69,106.15,-11.05,22],
  ['terrace',15.25,42.62,17.4,259.58,-12.65,18],
  ['friends',5,35.1,4.52,174,-12,9,1],
  ['table',6.65,44.55,8.4,4,-12,3,1],
  ['sunset',33.97,-697.51,-99.75,299.97,-12.33,8,0,true]
];
const {browser,page,errors}=await launch(width,height,touch);
try{
  await page.waitForFunction(()=>window.tour,null,{timeout:65000});
  for(const [name,...args] of cases){
    if(process.argv.length>2&&!process.argv.includes(name))continue;
    const {image,...info}=await page.evaluate(async ({args,touch})=>{
      const {game:g,state,settings}=tour,{people}=g.life;
      const [time,x,z,yaw,pitch,style,q=0,late=false]=args;
      settings.quality=String(touch?0:q);
      state.mode='walk';
      if(g.light.afternoon!==late)await g.setAfternoon(late);
      g.relocate({x,z,yaw,pitch});
      g.time=time;
      g.render(0,{force:true});
      const visible=[...people.active.values()].filter(a=>a.mesh.visible);
      const target=visible.find(a=>a.style===style&&a.mesh.position.distanceTo(g.camera.position)<6);
      return {
        compact:g.compact,style:target?.style,detail:target?.detail,
        grip:target?.walk?.grip,gesture:target?.manner.gesture,actors:visible.length,
        shadowCount:people.shadows.g.drawRange.count,gl:g.renderer.getContext().getError(),
        triangles:target?.mesh.geometry.index.count/3,
        image:g.canvas.toDataURL('image/jpeg',.98).split(',')[1]
      }
    },{args,touch});
    console.log(name,info);
    writeFileSync(resolve(out,'people-'+(touch?'touch-':'')+name+'.jpg'),Buffer.from(image,'base64'));
    assert.equal(info.gl,0);
    assert.equal(info.style,args[5]);
    assert.ok(info.detail>0&&info.triangles>3500&&info.triangles<20000);
    assert.equal(info.shadowCount,info.actors*(args[7]?360:54));
    if(touch)assert.ok(info.compact);
    assert.deepEqual(errors,[])
  }
}finally{
  await browser.close()
}
