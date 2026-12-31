// CPU safety checks. --route replays State Street with real surveyed district
// packets. --browser compares complete WebGPU images with occlusion off/on.
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three/webgpu';
import {Batch} from '../src/mesh.js';
import {distantFacade} from '../src/landmark-distance.js';
import {CampusOcclusion} from '../src/webgpu/game-occlusion.js';

const camera=new T.PerspectiveCamera(64,16/9,.065,11200);
camera.coordinateSystem=T.WebGPUCoordinateSystem;
camera.updateProjectionMatrix();
const scene=new T.Scene(),test=new CampusOcclusion();
const source=distantFacade({solid:new T.ShaderMaterial(),u:{}},true,null);
function panel(z,tag=0,x=0,width=12){
  const batch=new Batch();
  batch.panel(x,0,z,width,8,0xffffff,tag);
  const m=batch.mesh(source);
  m.name='b-1_2';scene.add(m);
  return m
}
const front=panel(-6,-54),back=panel(-33,-3);
const begin=(cam=camera)=>test.begin(scene,cam,491,277);
const skip=(m,cam=camera,s=scene)=>test.reject(m,s,cam,m.geometry,m.material);
for(const dx of [0,-.5,.5])for(const dy of [0,-.5,.5]){
  camera.projectionMatrix.elements[8]=dx*2/491;camera.projectionMatrix.elements[9]=dy*2/277;
  begin();assert.equal(skip(front),false);assert.equal(skip(back),true);
  assert.equal(skip(back,camera.clone()),false);
  assert.equal(skip(back,camera,new T.Scene()),false);
  test.end();assert.equal(skip(back),false);
  begin();assert.equal(skip(back),false,'stale coverage');
  begin();assert.equal(skip(front),false);
  assert.equal(skip(panel(-33,-3,31,4)),false,'silhouette seam')
}
camera.updateProjectionMatrix();
for(const tag of [-56,-53,-52,-51,-50,-29,-26,-16,-15,-14,-13,-12,-1,7,16,21,27,52,128]){
  begin();assert.equal(skip(panel(-6,tag)),false);assert.equal(skip(back),false,'masked tile '+tag)
}
for(const edit of [
  m=>m.onBeforeRender=()=>{},m=>m.onAfterRender=()=>{},m=>m.material.transparent=true,
  m=>m.material.depthWrite=false,m=>m.material.side=T.FrontSide,m=>m.material.polygonOffset=true,
  m=>m.count=0,m=>m.occlusionTest=true,m=>m.material.vertexShader='custom shader',
  m=>m.geometry.setDrawRange(0,3),m=>m.geometry.addGroup(0,3),m=>m.name='Mirror',
  m=>m.matrixWorld.makeTranslation(0,0,.1),m=>m.geometry.attributes.tile.setX(3,-12),
  m=>m.geometry.attributes.position.setX(3,0)
]){
  const wall=panel(-6);
  wall.material=source.clone();
  edit(wall);begin();assert.equal(skip(wall),false);assert.equal(skip(back),false)
}
begin();skip(front);
back.onBeforeRender=()=>{};
assert.equal(skip(back),false);
delete back.onBeforeRender;
assert.equal(skip(panel(-33,21)),false,'moving flag');
assert.equal(skip(panel(-.04,0)),false,'near clip');
assert.equal(skip(panel(-33,0,1000)),true,'offscreen bound');
assert.equal(test.clipped,1);
const mutable=panel(-6);
begin();skip(mutable);assert.equal(skip(back),true);
mutable.geometry.attributes.position.needsUpdate=true;
begin();skip(mutable);assert.equal(skip(back),false,'changed wall');
for(const tag of ['campusWarmup','campusSun']){
  camera.userData[tag]=true;begin();skip(front);assert.equal(skip(back),false);
  delete camera.userData[tag]
}
scene.overrideMaterial=new T.MeshBasicMaterial();
begin();skip(front);assert.equal(skip(back),false);
scene.overrideMaterial=null;
const doorway=[panel(-6,-54,-3,5.99),panel(-6,-54,3,5.99)];
begin();doorway.forEach(m=>skip(m));
assert.equal(skip(back),false,'subpixel slit');
begin();skip(panel(-.03,-54));assert.equal(skip(back),false,'occluder inside near plane');
const crossing=new Batch();
crossing.quad([-4,-3,2],[4,-3,-7],[4,3,-7],[-4,3,2],0x687973,-54);
const angled=crossing.mesh(source);
angled.name='b2_0';scene.add(angled);
begin();skip(angled);
assert(test.walls>0,'valid area of wall crossing the eye plane was lost');
assert.equal(skip(panel(-30,-3,27,3)),false,'wall overextended at clipped edge');
begin();skip(panel(-40,-54));assert.equal(skip(back),false,'nearer target');
begin();skip(panel(-32.9,-54));assert.equal(skip(back),false,'nearly coincident depths');
const zoomed=camera.clone();
zoomed.zoom=4;zoomed.updateProjectionMatrix();
begin(zoomed);skip(front,zoomed);assert.equal(skip(back,zoomed),true);
const reflected=camera.clone();reflected.projectionMatrix.elements[2]=.07;
begin(reflected);skip(front,reflected);assert.equal(skip(back,reflected),false);
test.end();
// Independent segment/plane oracle. For an accepted depth rejection,
// every corner ray must intersect the front rectangle, including oblique
// projections, tilted cameras and walls partly behind the eye.
let sample=17413,inside=0,empty=0;
const random=()=>((sample=Math.imul(sample,1664525)+1013904223>>>0)/4294967296);
const hit=new T.Vector3(),edgeVector=new T.Vector3();
for(let i=0;i<280;i++){
  const x=random()*6-3,z=-3-random()*9,depth=-24-random()*43;
  const a=new T.Vector3(x-7,-5,z+random()*13);
  const b=new T.Vector3(x+7,-5,z-random()*9);
  const c=b.clone();c.y=5;
  const d=a.clone();d.y=5;
  const batch=new Batch();
  batch.quad(a.toArray(),b.toArray(),c.toArray(),d.toArray(),0xc98b74,-3);
  const wall=batch.mesh(source);
  wall.name='b-14_97';scene.add(wall);
  const card=panel(depth,-54,random()*36-18,random()*5+1);
  camera.position.set(random()*4-2,random()*3-1.5,0);
  camera.rotation.set(random()*.36-.18,random()*.44-.22,random()*.1-.05,'YXZ');
  camera.updateMatrixWorld();
  camera.projectionMatrix.elements[8]=(random()-.5)*2/491;
  camera.projectionMatrix.elements[9]=(random()-.5)*2/277;
  begin();assert(!skip(wall));
  if(skip(card)&&!test.clipped){
    const plane=new T.Plane().setFromCoplanarPoints(a,b,c);
    edgeVector.subVectors(b,a);
    const p=card.geometry.attributes.position;
    for(let j=0;j<p.count;j++){
      const line=new T.Line3(camera.position,new T.Vector3().fromBufferAttribute(p,j));
      assert(plane.intersectLine(line,hit));
      assert(hit.y>=-5&&hit.y<=5);
      const along=hit.sub(a).dot(edgeVector)/edgeVector.lengthSq();
      assert(along>=0&&along<=1)
    }
    inside++
  }else empty++;
  scene.remove(wall,card);
  test.end()
}
assert(inside>30&&empty>30);
console.log('Conservative building occlusion, clipping, openings and callback checks passed',{inside,empty});

if(process.argv.includes('--route')){
  const {Campus}=await import('../src/geo.js');
  const {WorldStream}=await import('../src/stream.js');
  const {districtPacket}=await import('../src/district-packets.js');
  const load=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
  const h=load('height'),w=new Campus(JSON.parse(load('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2));
  const q=Number(process.env.Q||0),light={solid:source,u:{highQuality:{value:q}}};
  const outdoor=new T.Scene(),stream=new WorldStream(outdoor,w,light,q);
  const vp=new T.Matrix4(),frustum=new T.Frustum(),all=[],point=new T.Vector3();
  const x=324.8,z=241.8,heading=81*Math.PI/180;
  stream.schedule(x,z);
  for(const job of stream.jobs)if(job.kind==='b'){
    if(job.lod<2){
      const transfer=[];
      job.packet=structuredClone(districtPacket(job,w,transfer),{transfer})
    }
    stream.build(job);
    stream.active.get(job.id).node?.traverse(m=>{if(m.isMesh)all.push(m)})
  }
  outdoor.updateMatrixWorld();
  camera.near=.25;camera.updateProjectionMatrix();
  const costs=[];
  let draws=0,triangles=0,rejected=0,clipped=0,skipped=0,probes=0,raster=0;
  const f=new CampusOcclusion();
  for(let j=0;j<=40;j++){
    const t=j/40,X=x+Math.sin(heading)*t*.8,Z=z-Math.cos(heading)*t*.8;
    camera.position.set(X,w.floor(X,Z)+1.71,Z);
    camera.rotation.set(-2*Math.PI/180,-(81+22*t)*Math.PI/180,0,'YXZ');camera.updateMatrixWorld();
    vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(vp,camera.coordinateSystem);
    const list=all.filter(o=>frustum.intersectsObject(o)).map(o=>({o,g:o.geometry,
      z:point.copy(o.geometry.boundingSphere.center).applyMatrix4(vp).z})).sort((a,b)=>a.z-b.z||a.o.id-b.o.id);
    const run=()=>{
      f.begin(outdoor,camera,1280,720);
      let count=0;
      for(const {o,g} of list)if(f.reject(o,outdoor,camera,g,o.material))count+=g.index.count/3;
      f.end();return count
    };
    if(j===0)for(let k=0;k<50;k++)run();
    const n=run();
    const start=performance.now();
    for(let k=0;k<12;k++)run();
    costs.push((performance.now()-start)/12);
    skipped+=n;draws+=list.length;rejected+=f.rejected;clipped+=f.clipped;
    probes+=f.probes;raster+=f.rasterCells;
    for(const {g} of list)triangles+=g.index.count/3
  }
  stream.clear();
  assert(rejected>clipped,'no occluded buildings');
  assert(skipped>0&&skipped<triangles);
  costs.sort((a,b)=>a-b);
  console.log({q,draws,triangles,rejected,clipped,skipped,raster,probes,
    medianPassMs:costs[20],p95PassMs:costs[38]})
}

if(process.argv.includes('--browser')){
  const {chromium}=await import('playwright');
  const browser=await chromium.launch({
    executablePath:process.env.CHROME||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
    args:['--enable-features=Vulkan','--use-vulkan=swiftshader','--disable-vulkan-surface','--enable-unsafe-webgpu','--use-angle=swiftshader','--enable-unsafe-swiftshader']
  });
  try{
    const page=await browser.newPage(),errors=[];
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,900))});
    page.on('pageerror',err=>errors.push(err.message));
    if(process.argv.includes('--verbose'))page.on('console',m=>console.log(m.text().slice(0,550)));
    await page.route('http://localhost/**',r=>{
      const path=new URL(r.request().url()).pathname;
      if(path==='/')return r.fulfill({body:'<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.webgpu.js","three/webgpu":"/node_modules/three/build/three.webgpu.js","three/tsl":"/node_modules/three/build/three.tsl.js"}}</script>',
        contentType:'text/html'});
      if(/^\/src\/[\w/-]+\.(js|json)$/.test(path)||/^\/node_modules\/three\/build\/three\.(webgpu|tsl|nodes|core)\.js$/.test(path))
        return r.fulfill({path:'.'+path,contentType:path.endsWith('.js')?'text/javascript':'application/json'});
      return r.fulfill({status:404,body:''})
    });
    await page.goto('http://localhost/');
    const result=await page.evaluate(async()=>{
      const T=await import('three/webgpu');
      const {Batch}=await import('/src/mesh.js');
      const {Light}=await import('/src/light.js');
      const {distantFacade}=await import('/src/landmark-distance.js');
      const {registerGlazing}=await import('/src/building-glazing.js');
      const {gameMaterials}=await import('/src/webgpu/game-materials.js');
      const {CampusOcclusion}=await import('/src/webgpu/game-occlusion.js');
      const adapter=await navigator.gpu.requestAdapter(),device=await adapter.requestDevice();
      device.pushErrorScope('validation');
      const r=new T.WebGPURenderer({device});
      await r.init();
      const width=257,height=145;
      const scene=new T.Scene(),cam=new T.PerspectiveCamera(64,width/height,.065,11200);
      cam.coordinateSystem=T.WebGPUCoordinateSystem;cam.updateProjectionMatrix();
      cam.updateMatrixWorld();
      const pixels=new Uint8Array(76*4).fill(255);
      const palette=new T.DataArrayTexture(pixels,1,1,76);
      palette.minFilter=palette.magFilter=T.LinearFilter;palette.needsUpdate=true;
      const light=new Light(r,palette,0),u=light.u;
      u.shadeOn.value=0;u.outsideMap.value=null;
      const mask=new T.DataTexture(new Uint8Array([255,255,255,0]),1,1);mask.minFilter=mask.magFilter=T.LinearFilter;mask.needsUpdate=true;
      const source=distantFacade(light,true,mask);
      scene.add(new T.DirectionalLight(),new T.HemisphereLight());
      const translate=gameMaterials(),f=new CampusOcclusion();
      let on=false,calls=0;
      const before=source.onBeforeRender;
      source.onBeforeRender=function(...args){calls++;before.apply(this,args)};
      r.setRenderObjectFunction((o,s,c,g,m,...rest)=>{
        m.onBeforeRender(r,s,c,g,o,rest[0]);
        if(on&&f.reject(o,s,c,g,m))return;
        r.renderObject(o,s,c,g,translate(o,m,true),...rest)
      });
      const target=new T.RenderTarget(width,height);
      r.setRenderTarget(target);r.setClearColor(0,0);
      function mesh(batch,id){
        const o=registerGlazing(batch.mesh(source));
        o.name=id;scene.add(o);return o
      }
      const wall=new Batch();
      wall.panel(-3.8,0,-6,6.4,9,0xc3a490,-54);
      wall.panel(3.8,0,-6,6.4,9,0xd8c8a6,-3);
      wall.panel(0,2.25,-6,1.2,3,0x8b91a4,-13);
      // Glyph is completely cut out in this atlas. The wall behind the
      // narrow opening must remain visible, even adjacent to the jamb.
      wall.panel(0,0,-5.99,1.2,1.5,0x476db4,-12);
      mesh(wall,'b0_0');
      const jamb=new Batch();
      jamb.panel(0,0,-30,10,9,0xfe3939,-3);
      mesh(jamb,'b0_1');
      for(const x of [-16,16]){
        const back=new Batch();
        back.panel(x,0,-30,10,8,0x32d45b,-3);
        mesh(back,x<0?'b-1_0':'b1_0')
      }
      const clip=new Batch();
      clip.quad([-3,-4,-.04],[3,-4,-6],[3,4,-6],[-3,4,-.04],0xabc193,-3);
      const edge=mesh(clip,'b0_2');
      let checks=0,skips=0,seen=0,seasons=0,last;
      async function frame(enabled){
        on=enabled;calls=0;
        if(on)f.begin(scene,cam,width,height);
        try{r.render(scene,cam)}finally{f.end()}
        return r.readRenderTargetPixelsAsync(target,0,0,width,height)
      }
      for(const winter of [false,true]){
        u.foliageYear.value.set(winter?1:0,0,0,winter?1:0);
        u.climate.value.set(winter?.4:0,winter?.45:0,winter?.92:0,winter?1:0);
        for(const [x,dx,dy,near] of [[0,0,0,false],[.04,.47,-.49,false],[-.8,-.49,.47,false],[0,.5,.5,true]]){
          edge.visible=near;
          cam.position.x=x;cam.updateMatrixWorld();cam.updateProjectionMatrix();
          cam.projectionMatrix.elements[8]+=dx*2/width;cam.projectionMatrix.elements[9]+=dy*2/height;
          const reference=await frame(false),expected=calls,actual=await frame(true);
          if(calls!==expected)throw Error('Skipped facade callback');
          const k=actual.findIndex((v,i)=>reference[i]!==v);
          if(k>=0)throw Error('Occlusion changed pixel '+Math.floor(k/4)+' on frame '+checks);
          const lit=actual.filter((v,i)=>i%4===0&&v>0).length;
          if(lit<400)throw Error('Blank frame '+checks+', calls '+calls+', tested '+f.tested+', skipped '+f.rejected+', '+(await device.popErrorScope())?.message);
          if(!near&&x===0){
            const center=4*(Math.floor(width/2)+width*Math.floor(height/2));
            if(actual[center]<=actual[center+1])throw Error('Door is blocked');
            if(last&&last.some((v,i)=>actual[i]!==v))seasons++;
            last=actual
          }
          seen+=lit;checks++;skips+=f.rejected
        }
      }
      r.setRenderTarget(null);target.dispose();r.dispose();
      return {checks,seen,skips,seasons,error:(await device.popErrorScope())?.message}
    });
    assert.deepEqual(errors,[]);
    assert.equal(result.error,undefined);
    assert(result.skips>0&&result.seasons>0);
    console.log(result)
  }finally{await browser.close()}
}
