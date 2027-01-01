/**
 * Optional local WebGL image and visibility regressions. Uses the real
 * campus, environment, visitor meshes, shaders, room and game camera.
 * Run with --render. Add --all (first floor), --upper (second floor),
 * --compare, --toggle, --compact, --portrait, --late, --summer, --aa,
 * --motion, --history or --empty. Names select individual frames.
 */
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {createServer} from 'vite';
import {visitorAssets} from '../scripts/visitor-packs.mjs';
import {chromium} from 'playwright';
import {shots} from './college-bake.mjs';
import {shots as upstairs} from './college-upper-bake.mjs';
import {tables} from './college-access.mjs';
import {floor,pose} from '../src/college-plan.js';
import {upper} from '../src/college-upper-plan.js';

const views=Object.fromEntries(shots.map(([name,...data])=>[name,data]));
Object.assign(views,{
  welcome:[.342,25.591,346,2],vestibule:[.591,30.911,182,1],
  approach:[.354,30.116,2,-1],court:[1.91,31.651,165,3],
  clerk:[-5.968,18.882,0,-4,54],entrance:[-11.33,19.419,87,-1],security:[-6.036,19.836,349,2],
  transom:[16.391,18.916,92,5],eastDoor:[22.012,19.255,275,-3],
  sunny:[32.303,22.309,79,-6],park:[39.162,28.153,98,-6],
  library:[-19.133,18.631,268,-4],circulation:[-.258,19.319,313,-3],
  carrels:[-39.68,29.025,271,-3],window:[-27.201,4.857,345,-7],
  courtSouth:[-39.81,59.4,162,-6],sailing:[.319,1.263,346,-7],
  study:[1.011,6.842,311,-1],daylight:[-2.395,7.574,23,-2],
  windowView:[0,32.174,0,0,77.5,1.65,2.5],
  maple:[8.411,5.032,344,-12],computers:[-1.418,6.191,292,-9],
  pastry:[24.931,5.27,258,-9],mugs:[24.398,12.66,273,-5],
  stand:[25.883,8.191,290,2],portrait:[24.087,9.197,270,-3,48],
  ref:[32.867,8.212,244,0,55,1.431,1.5],argyle:[29.451,9.899,170,-9],
  ordering:[26.012,8.413,290,2],wake:[25.019,1.421,359,-8],
  first:[-.322,14.032,32,-4],centerBack:[-1.309,5.712,166,-3],
  teaching:[11.927,3.149,92,-11],table:[-30.664,4.588,341,-9],
  color:[4.456,19.217,355,-32],book:[-37.745,25.937,355,-3],
  periodicals:[28.48,33.466,177,-3],reading:[31.225,21.376,79,-4],
  vendingEast:[32.729,45.928,3,-3],lakeSouth:[-37.014,51.295,161,-3]
});
const points=Object.fromEntries(Object.entries(views).map(([k,p])=>[k,{
  ...pose(...p),eye:floor+(p[5]||1.65),fov:p[4]||64,aspect:p[6]
}]));
// Second floor. Names begin with 2f, and the first one takes the elevator.
const above=Object.fromEntries(upstairs.map(([name,...data])=>[name,data]));
Object.assign(above,{
  elevator:[-20.1,18.4,186,0],pods:[-23.4,9.3,112,-9],eggs:[-40.6,9.2,292,-10],study:[-27.6,49.6,172,-1],
  court:[-27.5,44.4,63,-3],row:[-26.6,34.5,8,-4],ring:[-35.4,29.6,153,-9],low:[-30.2,6.2,8,-9,64,1.2],
  tiles:[-31.2,19.6,320,38],shelf:[-40.6,45.4,196,-6]
});
for(const [k,p] of Object.entries(above))
  points['2f-'+k]={...pose(...p),eye:upper+(p[5]||1.65),fov:p[4]||64,aspect:p[6],foot:upper};

async function mount(lib,settings){
  const {T,Light,getImage,loadPalette,loadCrowns,readCampus,unpack,createCollege,People,loadVisitors,IndoorPeople,freeChairs,Optics}=lib;
  const {compact,afternoon,tables,empty,aa,floor,upper,history,motion,summer}=settings;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(64,1,.065,11200);
  const renderer=new T.WebGLRenderer({antialias:aa,preserveDrawingBuffer:true});
  const canvas=renderer.domElement,gl=renderer.getContext();
  document.body.appendChild(canvas);
  scene.background=new T.Color(0xff00ff);
  renderer.info.autoReset=false;
  const [world,palette,bounce,visitors,leaves]=await Promise.all([
    readCampus(),loadPalette(compact,afternoon),unpack(afternoon?'afternoon':'light'),
    empty?null:loadVisitors(compact),getImage(afternoon?'treeline-late':'treeline',compact)
  ]);
  if(summer)world.setPiers(true);
  const light=new Light(renderer,palette,0,world,bounce);
  light.crowns=loadCrowns(light,leaves);
  light.visitors=visitors;
  const optics=history?new Optics(renderer,light.sun,true,compact,light):null;
  const start=performance.now();
  const visit=await createCollege({scene,renderer,world,light,compact,afternoon});
  const ms=Math.round(performance.now()-start);
  const room={...visit,floor,scene,tables,attendants:[0,13,7]};
  const life=empty?null:new People(new T.Scene(),world,light);
  const people=life?new IndoorPeople(room,life):null;
  const root=scene.children[0];
  const chairs=freeChairs(room);
  let previous;
  function render(){
    if(optics)optics.temporal.reset();
    for(let i=0;i<(history||1);i++){
      renderer.info.reset();
      if(optics)optics.renderInterior(scene,camera,1);
      else renderer.render(scene,camera)
    }
    const {width,height}=canvas,data=new Uint8Array(width*height*4);
    gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,data);
    return data
  }

  async function frame({point,width,late,time,portrait,compare}){
    if(late!==light.afternoon)await light.setAfternoon(late);
    if(point.foot||room.seats[point.seat]?.y>upper)await visit.prepare(upper);
    let p=point,blocked=false;
    if('seat' in point){
      const chair=room.seats[point.seat];
      blocked=!chairs.includes(chair);
      p={...chair,eye:chair.y+.766,pitch:-11,yaw:chair.yaw+(point.offset||0)}
    }else blocked=room.blocked(p.x,p.z,.224,p.foot??floor);
    const height=Math.round(width/(portrait?390/844:p.aspect||1.75));
    if(canvas.width!==width||canvas.height!==height)renderer.setSize(width,height);
    camera.fov=p.fov||64;camera.aspect=width/height;camera.updateProjectionMatrix();
    camera.position.set(p.x,p.eye,p.z);
    camera.rotation.set(p.pitch*Math.PI/180,-p.yaw*Math.PI/180,0,'YXZ');
    light.u.time.value=time;
    const dt=previous==null?.016:time-previous;
    previous=time;
    room.tick(time,dt,camera);
    people?.tick(time,Math.max(.016,dt),camera,compact?0:1);
    const t=performance.now(),px=render(),elapsed=Math.round(performance.now()-t);
    const {calls,triangles}=renderer.info.render;
    const actors=people?.cast.filter(e=>e.actor?.mesh.visible).length||0;
    const image=canvas.toDataURL('image/jpeg',.971);
    let sum=0,square=0,leaks=0,changed=0,hot=0;
    const gaps=[],differences=[];
    for(let i=0;i<px.length;i+=4){
      const r=px[i],g=px[i+1],b=px[i+2];
      const y=(r+g*2+b)*.25;
      if(r>245&&g<10&&b>245){
        leaks++;
        if(gaps.length<6)gaps.push([i/4%width,height-1-Math.floor(i/(4*width))])
      }
      if(y>=253)hot++;
      sum+=y;square+=y*y
    }
    if(compare){
      room.tick(time,0);
      const base=render();
      for(let i=0;i<base.length;i+=4){
        if(Math.abs(base[i]-px[i])>5||Math.abs(base[i+1]-px[i+1])>5||Math.abs(base[i+2]-px[i+2])>5){
          changed++;
          if(differences.length<4)differences.push([i/4%width,height-1-Math.floor(i/(4*width)),
            ...px.subarray(i,i+3),...base.subarray(i,i+3)])
        }
      }
    }
    let moved;
    if(motion){
      // The two renders use identical poses and are separated by three
      // seconds of lake motion, wind in the trees and visitor gestures.
      const lapse=3.128;
      previous=time+lapse;
      light.u.time.value=previous;
      room.tick(previous,lapse,camera);
      people?.tick(previous,lapse,camera,compact?0:1);
      const later=render();
      moved=0;
      for(let i=0;i<px.length;i+=4){
        if(Math.abs(later[i]-px[i])+Math.abs(later[i+1]-px[i+1])+Math.abs(later[i+2]-px[i+2])>29)moved++
      }
    }
    const n=width*height,mean=sum/n;
    return {image,elapsed,calls,triangles,actors,blocked,leaks,changed,moved,gaps:gaps.length?gaps:undefined,
      differences:differences.length?differences:undefined,
      hot:+(100*hot/n).toFixed(2),mean:Math.round(mean),contrast:Math.round(Math.sqrt(square/n-mean*mean)),
      error:gl.getError()}
  }
  function finish(){
    people?.dispose();
    room.dispose();
    for(const extra of life?.geometry.values()||[])extra.dispose();
    for(const v of visitors?.values()||[]){
      v.geometry.dispose();v.distant?.dispose();v.map.dispose();v.detail.dispose()
    }
    if(optics){
      optics.layer.geometry.dispose();
      optics.image.dispose();optics.low.dispose();
      optics.temporal.resize(1,1,false)
    }
    const result={remaining:scene.children.length,geometries:renderer.info.memory.geometries};
    renderer.dispose();
    return result
  }
  window.whiteHall={frame,finish};
  return {ms,seats:room.seats.length,free:chairs.length,staff:room.staff.length,visit:root.name}
}

async function run(){
  const args=process.argv.slice(2),flag=name=>args.includes('--'+name);
  const names=args.filter(k=>!k.startsWith('--'));
  if(flag('all'))names.splice(0,names.length,...Object.keys(views));
  if(flag('upper'))names.push(...Object.keys(above).map(k=>'2f-'+k));
  if(flag('tour'))names.splice(0,names.length,...shots.map(v=>v[0]));
  if(!names.length)names.push('entry','desk','lake','counter','booths','stacks','spines','sailing','services');
  const compact=flag('compact'),afternoon=flag('late'),compare=flag('compare'),aa=flag('aa'),empty=flag('empty');
  const portrait=flag('portrait');
  const width=Number(process.env.HCW_WIDTH||(portrait?390:980));
  const target=resolve(process.env.HCW_OUT||join(tmpdir(),'mendota-college-library'));
  const port=Number(process.env.HCW_PORT||5335);
  const history=flag('history')?Number(process.env.HCW_FRAMES||4):0;
  const motion=flag('motion'),summer=flag('summer');
  const options={compact,afternoon,tables,aa,empty,floor,upper,history,motion,summer};
  const source=`<!doctype html><html><head><meta charset="utf-8"><link rel="icon" href="data:,"></head>
    <body style="margin:0"><script type="module">
    import * as T from 'three';
    import {readCampus,unpack} from '/src/geo.js';
    import {Light,getImage,loadPalette} from '/src/light.js';
    import {Optics} from '/src/optics.js';
    import {loadCrowns} from '/src/treeline.js';
    import {loadVisitors} from '/src/visitor-library.js';
    import {People} from '/src/people.js';
    import {IndoorPeople} from '/src/indoor-people.js';
    import {freeChairs} from '/src/indoor-chair.js';
    import {createCollege} from '/src/college-visit.js';
    const start=${mount.toString()};
    window.ready=start({T,readCampus,unpack,Optics,Light,getImage,loadPalette,loadCrowns,loadVisitors,People,IndoorPeople,freeChairs,createCollege},
      ${JSON.stringify(options)});
    </script></body></html>`;
  mkdirSync(target,{recursive:true});
  const server=await createServer({configFile:false,logLevel:'error',appType:'custom',cacheDir:join(target,'.vite'),
    server:{host:'127.0.0.1',port,strictPort:true,watch:null,hmr:false},
    plugins:[visitorAssets(),{name:'college-room',configureServer(api){
      api.middlewares.use(async(req,res,next)=>{
        if(req.url!=='/white-hall.html')return next();
        try{
          res.setHeader('Content-Type','text/html');
          res.end(await api.transformIndexHtml(req.url,source))
        }catch(error){next(error)}
      })
    }}]
  });

  let browser;
  try{
    await server.listen();
    browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',
      args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist',
        '--disable-background-networking','--num-raster-threads=1']});
    const page=await browser.newPage({viewport:{width,height:Math.round(width/(portrait?390/844:1.75))}});
    const errors=[],failures=[];
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
    page.on('console',m=>{
      if(m.type()!=='error')return;
      errors.push(m.text());console.error(m.text().slice(0,1800))
    });
    await page.goto('http://127.0.0.1:'+port+'/white-hall.html',{timeout:90000});
    const start=await page.evaluate(()=>window.ready);
    // The live visit includes both floors even before the upstairs meshes load.
    assert.equal(start.staff,3);
    assert.equal(start.seats,526);
    assert.equal(start.free,491);
    console.log({compact,afternoon,portrait,empty,history,motion,summer,target,...start});
    for(const id of names){
      const [name,seat,offset]=id.split(':');
      const point=name==='chair'?{seat:+seat,offset:+offset||0}:points[name];
      assert(point,'Unknown view '+id);
      for(const late of flag('toggle')?[afternoon,!afternoon]:[afternoon]){
        const key=id.replaceAll(':','-')+(late?'-late':'')+(compact?'-compact':'')+(portrait?'-portrait':'');
        const time=Number(process.env.HCW_TIME||3.243);
        const {image,...stats}=await page.evaluate(data=>window.whiteHall.frame(data),
          {point,width,late,time,portrait,compare});
        writeFileSync(join(target,key+'.jpg'),Buffer.from(image.split(',')[1],'base64'));
        console.log(key,JSON.stringify(stats));
        if(motion&&['sailing','wake'].includes(name))assert(stats.moved>42,key+' has no lake motion');
        if(stats.error||stats.leaks>2||stats.changed>3||stats.blocked||stats.triangles>288000||
          stats.mean<28||stats.mean>237||stats.contrast<12||stats.hot>29||stats.calls>48)failures.push(key)
      }
    }
    const end=await page.evaluate(()=>window.whiteHall.finish());
    console.log('Scene after teardown',end);
    assert.deepEqual(end,{remaining:0,geometries:0});
    assert.deepEqual(errors,[]);
    assert.deepEqual(failures,[])
  }finally{
    await browser?.close();
    await server.close()
  }
}
if(process.argv.includes('--render'))await run();
else console.log('Run with --render to capture College Library in a local browser.');
