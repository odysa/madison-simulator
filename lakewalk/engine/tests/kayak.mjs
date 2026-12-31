// Verify the lake-only kayak mode: water-only collision, racing K1 top speed
// (~15 mph) with speed-proportional wobble, first-person hull & paddle renders,
// and live launch onto Lake Mendota.
import {chromium} from 'playwright';
import {existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';

const directory=resolve('../scratch');
mkdirSync(directory,{recursive:true});

function findBrowser(){
  if(process.env.CHROME_PATH&&existsSync(process.env.CHROME_PATH))return process.env.CHROME_PATH;
  for(const p of [
    '/usr/bin/chromium',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
  ])if(existsSync(p))return p;
  return undefined
}

const executablePath=findBrowser();
const browser=await chromium.launch({
  executablePath,
  args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist']
});
const page=await browser.newPage({viewport:{width:1280,height:720}});
const errors=[];
page.on('pageerror',e=>errors.push(e.message));
page.on('console',m=>{
  if(m.type()==='error'&&/WebGL|shader/i.test(m.text()))errors.push(m.text());
});

const baseUrl=process.env.GAME_URL||'http://localhost:5174';
try{
  // 1. Isolated cockpit render across idle, left stroke, right stroke, and high-speed wobble.
  await page.route('**/@vite/client',r=>r.fulfill({contentType:'text/javascript',body:''}));
  await page.route(/\/survey\.html(\?.*)?$/,r=>r.fulfill({contentType:'text/html',body:'<!DOCTYPE html><canvas></canvas>'}));
  await page.goto(baseUrl+'/survey.html');
  const cockpit=await page.evaluate(async()=>{
    const runtime=await (await fetch('/src/people.js')).text();
    const path=runtime.match(/from\s+["']([^"']*three\.js[^"']*)["']/)?.[1];
    const [{Kayak},{Light,loadPalette},{Player},T]=await Promise.all([
      import('/src/kayak.js'),
      import('/src/light.js'),
      import('/src/player.js'),
      import(/* @vite-ignore */path||'/node_modules/.vite/deps/three.js')
    ]);
    // Verify racing K1 speed & lake-only constraint with a mock world where z < 0 is lake and z >= 0 is shore.
    const mockWorld={
      collide:(x,z)=>z<0?'lake':null,
      collideWater:(x,z,r=.62)=>z>-r?'shore':null,
      findWater:(x,z)=>({x,z:Math.min(z,-5),yaw:0}),
      findLand:(x,z)=>({x,z:Math.max(z,2)}),
      floor:(x,z)=>z<0?-1:1
    };
    const state={x:0,z:-20,yaw:0,pitch:-4,foot:0,speed:0,mode:'kayak'};
    const player=new Player(mockWorld,state,{step(){},ring(){}},()=>{});
    player.relocate({x:0,z:-20,yaw:0,pitch:-4});
    if(Math.abs(player.eye-.86)>.01)throw Error('Expected kayak eye height ~0.86m, got '+player.eye);
    // Sprint forward (north -> -z, open lake): should hit ~15 mph (6.7 m/s).
    player.keys.add('KeyW');player.keys.add('ShiftLeft');
    for(let i=0;i<300;i++)player.tick(1/60);
    const sprintMph=state.speed*2.23694;
    if(sprintMph<14.5||sprintMph>15.3)throw Error('Expected ~15 mph K1 sprint speed, got '+sprintMph.toFixed(2));
    // Turn around south (toward shore at z = 0) and verify kayak is blocked by shore!
    state.z=-2;state.yaw=180;player.forward=0;
    for(let i=0;i<180;i++)player.tick(1/60);
    if(state.z>0)throw Error('Kayak crossed onto land! z='+state.z);

    // Render isolated cockpit views across stroke phases & speeds.
    const width=768,height=432;
    const views=[
      [0,0,-4,289,0,0],
      [4.2,0,-4,289,1.1,.8],
      [6.7,0,-4,289,4.3,1.0],
      [6.7,.5,-10,200,2.2,1.0]
    ];
    const renderer=new T.WebGLRenderer({canvas:document.querySelector('canvas'),antialias:false,preserveDrawingBuffer:true});
    renderer.info.autoReset=false;
    const palette=await loadPalette(),light=new Light(renderer,palette,0);
    light.updateShadow(new T.Scene(),new T.Vector3(),true);
    light.u.shadeOn.value=0;
    renderer.setSize(width,height*views.length);renderer.setClearColor(0x527fa3);
    renderer.autoClear=false;renderer.clear();
    const camera=new T.PerspectiveCamera(66,width/height,.04,11000);
    const kayak=new Kayak(light);
    kayak.root.traverse(o=>{
      if(!o.isMesh)return;
      for(const a of Object.values(o.geometry.attributes)){
        if(!a.array.every(Number.isFinite))throw Error('Non-finite attribute in kayak mesh');
      }
    });
    // Photo mode must hide kayak cockpit.
    const beforePhoto=renderer.info.render.calls;
    kayak.raising=1;
    kayak.render(renderer,camera,{speed:5,forward:5,turn:0,state:{mode:'kayak',yaw:0,pitch:-4}},1/60,true,false);
    if(renderer.info.render.calls!==beforePhoto)throw Error('Photo mode should hide kayak cockpit');

    // Verify wobble increases at high speed.
    let idleRoll=0,fastRoll=0;
    for(let s=0;s<40;s++){
      light.u.time.value=s*.15;
      kayak.raising=1;kayak.phase=s*.4;kayak.effort=0;
      kayak.render(renderer,camera,{speed:0,forward:0,turn:0,state:{mode:'kayak',yaw:0,pitch:-4}},0,false,false);
      idleRoll=Math.max(idleRoll,Math.abs(kayak.root.rotation.z));
      kayak.effort=1;
      kayak.render(renderer,camera,{speed:6.7,forward:6.7,turn:0,state:{mode:'kayak',yaw:0,pitch:-4}},0,false,false);
      fastRoll=Math.max(fastRoll,Math.abs(kayak.root.rotation.z));
    }
    if(fastRoll<=idleRoll*2.5)throw Error(`Expected stronger wobble at high speed: idle=${idleRoll.toFixed(4)}, fast=${fastRoll.toFixed(4)}`);

    light.u.time.value=1.2;
    renderer.setViewport(0,0,width,height*views.length);
    renderer.clear();
    for(const [i,[speed,turn,pitch,yaw,phase,effort]] of views.entries()){
      const p={speed,forward:speed,turn,state:{mode:'kayak',yaw,pitch}};
      kayak.lastYaw=null;kayak.raising=1;kayak.phase=phase;kayak.effort=effort;
      renderer.setViewport(0,(views.length-1-i)*height,width,height);
      kayak.render(renderer,camera,p,0,false,false)
    }
    return {
      sprintMph:Number(sprintMph.toFixed(2)),
      idleRoll:Number(idleRoll.toFixed(4)),
      fastRoll:Number(fastRoll.toFixed(4)),
      img:renderer.domElement.toDataURL('image/jpeg',.94).split(',')[1]
    }
  });
  if(errors.length)throw Error(errors.join('\n'));
  writeFileSync(resolve(directory,'kayak-cockpit.jpg'),Buffer.from(cockpit.img,'base64'));
  console.log('Kayak cockpit + physics OK:',{sprintMph:cockpit.sprintMph,idleRoll:cockpit.idleRoll,fastRoll:cockpit.fastRoll});

  // 2. Live in-game launch onto Lake Mendota + paddle forward + shore landing test.
  await page.unrouteAll();
  await page.goto(baseUrl+'/?mode=kayak&quality=performance');
  await page.waitForSelector('#play');
  const pressed=await page.getAttribute('#title [data-do="kayak"]','aria-pressed');
  if(pressed!=='true')throw Error('Expected kayak button active on title');
  await page.click('#play');
  await page.waitForSelector('#hud:not([hidden])',{timeout:45000});
  await page.waitForSelector('#loading',{state:'hidden',timeout:45000});
  await page.waitForTimeout(600);
  // Hold Shift+W briefly to capture mid-stroke on Lake Mendota!
  await page.keyboard.down('Shift');
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(900);
  await page.screenshot({path:resolve(directory,'kayak-live.jpg'),type:'jpeg',quality:92});
  await page.keyboard.up('KeyW');
  await page.keyboard.up('Shift');

  const liveCheck=await page.evaluate(()=>{
    const {state,game}=window.tour;
    return {
      mode:state.mode,
      onWater:game.world.onWater(state.x,state.z),
      speedMph:Number((state.speed*2.23694).toFixed(1)),
      x:Number(state.x.toFixed(1)),
      z:Number(state.z.toFixed(1))
    }
  });
  if(!liveCheck.onWater)throw Error('Expected kayak to be on Lake Mendota water: '+JSON.stringify(liveCheck));
  if(errors.length)throw Error(errors.join('\n'));
  console.log('Live in-game kayak OK:',liveCheck);
}finally{await browser.close()}
