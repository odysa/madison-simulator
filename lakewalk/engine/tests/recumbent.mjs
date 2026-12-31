// Verify the recumbent bicycle cockpit geometry, pedaling IK, first-person
// visibility of muscular legs & feet, and 60 mph top speed physics.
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

const baseUrl=process.env.GAME_URL||'http://127.0.0.1:5174';
try{
  // 1. Isolated cockpit render across 4 pedaling phases + looking down.
  await page.route('**/@vite/client',r=>r.fulfill({contentType:'text/javascript',body:''}));
  await page.route(/\/survey\.html(\?.*)?$/,r=>r.fulfill({contentType:'text/html',body:'<!DOCTYPE html><canvas></canvas>'}));
  await page.goto(baseUrl+'/survey.html');
  const cockpitImg=await page.evaluate(async()=>{
    const runtime=await (await fetch('/src/people.js')).text();
    const path=runtime.match(/from\s+["']([^"']*three\.js[^"']*)["']/)?.[1];
    const [{Recumbent},{Light,loadPalette},{Player},T]=await Promise.all([
      import('/src/recumbent.js'),
      import('/src/light.js'),
      import('/src/player.js'),
      import(/* @vite-ignore */path||'/node_modules/.vite/deps/three.js')
    ]);
    // Verify 60 mph physics in Player with a flat open mock world.
    const mockWorld={collide:()=>false,floor:()=>0};
    const state={x:0,z:0,yaw:0,pitch:-3,foot:0,speed:0,mode:'recumbent'};
    const player=new Player(mockWorld,state,{step(){},ring(){}},()=>{});
    player.relocate({x:0,z:0,yaw:0,pitch:-3});
    if(Math.abs(player.eye-1.02)>.01)throw Error('Expected recumbent eye height ~1.02m, got '+player.eye);
    player.keys.add('KeyW');
    player.keys.add('ShiftLeft');
    for(let i=0;i<240;i++)player.tick(1/60);
    const topMph=state.speed*2.23694;
    if(topMph<59||topMph>60.5)throw Error('Expected ~60 mph top speed, got '+topMph.toFixed(2));
    // Verify cruising speed (W without Shift) is ~40 mph.
    player.keys.delete('ShiftLeft');
    for(let i=0;i<300;i++)player.tick(1/60);
    const cruiseMph=state.speed*2.23694;
    if(cruiseMph<39||cruiseMph>41)throw Error('Expected ~40 mph cruise speed, got '+cruiseMph.toFixed(2));

    // Render isolated cockpit views across crank phases.
    const width=768,height=432;
    const views=[
      [26.82,0,-3,289,0.0],
      [26.82,0,-3,289,1.57],
      [18.0,0,-14,220,3.14],
      [18.0,.7,-8,160,4.71]
    ];
    const renderer=new T.WebGLRenderer({canvas:document.querySelector('canvas'),antialias:false,preserveDrawingBuffer:true});
    renderer.info.autoReset=false;
    const palette=await loadPalette(),light=new Light(renderer,palette,0);
    light.updateShadow(new T.Scene(),new T.Vector3(),true);
    light.u.shadeOn.value=0;
    renderer.setSize(width,height*views.length);renderer.setClearColor(0x9fb2c8);
    renderer.autoClear=false;renderer.clear();
    const camera=new T.PerspectiveCamera(69,width/height,.04,11000);
    const rec=new Recumbent(light);
    // Validate all geometries have finite attributes.
    rec.root.traverse(o=>{
      if(!o.isMesh)return;
      for(const a of Object.values(o.geometry.attributes)){
        if(!a.array.every(Number.isFinite))throw Error('Non-finite attribute in recumbent mesh');
      }
    });
    // Photo mode must not draw the recumbent cockpit.
    const beforePhoto=renderer.info.render.calls;
    rec.raising=1;
    rec.render(renderer,camera,{speed:10,bob:1,turn:0,distance:1,keys:new Set(),state:{mode:'recumbent',yaw:0,pitch:-3}},1/60,true,false);
    if(renderer.info.render.calls!==beforePhoto)throw Error('Photo mode should hide recumbent cockpit');

    for(const [i,[speed,turn,pitch,yaw,phase]] of views.entries()){
      const p={speed,bob:Math.min(1,speed),turn,distance:phase*2,keys:new Set(),state:{mode:'recumbent',yaw,pitch}};
      rec.lastYaw=null;rec.raising=1;rec.phase=phase;
      renderer.setViewport(0,(views.length-1-i)*height,width,height);
      rec.render(renderer,camera,p,0,false,false)
    }
    return {
      topMph:Number(topMph.toFixed(2)),
      cruiseMph:Number(cruiseMph.toFixed(2)),
      img:renderer.domElement.toDataURL('image/jpeg',.94).split(',')[1]
    }
  });
  if(errors.length)throw Error(errors.join('\n'));
  writeFileSync(resolve(directory,'recumbent-cockpit.jpg'),Buffer.from(cockpitImg.img,'base64'));
  console.log('Cockpit + physics OK:',{topMph:cockpitImg.topMph,cruiseMph:cockpitImg.cruiseMph});

  // 2. Live in-game UI + first-person render check.
  await page.unrouteAll();
  await page.goto(baseUrl+'/?mode=recumbent&quality=performance');
  await page.waitForSelector('#play');
  const pressed=await page.getAttribute('#title [data-do="recumbent"]','aria-pressed');
  if(pressed!=='true')throw Error('Expected recumbent button active on title');
  await page.click('#play');
  await page.waitForSelector('#hud:not([hidden])',{timeout:45000});
  await page.waitForSelector('#loading',{state:'hidden',timeout:45000});
  await page.waitForTimeout(800);
  const speedVisible=await page.isVisible('#speed');
  if(!speedVisible)throw Error('Expected speedometer visible in recumbent mode');
  await page.screenshot({path:resolve(directory,'recumbent-live.jpg'),type:'jpeg',quality:92});
  if(errors.length)throw Error(errors.join('\n'));
  console.log('Live in-game recumbent OK');
}finally{await browser.close()}
