// Run on a local Vite server. Keep real travel, counters, game sessions and
// input handlers, replacing render views only. No GPU or live room needed.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
const directory=process.env.OUT;
if(directory)mkdirSync(directory,{recursive:true});
const url=new URL('/?start=union&mode=walk',process.env.URL||'http://127.0.0.1:5174/');
const runtime=`
import {readCampus} from '/src/geo.js';
import {Player} from '/src/player.js';
import {Terrace} from '/src/terrace.js';
import {Street} from '/src/street.js';
export class Runtime{
  constructor(canvas,state,settings,audio,toast){Object.assign(this,{canvas,state,settings,audio,toast})}
  async prepare(){
    const world=this.world=await readCampus(),scene={add(){}},light={solid:{},u:{}};
    new Terrace(scene,world,light);new Street(scene,world,light);
    this.player=new Player(world,this.state,this.audio,this.toast);
    this.audio.world=world;this.ready=true;
    this.optics={temporal:{reset(){}},rays:{reset(){}}};this.rays={generation:0};return this
  }
  async arrive(place){this.player.relocate(place)}
  render(dt){if(this.snack?.active&&!this.snack.rig.tick(dt,false))this.snack.clear()}
}`;
const view=name=>'export class '+name+'{resize(){} dispose(){} render(){this.reticle={x:.5,y:.3}}}';
const court=`export class BadmintonView{
  constructor(){this.replay=null}
  project(){return [0,0]}
  start(){return false}
  skip(){return false}
}
for(const name of ['resize','setMode','setEnds','reset','score','ripple','hit','render','dispose'])
  BadmintonView.prototype[name]=()=>{};`;
const mocks=new Map([['runtime',runtime],['bowling-view',view('BowlingView')],['field-goal-view',view('FieldGoalView')],
  ['badminton-view',court]]);
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',
  args:['--no-sandbox','--disable-gpu','--disable-webgl','--disable-software-rasterizer','--disable-dev-shm-usage']});
const errors=[],sizes=[[1366,768],[1024,768],[844,390],[740,360],[667,375],[568,320],[493,304],[428,313],
  [390,844],[375,667],[360,740],[320,568],[320,480],[412,915],[465,540],[466,550],[520,620],[750,610],[320,320],[358,320],[390,450],[360,380],[536,500],[466,330],[320,350],[390,390],[380,356]];
async function check(touch){
  const page=await browser.newPage({hasTouch:touch,isMobile:touch,viewport:{width:390,height:844}});
  page.setDefaultTimeout(90000);
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  page.on('console',e=>{if(e.type()==='error')console.error(e.text().slice(0,198))});
  await page.routeWebSocket(u=>u.protocol==='ws:',()=>{});
  for(const [name,body] of mocks)await page.route(u=>u.pathname==='/src/'+name+'.js',
    r=>r.fulfill({contentType:'application/javascript',body}));
  await page.addInitScript(()=>localStorage.setItem('mendota.v1',JSON.stringify({sound:false,reduce:true})));
  const hit=async q=>touch?page.locator(q).first().tap():page.locator(q).first().click();
  const press=k=>page.keyboard.press(k);
  const wait=q=>page.waitForSelector(q),hidden=q=>page.waitForSelector(q,{state:'hidden'});
  const route=()=>page.evaluate(()=>tour.atlas.routeTo(tour.state.target=tour.atlas.directory.resolve('bascom'),tour.state));
  const buy=(op,key)=>hit((key?'[data-product="sett-pub/'+key+'"] ':'#market ')+'[data-buy="'+op+'"]');
  const at=async(x,z,selector)=>{
    await page.evaluate(([x,z])=>{
      tour.player.relocate({x,z,yaw:222,pitch:0});
      if(Math.hypot(tour.state.x-x,tour.state.z-z)>.4)throw Error('Blocked approach at '+[x,z]);
      // Wait for the next real telemetry tick before checking the action.
      return new Promise(resolve=>{
        const observer=new MutationObserver(()=>{observer.disconnect();resolve()});
        observer.observe(document.querySelector('#visited'),{childList:true})
      })
    },[x,z]);
    await wait(selector)
  };
  await page.goto(url.href,{waitUntil:'domcontentloaded'});await wait('#where svg');await hit('#play');await wait('#bowling-near');
  await page.evaluate(async()=>{
    await document.fonts.ready;
    // Exercise the real chat HUD against a local fixture, without connecting.
    const {WorldChat}=await import('/src/world-chat.js');
    tour.friends.chat=new WorldChat({status:'live',seat:0,peers:new Map()})
  });
  console.log('ready',touch);
  await press('2');await hidden('#bowling-near');await press('1');await wait('#bowling-near');
  await page.evaluate(()=>tour.player.relocate({x:-583,z:532,yaw:229,pitch:0}));
  await hidden('#bowling-near');
  await at(-610,548,'#bowling-near');
  await route();await wait('#nav');
  await page.waitForFunction(()=>tour.state.target?.id==='bascom');
  await at(-617.38,553.82,'.market-visit');
  await wait('#door-actions.joint #bowling-near');
  const fit=async(...buttons)=>{
    for(const [width,height] of sizes){
      await page.setViewportSize({width,height});
      const issues=await page.evaluate(buttons=>{
        const feed=tour.friends.chat.hud;
        feed.incoming(1,'Student','#990000','Walk to The Sett');
        const overlap=(a,b)=>b.width&&b.height&&a.left+.5<b.right&&a.right>b.left+.5&&a.bottom>b.top+.5&&a.top+.5<b.bottom;
        const problems=[];
        for(const selector of buttons){
          const node=document.querySelector(selector),rect=node.getBoundingClientRect();
          if(rect.width<32||rect.height<32||rect.left<-.5||rect.top<-.5||rect.right>innerWidth+.5||rect.bottom>innerHeight+.5)
            problems.push(selector+' outside');
          if(document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2)?.closest('button')!==node)problems.push(selector+' blocked');
          for(const el of document.querySelectorAll('#hud button,#hud .modes,#nav,#map-thumb,#stick,#tools,#chat-preview,#serving')){
            if(el===node||el.contains(node)||node.contains(el))continue;
            if(overlap(rect,el.getBoundingClientRect()))problems.push(selector+' meets '+(el.id||el.className))
          }
        }
        return problems
      },buttons);
      if(issues.length){errors.push({width,height,touch,issues});console.log('layout',width,height,touch,issues)}
      if(directory&&(issues.length||[390,844,320].includes(width)))
        await page.screenshot({path:directory+'/'+buttons[0].slice(1)+'-'+touch+'-'+width+'-'+height+'.jpg'})
    }
    await page.setViewportSize({width:390,height:844})
  };
  await fit('#bowling-near','.market-visit');
  console.log('joint',touch);
  if(touch)await hit('#bowling-near');else await press('Enter');
  await wait('#bowling[open]');await hidden('#hud');
  await hit('[data-bowling=leave]');await wait('#bowling-near');
  await press('p');await wait('#photo');await press('p');await wait('#bowling-near');
  await press('/');await wait('#world-message');await press('Escape');await wait('#bowling-near');
  if(touch)await hit('.market-visit');else await press('o');
  await wait('#market .market-list');assert.equal(await page.evaluate(()=>tour.counters.place.id),'sett-pub');
  await buy('more','three');await buy('more','tap');await hit('[data-adult]');
  await buy('pay');await wait('.market-ticket');await buy('bag');
  for(const item of ['three','tap']){
    await buy('use',item);
    await wait('#serving');await hidden('#bowling-near');await press('Enter');await hidden('#bowling[open]');
    await hit('[data-do=pack]');await wait('#door-actions.joint #bowling-near');
    if(item==='three'){await press('i');await wait('#market')}
  }
  await page.evaluate(()=>tour.player.relocate({x:-1163,z:826,yaw:38,pitch:0}));
  await hidden('#fieldgoal-near');await hidden('#bowling-near');await hidden('.market-visit');
  await at(-1146,826,'#fieldgoal-near');await at(-1135,812,'#fieldgoal-near');await at(-1126,801,'#fieldgoal-near');
  await at(-1127,831,'#fieldgoal-near');
  await fit('#fieldgoal-near');
  if(touch)await hit('#fieldgoal-near');else await press('Enter');
  await wait('#field-goal[open]');await hidden('#hud');
  await hit('[data-fg=leave]');await wait('#fieldgoal-near');
  await at(83.2,682,'#badminton-near');await hidden('#fieldgoal-near');
  // At the doors of the Nick, Enter goes in and L plays.
  await wait('#door-actions.joint #badminton-near');await fit('#badminton-near','#door');
  if(touch)await hit('#badminton-near');else await press('l');
  await wait('#badminton[open]');await page.locator('#badminton [data-bd=leave]:visible').first().click();await wait('#door-actions.joint #door');
  await at(94,683.3,'#badminton-near');
  await fit('#badminton-near');
  if(touch)await hit('#badminton-near');else await press('Enter');
  await wait('#badminton[open]');await hidden('#hud');
  await hit('[data-bd=start]');await page.waitForFunction(()=>tour.game.badminton.live);
  await press('Escape');await wait('#badminton[data-menu=pause]');
  await hit('.bd-options [data-bd=leave]');await wait('#badminton-near');
  // A visible toast can hide the door even though pointer-events lets the tap through.
  await page.setViewportSize(touch?{width:320,height:480}:{width:1366,height:768});
  await page.evaluate(async()=>{
    const {HotdogVehicle}=await import('/src/hotdog-vehicle.js');
    const {player,game,state}=tour;
    player.relocate({x:-583,z:532,yaw:229,pitch:0});
    game.hotdog=new HotdogVehicle({add(){}},game.world,{solid:{},u:{}});
    Object.assign(game.hotdog.pose,{x:state.x,z:state.z,y:state.foot})
  });
  await wait('#hotdog-door');
  if(touch)await hit('#hotdog-door');else await press('z');
  await wait('#hotdog-near');
  assert.match(await page.innerText('#toast'),/door opened/);
  assert.equal(await page.locator('#toast.visible').count(),touch?0:1);
  if(touch)await hit('#hotdog-near');else await press('Enter');
  await page.waitForFunction(()=>tour.state.mode==='hotdog');
  await hidden('#hotdog-near');
  assert.equal(await page.locator('#toast.visible').count(),touch?0:1);
  if(touch){
    const label=page.locator('#hotdog-door span');
    assert.match(await label.innerText(),/8 mph/);
    assert(await label.evaluate(el=>el.clientWidth>0&&el.scrollWidth<=el.clientWidth+1))
  }else assert.match(await page.innerText('#toast'),/Enter exit/);
  console.log('Doors and boarding,',sizes.length,'viewports, touch',touch);await page.close()
}
try{await check(true);await check(false);assert.deepEqual(errors,[])}
finally{await browser.close()}
