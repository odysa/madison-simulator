// Usage: node tests/roadside-shots.mjs [name,x,z,yaw,pitch ...]
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
const dst=process.env.OUT||'../scratch/roadside';
mkdirSync(dst,{recursive:true});
const url=process.env.ATLAS_URL||'http://127.0.0.1:5174';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',
  args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist']});
try {
  const page=await browser.newPage({viewport:{width:+process.env.WIDTH||820,height:+process.env.HEIGHT||466}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error') errors.push(m.text())});
  await page.routeWebSocket(u=>u.origin===url.replace(/^http/,'ws'),()=>{});
  await page.goto(url+'/survey.html?test=1');
  await page.waitForFunction(()=>window.ready,null,{timeout:45000});
  await page.evaluate(async()=>{
    const {CampusLife}=await import('/src/life.js');
    const {Wayfinding}=await import('/src/wayfinding.js');
    const {Roadside}=await import('/src/roadside.js');
    const {ParkBridge,bridgeDeck}=await import('/src/park-bridge.js');
    const {scene,light,world}=engine;
    window.life=new CampusLife(scene,world,light);
    window.way=new Wayfinding(scene,world,light);
    window.roads=new Roadside(scene,world,light);
    window.bridge=new ParkBridge(scene,world,light);
    window.deck=bridgeDeck;
  });
  const shots=process.argv.slice(2);
  if(!shots.length)shots.push('langdon,-49.4,130,331,-7','red,102,144,25,4','univ,-725,403,206,-8','obs,-62,82.2,121,-7');
  for(const shot of shots){
    const [name,...vals]=shot.split(',');
    const stats=await page.evaluate(([x,z,yaw,pitch,q=1,raised=0])=>{
      const {camera,world,view}=engine;
      const height=raised>1?raised:1.71+(raised?(deck(x,z)??world.floor(x,z))-world.floor(x,z):0);
      camera.position.set(x,world.floor(x,z)+height,z);
      camera.rotation.set(pitch*Math.PI/180,-yaw*Math.PI/180,0,'YXZ');
      camera.fov=64;camera.updateProjectionMatrix();
      life.update(camera,12,1/60,q);
      way.update(x,z,q);
      bridge.update(x,z,q);
      const t=performance.now();
      do {roads.update(x,z,q)} while(roads.jobs.length);
      let ms=performance.now()-t,calls=0,triangles=0;
      roads.group.traverse(mesh=>{
        if(mesh.isMesh)mesh.onBeforeRender=()=>{calls++;triangles+=mesh.geometry.index.count/3};
      });
      view(x,z,yaw,pitch,height,64);
      return {ms:ms.toFixed(2),triangles,calls,bridge:bridge.active?bridge.mesh.geometry.index.count/3:0};
    },vals.map(Number));
    assert.match(name,/^[A-Za-z0-9_-]+$/);
    await page.screenshot({path:dst+'/roadside-'+name+'.jpg',quality:95});
    console.log(name,stats);
  }
  assert.equal(errors.length,0,errors.join('\n'));
}finally{
  await browser.close();
}
