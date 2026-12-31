// CPU only. --sweep covers three tiers and rotated/zoomed views.
// --places covers every saved view at Q1. JSON=1 emits per-pass counters.
// Count indexed triangles actually offered to the backend, not FPS.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus,random} from '../src/geo.js';
import {WorldStream} from '../src/stream.js';
import {PLACES} from '../src/places.js';
import {districtPacket} from '../src/district-packets.js';
import {registerTree,updateCanopy} from '../src/near-canopy.js';
import {twigRadius} from '../src/leaf-range.js';
import {trimTree} from '../src/tree-view.js';
import {GroundView,patchView} from '../src/ground-view.js';
import {Weather} from '../src/weather.js';
import {Light} from '../src/light.js';
import {followSun} from '../src/light-grid.js';

const load=k=>gunzipSync(readFileSync(new URL('../public/world/'+k+'.gz',import.meta.url)));
const h=load('height'),w=new Campus(JSON.parse(load('campus')),new Int16Array(h.buffer,h.byteOffset,h.byteLength/2));
const sweep=process.argv.includes('--sweep');
const u={highQuality:{value:1}},shader=()=>new T.ShaderMaterial({uniforms:u});
const light={solid:shader(),plants:shader(),plantDepth:shader(),crowns:shader(),u};
const scene=new T.Scene(),stream=new WorldStream(scene,w,light,1);
scene.clear(); // Exclude the permanent, non-tree skyline.
stream.walk.update=()=>{};
const m4=new T.Matrix4(),vertex=new T.Vector3(),eye=new T.Vector3(),origin=new T.Vector3();
const count={instances:0,rejected:0,triangles:0};
const fr=new T.Frustum();

// A whole-patch decision must produce exactly the same draw, compacted
// buffers and pending uploads as testing every origin, including a return
// from a partial draw to empty and back to full.
{
  const r=random(314159),view=new GroundView(),cam=new T.PerspectiveCamera();
  const exact={sees:view.sees.bind(view)},empty=new Map();
  for(const q of [0,1,2])for(const kind of [1,2,3]){
    const lawn=kind===2,n=64,offset=lawn?12:0;
    const source=new Float32Array(16*n),tint=new Float32Array(3*n);
    for(let i=0;i<n;i++){
      source.set([r()*4-2,r()*1.6+.2,r()*3-1.5],16*i+offset);
      tint[3*i]=i
    }
    function build(){
      const Layout=lawn?T.InstancedBufferAttribute:T.InstancedInterleavedBuffer;
      const data=new Layout(source.slice(),16);
      const color=new T.InstancedBufferAttribute(tint.slice(),3);
      const g={instanceCount:n,attributes:{leafOrigin:{data}}};
      const mesh={count:n,instanceMatrix:data,instanceColor:color,children:[{geometry:g}]};
      return {patch:patchView(mesh,kind,q),size:()=>lawn?mesh.count:g.instanceCount,buffers:lawn?[data,color]:[data]}
    }
    const a=build(),b=build();
    for(let i=0;i<96;i++){
      const fixed=i%8<3;
      cam.position.set(fixed?0:r()*20-10,fixed?1:r()*9-3,fixed?4:r()*20-10);
      cam.rotation.set(fixed?0:r()*2-1,fixed?[Math.PI/2,Math.PI,0][i%8]:r()*6.28,fixed?0:r()-.5,'YXZ');
      cam.fov=fixed?75:12+r()*97;cam.aspect=fixed?1.7:.4+r()*2;
      cam.updateProjectionMatrix();cam.updateMatrixWorld();
      view.render(empty,cam,!!(i&1));
      a.patch.apply(view);b.patch.apply(exact);
      assert.equal(a.size(),b.size());
      if(i===0)assert(a.size()>0&&a.size()<n);
      if(i===1)assert.equal(a.size(),0);
      if(i===2)assert.equal(a.size(),n);
      for(let j=0;j<a.buffers.length;j++){
        const u=a.buffers[j],v=b.buffers[j];
        assert.deepEqual(u.array,v.array);
        assert.deepEqual(u.updateRanges,v.updateRanges);
        if(i%3===0){u.clearUpdateRanges();v.clearUpdateRanges()}
      }
    }
  }
}

// A stationary camera can expose more ground on resize or roll. Retain
// compacted buffers across small steps, but include both ends of a turn.
{
  const view=new GroundView(),cam=new T.PerspectiveCamera(64,.5,.1,80);
  cam.position.y=1.7;
  const mesh=new T.InstancedMesh(new T.PlaneGeometry(),light.solid,1);
  mesh.setMatrixAt(0,new T.Matrix4().makeTranslation(8.3,0,-6));
  mesh.setColorAt(0,new T.Color());
  const patch=patchView(mesh,2,2),cells=new Map([[0,mesh]]);
  let passes=0;
  mesh.userData.patch=patch;
  const apply=patch.apply;
  patch.apply=v=>{passes++;apply(v)};
  const draw=()=>{
    cam.updateProjectionMatrix();cam.updateMatrixWorld();
    view.render(cells,cam,false);
    return mesh.count
  };
  assert.equal(draw(),0);
  cam.position.x=.4;cam.rotation.y=.04;
  assert.equal(draw(),0);
  assert.equal(passes,1);
  cam.aspect=2;assert.equal(draw(),1);
  cam.zoom=6;assert.equal(draw(),0);
  cam.zoom=1;assert.equal(draw(),1);
  cam.rotation.z=Math.PI/2;
  assert.equal(draw(),0);
  assert.equal(passes,5);
  cam.position.x=1.13;draw();assert.equal(passes,5);
  // A new cell uses the same frustum as its neighbours, including the
  // motion margin. Refresh both once the camera leaves that margin.
  let arrivals=0;
  cells.set(1,{userData:{patch:{apply(){arrivals++}}}});
  view.changed=true;draw();assert.equal(arrivals,1);assert.equal(passes,5);
  cam.position.x=1.17;draw();assert.equal(passes,6);assert.equal(arrivals,2);
  mesh.dispose();mesh.geometry.dispose()
}

// A patch can be outside Three's frustum for several changes. Keep the
// pending writes for both attributes even when the next draw is shorter.
{
  const mesh=new T.InstancedMesh(new T.PlaneGeometry(),light.solid,8);
  for(let i=0;i<8;i++){
    mesh.setMatrixAt(i,new T.Matrix4().makeTranslation(i,0,0));
    mesh.setColorAt(i,new T.Color(i,1,1))
  }
  const patch=patchView(mesh,2,2);
  const ranges=(start,n)=>{
    for(const a of [mesh.instanceMatrix,mesh.instanceColor]){
      assert.deepEqual(a.updateRanges,n?[{start:start*a.itemSize,count:n*a.itemSize}]:[])
    }
  };
  patch.apply({sees:x=>x<6&&x!==3});ranges(3,2);
  patch.apply({sees:x=>x===0||x===2});ranges(1,4);
  mesh.instanceMatrix.clearUpdateRanges();mesh.instanceColor.clearUpdateRanges();
  patch.apply({sees:x=>x===0});
  patch.apply({sees:x=>x===0||x===2});ranges(0,0);
  patch.apply(null);ranges(1,4);
  assert.equal(mesh.count,8);
  for(let i=0;i<8;i++){
    assert.equal(mesh.instanceMatrix.array[16*i+12],i);
    assert.equal(mesh.instanceColor.array[3*i],i)
  }
  mesh.dispose();mesh.geometry.dispose()
}

// A bank seen only below the waterline must survive the mirror pass.
{
  const view=new GroundView(),cam=new T.PerspectiveCamera(22,1,.1,80);
  cam.position.y=2;cam.rotation.x=-Math.atan(1.5);cam.updateMatrixWorld();
  const mesh=new T.InstancedMesh(new T.PlaneGeometry(),light.solid,1);
  mesh.setMatrixAt(0,new T.Matrix4().makeTranslation(0,4,-4));
  mesh.setColorAt(0,new T.Color());
  mesh.userData.patch=patchView(mesh,2,2);
  const cells=new Map([[0,mesh]]);
  view.render(cells,cam,false);assert.equal(mesh.count,0);
  view.render(cells,cam,true);assert.equal(mesh.count,1);
  // Check the longest living grass strip at each tier as the camera
  // approaches the limit for reuse. See the life cutoff in meadow.js.
  cam.rotation.x=0;
  for(let q=0;q<3;q++){
    const reach=7.44+1.54*q;
    const d=.90*reach;
    const life=distance=>1-T.MathUtils.smoothstep(distance,.393*reach,reach);
    assert(life(d+.74)<.063&&life(d)>.063);
    mesh.setMatrixAt(0,new T.Matrix4().makeTranslation(0,2,-(d+.74)));
    mesh.count=1;mesh.userData.patch=patchView(mesh,2,q);
    cam.position.z=0;cam.updateMatrixWorld();view.changed=true;
    view.render(cells,cam,false);assert.equal(mesh.count,1);
    cam.position.z=-.74;cam.updateMatrixWorld();
    view.render(cells,cam,false);assert.equal(mesh.count,1);
    cam.position.z=.8;cam.updateMatrixWorld();
    view.render(cells,cam,false);assert.equal(mesh.count,0)
  }
  mesh.dispose();mesh.geometry.dispose()
}

// The callback must leave externally selected ranges and transformed
// geometry alone. Reuse the camera while changing only its projection.
{
  const cam=new T.PerspectiveCamera(62,1,.1,120),g=new T.BoxGeometry(1,1,1,8,8,8);
  g.translate(8,0,-3);g.computeBoundingSphere();
  const m=trimTree(new T.Mesh(g,light.solid));
  function draw(expected){
    const prior={...g.drawRange};
    m.onBeforeRender(null,scene,cam,g,m.material);
    assert.equal(g.drawRange.count,expected);
    m.onAfterRender(null,scene,cam,g,m.material);
    assert.deepEqual(g.drawRange,prior)
  }
  draw(0);
  cam.fov=165;cam.updateProjectionMatrix();draw(Infinity);
  cam.fov=62;cam.updateProjectionMatrix();draw(0);
  m.matrixWorld.makeTranslation(-8,0,0);draw(Infinity);
  m.matrixWorld.identity();g.setDrawRange(3,6);draw(6);
  g.dispose()
}

// Every interpolated position lies between its blade and petiole endpoints.
// Guard against future templates growing past the conservative local bounds.
for(let species=0;species<3;species++){
  const node=new T.Group();
  const tips=Array.from({length:15},(_,variant)=>({variant,shade:[1,1,1],m:new T.Matrix4()}));
  registerTree(node,[0,0],species,tips,light);
  updateCanopy(new Map([[0,{node,lod:0}]]),0,0,2);
  assert.equal(node.children.length,15);
  for(const [index,m]of node.children.entries()){
    const {position,hinge,tile,uv}=m.geometry.attributes;
    const small=(index>=6&&index<9)||index>=12;
    const sphere=m.geometry.boundingSphere;
    for(let i=0;i<position.count;i++){
      assert(sphere.distanceToPoint(vertex.fromBufferAttribute(hinge,i))<1e-7);
      const code=tile.getX(i),paired=code-Math.floor(code+.5)>.125;
      if(code>.5)assert(Math.abs(uv.getX(i)-.5)<.501&&Math.abs(uv.getY(i))<1.001,'outgrown flutter bound');
      assert.equal(paired,index>=3);
      if(paired)assert.equal(code%1>.3125,small)
    }
  }
}

// Independent rejection test per triangle. All vertices must be outside
// one common clip plane despite any wind at the authored UV coordinates.
function checkIndices(g,start,end){
  const p=g.attributes.position.array,idx=g.index.array;
  count.triangles+=(end-start)/3;
  for(let i=start;i<end;i+=3){
    const a=idx[i]*3,b=idx[i+1]*3,c=idx[i+2]*3;
    let safe=false;
    for(const {normal:{x,y,z},constant} of fr.planes){
      const cut=-constant-.10;
      if(p[a]*x+p[a+1]*y+p[a+2]*z<cut&&p[b]*x+p[b+1]*y+p[b+2]*z<cut&&p[c]*x+p[c+1]*y+p[c+2]*z<cut){safe=true;break}
    }
    assert(safe,'removed a potentially visible branch')
  }
}
function checkInstances(m,end,cam,metrics){
  const {position,hinge,tile}=m.geometry.attributes;
  const code=tile.getX(0),paired=code-Math.floor(code+.5)>.125,q=u.highQuality.value;
  const lens=Math.max(1,Math.min(8,cam.projectionMatrix.elements[5]*.625));
  const limit=paired?twigRadius(q,lens,code%1>.3125)+1.897:13+3.6*q;
  eye.setFromMatrixPosition(cam.matrixWorld);
  for(let i=m.count;i<end;i++){
    m.getMatrixAt(i,m4);count.instances++;
    if(origin.setFromMatrixPosition(m4).distanceTo(eye)>limit+.01){
      metrics.faded+=m.geometry.index.count/3;
      continue
    }
    let mask=63;
    for(const src of [position,hinge])for(let j=0;j<src.count;j++){
      vertex.fromBufferAttribute(src,j).applyMatrix4(m4);
      for(let k=0;k<6;k++)if(mask&(1<<k)&&fr.planes[k].distanceToPoint(vertex)>=-.104)mask&=~(1<<k)
    }
    assert(mask,'removed a potentially visible leaf');
    count.rejected++
  }
}

// Distinct referenced vertices per draw. This is a workload estimate,
// not a prediction of a particular GPU's post-transform cache.
const totals=new WeakMap();
function referenced(g,a,n){
  if(!n)return 0;
  const full=n===g.index.count;
  if(full&&totals.has(g))return totals.get(g);
  const marked=new Uint8Array(g.attributes.position.count),idx=g.index.array;
  let total=0;
  for(let i=a;i<a+n;i++){
    const k=idx[i];
    if(!marked[k]){marked[k]=1;total++}
  }
  if(full)totals.set(g,total);
  return total
}

// Mirror and shadow passes share the live meshes. Restoring the complete
// ranges after each draw also protects the worker that copies ray sources.
function pass(cam,kind){
  fr.setFromProjectionMatrix(m4.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
  const metrics={before:0,after:0,calls:0,draws:0,vertices:0,keptVertices:0,staticSaved:0,shootSaved:0,faded:0};
  scene.traverseVisible(m=>{
    if(!m.isMesh||!cam.layers.test(m.layers)||m.frustumCulled&&!fr.intersectsObject(m))return;
    const g=m.geometry,ind=g.index.count,n=m.isInstancedMesh?m.count:1;
    const mat=kind==='shadow'?m.userData.depth||light.solid:m.material;
    assert.equal(g.drawRange.start,0);assert.equal(g.drawRange.count,Infinity);
    const id=g.id;
    m.onBeforeRender(null,scene,cam,g,mat,null);
    const actual=m.isInstancedMesh?m.count:1,start=g.drawRange.start,size=Math.min(g.drawRange.count,ind-start);
    assert(start>=0&&size>=0&&start+size<=ind&&start%3===0&&size%3===0&&actual>=0&&actual<=n);
    metrics.before+=n*ind/3;metrics.after+=actual*size/3;
    metrics.vertices+=n*referenced(g,0,ind);metrics.keptVertices+=actual*referenced(g,start,size);
    // Three skips zero-instance draws, but may still submit an empty index range.
    metrics.calls++;metrics.draws+=Number(actual>0);
    if(m.isInstancedMesh){
      checkInstances(m,n,cam,metrics);metrics.shootSaved+=(n-actual)*size/3
    }else{
      checkIndices(g,0,start);checkIndices(g,start+size,ind);metrics.staticSaved+=(ind-size)/3
    }
    m.onAfterRender(null,scene,cam,g,mat,null);
    assert.equal(m.geometry.id,id);
    assert.equal(g.drawRange.start,0);assert.equal(g.drawRange.count,Infinity);
    if(m.isInstancedMesh)assert.equal(m.count,n)
  });
  assert(metrics.draws<=metrics.calls&&metrics.keptVertices<=metrics.vertices);
  assert.equal(metrics.staticSaved+metrics.shootSaved,metrics.before-metrics.after);
  return metrics
}
function sunlight(cam,q,late){
  const sun=new T.Vector3(),c=new T.OrthographicCamera(-36,36,36,-36,1,270);
  Light.prototype.orient.call({sun},late);c.layers.set(1);
  const step=(n,s)=>Math.round(n/s)*s,{x,y,z}=cam.position;
  const width=[1536,2048,3072][q];
  followSun(c,{width,height:width},sun,step(x,9),step(y,6),step(z,9),140);
  return pass(c,'shadow')
}
function reflected(cam,q){
  const v=()=>new T.Vector3();
  const weather={water:{position:v()},leaves:{update(){}},forward:v(),look:v(),area:{visible:()=>true},
    waterUniforms:{mirrorVP:{value:new T.Matrix4()},hasMirror:{value:0}},mirrorCam:new T.PerspectiveCamera(),
    clip:new T.Plane(),plane:new T.Vector4(),point:new T.Vector4()};
  let tally;
  Weather.prototype.reflect.call(weather,{getRenderTarget(){},setRenderTarget(){},render(_,c){tally=pass(c,'mirror')}},scene,cam,0,q,true);
  return tally
}

function run(id,q,turn,zoom,worker){
  stream.clear();stream.setQuality(q);u.highQuality.value=q;
  const {x,z,yaw,pitch}=PLACES.find(p=>p.id===id),phone=q===0;
  const fov=2*Math.atan(Math.tan((phone?77:64)*Math.PI/360)/zoom)*180/Math.PI;
  const cam=new T.PerspectiveCamera(fov,phone?393/722:16/9,.065+Math.min(7,zoom-1)*.024,11200);
  cam.position.set(x,w.floor(x,z)+1.71,z);
  cam.rotation.set(pitch*Math.PI/180,-(yaw+turn)*Math.PI/180,0,'YXZ');cam.updateMatrixWorld(true);
  stream.schedule(x,z,cam);
  const jobs=stream.jobs.filter(j=>j.kind==='t');stream.jobs=[];
  for(const job of jobs){
    if(worker&&job.lod<2){
      const transfer=[];job.quality=q;
      job.packet=structuredClone(districtPacket(job,w,transfer),{transfer})
    }
    stream.build(job)
  }
  stream.flushCanopy();updateCanopy(stream.active,x,z,q,cam);scene.updateMatrixWorld(true);
  const normal=pass(cam,'main'),morning=sunlight(cam,q,false),late=sunlight(cam,q,true),mirror=reflected(cam,q);
  assert.deepEqual(pass(cam,'main'),normal,'camera state leaked from a secondary pass');
  // Move within the existing canopy refresh window to test stale guard bands.
  cam.position.x+=1.42;cam.position.y+=.58;cam.rotation.y+=.071;
  cam.fov+=1.97;cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
  cam.projectionMatrix.elements[8]+=.00092;cam.projectionMatrix.elements[9]-=.0014;
  const moved=pass(cam,'motion');
  let bytes=0;
  scene.traverse(m=>{
    bytes+=m.userData.spanBounds?.byteLength||0;
    if(m.isMesh&&m.material===light.plants){
      const {uv}=m.geometry.attributes;
      for(let i=0;i<uv.count;i++)assert(Math.abs(uv.getY(i))<=1.001,'outgrown wind bound')
    }
    if(m.isMesh&&m.material===light.solid){
      const {tile}=m.geometry.attributes;
      for(let i=0;i<tile.count;i++)assert(Math.abs(tile.getX(i)-21)>.2,'unexpected moving flag')
    }
  });
  const result={id,q,turn,zoom,normal,morning,late,mirror,moved,bytes};
  assert(normal.after<=normal.before);
  if(process.env.JSON)console.log(JSON.stringify(result));
  else console.log(id,'Q'+q,turn+'°',zoom+'x',normal.before,'->',normal.after,'triangles',bytes,'bytes');
  return result
}
const busy=['lakeshore','terrace','bascom','garden','picnic'];
const spots=process.argv.includes('--places')?PLACES.map(p=>p.id):sweep?busy:busy.slice(0,3);
for(const id of spots)for(const q of sweep?[0,1,2]:[1]){
  const result=run(id,q,0,1,true);
  if(busy.includes(id))assert(result.normal.after<result.normal.before*.9,'small gain in default view');
  if(q===1&&id==='lakeshore')assert.deepEqual(run(id,q,0,1,false),result);
  if(sweep){
    run(id,q,175,1,false);
    if(id==='lakeshore')run(id,q,0,4,true)
  }
}
assert(count.instances&&count.rejected&&count.triangles);
if(!process.env.JSON)console.log(count);
stream.clear();
