import {chromium} from 'playwright';
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
const folder=resolve('../scratch');
mkdirSync(folder,{recursive:true});
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist']});
const page=await browser.newPage({viewport:{width:Number(process.env.WIDTH)||1152,height:Number(process.env.HEIGHT)||700}});
const errors=[],tests=process.argv.slice(2);
if(!tests.length)tests.push('autumn,147.8,-36.8,245,-12','summer,53,-15,11,-4,1.66,56,1');
page.on('pageerror',e=>{console.log('Page error',e.message);errors.push(e.message)});
page.on('console',m=>{
  if(m.type()==='error'&&/WebGL|shader/i.test(m.text()))errors.push(m.text());
  if(!/stall|blocked|vite/.test(m.text()))console.log(m.text().slice(0,1500))
});
try{
  await page.route('**/@vite/client',r=>r.fulfill({contentType:'text/javascript',body:''}));
  await page.route(/\/src\/survey\.js(\?.*)?$/,async r=>{
    const src=await r.fetch();
    const code=(await src.text())
      .replace('const lake=new Lake','let lake=new Lake')
      .replace('view(39,33,319,-3);',`
      engine.changeSeason=summer=>{
        if(Boolean(summer)!==world.summerPiers){
          lake.dispose();world.setPiers(Boolean(summer));lake=new Lake(scene,world,light)
        }
        engine.lake=lake
      };`);
    await r.fulfill({response:src,body:code})
  });
  await page.goto((process.env.GAME_URL||'http://127.0.0.1:5174')+'/survey.html?test=1');
  await page.waitForFunction(()=>window.ready,null,{timeout:45000});
  for(const t of tests){
    const [name,...args]=t.split(',');
    const capture=await page.evaluate(args=>{
      const [x,z,az=0,pitch=0,y=1.7,fov=65,summer=0]=args;
      engine.changeSeason(summer);
      engine.view(x,z,az,pitch,y,fov);
      console.log('Moored',engine.lake.moored.length,'summer',engine.world.summerPiers,'floor',engine.world.floor(x,z));
      return engine.renderer.domElement.toDataURL('image/jpeg',.95).split(',')[1]
    },args.map(Number));
    if(!capture||capture.length<16000)throw Error('No scene in '+name);
    writeFileSync(resolve(folder,'lake-'+name+'.jpg'),Buffer.from(capture,'base64'));
    if(errors.length)throw Error(errors.join('\n'));
    console.log('captured',name)
  }
}finally{await browser.close()}

