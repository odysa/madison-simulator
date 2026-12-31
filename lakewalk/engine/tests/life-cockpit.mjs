// Inspect the rider overlay in isolation, with the live daylight shaders.
import {chromium} from 'playwright';
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
const directory=resolve('../scratch');
mkdirSync(directory,{recursive:true});
const [suffix='check',...params]=process.argv.slice(2);
if(!params.length)params.push('6.52,0,-3,289','9.74,1,-7,163','3,-1,-25,270,1');
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist']});
const page=await browser.newPage({viewport:{width:480,height:320}});
const errors=[];
page.on('pageerror',e=>errors.push(e.message));
page.on('console',m=>{
 if(m.type()==='error'&&/WebGL|shader/i.test(m.text()))errors.push(m.text());
 if(!/stall|vite/.test(m.text()))console.log(m.text().slice(0,1800))
});
try{
  await page.route('**/@vite/client',r=>r.fulfill({contentType:'text/javascript',body:''}));
  await page.route(/\/survey\.html(\?.*)?$/,r=>r.fulfill({contentType:'text/html',body:'<!DOCTYPE html><canvas></canvas>'}));
  await page.goto((process.env.GAME_URL||'http://127.0.0.1:5174')+'/survey.html');
  const result=await page.evaluate(async({width,height,views})=>{
    const runtime=await (await fetch('/src/people.js')).text();
    const path=runtime.match(/from\s+["']([^"']*three\.js[^"']*)["']/)?.[1];
    const [{Bicycle},{Light,loadPalette},T]=await Promise.all([import('/src/bicycle.js'),import('/src/light.js'),import(/* @vite-ignore */path||'/node_modules/.vite/deps/three.js')]);
    const renderer=new T.WebGLRenderer({canvas:document.querySelector('canvas'),antialias:false,preserveDrawingBuffer:true});
    renderer.info.autoReset=false;
    const palette=await loadPalette(),light=new Light(renderer,palette,0);
    light.updateShadow(new T.Scene(),new T.Vector3(),true);
    light.u.shadeOn.value=0;
    renderer.setSize(width,height*views.length);renderer.setClearColor(0xb8aa8d);
    renderer.autoClear=false;renderer.clear();
    const camera=new T.PerspectiveCamera(67,width/height,.04,11000),bike=new Bicycle(light);
    console.log('Bike triangles',bike.bars.geometry.index.count/3);
    for(const [i,row] of views.entries()){
      const [speed=0,turn=0,pitch=-3,yaw=0,brake=0,distance=3.17]=row;
      const p={speed,bob:Math.min(1,speed),turn,distance,keys:new Set(brake?['Space']:[]),state:{mode:'bike',yaw,pitch}};
      bike.lastYaw=null;bike.raising=1;
      renderer.setViewport(0,(views.length-1-i)*height,width,height);
      bike.render(renderer,camera,p,.5,false,false)
    }
    return renderer.domElement.toDataURL('image/jpeg',.968).split(',')[1]
  },{width:Number(process.env.WIDTH)||768,height:Number(process.env.HEIGHT)||432,views:params.map(v=>v.split(',').map(Number))});
  if(errors.length)throw Error(errors.join('\\n'));
  writeFileSync(resolve(directory,'life-cockpit-'+suffix+'.jpg'),Buffer.from(result,'base64'))
}finally{await browser.close()}

