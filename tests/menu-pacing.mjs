// Run with a Vite dev server. Use the actual menu, rAF loop and player,
// counting submissions instead of depending on a particular GPU's speed.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {fairWeather,testURL} from './screen.mjs';
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
try{
  const page=await browser.newPage();
  page.setDefaultTimeout(90000);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await fairWeather(page);
  await page.routeWebSocket(()=>true,()=>{});
  await page.route(u=>u.pathname==='/src/runtime.js',route=>route.fulfill({contentType:'application/javascript',body:`
    import {readCampus} from '/src/geo.js';
    import {Player} from '/src/player.js';
    import {Terrace} from '/src/terrace.js';
    import {Street} from '/src/street.js';
    export class Runtime {
      constructor(canvas,state,settings,audio,toast){
        Object.assign(this,{canvas,state,settings,audio,toast,draws:0,ticks:0,paced:0});
        this.optics={temporal:{reset(){}},rays:{reset(){}}};
        this.rays={enabled:false};
      }
      async prepare(){
        const w=this.world=await readCampus();
        const scene={add(){}},light={solid:{},u:{}};
        new Terrace(scene,w,light);new Street(scene,w,light);
        this.player=new Player(w,this.state,this.audio,this.toast);
        const tick=this.player.tick.bind(this.player);
        this.player.tick=(...args)=>{this.ticks++;return tick(...args)};
        this.audio.world=w;this.ready=true;return this
      }
      async arrive(place){this.player.relocate(place)}
      render(dt,{paced}={}){this.draws++;if(paced)this.paced++;this.force=false}
    }`}));
  await page.goto(testURL()+'?mode=walk&start=terrace',{waitUntil:'domcontentloaded',timeout:120000});
  await page.click('#play');
  await page.waitForSelector('#hud:visible',{timeout:60000});
  const sample=frames=>page.evaluate(async count=>{
    const {game}=tour;
    const next=()=>new Promise(resolve=>requestAnimationFrame(resolve));
    const start=await next();
    const {draws,ticks,paced}=game;
    let end=start;
    for(let i=0;i<count;i++)end=await next();
    return {draws:game.draws-draws,ticks:game.ticks-ticks,paced:game.paced-paced,ms:Math.round(end-start)}
  },frames);
  const playing=await sample(36);
  await page.click('[data-do=pause]');
  await page.waitForSelector('#panel[open]');
  const menu=await sample(72);
  await page.evaluate(()=>tour.game.force=true);
  await sample(2);
  assert.equal(await page.evaluate(()=>tour.game.force),false);
  await page.click('#panel .panel-x');
  const resumed=await sample(36);
  await page.keyboard.press('Escape');
  await page.waitForFunction(()=>tour.view()==='pause');
  const paused=await sample(12);
  console.log({playing,menu,resumed,paused,errors});
  assert.deepEqual(errors,[]);
  assert.ok(menu.draws>0&&menu.draws<=Math.ceil(menu.ms/100)+2);
  assert.ok(menu.paced>0&&menu.ticks>=60);
  assert.equal(resumed.paced,0);
  assert.ok(playing.draws>0&&resumed.draws>0);
  assert.equal(paused.draws+paused.ticks,0);
}finally{await browser.close()}
