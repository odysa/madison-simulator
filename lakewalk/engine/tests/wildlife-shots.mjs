import {chromium} from 'playwright';
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
const folder=resolve('../scratch');
mkdirSync(folder,{recursive:true});
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist']});
const page=await browser.newPage({viewport:{width:1152,height:700}});
const errors=[];
page.on('pageerror',e=>errors.push(e.message));
page.on('console',m=>{
  if(m.type()==='error'&&/WebGL|shader/i.test(m.text()))errors.push(m.text());
  if(!/stall|blocked|vite/.test(m.text()))console.log(m.text().slice(0,1400))
});
const tests=process.argv.slice(2);
if(!tests.length)tests.push('terrace,41.15,30.75,359,-6','pier,63,-30.5,297,-3','picnic,-1242,-1420,101,-5');
try{
  await page.route('**/@vite/client',r=>r.fulfill({contentType:'text/javascript',body:''}));
  await page.goto((process.env.GAME_URL||'http://127.0.0.1:5174')+'/survey.html?test=1');
  await page.waitForFunction(()=>window.ready,null,{timeout:45000});
  await page.evaluate(async()=>{
    const {Wildlife}=await import('/src/wildlife.js');
    const {scene,world,light}=window.engine;
    window.wildlife=new Wildlife(scene,world,light)
  });
  for(const arg of tests){
    const [name,...params]=arg.split(',');
    const capture=await page.evaluate(args=>{
      const {camera,world,view,renderer,T}=engine;
      const [x,z,az=0,pitch=0,y=1.69,fov=64,t=12]=args;
      camera.position.set(x,world.floor(x,z)+y,z);
      camera.rotation.set(pitch*Math.PI/180,-az*Math.PI/180,0,'YXZ');
      camera.fov=fov;camera.updateProjectionMatrix();
      wildlife.update(camera,t,1/60,1);
      view(x,z,az,pitch,y,fov);
      const rows=[];
      for(const {mesh} of wildlife.birds){
        for(let i=0;i<mesh.count;i++){
          const m=new T.Matrix4();mesh.getMatrixAt(i,m);
          rows.push(new T.Vector3().setFromMatrixPosition(m).toArray().map(x=>+x.toFixed(3)))
        }
      }
      console.log('Birds',JSON.stringify(rows));
      return renderer.domElement.toDataURL('image/jpeg',.97).split(',')[1]
    },params.map(Number));
    if(!capture||capture.length<16000)throw Error('No scene in '+name);
    writeFileSync(resolve(folder,'wildlife-'+name+'.jpg'),Buffer.from(capture,'base64'));
    if(errors.length)throw Error(errors.join('\n'));
    console.log('captured',name)
  }
}finally{await browser.close()}
