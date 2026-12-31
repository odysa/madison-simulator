import {chromium} from 'playwright';
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
const directory=resolve('../scratch');
mkdirSync(directory,{recursive:true});
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist']});
const page=await browser.newPage({viewport:{width:Number(process.env.WIDTH)||1280,height:Number(process.env.HEIGHT)||768}});
const errors=[];
page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)});
page.on('console',m=>{
  if(m.type()==='error'&&/WebGL|shader/i.test(m.text()))errors.push(m.text());
  if(!/stall|blocked|vite/.test(m.text()))console.log(m.text().slice(0,1400))
});
const shots=process.argv.slice(2);
if(!shots.length)shots.push('lake,147.8,-36.8,245,-6','terrace,41.15,30.75,359,-6','ride,-697,-100.7,289,-2,1,4');
try{
  await page.route('**/@vite/client',r=>r.fulfill({contentType:'text/javascript',body:''}));
  await page.route(/\/src\/survey\.js(\?.*)?$/,async r=>{
    const src=await r.fetch();
    const code=(await src.text()).replace('view(39,33,319,-3);','').replace('antialias:true','antialias:false');
    await r.fulfill({response:src,body:code})
  });
  await page.goto((process.env.GAME_URL||'http://127.0.0.1:5174')+'/survey.html?test=1');
  await page.waitForFunction(()=>window.ready,null,{timeout:45000});
  await page.evaluate(async()=>{
    const {Bicycle}=await import('/src/bicycle.js');
    window.bike=new Bicycle(engine.light);
    const g=bike.bars.geometry;
    for(const a of Object.values(g.attributes))if(!a.array.every(Number.isFinite))throw Error('Invalid handlebar');
    console.log('Handlebar triangles',g.index.count/3)
  });
  for(const shot of shots){
    const [name,...args]=shot.split(',');
    const data=await page.evaluate(args=>{
      const {view,camera,renderer}=engine;
      const [x,z,yaw,pitch,turn=0,speed=0,brake=0]=args;
      view(x,z,yaw,pitch,1.62,67);
      const calls=renderer.info.render.calls;
      const p={state:{x,z,yaw,pitch,mode:'bike'},distance:3.17,bob:Math.min(speed,1),speed,turn,keys:new Set(brake?['Space']:[])};
      bike.raising=1;
      bike.render(renderer,camera,p,1/60,true,false);
      if(calls!==renderer.info.render.calls)throw Error('Photo mode still shows bicycle');
      bike.render(renderer,camera,p,.23,false,false);
      if(calls+1!==renderer.info.render.calls)throw Error('Expected one handlebar draw');
      return renderer.domElement.toDataURL('image/jpeg',.979).split(',')[1]
    },args.map(Number));
    if(errors.length)throw Error(errors.join('\n'));
    if(!data||data.length<14000)throw Error('Missing image');
    writeFileSync(resolve(directory,'life-bike-'+name+'.jpg'),Buffer.from(data,'base64'));
    console.log('captured',name)
  }
}finally{await browser.close()}

