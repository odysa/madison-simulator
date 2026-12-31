// Run against an existing development game. Example:
// URL=http://127.0.0.1:5197/ OUT=../foliage-qa node tests/v10-road-shots.mjs langdon curb route
// Optional variables: TOUCH=1 portrait, Q=0|1|2, BASE=previous/src for a visual comparison.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
const url=new URL(process.env.URL||'http://127.0.0.1:5197/');
url.searchParams.set('renderer','webgl2');
const mobile=process.env.TOUCH==='1',base=process.env.BASE;
const q=Number(process.env.Q??(mobile?0:1));
const prefix='road-'+(base?'before-':'')+(mobile?'touch-':'')+(process.env.TAG||'');
const dir=resolve(process.env.OUT||'../foliage-qa');
const width=Number(process.env.WIDTH)||(mobile?393:986);
const height=Number(process.env.HEIGHT)||(mobile?812:564);
const errors=[];
mkdirSync(dir,{recursive:true});
const cases=[
  ['north',-49.4,130,347,-8],
  ['langdon',68.4,128.2,74.6,-6],
  ['redgym',100.4,138.3,33.5,6],
  ['walk',105,125.6,254,-10],
  ['curb',62.57,126.28,316.7,-27],
  ['library',-51.75,235.2,347,-12],
  ['mall',47.9,123.71,119,-14],
  ['lane',-74.5,414.5,75.8,-11],
  ['avenue',-6,402.9,114,-8],
  ['crossing',-49,399.5,168,-11],
  ['approach',-46.6,391.6,190,-13],
  ['iron',-91,411.3,196,-29],
  ['grate',-48.45,428.89,187,-35],
  ['turn',-47.4,440.1,353,-19],
  ['stencil',-48.5,460.3,2,-16],
  ['pocket',-55.42,390.6,196,-18],
  ['route',-15,410.1,269,-12,12,'bike'],
  ['cyan',-69.75,413.67,272,-12,12,'bike'],
  ['evening',-17,127.8,278,-9,13,'walk',true],
  ['return',101.2,127.45,268,-13,22,'bike',true]
];
const labels=process.argv.slice(2);
const selected=cases.filter(t=>!labels.length||labels.includes(t[0]));
assert(selected.length);
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',
  args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist']});
try{
  const page=await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile,deviceScaleFactor:1});
  await page.routeWebSocket(()=>true,()=>{});
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  page.on('console',m=>{
    if(m.type()==='error'){
      const text=m.text();errors.push(text);console.error(text.slice(0,1800))
    }
  });
  // The optional reference is local source code. Resolve its imports to
  // the current Vite URLs and keep all other game systems identical.
  if(base)await page.route(/\/src\/(ground|roadside)\.js(\?.*)?$/,async route=>{
    const response=await route.fetch(),current=await response.text();
    const path=new URL(route.request().url()).pathname.split('/').at(-1);
    const imported=Array.from(current.matchAll(/from\s*['"]([^'"]+)['"]/g),x=>x[1]);
    const previous=readFileSync(resolve(base,path),'utf8');
    if(path==='ground.js'){
      // Isolate the road pass. The sidewalk mask, grass and leaf shaders
      // from the running game must continue to draw in both captures.
      const old=re=>{const hit=previous.match(re);assert(hit);return hit[0].trim()};
      const body=current
        .replace('$'+'{asphaltBase}',old(/vec2 asphaltUV=[\s\S]*?asphalt\*=[^;]+;/))
        .replace('$'+'{asphaltFine}',old(/asphalt=mix\(asphalt,rolled[^;]+;/))
        .replace('$'+'{asphaltWear}','')
        .replace(/rough=drive\?[^;]+;/,old(/rough=drive\?[^;]+;/));
      assert(body.includes('asphaltUV=p/3.62;')&&!body.includes('wheelGloss'));
      return route.fulfill({response,body});
    }
    const body=previous.replace(/from\s*['"]([^'"]+)['"]/g,(_,spec)=>{
      const key=spec==='three'?'/three.js':spec.slice(1);
      const found=imported.find(name=>name.split('?')[0].endsWith(key));
      assert(found,'unmapped import '+spec);
      return 'from '+JSON.stringify(found)
    });
    await route.fulfill({response,body})
  });
  const began=Date.now();
  await page.goto(url.href,{waitUntil:'load',timeout:55000});
  await page.waitForFunction(()=>window.tour,null,{timeout:55000});
  console.log('Ready',Date.now()-began,'ms');
  for(const test of selected){
    const label=prefix+test[0];
    const {image,...info}=await page.evaluate(async({test,q})=>{
      const [name,x,z,yaw,pitch,t=12,mode='walk',afternoon=false]=test;
      const {game:g,state,settings}=tour;
      if(afternoon!==g.light.afternoon)await g.setAfternoon(afternoon);
      state.mode=mode;settings.quality=String(q);g.time=t;
      g.relocate({x,z,yaw,pitch});
      do g.roads.update(x,z,q);while(g.roads.jobs.length);
      const traffic=g.life.traffic;
      if(traffic.flow){traffic.flow.reset(12);traffic.lastTime=12;}
      let tris=0,calls=0;
      for(const mesh of g.roads.group.children)mesh.onBeforeRender=(renderer,scene,cam,geo)=>{
        if(cam===g.camera){calls++;tris+=geo.index.count/3}
      };
      const clock=performance.now();
      g.render(0,{force:true});
      const image=g.canvas.toDataURL('image/jpeg',.986).split(',')[1];
      return {image,ms:Math.round(performance.now()-clock),q:g.q,compact:g.compact,
        gl:g.renderer.getContext().getError(),tris,calls,tags:g.roads.street!=null,
        offset:Math.hypot(state.x-x,state.z-z)}
    },{test,q});
    console.log(label,JSON.stringify(info));
    writeFileSync(resolve(dir,label+'.jpg'),Buffer.from(image,'base64'));
    assert.deepEqual(errors,[]);
    assert.equal(info.gl,0);
    assert.equal(info.tags,!base);
    assert.equal(info.q,q);
    if(mobile)assert(info.compact);
    assert(image.length>25000&&info.tris>20&&info.tris<29000&&info.calls<30);
  }
}finally{
  await browser.close()
}
