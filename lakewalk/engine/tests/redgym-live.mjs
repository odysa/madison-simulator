/**
 * Browser QA in the same camera and light environment as the game.
 * Run from the repository root. Requires local Chromium and Playwright.
 *
 *   node tests/redgym-live.mjs --render --compare --all
 *   node tests/redgym-live.mjs --render --compare --seats
 *   node tests/redgym-live.mjs --render --guests --aa ref reverse reading
 *   node tests/redgym-live.mjs --render --compact --portrait --toggle spawn msc
 *   REDGYM_OUT=photos REDGYM_WIDTH=1280 node tests/redgym-live.mjs --render --toggle
 */
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {createServer} from 'vite';
import {chromium} from 'playwright';
import {pose,spawn,exits,floor,upper,half,redGymFloor} from '../src/redgym-plan.js';

// Local x,z,yaw,pitch, previous level, vertical FOV, eye height and
// aspect. One pose looks through the near MSC entrance and another just
// past its glass leaf, following UW's 2024 room-setup photograph.
const views={
  entrance:[-1.668,-4.955,242,5,floor,73],
  doors:[-5.714,-5.919,180,7,floor,69],
  sign:[-6.956,-3.414,19,7,floor],
  passage:[-1.738,-6.23,358,1,floor],
  return:[-1.713,-14.952,181,7,floor],
  steps:[.028,-5.719,89,18,floor],
  flight:[2.742,-5.71,84,14,floor],
  cross:[6.639,-4.544,267,-11,half,76],
  wink:[6.638,-5.161,245,-18,half,73,1.662,1.319],
  landing:[.351,-5.251,118,-17,upper,65],
  rail:[2.726,-2.27,44,-26,upper,65],
  west:[4.418,-2.869,266,9,upper],
  upper:[-1.621,-4.421,0,5,upper,67],
  gallery:[-1.77,-11.164,5,11,upper,65],
  exhibit:[.737,-12.97,279,1,upper],
  print:[.168,-10.11,103,2,upper],
  arch:[.317,-20.136,340,11,upper,68],
  truss:[.392,-25.575,181,48,upper,72],
  ceiling:[-3.3,-23.3,355,41,upper],
  portal:[.641,-23.021,90,3,upper,73],
  msc:[4.638,-19.124,64,4,upper,63],
  ref:[4.24,-19.32,59.12,-8.631,upper,77.36,1.54,1.333],
  door:[2.877,-19.587,63.72,-7.64,upper,68.1,1.552,1.333],
  threshold:[3.414,-19.439,60.768,-8.192,upper,73.981,1.552,1.333],
  reverse:[11.6,-23.399,264,5,upper,67],
  view:[8.687,-24.414,118,17,upper,74],
  lectern:[10.323,-25.715,114,4,upper],
  window:[9.035,-22.943,92,36,upper,67],
  fan:[8.621,-22.881,252,62,upper,73],
  textile:[4.978,-20.086,104,-31,upper],
  classroom:[10.295,-23.172,320,11,upper],
  chairs:[7.271,-23.151,217,-19,upper,68],
  sofa:[6.709,-23.147,265,-10,upper],
  lounge:[.145,-31.024,14,6,upper],
  north:[-.056,-40.42,178,7,upper],
  reading:[-7.456,-22.14,103,15,upper,63],
  study:[-4.823,-22.07,237,-5,upper,69],
  cabinet:[.086,-34.991,287,-2,upper],
  hallway:[.89,-12.727,196,6,upper],
  descent:[-1.731,-3.439,74,-11,upper],
  stairwell:[6.585,-2.219,136,19,half],
  daylight:[-7.586,-22.213,270,24,upper]
};

async function mount({T,readCampus,unpack,getImage,loadPalette,Light,Terrace,loadCrowns,createRedGym,compact,afternoon,aa,guests,png,software}){
  const renderer=new T.WebGLRenderer({antialias:aa,preserveDrawingBuffer:true});
  document.body.appendChild(renderer.domElement);
  const lens=new T.PerspectiveCamera(64,1,.065,11200),scene=new T.Scene();
  // A wall crack or missing face will show through in bright magenta.
  scene.background=new T.Color(0xff00ff);
  const [world,palette,energy,trees]=await Promise.all([readCampus(),loadPalette(compact,afternoon),
    unpack(afternoon?'afternoon':'light'),getImage(afternoon?'treeline-late':'treeline',compact)]);
  const light=new Light(renderer,palette,0,world,energy);
  light.software=software;
  light.crowns=loadCrowns(light,trees);
  new Terrace(new T.Scene(),world,light);
  const start=performance.now();
  const room=await createRedGym({scene,renderer,world,light,compact,afternoon});
  const ms=Math.round(performance.now()-start);
  const hall=scene.children[0];
  let people,actors;
  const occupied=new Set();
  if(guests){
    const [{IndoorPeople},{People},{loadVisitors}]=await Promise.all([
      import('/src/indoor-people.js'),import('/src/people.js'),import('/src/visitor-library.js')
    ]);
    light.visitors=await loadVisitors(compact);
    people=new People(new T.Scene(),world,light);
    // Three conversational pairs at full-height work surfaces.
    const tables=[[0,2,6,10],[5,7,12,17],[12,14,3,14]];
    for(const [a,b]of tables){occupied.add(a);occupied.add(b)}
    actors=new IndoorPeople({...room,scene,floor:room.upper,tables},people)
  }
  const gl=renderer.getContext();
  const render=()=>{
    renderer.render(scene,lens);
    const {width,height}=renderer.domElement,data=new Uint8Array(width*height*4);
    gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,data);
    return data
  };
  const finish=()=>{
    actors?.dispose();
    for(const item of people?.geometry.values()||[])item.dispose();
    for(const visitor of light.visitors?.values()||[]){
      visitor.geometry.dispose();visitor.distant?.dispose();visitor.map.dispose();visitor.detail.dispose()
    }
    room.dispose();
    const result={remaining:scene.children.length,geometries:renderer.info.memory.geometries,
      textures:renderer.info.memory.textures};
    renderer.dispose();
    return result
  };
  const frame=async({spot,width,compare,late,time})=>{
    if(late!==light.afternoon)await light.setAfternoon(late);
    const W=width,H=Math.round(width/(spot.aspect||1.717));
    renderer.setSize(W,H);
    const r=Math.PI/180;
    lens.fov=spot.fov||64;lens.aspect=W/H;lens.updateProjectionMatrix();
    lens.position.set(spot.x,spot.eye,spot.z);
    lens.rotation.set(spot.pitch*r,-spot.yaw*r,0,'YXZ');
    room.tick(time,.016,lens);
    actors?.tick(time,.016,lens,compact?0:1);
    const t=performance.now(),pixels=render();
    const elapsed=Math.round(performance.now()-t);
    const {calls,triangles}=renderer.info.render;
    const url=renderer.domElement.toDataURL(png?'image/png':'image/jpeg',.962);
    let sum=0,sq=0,leaks=0,diff=0,hot=0;
    const gaps=[];
    const n=W*H;
    for(let i=0;i<pixels.length;i+=4){
      const R=pixels[i],G=pixels[i+1],B=pixels[i+2];
      const v=(R+G*2+B)/4;
      if(R>245&&G<10&&B>245){
        leaks++;
        if(gaps.length<12)gaps.push([(i/4)%W,H-1-Math.floor(i/(4*W))])
      }
      if(v>=253)hot++;
      sum+=v;sq+=v*v
    }
    if(compare){
      // Compare the entire frame against all rooms drawn. Only the
      // visibility mask changes, the pose and clock are held constant.
      hall.traverse(o=>{o.visible=true});
      const base=render();
      for(let i=0;i<base.length;i+=4)if(
        Math.abs(base[i]-pixels[i])>4||Math.abs(base[i+1]-pixels[i+1])>4||Math.abs(base[i+2]-pixels[i+2])>4
      )diff++
    }
    const mean=sum/n;
    return {url,elapsed,calls,triangles,leaks,diff,gaps:gaps.length?gaps:undefined,hot:+(100*hot/n).toFixed(2),mean:Math.round(mean),
      contrast:Math.round(Math.sqrt(sq/n-mean*mean)),blocked:room.blocked(spot.x,spot.z,.34,spot.y),area:room.areaAt(spot.x,spot.z,spot.y),error:gl.getError()}
  };
  window.visit={frame,finish};
  // The seated view uses the same eye relative to the seat as sitDown.
  const chairs=room.seats.map(({x,y,z,yaw},i)=>occupied.has(i)?null:{x,z,yaw,pitch:-11,y:room.upper,eye:y+.766});
  return {ms,seats:chairs.length,staff:room.staff.length,indoor:scene.children[0].name,chairs}
}

async function run(){
  const args=process.argv.slice(2),flag=name=>args.includes('--'+name);
  const names=args.filter(s=>!s.startsWith('--'));
  if(flag('all'))names.splice(0,names.length,'spawn','exit0',...Object.keys(views));
  if(!names.length&&!flag('seats'))names.push('spawn','doors','cross','upper','gallery','arch','ref','reverse','window','reading','north');
  const guests=flag('guests'),png=flag('png'),software=flag('software');
  const compact=flag('compact'),afternoon=flag('late'),compare=flag('compare'),aa=flag('aa');
  const width=Number(process.env.REDGYM_WIDTH||(flag('portrait')?390:944));
  const target=resolve(process.env.REDGYM_OUT||join(tmpdir(),'redgym-photos'));
  mkdirSync(target,{recursive:true});
  const pageSource=`<!doctype html><html><head><meta charset="utf-8"><link rel="icon" href="data:,"></head>
    <body><script type="module">
    import * as T from 'three';
    import {readCampus,unpack} from '/src/geo.js';
    import {getImage,loadPalette,Light} from '/src/light.js';
    import {loadCrowns} from '/src/treeline.js';
    import {Terrace} from '/src/terrace.js';
    import {createRedGym} from '/src/redgym.js';
    const start=${mount.toString()};
    window.ready=start({T,readCampus,unpack,getImage,loadPalette,Light,loadCrowns,Terrace,createRedGym,
      ...${JSON.stringify({compact,afternoon,aa,guests,png,software})}});
    </script></body></html>`;
  const port=Number(process.env.REDGYM_PORT||5291);
  const vite=await createServer({
    configFile:false,logLevel:'error',appType:'custom',cacheDir:join(target,'.vite'),
    server:{host:'127.0.0.1',port,strictPort:true,hmr:false,watch:null},
    plugins:[{name:'interior-frame',configureServer(server){
      server.middlewares.use(async(req,res,next)=>{
        if(req.url!=='/redqa.html')return next();
        try{
          res.setHeader('Content-Type','text/html');
          res.end(await server.transformIndexHtml(req.url,pageSource))
        }catch(error){next(error)}
      })
    }}]
  });
  let browser;
  try{
    await vite.listen();
    browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',
      args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist']});
    const tab=await browser.newPage({viewport:{width,height:Math.round(width/1.717)}});
    const errors=[];
    tab.on('pageerror',err=>{errors.push(err.message);console.error(err)});
    tab.on('console',message=>{
      if(message.type()!=='error')return;
      errors.push(message.text());
      console.error(message.text().slice(0,1000))
    });
    const endpoint='http://127.0.0.1:'+port;
    await tab.goto(endpoint+'/redqa.html',{timeout:60000});
    const {chairs,...summary}=await tab.evaluate(()=>window.ready);
    if(flag('seats'))chairs.forEach((p,i)=>{if(p)names.push('seat'+i)});
    assert.equal(summary.staff,0);
    assert.equal(summary.seats,36);
    console.log({compact,software,afternoon,target,...summary});
    const failures=[];
    for(const name of names){
      const p=views[name],d=exits[Number(name.slice(-1))];
      const seat=/^seat\d+$/.test(name)?chairs[Number(name.slice(4))]:null;
      const point=name==='spawn'?spawn:name.startsWith('exit')?d:seat;
      assert(point||p,'Unknown or occupied view '+name);
      const spot=point?{...point}:{...pose(...p),fov:p[5],aspect:p[7]};
      spot.y=redGymFloor(spot.x,spot.z,spot.y);
      spot.eye??=spot.y+(p?.[6]||1.65);
      if(flag('portrait'))spot.aspect=390/844;
      for(const late of flag('toggle')?[afternoon,!afternoon]:[afternoon]){
        const key=name+(late?'-late':'')+(compact?'-compact':'')+(flag('portrait')?'-portrait':'')+(guests?'-guests':'');
        const {url,...stats}=await tab.evaluate(arg=>window.visit.frame(arg),{
          spot,width,late,compare,time:Number(process.env.REDGYM_TIME||3.18)
        });
        writeFileSync(join(target,key+(png?'.png':'.jpg')),Buffer.from(url.split(',')[1],'base64'));
        console.log(key,JSON.stringify(stats));
        if(stats.blocked!==!!seat||stats.mean<18||stats.mean>241||stats.contrast<11||stats.leaks>3||
          stats.diff>3||stats.hot>27||stats.error||stats.calls>(guests?47:25)||stats.triangles>(guests?520000:125000))failures.push(key)
      }
    }
    const end=await tab.evaluate(()=>window.visit.finish());
    console.log('After release',end);
    assert.equal(end.remaining,0);assert.equal(end.geometries,0);
    assert.deepEqual(errors,[]);
    assert.deepEqual(failures,[])
  }finally{
    await browser?.close();
    await vite.close()
  }
}
if(process.argv.includes('--render'))await run();
else console.log('Use --render to capture indoor views with Chromium.')
