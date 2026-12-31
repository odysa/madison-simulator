// Traverse the actual player's capsule in the loaded game, with all
// furniture, railing and building collisions. Record the view mid-step.
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {launch} from './screen.mjs';
const {page,browser,errors}=await launch(+process.env.WIDTH||760,+process.env.HEIGHT||430);
const check=process.env.BASELINE!=='1';
const tasks=[
  ['approach',40.38,51,0,-19,12],
  ['flights',40.37,41.6,0,-21,26],
  ['steps',40.37,16,0,-26,18],
  ['west',5.2,4,90,-22,6],
  ['park',-19,-8.13,180,-14,12],
  ['trail',-29,-9.64,103,-13,16],
  ['stage',17.3,6.56,90,-23,4.4],
  ['east',66.45,16.1,270,-22,5],
  ['walk',63,7.67,90,-18,28],
  ['alumni',82,36.8,0,-19,22],
  ['pier',145.08,7.8,1,-19,18]
];
try{
  await page.waitForFunction(()=>window.tour,null,{timeout:90000});
  const bad=[];
  for(const trip of tasks){
    if(process.argv.length>2&&!process.argv.slice(2).includes(trip[0]))continue;
    const {shot,stats}=await page.evaluate(([id,x,z,yaw,pitch,distance])=>{
      const {game:g,state:s,player:p,settings}=tour;
      settings.quality='1';settings.reduce=false;s.mode='walk';
      g.relocate({x,z,yaw,pitch});
      const start=[s.x,s.z];
      let last=s.foot,eye=p.eye,max=0,bounce=0,stair=0,total=0,moved=0;
      let shot=null,worst=[];
      p.keys.add('KeyW');
      for(let i=0;i<Math.round(distance*90/2.23);i++){
        moved+=p.tick(1/90);
        if(Math.abs(s.foot-last)>max){max=Math.abs(s.foot-last);worst=[s.x,s.z,last,s.foot]}
        bounce=Math.max(bounce,Math.abs(p.eye-eye));
        if(Math.abs(last-s.foot)>.085)stair++;
        total+=Math.abs(last-s.foot);last=s.foot;eye=p.eye;
        if(i===Math.round(distance*90/2.23*.26)){
          g.render(0,{force:true});
          shot=g.canvas.toDataURL('image/jpeg',.976)
        }
      }
      p.stop();
      return {shot,stats:{id,start,end:[s.x,s.z],moved,max,bounce,stair,total,worst,gl:g.renderer.getContext().getError()}}
    },trip);
    console.log(JSON.stringify(stats,(_,n)=>typeof n==='number'?+n.toFixed(4):n));
    assert.equal(stats.gl,0);
    if(stats.max>.24||stats.bounce>.055||stats.moved<.5)bad.push(stats.id);
    writeFileSync((process.env.OUT||'../scratch')+'/'+(process.env.TAG||'terrace-')+trip[0]+'.jpg',Buffer.from(shot.split(',')[1],'base64'))
  }
  console.log('Review',bad);
  if(check)assert.deepEqual(bad,[]);
  assert.deepEqual(errors,[])
}finally{await browser.close()}
