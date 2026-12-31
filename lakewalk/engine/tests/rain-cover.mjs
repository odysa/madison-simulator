import assert from 'node:assert/strict';
import * as T from 'three';
import {coverUniforms,updateCover,covered} from '../src/rain-cover.js';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Campus} from '../src/geo.js';
import {Batch} from '../src/mesh.js';
import {building} from '../src/architecture.js';
import {subdivide} from '../src/partitions.js';

const active=new Map(),u=coverUniforms(),game={
  stream:{active},camera:{position:new T.Vector3(0,1.6,0)},light:{u}
};
// The roof slopes east from 4 to 6 metres. A covered arcade has no floor
// above the ground and an open courtyard must stay exposed.
const roof=new T.BufferGeometry();
roof.setAttribute('position',new T.Float32BufferAttribute([-4,4,-5,4,6,-5,4,6,5,-4,4,5],3));
roof.setIndex([0,1,2,2,3,0]);
const group=new T.Group();
group.add(new T.Mesh(roof));
active.set('b1_0',{lod:0,node:group});
active.set('t1_0',{lod:0,node:new T.Mesh(new T.BoxGeometry(50,30,50))});
updateCover(game);
assert(covered(u,0,1,0));
assert(!covered(u,0,6,0));
assert(covered(u,3,5.3,0)&&!covered(u,-3,5.3,0));
assert(!covered(u,5,1,0));
assert(!covered(u,100,1,0));
const tex=u.rainCeiling.value;
const version=tex.version;
for(let i=0;i<55;i++)updateCover(game);
assert.equal(tex.version,version);
game.camera.position.x=6;
updateCover(game);
assert.equal(tex.version,version+1);
assert(covered(u,0,1,0));
active.clear();
for(let i=0;i<10;i++)updateCover(game);
assert(!covered(u,0,1,0));
// Cross the Langdon entrance using the actual subdivided Red Gym mesh.
const load=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const h=load('height');
const campus=new Campus(JSON.parse(load('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2));
const batch=new Batch();
building(batch,campus.buildings.find(([id])=>id===37804098),campus,0);
const redGym=subdivide(batch.mesh(new T.MeshBasicMaterial()),26);
active.set('b0_0',{node:redGym,lod:0});
game.camera.position.set(121,4,105);
updateCover(game);
assert(covered(u,121,4,102));
assert(!covered(u,121,4,108));
console.log('Cached roof depth, slopes, open sky, movement, streaming and the Red Gym entrance passed.');

// Optional browser validation with a running dev server. Count visible
// samples for an outdoor storm and under a roof above the particle volume.
if(process.env.URL){
  const {chromium}=await import('playwright');
  const browser=await chromium.launch({executablePath:process.env.CHROME,
    args:['--enable-unsafe-swiftshader','--no-sandbox','--disable-dev-shm-usage']});
  try{
    const page=await browser.newPage();
    await page.route(u=>u.pathname==='/src/main.js',r=>r.fulfill({contentType:'application/javascript',body:''}));
    await page.goto(process.env.URL);
    const counts=await page.evaluate(async()=>{
      const T=await import('/node_modules/three/build/three.module.js');
      const {updateParticles}=await import('/src/particles.js');
      const renderer=new T.WebGLRenderer(),gl=renderer.getContext();
      renderer.setSize(390,672);
      const camera=new T.PerspectiveCamera(65,390/672,.05,300);
      camera.position.set(0,1.65,0);
      const active=new Map();
      const g={camera,scene:new T.Scene(),compact:true,light:{u:{twilight:{value:0}}},world:{floor:()=>0},
        state:{mode:'walk',speed:0},wind:{x:5,z:0},canvas:renderer.domElement,settings:{},stream:{active},time:0};
      function count(weather){
        g.settings.weather=weather;
        for(let i=0;i<14;i++){g.time+=.05;updateParticles(g,.05)}
        renderer.render(g.scene,camera);
        const data=new Uint8Array(390*672*4);
        gl.readPixels(0,0,390,672,gl.RGBA,gl.UNSIGNED_BYTE,data);
        let lit=0;
        for(let i=0;i<data.length;i+=4)if(data[i]>25)lit++;
        return lit
      }
      const rain=count('rain'),snow=count('snow');
      const mesh=new T.Mesh(new T.BoxGeometry(32,.5,32).translate(0,13,0));
      active.set('b0',{node:mesh,lod:0});
      return {rain,snow,roofRain:count('rain'),roofSnow:count('snow'),error:gl.getError()}
    });
    console.log(counts);
    assert(counts.rain>2000&&counts.snow>650);
    assert.equal(counts.roofRain+counts.roofSnow+counts.error,0)
  }finally{await browser.close()}
}
