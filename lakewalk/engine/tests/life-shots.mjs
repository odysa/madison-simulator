import {chromium} from 'playwright';
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
const folder=resolve('../scratch');
mkdirSync(folder,{recursive:true});
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist']});
const page=await browser.newPage({viewport:{width:Number(process.env.WIDTH)||1152,height:Number(process.env.HEIGHT)||700}});
const errors=[];
page.on('pageerror',e=>errors.push(e.message));
page.on('console',m=>{
  if(m.type()==='error'&&/WebGL|shader/i.test(m.text()))errors.push(m.text());
  if(!/stall|blocked|vite/.test(m.text()))console.log(m.text().slice(0,1500))
});
const tests=process.argv.slice(2);
if(!tests.length)tests.push('terrace,40,24,335,-4','hill,-226,198,278,5','shore,-697,-100.7,289,-2,1.69,65,42');
try{
  // Keep a consistent frame while a concurrent edit triggers Vite updates.
  await page.route('**/@vite/client',request=>request.fulfill({contentType:'text/javascript',body:''}));
  await page.route(/\/src\/survey\.js(\?.*)?$/,async r=>{
    const src=await r.fetch();
    await r.fulfill({response:src,body:(await src.text()).replace('view(39,33,319,-3);','')})
  });
  await page.goto((process.env.GAME_URL||'http://127.0.0.1:5174')+'/survey.html?test=1');
  await page.waitForFunction(()=>window.ready,null,{timeout:45000});
  await page.evaluate(async()=>{
    const {CampusLife}=await import('/src/life.js');
    const {scene,light,camera,world,stream,T}=window.engine;
    window.life=new CampusLife(scene,world,light);
    stream.clear();
    window.report=()=>{
      let characters=0,calls=0,faces=0;
      const f=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
      for(const g of [life.people.group,life.street.group])for(const m of g.children){
        if(!m.visible||!f.intersectsObject(m))continue;
        calls++;faces+=m.geometry.index.count/3;if(g===life.people.group)characters++
      }
      const {g,tables}=life.people.shadows;
      console.log('People',characters,'calls',calls+1+Number(tables.mesh.visible),'tris',faces+(g.drawRange.count+tables.g.drawRange.count)/3);
      console.log(JSON.stringify([...life.people.active.values()].filter(a=>a.mesh.visible).map(a=>[a.style,a.ride,...a.mesh.position.toArray().map(n=>+n.toFixed(2)),+a.mesh.rotation.y.toFixed(3)])))
    }
  });
  for(const item of tests){
    const [name,...args]=item.split(',');
    const capture=await page.evaluate(args=>{
      const {camera,world,view}=engine;
      const [x,z,az=0,pitch=0,y=1.7,fov=65,t=12,q=1]=args;
      camera.position.set(x,world.floor(x,z)+y,z);
      camera.rotation.set(pitch*Math.PI/180,-az*Math.PI/180,0,'YXZ');
      camera.fov=fov;camera.updateProjectionMatrix();
      life.update(camera,t,1/60,q);
      const bodies=[...life.people.active.values()].filter(p=>p.mesh.visible).length;
      if(life.people.shadows.g.drawRange.count!==bodies*54)throw Error('missing person shadow');
      console.log('Shadow coverage',q,bodies,life.people.shadows.g.drawRange.count);
      view(x,z,az,pitch,y,fov);
      report();
      return engine.renderer.domElement.toDataURL('image/jpeg',.95).split(',')[1]
    },args.map(Number));
    if(!capture||capture.length<16000)throw Error('No scene in '+name);
    writeFileSync(resolve(folder,'life-'+name+'.jpg'),Buffer.from(capture,'base64'));
    if(errors.length)throw Error(errors.join('\n'));
    console.log('captured',name)
  }
}finally{await browser.close()}

