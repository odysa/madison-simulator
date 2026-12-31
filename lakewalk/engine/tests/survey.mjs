import { chromium } from 'playwright';
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist']});
const page=await browser.newPage({viewport:{width:+process.env.WIDTH||1152,height:+process.env.HEIGHT||700}});
page.on('pageerror',e=>console.log('PAGE ERROR',e));
page.on('console',m=>{if(!m.text().includes('blocked'))console.log(m.text().slice(0,1350))});
try {
await page.goto('http://127.0.0.1:5174/survey.html?test=1');
await page.waitForFunction(()=>window.ready,null,{timeout:40000});
const tests=process.argv.slice(2);
const out=async(name)=>{await page.screenshot({path:'/workspace/scratch/'+name+'.jpg',quality:94,timeout:60000});console.log('captured',name)};
if(!tests.length)tests.push('start');
for(let test of tests){
  let [name,...coords]=test.split(',');
  if(coords.length)await page.evaluate(args=>engine.view(...args),coords.map(Number));
  await out(name)
}
}finally{await browser.close()}

