/**
 * Local visual regression. Run from the repository root.
 *
 *   node tests/rathskeller-live.mjs --render --compare spawn hall annex
 *   node tests/rathskeller-live.mjs --render --compact --late lake long
 *   node tests/rathskeller-live.mjs --render --compare --all
 *   node tests/rathskeller-live.mjs --render --compact --portrait --toggle spawn terrace
 *
 * The fixture runs the visit, stock camera and both lighting states
 * through the local Vite loader. No service or remote URL is required.
 */
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {createServer} from 'vite';
import {chromium} from 'playwright';
import {pose,spawn,counters,exits,floor} from '../src/rathskeller-plan.js';

// Local x,z,yaw,pitch and optional fov/eye height/aspect. The wide angle
// at the near side of the hall approximates UW's seated reference view.
const views={
  terrace:[12.5534,-2.271,182.2333,-1],
  north:[27.1745,-22.96,180.0633,-1],
  service:[11.68,10.982,48,-1],
  line:[9.78,7.292,91,3],
  gallery:[16.74,-20.3616,89.6333,-1],
  modern:[21.752,-13.661,311,-4],
  lounge:[20.162,-21.658,98,-5],
  long:[46.147,-21.732,264,-4],
  stacks:[29.681,-21.224,124,-4],
  taps:[36.523,-20.841,177,1],
  lake:[27.176,-23.611,353,4],
  trees:[18.898,-21.764,322,2],
  lawn:[53.041,-21.342,91,-5],
  west:[16.628,-8.683,291,3],
  corner:[15.77,-3.751,331,3],
  hall:[0,10.914,0,3],
  ref:[-7.237,9.281,57.4,-.93,84.1,1.236,1.505],
  center:[-.27,5.563,165,1],
  ceiling:[-.271,7.178,28,41],
  chair:[.059,4.089,136,-25],
  hearth:[5.862,10.505,173,-8],
  toast:[6.329,12.169,181,-1],
  lecture:[-6.364,12.118,180,-4],
  steps:[-.058,16.691,0,0],
  entrance:[-8.04,-3.6254,90.5833,-1],
  casement:[.746,-8.978,352,1],
  rotunda:[0,-4.877,0,-4],
  windows:[1.076,-6.367,341,2],
  annex:[-11.437,5.192,230,-2],
  pool:[-13.596,8.807,252,-6],
  bar:[-13.718,6.291,2,-4],
  bridge:[-8.647,7.34,269,-4],
  baize:[-13.393,7.044,93,-14],
  tapside:[-15.399,5.01,21,2]
};

async function mount({T,readCampus,unpack,loadPalette,Light,Terrace,loadCrowns,createRathskeller,compact,afternoon,aa}){
  const renderer=new T.WebGLRenderer({antialias:aa,preserveDrawingBuffer:true});
  document.body.appendChild(renderer.domElement);
  const lens=new T.PerspectiveCamera(64,1,.065,11200),scene=new T.Scene();
  // A wall crack or missing face will show through in bright magenta.
  scene.background=new T.Color(0xff00ff);
  const [world,palette,energy]=await Promise.all([readCampus(),loadPalette(compact,afternoon),
    unpack(afternoon?'afternoon':'light')]);
  const light=new Light(renderer,palette,0,world,energy);
  light.crowns=await loadCrowns(light);
  new Terrace(new T.Scene(),world,light);
  const start=performance.now();
  const room=await createRathskeller({scene,renderer,world,light,compact,afternoon});
  const ms=Math.round(performance.now()-start);
  const gl=renderer.getContext();
  const render=()=>{
    renderer.render(scene,lens);
    const {width,height}=renderer.domElement,data=new Uint8Array(width*height*4);
    gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,data);
    return data
  };
  const finish=()=>{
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
    const t=performance.now(),pixels=render();
    const elapsed=Math.round(performance.now()-t);
    const {calls,triangles}=renderer.info.render;
    const url=renderer.domElement.toDataURL('image/jpeg',.956);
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
      scene.traverse(o=>{o.visible=true});
      const base=render();
      for(let i=0;i<base.length;i+=4)if(
        Math.abs(base[i]-pixels[i])>4||Math.abs(base[i+1]-pixels[i+1])>4||Math.abs(base[i+2]-pixels[i+2])>4
      )diff++
    }
    const mean=sum/n;
    return {url,elapsed,calls,triangles,leaks,diff,gaps:gaps.length?gaps:undefined,hot:+(100*hot/n).toFixed(2),mean:Math.round(mean),
      contrast:Math.round(Math.sqrt(sq/n-mean*mean)),blocked:room.blocked(spot.x,spot.z),error:gl.getError()}
  };
  window.visit={frame,finish};
  return {ms,seats:room.seats.length,staff:room.staff.length,indoor:scene.children[0].name}
}

async function run(){
  const args=process.argv.slice(2),flag=name=>args.includes('--'+name);
  const names=args.filter(s=>!s.startsWith('--'));
  if(flag('all'))names.splice(0,names.length,...Object.keys(views),'spawn',...counters.map(c=>c.id),
    ...exits.map((_,i)=>'exit'+i));
  if(!names.length)names.push('spawn','ref','hall','toast','bar','annex','service','gallery','lake','taps',
    ...counters.map(c=>c.id));
  const compact=flag('compact'),afternoon=flag('late'),compare=flag('compare'),aa=flag('aa');
  const width=Number(process.env.RATH_WIDTH||(flag('portrait')?390:944));
  const target=resolve(process.env.RATH_OUT||join(tmpdir(),'mendota-room-photos'));
  mkdirSync(target,{recursive:true});
  const pageSource=`<!doctype html><html><head><meta charset="utf-8"><link rel="icon" href="data:,"></head>
    <body><script type="module">
    import * as T from 'three';
    import {readCampus,unpack} from '/src/geo.js';
    import {loadPalette,Light} from '/src/light.js';
    import {loadCrowns} from '/src/treeline.js';
    import {Terrace} from '/src/terrace.js';
    import {createRathskeller} from '/src/rathskeller.js';
    const start=${mount.toString()};
    window.ready=start({T,readCampus,unpack,loadPalette,Light,loadCrowns,Terrace,createRathskeller,
      ...${JSON.stringify({compact,afternoon,aa})}});
    </script></body></html>`;
  const port=Number(process.env.RATH_PORT||5276);
  const vite=await createServer({
    configFile:false,logLevel:'error',appType:'custom',cacheDir:join(target,'.vite'),
    server:{host:'127.0.0.1',port,strictPort:true,hmr:false,watch:null},
    plugins:[{name:'interior-frame',configureServer(server){
      server.middlewares.use(async(req,res,next)=>{
        if(req.url!=='/rathqa.html')return next();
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
    await tab.goto(endpoint+'/rathqa.html',{timeout:60000});
    const summary=await tab.evaluate(()=>window.ready);
    assert.equal(summary.staff,3);
    console.log({compact,afternoon,target,...summary});
    const failures=[];
    for(const name of names){
      const p=views[name],d=exits[Number(name.slice(-1))];
      const point=name==='spawn'?spawn:name.startsWith('exit')?d:counters.find(q=>q.id===name);
      assert(point||p,'Unknown view '+name);
      const spot=point?{...point,eye:floor+1.65}:{...pose(...p),fov:p[4],eye:floor+(p[5]||1.65),aspect:p[6]};
      if(flag('portrait'))spot.aspect=390/844;
      for(const late of flag('toggle')?[afternoon,!afternoon]:[afternoon]){
        const key=name+(late?'-late':'')+(compact?'-compact':'')+(flag('portrait')?'-portrait':'');
        const {url,...stats}=await tab.evaluate(arg=>window.visit.frame(arg),{
          spot,width,late,compare,time:Number(process.env.RATH_TIME||3.18)
        });
        writeFileSync(join(target,key+'.jpg'),Buffer.from(url.split(',')[1],'base64'));
        console.log(key,JSON.stringify(stats));
        if(stats.blocked||stats.mean<18||stats.mean>241||stats.contrast<11||stats.leaks>3||
          stats.diff>3||stats.hot>27||stats.error||stats.calls>25||stats.triangles>233000)failures.push(key)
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
