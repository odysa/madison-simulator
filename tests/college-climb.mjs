// Playwright on a development server. Climb the library's stairs with real
// keys, come back down, and find the door shut while the connection is gone.
import assert from 'node:assert/strict';
import {launch} from './screen.mjs';
import {pose} from '../src/college-plan.js';
import {stairs,east,line as doorLine} from '../src/college-stairs-plan.js';
const {MOBILE,WIDTH,HEIGHT,TAG='climb-',STAIRS='A',RENDERER='webgl2'}=process.env,phone=MOBILE==='1';
const url=new URL(process.env.URL||'http://127.0.0.1:5174/');
for(const [k,v] of [['inside','college'],['quality','performance'],['rt','off'],['light','morning']])url.searchParams.set(k,v);
process.env.URL=url.href;
const s=stairs.find(s=>s.letter===STAIRS);
const {browser,page,errors,key,shot,start}=await launch(Number(WIDTH)||(phone?390:1190),Number(HEIGHT)||(phone?844:720),phone,RENDERER);
const wait=(fn,arg)=>page.waitForFunction(fn,arg,{timeout:60000});
const at=(a,v)=>{const {x,z}=pose(east(s,a),v);return {x,z}};
const state=()=>page.evaluate(()=>{
  const {game:g,state:s,indoors}=tour,r=g.interior;
  indoors.update();g.render(.01,{force:true});
  return {foot:s.foot-r.floor,up:s.foot===r.upper,down:s.foot===r.floor,area:document.querySelector('#area').textContent,
    calls:g.renderer.info.render.calls,tris:g.renderer.info.render.triangles,error:g.renderer.getContext?.().getError()??0}
});
// Hold W and turn toward one corner after another.
async function walk(points){
  await page.keyboard.down('w');
  let most={calls:0,tris:0};
  for(const p of points){
    await page.evaluate(p=>{
      clearInterval(window.turning);
      window.turning=setInterval(()=>{
        const s=tour.state,d=window.left=Math.hypot(p.x-s.x,p.z-s.z);
        if(d>.15)s.yaw=(Math.atan2(p.x-s.x,s.z-p.z)*180/Math.PI+360)%360
      },8);window.left=99
    },p);
    await wait(()=>window.left<.35);
    const now=await state();
    most={calls:Math.max(most.calls,now.calls),tris:Math.max(most.tris,now.tris)}
  }
  await page.keyboard.up('w');
  await page.evaluate(()=>clearInterval(window.turning));
  return most
}
const up=[[s.down,24.5],[8.39,24.6],[8.39,31.4],[.95,31.4],[.95,25.2],[s.up,24.6],[s.up,20.9]].map(p=>at(...p));
try{
  await start();
  await wait(()=>tour.view()==='game'&&!!tour.game.interior);
  // A download that breaks leaves the door shut. Nobody climbs to an empty floor.
  await page.route('**/hcw-2f-light*',r=>r.abort());
  await page.evaluate(({x,z,yaw,pitch})=>{const {player:p,game:g}=tour;p.enter(g.interior,{x,z,yaw,pitch,y:g.interior.floor});p.stop();g.force=true},pose(east(s,s.down),20.6,180,0));
  await wait(()=>document.querySelector('#area').textContent.includes('Could not load the second floor'));
  await page.keyboard.down('w');await page.waitForTimeout(1500);await page.keyboard.up('w');
  assert(await page.evaluate(({x,z})=>{const s=tour.state;return Math.hypot(s.x-x,s.z-z)>.2&&tour.game.interior.blocked(x,z,.224,tour.game.interior.floor)},at(s.down,doorLine)),'Through a shut door');
  await shot(TAG+'shut');
  await page.unroute('**/hcw-2f-light*');errors.length=0;
  await wait(({x,z})=>!tour.game.interior.blocked(x,z,.224,tour.game.interior.floor),at(s.down,doorLine));
  await page.waitForTimeout(900);await shot(TAG+'open');

  let most=await walk(up),now=await state();
  console.log('up',now,most);
  assert(now.up&&now.error===0&&now.area==='Second floor');
  await shot(TAG+'second');
  // An armchair by the lake, then back down the same way.
  const pick=await page.evaluate(()=>tour.game.interior.seats.findIndex(c=>c.front&&c.room==='2209'));
  assert(pick>=0);
  await page.evaluate(i=>{
    const {player:p,game:g}=tour,r=g.interior,c=r.seats[i],a=c.yaw*Math.PI/180;
    p.enter(r,{x:c.x+.84*Math.sin(a),z:c.z-.84*Math.cos(a),yaw:(c.yaw+180)%360,y:r.upper});p.stop();g.force=true
  },pick);
  await wait(()=>!document.querySelector('#chair').hidden);
  if(phone)await page.locator('#chair').tap();else await key('x');
  await wait(()=>!!tour.player.chair);await shot(TAG+'armchair');
  if(phone)await page.locator('#chair').tap();else await key('x');
  await wait(()=>!tour.player.chair);
  await page.evaluate(({x,z})=>{const {player:p,game:g}=tour;p.enter(g.interior,{x,z,yaw:181,y:g.interior.upper});p.stop();g.force=true},at(s.up,21));
  const back=await walk([...up].reverse().slice(1).concat([at(s.down,21)]));
  now=await state();
  console.log('down',now,back);
  assert(now.down&&now.error===0&&now.area==='College Library');
  await shot(TAG+'first');
  for(const m of [most,back])assert(m.calls<=48&&m.tris<=288000,JSON.stringify(m));
  assert.deepEqual(errors.map(String),[]);
  console.log('College Library stairs climbed and descended')
}finally{await browser.close()}
