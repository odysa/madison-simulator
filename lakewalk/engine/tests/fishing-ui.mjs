// Exercise the real main.js keyboard, dialog, travel and touch handlers.
// Substitute only the renderer, so this suite does not allocate WebGL.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdirSync} from 'node:fs';

const base=(process.env.FISH_URL||'http://127.0.0.1:5225').replace(/\/$/,'');
const out=process.env.FISH_SHOTS,sound=process.env.FISH_SOUND==='1';
if(out)mkdirSync(out,{recursive:true});
const stub=`
import {readCampus} from '/src/geo.js';
import {Player} from '/src/player.js';
import {Terrace} from '/src/terrace.js';
import {Street} from '/src/street.js';
export class Runtime {
  constructor(canvas,state,settings,audio,toast){
    Object.assign(this,{canvas,state,settings,audio,toast});
    this.optics={temporal:{reset(){}},rays:{reset(){}}};
    this.rays={generation:0};
    this.scene=new T.Scene();
    this.camera=new T.PerspectiveCamera(64,innerWidth/innerHeight,.065,11200);
    this.light={u:{time:{value:0}},solid:new T.ShaderMaterial(),plants:new T.ShaderMaterial()};
    this.time=12;this.frame=0;this.lake={fleet:[]};
    canvas.style.background='linear-gradient(#76a5d4,#d4e0df 37%,#617c71 38%,#688b9d 39%,#367691 74%,#38566c)'
  }
  async prepare(){
    const w=this.world=await readCampus();
    this.audio.world=w;
    new Terrace(this.scene,w,this.light);new Street(this.scene,w,this.light);
    this.player=new Player(w,this.state,this.audio,this.toast);
    this.ready=true;return this
  }
  async arrive(p,progress){
    this.fishing?.stow();
    this.player.relocate(p);this.render(0);progress(1)
  }
  render(dt,{photo=false}={}){
    this.frame++;this.force=false;
    this.time+=dt;this.light.u.time.value=this.time;
    this.canvas.width=innerWidth;this.canvas.height=innerHeight;
    this.camera.aspect=innerWidth/innerHeight;this.player.camera(this.camera,true);
    if(this.fishing?.prepare(photo))this.fishing.display.group.visible=false
  }
  setPiers(on){this.fishing.stow();this.world.setPiers(on)}
}`;

const browser=await chromium.launch({
  executablePath:process.env.CHROMIUM||'/usr/bin/chromium',
  args:['--no-sandbox','--disable-gpu','--disable-webgl','--disable-software-rasterizer','--disable-dev-shm-usage']
});
const errors=[];
async function preview(mobile){
  const page=await browser.newPage({hasTouch:mobile,isMobile:mobile,
    viewport:mobile?{width:390,height:844}:{width:1366,height:768}});
  const prefix=mobile?'mobile':'desktop';
  page.setDefaultTimeout(20000);
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  page.on('console',msg=>{if(msg.type()==='error')console.error(msg.text())});
  await page.routeWebSocket(url=>url.protocol==='ws:',socket=>{});
  await page.route(u=>u.pathname==='/src/runtime.js',async route=>{
    const code=await(await route.fetch()).text();
    const three=code.match(/import \* as T from [^;]+;/)?.[0];
    assert(three);return route.fulfill({contentType:'application/javascript',body:three+'\n'+stub})
  });
  await page.addInitScript(enabled=>localStorage.setItem('mendota.v1',JSON.stringify({sound:enabled,reduce:true})),sound&&mobile);
  await page.goto(base+'/?start=terrace&mode=walk');
  assert.equal(await page.evaluate(()=>document.createElement('canvas').getContext('webgl2')),null);
  await page.waitForSelector('#where svg');
  const hit=async selector=>mobile?page.locator(selector).tap():page.locator(selector).click();
  const shot=async name=>{
    if(out)await page.screenshot({path:out+'/'+prefix+'-'+name+'.png',animations:'disabled'})
  };
  const press=key=>page.keyboard.press(key);
  const phase=()=>page.evaluate(()=>tour.game.fishing.line.phase);
  const tabs=which=>hit('#fishing-box [data-section="'+which+'"]');
  await hit('#play');await page.waitForFunction(()=>window.tour?.view()==='game');
  await page.waitForSelector('#go-fishing');
  await page.evaluate(()=>document.fonts.ready);
  const fit=async selectors=>{
    const issues=await page.evaluate(selectors=>{
      const issues=[],seen=[];
      for(const selector of selectors){
        const el=document.querySelector(selector);
        const r=el.getBoundingClientRect();
        if(!r.width||!r.height)continue;
        if(r.left<-.01||r.right>innerWidth+.01||r.top<-.01||r.bottom>innerHeight+.01)issues.push(selector+' off screen');
        for(const [other,q] of seen){
          if(r.right>q.left+.5&&r.left<q.right-.5&&r.bottom>q.top+.5&&r.top<q.bottom-.5){
            issues.push(selector+' overlaps '+other)
          }
        }
        seen.push([selector,r])
      }
      return issues
    },selectors);
    if(issues.length)errors.push(JSON.stringify(page.viewportSize())+' '+issues.join(', '))
  };
  const sizes=mobile?[[320,600],[360,740],[430,932],[485,840],[665,398],[844,390],[390,844]]:
    [[751,680],[785,640],[835,626],[853,688],[913,728],[992,640],[1132,720],[1280,720],[1366,768]];
  const layout=async fishing=>{
    for(const [width,height] of sizes){
      await page.setViewportSize({width,height});
      await fit(fishing?['#fishing-tackle','#fishing-action','#fishing-stop','.depth-sounder','#map-thumb','#tools','#nav']:
        ['#go-fishing','#hud .modes','#speed','#stick','#hud .shortcuts [data-do=photo]','#hud .shortcuts [data-do=map]'])
    }
  };
  const dialog=async name=>{
    const handsets=mobile?[[320,560],[370,712],[602,338],[844,390],[390,844]]:[[904,552],[1366,768]];
    for(const [width,height] of handsets){
      await page.setViewportSize({width,height});
      const bad=await page.evaluate(()=>{
        const el=document.querySelector('#fishing-box');
        const r=el.getBoundingClientRect();
        return r.left<-1||r.top<-1||r.right>innerWidth+1||r.bottom>innerHeight+1||el.scrollWidth>el.clientWidth+1
      });
      if(bad)errors.push(name+' overflows at '+width+'x'+height)
    }
  };
  await layout(false);
  await shot('entry');
  if(mobile)await hit('#go-fishing');else await press('j');
  await page.waitForSelector('#fishing-box[open]');
  assert(await page.evaluate(()=>tour.game.fishing.busy&&!tour.game.fishing.active));
  await dialog('spots');await shot('spots');
  await tabs('lures');await dialog('lures');await shot('lures');
  await tabs('guide');await dialog('guide');await shot('guide');
  await tabs('log');await dialog('log');await shot('log');
  await hit('.catch-list li:first-child summary');
  assert(await page.isVisible('.field-note'));
  await tabs('spots');
  await hit('#fishing-box [data-spot]:has-text("Goodspeed")');
  await page.waitForSelector('#fishing-action');
  await layout(true);
  assert.equal(await phase(),'ready');
  await shot('cast');
  // Look around with a rod while a long landmark name still occupies
  // the route ribbon. Keep every control in reach including Follow.
  await page.evaluate(async()=>{
    const {PLACES}=await import('/src/places.js');
    tour.state.target=PLACES.find(p=>p.id==='lakeshore');
    tour.atlas.routeTo(tour.state.target,tour.state)
  });
  await page.waitForSelector('#nav');
  await layout(true);await shot('routed');
  await hit('#nav [data-do="clear"]');
  assert.equal(await phase(),'ready');
  await page.waitForSelector('#nav',{state:'hidden'});
  if(mobile)await hit('#fishing-action');else{
    await page.keyboard.down('Space');await page.waitForTimeout(320);
    assert.equal(await phase(),'charging');await shot('power');await page.keyboard.up('Space')
  }
  assert(['flight','retrieve'].includes(await phase()));
  await page.waitForFunction(()=>tour.game.fishing.line.phase==='retrieve');
  await shot('reel');
  if(mobile){
    // Use sustained touch contact and move away from the centre before
    // lifting the finger. The captured button must continue to reel.
    const target=await page.locator('#fishing-action').boundingBox();
    const x=target.x+target.width*.5,y=target.y+target.height*.5;
    const session=await page.context().newCDPSession(page);
    const finger=(type,touchPoints)=>session.send('Input.dispatchTouchEvent',{type,touchPoints});
    const cast=await page.evaluate(()=>tour.game.fishing.line.distance);
    await finger('touchStart',[{x,y,id:3}]);
    await page.waitForFunction(distance=>{
      const f=tour.game.fishing.line;
      return f.held&&f.distance<distance-.35&&f.spool>.25
    },cast);
    await finger('touchMove',[{x:x-104,y:y-74,id:3}]);
    assert(await page.evaluate(()=>tour.game.fishing.line.held));
    await finger('touchEnd',[]);await session.detach();
    await page.waitForFunction(()=>!tour.game.fishing.line.held);
    assert((await page.evaluate(()=>tour.game.fishing.line.distance))<cast-.35);
    if(sound)assert(await page.evaluate(()=>{
      const f=tour.game.fishing;
      return tour.audio.ctx?.state==='running'&&f.sound.cache.reel?.duration>.1
    }),'no mechanical reel feedback during touch retrieve');
    await hit('#fishing-tackle');await page.waitForSelector('[data-fishing=recall]');
    await hit('[data-fishing=recall]');
    assert.equal(await phase(),'ready');
    await hit('#fishing-action');
    await page.waitForFunction(()=>tour.game.fishing.line.phase==='retrieve')
  }
  await press('p');
  assert.equal(await page.evaluate(()=>tour.view()),'photo');
  assert(!await page.locator('#net-button').isVisible());
  await press('l');
  assert.equal(await page.locator('#focus-button').getAttribute('aria-pressed'),'true');
  await press('Escape');
  assert.equal(await phase(),'retrieve');
  await press('m');await page.waitForFunction(()=>tour.view()==='map');await press('Escape');
  assert.equal(await phase(),'retrieve');
  if(mobile)await hit('#fishing-tackle');else await press('l');
  await page.waitForSelector('#fishing-box[open]');
  await hit('[data-bait="jig"]');
  assert.equal(await phase(),'ready');
  assert.equal(await page.evaluate(()=>tour.game.fishing.line.lure.id),'jig');
  await press('Escape');
  assert.equal(await page.evaluate(()=>tour.view()),'pause');
  await press('Escape');
  assert.equal(await phase(),'ready');
  await hit('#fishing-stop');assert.equal(await phase(),'stowed');
  await hit('#hud [data-do=kayak]');await layout(false);await shot('kayak');
  const at=await page.evaluate(()=>{
    const {game,state}=tour;const f=game.fishing;
    f.toggle();f.line.random=()=>.41;return [state.x,state.z,state.speed,f.active]
  });
  assert(at[2]===0&&at[3]);
  await page.keyboard.down('ArrowRight');await page.waitForTimeout(170);await page.keyboard.up('ArrowRight');
  assert.deepEqual(await page.evaluate(()=>[tour.state.x,tour.state.z]),at.slice(0,2));
  // Stop the test clock to inspect sub-second cues, advancing only the
  // simulation under test. The actual strike and release use DOM input.
  await page.evaluate(()=>{
    const {game}=tour,f=game.fishing,line=f.line;
    const tick=f.tick.bind(f);
    f.tick=dt=>{if(!window.freeze)tick(dt)};
    window.freeze=true;
    line.select('blade');line.press();line.release();
    while(line.phase==='flight')line.tick(.13);
    line.press();
    for(let i=0;i<300&&line.phase==='retrieve';i++)line.tick(.083);
    line.release();
    f.ui.update(line,true);game.render(0)
  });
  assert.equal(await phase(),'strike');
  await shot('strike');
  await hit('#fishing-action');assert.equal(await phase(),'fight');
  await shot('fight');
  const best=await page.evaluate(()=>{
    const {game}=tour,f=game.fishing,line=f.line;
    for(let i=0;i<1500&&line.phase!=='landed';i++){
      if(line.tension<.57)line.press();
      else if(line.tension>.793)line.release();
      line.tick(.065)
    }
    f.ui.update(line,true);game.render(0);
    return line.fish?.mm
  });
  assert(best);
  assert.equal(await phase(),'landed');
  await shot('landed');
  for(const [width,height] of [...sizes,[320,470],[421,315],[710,485]]){
    await page.setViewportSize({width,height});
    await fit(['#catch-photo','#fishing-tackle','#fishing-action','#fishing-stop','#map-thumb','#tools'])
  }
  const pos=()=>page.evaluate(()=>[tour.state.x,tour.state.z,tour.game.fishing.line.clock]);
  const landedAt=await pos();
  if(mobile)await hit('#catch-photo');else await press('p');
  assert.equal(await page.evaluate(()=>tour.view()),'photo');
  await page.waitForSelector('#net-button[aria-pressed=true]');
  await page.keyboard.down('w');await page.waitForTimeout(114);await page.keyboard.up('w');
  assert.deepEqual(await pos(),landedAt);
  for(const [width,height] of [...sizes,[320,470],[421,315],[710,485]]){
    await page.setViewportSize({width,height});
    await fit(['#net-button','#focus-button','#camera-bar','#photo .round']);
    await fit(['#camera-bar [data-do=save]','#zoom','#camera-bar output'])
  }
  await page.setViewportSize(mobile?{width:390,height:844}:{width:1280,height:720});
  await shot('in-net');
  await hit('#net-button');assert.equal(await page.locator('#net-button').getAttribute('aria-pressed'),'false');
  await press('n');assert.equal(await page.locator('#net-button').getAttribute('aria-pressed'),'true');
  await hit('#photo .round');
  assert.equal(await phase(),'landed');
  assert.deepEqual(await pos(),landedAt);
  await hit('#fishing-tackle');
  assert.equal(await page.locator('#fishing-box').getAttribute('data-page'),'log');
  await hit('.catch-list li:first-child summary');
  assert.match(await page.locator('.catch-list li:first-child .field-note').textContent(),/deep/);
  await dialog('record');await shot('record');
  assert.equal(await page.locator('.catch-list em').count(),1);
  await hit('#fishing-box [data-fishing=close]');
  await hit('#fishing-action');assert.equal(await phase(),'release');
  await page.evaluate(()=>window.freeze=false);
  await page.waitForFunction(()=>tour.game.fishing.line.phase==='ready');
  assert(await page.evaluate(()=>Object.keys(JSON.parse(localStorage.getItem('mendota.fishing.v1')).entries).length===1));
  await press('1');assert.equal(await phase(),'stowed');
  assert.equal(await page.evaluate(()=>tour.game.fishing.pose()),undefined);
  assert.equal(await page.evaluate(()=>tour.state.mode),'walk');
  // Exercise the short J route from the Terrace in both seasons.
  const terrace=async()=>{
    await page.evaluate(async summer=>{
      const {PLACES}=await import('/src/places.js');
      tour.game.setPiers(summer);
      await tour.travel(PLACES.find(p=>p.id==='terrace'))
    },mobile);
    assert.equal(await phase(),'stowed');
    await press('j');await page.waitForSelector('#fishing-box[open]');
  };
  for(const [name,mode] of [['Lakeside Steps','walk'],['kayak','kayak']]){
    await terrace();
    await hit('#fishing-box [data-spot]:has-text("'+name+'")');
    await page.waitForSelector('#fishing-action');
    const result=await page.evaluate(()=>{
      const {state,game}=tour,f=game.fishing;
      const {x,z}=f.line.point();
      return {mode:state.mode,speed:state.speed,ready:f.active,clear:!game.world.collideWater(x,z,.5)}
    });
    assert.deepEqual(result,{mode,speed:0,ready:true,clear:true});
    assert.equal(await phase(),'ready');
    await shot(mode+'-jump');
    await press('j');
    assert.equal(await phase(),'stowed')
  }
  await press('1');
  assert(await page.evaluate(()=>!tour.game.world.collide(tour.state.x,tour.state.z,.34)));
  await page.close();
  console.log(prefix,'verified controls, tackle, dialogs, travel, jump to kayak and catch log')
}
try{
  await preview(false);await preview(true);
  assert.deepEqual(errors,[])
}finally{await browser.close()}
