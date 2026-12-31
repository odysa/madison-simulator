// node tests/life-traffic-shots.mjs [label,x,z,yaw,pitch,fov,elapsed ...]
import {chromium} from 'playwright';
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const dst=resolve('../scratch');
mkdirSync(dst,{recursive:true});
const tests=process.argv.slice(2);
if(!tests.length)tests.push('university,-4.36,402.2,123,-2,49',
  'park,-61.91,401.6,80,-1,58,12.47','johnson,-94.3,552.6,304,-4,51,.33');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',
  args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist']});
try{
  const page=await browser.newPage({viewport:{width:Number(process.env.WIDTH)||864,height:Number(process.env.HEIGHT)||486}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await page.routeWebSocket(()=>true,()=>{});
  await page.route(/\/src\/survey\.js(\?.*)?$/,async r=>{
    const src=await r.fetch();
    const body=(await src.text()).replace('view(39,33,319,-3);','')
      .replace('readCampus,RAD','readCampus,RAD,unpack')
      .replace('new Light(renderer,palette,q,world)','new Light(renderer,palette,q,world,await unpack("light"))')
      .replace('light.u.time.value=12','light.u.time.value=window.clock??12');
    await r.fulfill({response:src,body})
  });
  await page.goto((process.env.GAME_URL||'http://127.0.0.1:5174')+'/survey.html?test=1');
  await page.waitForFunction(()=>window.ready,null,{timeout:45000});
  await page.evaluate(async()=>{
    const [{CampusLife},{Roadside},{ParkBridge},{Wayfinding}]=await Promise.all([
      import('/src/life.js'),import('/src/roadside.js'),import('/src/park-bridge.js'),import('/src/wayfinding.js')]);
    const {scene,light,world}=engine;
    window.life=new CampusLife(scene,world,light);
    window.roads=new Roadside(scene,world,light);
    window.way=new Wayfinding(scene,world,light);
    window.bridge=new ParkBridge(scene,world,light)
  });
  for(const test of tests){
    const [name,...items]=test.split(',');
    assert.match(name,/^[A-Za-z0-9_-]+$/);
    const result=await page.evaluate(([x,z,yaw,pitch=0,fov=60,elapsed=0,height=1.69,q=1])=>{
      const {camera,world,light,view}=engine;
      camera.position.set(x,world.floor(x,z)+height,z);
      camera.rotation.set(pitch*Math.PI/180,-yaw*Math.PI/180,0,'YXZ');
      camera.fov=fov;camera.updateProjectionMatrix();
      window.clock=12+elapsed;light.u.time.value=clock;
      way.update(x,z,q);bridge.update(x,z,q);
      do{roads.update(x,z,q)}while(roads.jobs.length);
      const traffic=life.traffic;
      traffic.flow?.reset(12);traffic.lastTime=12;
      if(!traffic.flow)traffic.begin(12);
      for(let t=.05;t<=elapsed+.001;t+=.05)traffic.flow.step(12+t,.05);
      traffic.lastTime=clock;
      life.update(camera,clock,0,q);
      let draws=0,tris=0;
      traffic.group.traverse(m=>{
        if(m.isMesh)m.onBeforeRender=(renderer,scene,cam,geo,material,group)=>{
          draws++;tris+=(group?group.count:geo.drawRange.count)/3
        }
      });
      view(x,z,yaw,pitch,height,fov);
      const image=engine.renderer.domElement.toDataURL('image/jpeg',.966).split(',')[1];
      return {image,draws,tris}
    },items.map(Number));
    assert.ok(result.image?.length>16000,'Empty render');
    const path=resolve(dst,'life-traffic-'+name+'.jpg');
    writeFileSync(path,Buffer.from(result.image,'base64'));
    console.log(path,result.draws,'traffic draws,',result.tris,'tris');
    assert.equal(errors.length,0,errors.join('\n'))
  }
}finally{
  await browser.close()
}
