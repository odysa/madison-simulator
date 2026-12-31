// Set URL to either build's development server. Run once per checkout
// with different OUT paths. Track rows allow frame-for-frame validation.
import assert from 'node:assert/strict';
import {launch} from './screen.mjs';
import {appendFileSync,mkdirSync,writeFileSync} from 'node:fs';

const {OUT,URL:server='http://127.0.0.1:5173/'}=process.env;
assert(OUT,'Specify a new output folder in OUT');
mkdirSync(OUT);
const url=new URL(server);
for(const [key,value] of Object.entries({quality:'high',mode:'recumbent',rt:'off',light:'morning'}))
  url.searchParams.set(key,value);
process.env.URL=url.href;
const {browser,page,errors}=await launch(480,540,true);
try{
  await page.waitForFunction(()=>window.tour,null,{timeout:240000});
  await page.evaluate(async()=>{
    const {game:g,settings,atlas,state}=tour;
    Object.assign(settings,{reduce:true,clock:'fixed',weather:'clear'});
    g.time=48;state.mode='recumbent';
    await g.arrive({...atlas.pins[0].place,x:85.5,z:76.8,yaw:31,pitch:-12},()=>{});
    if(g.q!==2||g.canvas.width!==480||g.canvas.height!==540)throw Error('Unexpected quality or size')
  });
  for(let i=0;i<90;i++){
    const [data,stats]=await page.evaluate(i=>{
      const {game:g,state:s}=tour,u=i/89;
      const x=85.5+7*u,z=76.8-26.3*u;
      Object.assign(s,{x,z,yaw:6+25*Math.cos(2*Math.PI*u),pitch:-12+16*Math.sin(Math.PI*u),speed:1.81,foot:g.player.world.floor(x,z)});
      g.player.speed=1.81;g.player.eye=s.foot+1.02;g.player.distance=.765+27.217*u;
      g.time=48+(i-1)/6;g.render(1/6);
      return [g.canvas.toDataURL('image/jpeg',.96).split(',')[1],
        [i,...g.camera.position.toArray(),...g.camera.quaternion.toArray(),g.renderer.getContext().getError(),g.renderer.info.render.triangles]]
    },i);
    assert.deepEqual(errors,[]);assert.equal(stats.at(-2),0);
    writeFileSync(OUT+'/'+String(i).padStart(3,'0')+'.jpg',Buffer.from(data,'base64'));
    appendFileSync(OUT+'/track.jsonl',JSON.stringify(stats)+'\n')
  }
}finally{await browser.close()}
