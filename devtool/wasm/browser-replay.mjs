// Run the checked-in browser kernels on real campus inputs without GPU
// draws. Chromium trace marks give CPU time on the calling thread only.
import {chromium} from 'playwright';
import {createServer} from 'vite';
import {fileURLToPath} from 'node:url';
import {writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {addCpuTimes} from './trace.mjs';

const root=fileURLToPath(new URL('../../',import.meta.url));
const rounds=Number(process.env.ROUNDS||15);
if(!Number.isSafeInteger(rounds)||rounds<1)throw Error('Expected a positive number of rounds');
const server=await createServer({root,logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false}});
let browser;
try{
  await server.listen();
  const origin='http://127.0.0.1:'+server.httpServer.address().port;
  browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',
    args:['--disable-dev-shm-usage','--disable-background-networking','--disable-background-timer-throttling']});
  const page=await browser.newPage();
  // Load only the modules used by these computations.
  await page.route(origin+'/',r=>r.fulfill({contentType:'text/html',body:'<!doctype html>'}));
  await page.goto(origin+'/');
  await browser.startTracing(page,{categories:['blink.user_timing']});
  const report=await page.evaluate(async({rounds,only})=>{
    const {ordered,mark,summarize}=await import('/devtool/wasm/timing.mjs');
    const {nativeKernels,pavement}=await import('/src/walk-bridge.js');
    const {districtKernels,lakeMaps}=await import('/src/terrain-kernel.js');
    const {lakePacket,districtPacket}=await import('/src/district-packets.js');
    const {network}=await import('/src/bus-net.js');
    const {getImage}=await import('/src/light.js');
    const {woodlandTexture}=await import('/src/woodland.js');
    const {shootField}=await import('/src/tree-field.js');
    const {leafOptics}=await import('/src/leaf-optics.js');
    const {loadSheets}=await import('/src/texture-loader.js');
    const {Landscape}=await import('/src/landscape.js');
    const {GroundView,patchView}=await import('/src/ground-view.js');
    const {PLACES}=await import('/src/places.js');
    const {readCampus,unpack,random,Grid}=await import('/src/geo.js');
    const {stand}=await import('/src/foliage.js');
    const {release}=await import('/src/mesh.js');
    const {meadow}=await import('/src/meadow.js');
    const {colorGrass,grassBands}=await import('/src/grass-field.js');
    const T=await import('/node_modules/three/build/three.module.js');
    await pavement().ready;
    const wasm=nativeKernels(),district=districtKernels();
    if(!wasm||!district)throw Error('Kernels unavailable');
    // Throw on silent JS fallback during the untimed correctness checks.
    const calls={};
    const probe={...wasm};
    for(const key of ['spray_mesh','bus_limits','leaf_alpha','leaf_relief','shoot_project','ground_select','lawn_tint']){
      calls[key]=0;
      probe[key]=(...args)=>{calls[key]++;return wasm[key](...args)}
    }
    const scenarios=[];
    const include=name=>!only||only.split(',').includes(name);
    const equal=(a,b,id)=>{
      if(a.length!==b.length)throw Error(id+' length');
      const x=new Uint8Array(a.buffer,a.byteOffset,a.byteLength),y=new Uint8Array(b.buffer,b.byteOffset,b.byteLength);
      for(let i=0;i<x.length;i++)if(x[i]!==y[i])throw Error(id+' mismatch at byte '+i)
    };
    function run(id,runJS,runWasm,extra={}){
      const runners=runJS?{js:runJS,wasm:runWasm}:{wasm:runWasm};
      const keys=Object.keys(runners),samples=Object.fromEntries(keys.map(k=>[k,[]]));
      for(let i=-3;i<rounds;i++)for(const key of ordered(keys,i+3)){
        if(i>=0)mark('start',id,key,i);
        const t=performance.now();
        runners[key]();
        const elapsed=performance.now()-t;
        if(i>=0){mark('end',id,key,i);samples[key].push(elapsed)}
      }
      scenarios.push({id,...extra,samples,stats:summarize(samples)})
    }
    // The original 16-readback version is the independent reference for
    // checking layer order, alpha rounding and orientation after stacking.
    function original(image){
      const side=image.width/4,bytes=side*side*4,d=new Uint8Array(bytes*16);
      const canvas=document.createElement('canvas');
      canvas.width=canvas.height=side;
      const ctx=canvas.getContext('2d',{willReadFrequently:true});
      for(let i=0;i<16;i++){
        ctx.clearRect(0,0,side,side);
        ctx.drawImage(image,i%4*side,Math.floor(i/4)*side,side,side,0,0,side,side);
        const p=ctx.getImageData(0,0,side,side).data;
        if(i%2===0)for(let j=0;j<p.length;j+=4){
          const alpha=p[j+3]/255;
          p[j]*=alpha;p[j+1]*=alpha;p[j+2]*=alpha
        }
        d.set(p,bytes*i)
      }
      return d
    }
    if(include('roads')||include('props')||include('footprints')){
      const world=await readCampus();
      if(include('footprints')){
        const {indexFootprints}=await import('/src/footprint-kernel.js');
        const other=Object.create(world),points=[],rng=random(6613);
        for(const b of world.buildings){
          const p=b[6][0];
          for(let i=0;i<4;i++)points.push(p[0]+(rng()-.5)*10,p[1]+(rng()-.5)*10)
        }
        for(const [,rings] of world.areas){
          const p=rings[0];
          points.push(p[0]+rng(),p[1]+rng())
        }
        // Both variants use the same street index. Include live prop
        // checks and terrain sampling in the call, not just ring math.
        const {indexRoadways}=await import('/src/roadway-kernel.js');
        if(!indexRoadways(world,wasm))throw Error('No shared road index');
        const query=(w,out)=>{
          for(let i=0;i<points.length;i+=2){
            const x=points[i],z=points[i+1];
            out[i]=w.collide(x,z,.26);
            out[i+1]=w.onLawn(x,z)
          }
        };
        const a=[],b=[];
        if(!indexFootprints(other,wasm))throw Error('No footprint index');
        query(world,a);query(other,b);
        if(a.some((v,i)=>v!==b[i]))throw Error('Footprint mismatch');
        run('footprints-setup',null,()=>indexFootprints(other,wasm));
        run('footprints',()=>query(world,a),()=>query(other,b),{pairs:points.length/2})
      }
      if(include('roads')){
        const {indexRoadways}=await import('/src/roadway-kernel.js');
        const {Campus}=await import('/src/geo.js');
        const native=Object.create(Campus.prototype);
        const grid=native.street=new Grid(world.street.step);
        grid.cells=world.street.cells;
        const points=[],rng=random(86935);
        for(const [,width,,,line] of world.roads){
          const x=line[0],z=line[1];
          for(let j=0;j<5;j++)points.push(x+(rng()-.5)*(width+15),z+(rng()-.5)*(width+15))
        }
        const sample=w=>{
          let hits=0;
          for(let i=0;i<points.length;i+=2)if(w.roadway(points[i],points[i+1]))hits++;
          return hits
        };
        if(!indexRoadways(native,wasm)||sample(native)!==sample(world))throw Error('Road lookup mismatch');
        run('roads-setup',null,()=>indexRoadways(native,wasm),{roads:world.roads.length});
        run('roads',()=>sample(world),()=>sample(native),{queries:points.length/2})
      }
      if(include('props')){
        const {renderProps,Street}=await import('/src/street.js');
        const street=new Street(new T.Scene(),world,{u:{time:{value:35}}});
        const groups=[...street.tiles.cells.values()].filter((_,i)=>i%23===0);
        const build=api=>{
          for(const items of groups){
            const mesh=renderProps(items,street.surface,0,world,true,api);
            mesh?.geometry.dispose()
          }
        };
        run('props',()=>build(null),()=>build(wasm),{cells:groups.length})
      }
    }
    if(include('instances')){
      const {packInstances}=await import('/src/native-mesh.js');
      const {packLawn}=await import('/src/native-lawn.js');
      const {grassPatch}=await import('/src/meadow.js');
      const world=await readCampus(),material=new T.MeshBasicMaterial(),cells=[];
      for(let x=-736;x<=-656;x+=4)for(let z=-128;z<=-64;z+=4){
        const m=grassPatch(world,material,x,z,2,null,null);
        if(m&&m.count>=64)cells.push(m)
      }
      if(cells.length<20)throw Error('Insufficient instance cells');
      const frustum=new T.Frustum(),camera=new T.PerspectiveCamera(68,1.7,.1,200);
      camera.position.set(-695,world.altitude(-695,-101)+1.64,-101);
      camera.updateMatrixWorld();
      const planes=frustum.setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)).planes;
      const out=new Float32Array(196*20);
      const turf=(m,api)=>packLawn(m,camera.position,2,planes,out,0,api);
      let calls=0;
      const check={...wasm,instance_pack(...a){calls++;return wasm.instance_pack(...a)}};
      for(const m of cells){
        const expected=packInstances(m,null),packed=packInstances(m,check);
        if(packed.buffer!==wasm.memory.buffer)throw Error('Instance fallback');
        equal(expected,packed,'instances');
        const visible=out.slice(0,turf(m,null));
        equal(visible,out.slice(0,turf(m,check)),'turf');
        equal(visible,out.slice(0,turf(m,undefined)),'turf automatic')
      }
      if(calls!==cells.length*2)throw Error('Culling fallback');
      // Also replay the patch selection the WebGPU renderer actually
      // uses. The larger sweep deliberately includes far, rejected roots.
      const visible=cells.filter(m=>{
        const a=m.instanceMatrix.array;
        const x=4*Math.floor(a[12]/4),z=4*Math.floor(a[14]/4);
        const dx=Math.max(0,x-camera.position.x,camera.position.x-(x+4));
        const dz=Math.max(0,z-camera.position.z,camera.position.z-(z+4));
        return Math.hypot(dx,dz)<=11.7&&frustum.intersectsObject(m)
      });
      if(!visible.length||!visible.some(m=>turf(m,null)))throw Error('No visible lawn');
      for(const [id,select,pool,repetitions] of [['instances',packInstances,cells,6],
        ['turf',turf,cells,6],['turf-near',turf,visible,96]]){
        const build=api=>{for(let i=0;i<repetitions;i++)for(const m of pool)select(m,api)};
        run(id,()=>build(null),()=>build(id==='instances'?wasm:undefined),{repetitions,cells:pool.length,roots:pool.reduce((n,m)=>n+m.count,0)})
      }
    }
    if(include('tree-index')){
      const {indexTrees,nearbyTrees}=await import('/src/tree-index.js');
      const world=await readCampus(),indexed=await readCampus();
      const points=[];
      for(let i=0;i<world.trees.length;i+=7){
        const [x,z]=world.trees[i];
        points.push([4*Math.floor(x/4)+2,4*Math.floor(z/4)+2])
      }
      const query=w=>{
        const ids=[],r=4*.708+.63;
        for(const [x,z] of points){
          for(const t of nearbyTrees(w,x,z,r+18,r,.53)){
            if(Math.hypot(x-t[0],z-t[1])<r+t[2]*.53)ids.push(t.id)
          }
          ids.push(-1)
        }
        return new Int32Array(ids)
      };
      let calls=0;
      if(!indexTrees(indexed,{...wasm,trees_cell(...args){calls++;return wasm.trees_cell(...args)}}))throw Error('Tree setup');
      equal(query(world),query(indexed),'tree index');
      if(!calls)throw Error('Tree index fallback');
      run('trees-setup',null,()=>indexTrees(indexed,wasm),{trees:indexed.trees.length});
      run('trees-near',()=>query(world),()=>query(indexed),{cells:points.length})
    }
    if(include('distant')){
      const {DistantShadow}=await import('/src/distant-shadow.js');
      const world=await readCampus(),view=new DistantShadow(world,{}),sun={x:.524,z:-.291};
      const cells=[[32,32],[-736,-112],[-496,-64],[384,256],[-256,128],[640,256],[-1760,-640],[320,880]];
      let pages=0;
      const build=(api,verify=false)=>{
        const out=[];
        for(const [x,z] of cells){
          view.rebuild(x,z,sun,true,api);
          if(verify)for(const m of view.scene.children)out.push(m.geometry.index,...Object.values(m.geometry.attributes))
        }
        return out
      };
      const a=build(null,true),b=build({...wasm,panel_expand(n){pages++;return wasm.panel_expand(n)}},true);
      if(!pages||a.length!==b.length)throw Error('Distant shadow mismatch');
      for(const [i,row] of a.entries())equal(row.array,b[i].array,'distant shadow '+i);
      run('distant-shadow',()=>build(null),()=>build(wasm),{cells:cells.length,pages})
    }
    if(include('shrubs')){
      const {shrubSquare}=await import('/src/landscape.js');
      const world=await readCampus(),material=new T.MeshBasicMaterial();
      world.texturedShore=true;
      const light={plants:material,plantDepth:material},cells=[];
      for(const [x,z] of [[96,64],[-704,-112],[-496,-64],[384,256],[-256,128],[-1760,-640]]){
        for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)cells.push([x+i*16,z+j*16])
      }
      for(const q of [1,2]){
        let pages=0;
        const build=(api,verify=false)=>{
          const buffers=[];
          for(const [x,z] of cells){
            const group=shrubSquare(world,light,x,z,16,q,material,api);
            for(const child of group?.children??[]){
              if(verify)buffers.push(...(child.isInstancedMesh?[child.instanceMatrix,child.instanceColor]:
                [child.geometry.index,...Object.values(child.geometry.attributes)]));
              if(child.isInstancedMesh)child.dispose();else child.geometry.dispose()
            }
          }
          return buffers
        };
        const a=build(null,true),b=build({...wasm,panel_expand(n){pages++;return wasm.panel_expand(n)}},true);
        if(!pages||a.length!==b.length)throw Error('Shrub batch mismatch');
        for(const [i,row] of a.entries())equal(row.array,b[i].array,'shrub '+i);
        run('shrubs-'+q,()=>build(null),()=>build(wasm),{cells:cells.length,pages})
      }
    }
    if(include('groundcover')){
      const {groundcover}=await import('/src/near-groundcover.js');
      const {indexRoadways}=await import('/src/roadway-kernel.js');
      const {indexFootprints}=await import('/src/footprint-kernel.js');
      const material=new T.MeshBasicMaterial(),cells=[];
      const world=await readCampus();
      if(!indexRoadways(world,wasm)||!indexFootprints(world,wasm))throw Error('Unindexed world');
      for(let i=0;i<world.trees.length;i+=139){
        const [u,v]=world.trees[i],x=16*Math.floor(u/16),z=16*Math.floor(v/16);
        cells.push([x,z,[[x+3,1,z+2,1,.74,41,0xb6a98e],[x+4,2,z+12,.9,.65,43,0xc5a2bb]]])
      }
      const build=api=>cells.map(([x,z,plants])=>{
        const g=new T.Group();
        groundcover(g,plants,world,x,z,16,material,6719*x+15373*z,api);
        return g.children.flatMap(m=>{m.dispose();return [m.instanceColor.array,m.instanceMatrix.array]})
      });
      let used=0;
      const a=build(null),b=build({...wasm,bed_build(...args){used++;return wasm.bed_build(...args)}});
      if(used<cells.length*.65)throw Error('Groundcover fallback');
      a.forEach((meshes,i)=>{
        if(meshes.length!==b[i].length)throw Error('Groundcover count');
        meshes.forEach((values,j)=>equal(values,b[i][j],'groundcover'))
      });
      run('groundcover',()=>build(null),()=>build(wasm),{cells:cells.length,used})
    }
    if(include('meadow')){
      const {indexTrees}=await import('/src/tree-index.js');
      const indexed=await readCampus();
      if(!indexTrees(indexed,wasm))throw Error('Tree setup');
      const {grassPatch}=await import('/src/meadow.js');
      const world=await readCampus(),material=new T.MeshBasicMaterial(),cells=[];
      for(let i=0;i<world.trees.length;i+=197){
        const [x,z]=world.trees[i];
        cells.push([4*Math.floor(x/4),4*Math.floor(z/4)])
      }
      for(const quality of [1,2]){
        const build=api=>cells.map(([x,z])=>{
          const m=grassPatch(api?indexed:world,material,x,z,quality,api,null);
          if(!m)return [];
          m.dispose();
          return [m.count,m.instanceMatrix.array,m.instanceColor.array]
        });
        let used=0;
        const a=build(null),b=build({...wasm,meadow_build(...args){used++;return wasm.meadow_build(...args)}});
        if(used<cells.length*.7)throw Error('Meadow fallback');
        a.forEach(([n,roots,tint],i)=>{
          if(b[i][0]!==n)throw Error('Meadow root count');
          if(n){equal(roots,b[i][1],'meadow');equal(tint,b[i][2],'tint')}
        });
        run('meadow-'+quality,()=>build(null),()=>build(wasm),{cells:cells.length,used,roots:a.reduce((n,p)=>n+(p[0]||0),0)})
      }
    }
    if(include('litter')){
      const {indexTrees}=await import('/src/tree-index.js');
      const indexed=await readCampus();
      if(!indexTrees(indexed,wasm))throw Error('Tree setup');
      const {leafSquare}=await import('/src/landscape.js');
      const world=await readCampus(),fall={blade:new T.MeshBasicMaterial(),shadow:new T.MeshBasicMaterial()};
      const cells=new Set();
      for(let i=0;i<world.trees.length;i+=433){
        const [x,z]=world.trees[i];
        cells.add([16*Math.floor(x/16),16*Math.floor(z/16)].join(','))
      }
      for(const [x,z] of [[-704,-112],[-496,-64],[-240,112],[0,0],[256,240]])cells.add([x,z].join(','));
      const patch=(x,z,layer,parent,api)=>{
        const obj=leafSquare(api?indexed:world,x,z,layer===1?16:8,layer,2,fall,parent,api);
        if(!obj)return new Float32Array(0);
        const g=obj.children[0].geometry;
        const data=g.attributes.leafOrigin.data.array;
        g.dispose();
        return data
      };
      const loose=[...cells].map(k=>k.split(',').map(Number)),dense=[];
      for(const [x,z] of loose){
        const older=patch(x,z,1,null,null);
        for(const a of [x,x+8])for(const b of [z,z+8])dense.push([a,b,older])
      }
      for(const [id,layer,groups] of [['litter',1,loose],['pockets',3,dense]]){
        const build=api=>groups.map(([x,z,parent])=>patch(x,z,layer,parent,api));
        let used=0;
        const a=build(null),b=build({...wasm,litter_build(...args){used++;return wasm.litter_build(...args)}});
        if(used<groups.length*.7)throw Error('Litter fallback');
        a.forEach((v,i)=>equal(v,b[i],id));
        run(id,()=>build(null),()=>build(wasm),{cells:groups.length,used,leaves:a.reduce((n,p)=>n+p.length/16,0)})
      }
    }
    if(include('path')){
      const {shoulderField}=await import('/src/trail.js');
      const world=await readCampus(),jobs=[];
      let calls=0;
      const check={...wasm,path_field(...args){calls++;return wasm.path_field(...args)}};
      for(let x=-2304;x<=0;x+=128)for(let z=-512;z<256;z+=128){
        const roads=world.roadsGrid.get(x,z);
        const a=shoulderField(roads,x,z,null),b=shoulderField(roads,x,z,check);
        if(!a&&!b)continue;
        equal(a.image.data,b.image.data,'Temin Path');
        a.dispose();b.dispose();
        jobs.push([roads,x,z])
      }
      if(!jobs.length||calls<jobs.length)throw Error('No path tiles');
      const draw=api=>{for(const [roads,x,z] of jobs)shoulderField(roads,x,z,api).dispose()};
      run('path',()=>draw(null),()=>draw(wasm),{tiles:jobs.length})
    }
    if(include('grass-field')){
      if(!wasm.lawn_field)throw Error('Missing lawn field');
      equal(grassBands(null),grassBands(wasm),'grass field');
      run('grass-field',()=>grassBands(null),()=>grassBands(wasm),{pixels:128*128})
    }
    if(include('sheets')){
      const {atlasTiles,atlasKernel,atlasAlpha}=await import('/src/atlas-kernel.js');
      const kernel=atlasKernel();
      if(!kernel)throw Error('SIMD unavailable');
      for(const side of [256,512]){
        for(const [name,base,layers,cols,size,color] of [
          ['canopy',52,20,4,side,true],['natural',32,20,4,side,true],
          ['perennials',72,4,2,side,true],['close',0,8,4,side*2,false]]){
          const image=await getImage(name,side===256);
          const canvas=document.createElement('canvas');
          canvas.width=image.width;canvas.height=image.height;
          const ctx=canvas.getContext('2d',{willReadFrequently:true});
          ctx.setTransform(1,0,0,-1,0,image.height);
          ctx.drawImage(image,0,0);
          const src=ctx.getImageData(0,0,image.width,image.height).data;
          const line=size*4,bytes=size*line;
          const out=new Uint8Array((base+layers)*bytes);
          const original=()=>{
            for(let i=0;i<layers;i++){
              const layer=base+i;
              let j=(layers-cols*(1+Math.floor(i/cols)))*bytes+i%cols*line;
              for(let y=0;y<size;y++,j+=cols*line)out.set(src.subarray(j,j+line),layer*bytes+y*line);
              if(color&&(layer>=48||layer>=32&&layer<=35||layer>=40&&layer<=43))
                atlasAlpha(new Uint8ClampedArray(out.buffer,layer*bytes,bytes),kernel)
            }
          };
          const fused=()=>atlasTiles(src,out,size,cols,base,layers,color,kernel);
          original();
          const ref=out.slice(base*bytes);
          out.fill(0,base*bytes);
          if(!fused())throw Error('Atlas fallback');
          equal(ref,out.subarray(base*bytes),name);
          run('transpose-'+name+'-'+side,original,fused,{layers,size,bytes:src.length})
        }
      }
    }
    if(include('atlas')){
      const {atlasKernel,atlasAlpha}=await import('/src/atlas-kernel.js');
      const kernel=atlasKernel();
      if(!kernel)throw Error('SIMD unavailable');
      const {packSheets}=await import('/src/atlas-pixels.js');
      for(const compact of [true,false]){
        const size=compact?256:512;
        const image=await getImage('canopy',compact);
        const canvas=document.createElement('canvas');
        canvas.width=image.width;canvas.height=image.height;
        const ctx=canvas.getContext('2d',{willReadFrequently:true});
        ctx.drawImage(image,0,0);
        const pixels=ctx.getImageData(0,0,image.width,image.height).data;
        const copy=pixels.slice();
        const alpha=api=>{copy.set(pixels);atlasAlpha(copy,api)};
        alpha(null);
        const bytes=copy.slice();
        alpha(kernel);
        equal(copy,bytes,'atlas');
        run('alpha-'+size,()=>alpha(null),()=>alpha(kernel),{pixels:pixels.length/4});
        const pack=[false,true].map(api=>packSheets(size,document.createElement('canvas'),'colors',api));
        for(const x of pack)x.copy(image,4);
        equal(pack[0].data.pixels,pack[1].data.pixels,'canopy');
        run('canopy-sheet-'+size,()=>pack[0].copy(image,4),()=>pack[1].copy(image,4),{pixels:pixels.length/4})
      }
    }
    if(include('riding')){
      const {People,lanePoint}=await import('/src/people.js');
      const {RidingCourse}=await import('/src/life-riding.js');
      const world=await readCampus(),scene=new T.Scene(),cam=new T.PerspectiveCamera(65,1.65,.073,10000);
      const light={solid:new T.ShaderMaterial(),sun:new T.Vector3(.595,.686,.452).normalize(),u:{}};
      const people=new People(scene,world,light),routes=new Map();
      for(const [code,,,,p] of world.roads){
        if(code!==4||p.length<4)continue;
        const [x,z]=p;
        cam.position.set(x,world.floor(x,z)+1.62,z);
        people.update(cam,0,.02,1);
        for(const path of people.routes)if(path.circuit)routes.set(path,path.agents.find(a=>a.ride))
      }
      const build=api=>{
        const result=[];
        for(const [path,rider] of routes)result.push(new RidingCourse(path,rider,lanePoint,api));
        return result
      };
      let used=0;
      const a=build(null),b=build({...wasm,riding_path(...args){used++;return wasm.riding_path(...args)}});
      if(!used||used!==routes.size)throw Error('Missing bike courses');
      let points=0;
      for(let i=0;i<a.length;i++){
        const left=a[i].path,right=b[i].path;
        if(a[i].duration!==b[i].duration||a[i].length!==b[i].length||left.length!==right.length)
          throw Error('Course length mismatch '+i);
        for(let j=0;j<left.length;j++)for(const k of Object.keys(left[j])){
          if(!Object.is(left[j][k],right[j][k]))throw Error('Course mismatch '+[i,j,k])
        }
        points+=left.length
      }
      run('riding-courses',()=>build(null),()=>build(wasm),{routes:routes.size,points})
    }
    if(include('emitters')){
      const {ClusterLight}=await import('/src/cluster-light.js');
      const {campusHeads,NightLights}=await import('/src/night-lights.js');
      const {Street}=await import('/src/street.js');
      const {WorldStream}=await import('/src/stream.js');
      const {arrivalBlocks}=await import('/src/arrival-blocks.js');
      const world=await readCampus(),scene=new T.Scene(),cam=new T.PerspectiveCamera(68,1.4,.1,1200);
      const light={u:{time:{value:0},twilight:{value:1},lampCount:{value:3}},solid:new T.MeshBasicMaterial()};
      const street=new Street(scene,world,light),stream=new WorldStream(scene,world,light,2);
      const nightLights={heads:campusHeads(street.tiles,world),life:{street}},game={q:2,stream,world,light,nightLights};
      const lights=new ClusterLight(),poses=120;
      for(const [name,x,z] of [['terrace',53,63],['state',640,260]]){
        stream.clear();
        for(const job of arrivalBlocks(world,{x,z}))if(job.lod===0)stream.build(job);
        NightLights.prototype.gather.call(nightLights,x,z);
        let calls=0;
        const check={...wasm,light_visible(n){calls++;return wasm.light_visible(n)}};
        const sweep=(api,target)=>{
          for(let i=0;i<poses;i++){
            cam.position.set(x+45*Math.sin(i*.17),world.altitude(x,z)+1.7,z+45*Math.cos(i*.1));
            cam.rotation.set(Math.sin(i*.07)*.4,i*.219,0);cam.updateMatrixWorld();
            lights.update(game,cam,1920,1080,true,api);
            if(target)target.push(lights.values.slice(0,lights.count*12))
          }
        };
        const a=[],b=[];
        sweep(null,a);sweep(check,b);
        if(calls!==poses)throw Error('Lighting fallback');
        let count=0;
        for(let i=0;i<poses;i++){equal(a[i],b[i],'light list');count+=b[i].length/12}
        if(!count)throw Error('No lights');
        run('light-list-'+name,()=>sweep(null),()=>sweep(wasm),{poses,count})
      }
      stream.clear()
    }
    if(include('lamps')){
      const {campusHeads,campusField}=await import('/src/night-lights.js');
      const {paintLamps}=await import('/src/lamp-field.js');
      const {Street}=await import('/src/street.js');
      const world=await readCampus(),street=new Street(new T.Scene(),world,{u:{time:{value:35}}});
      const lamps=campusField(campusHeads(street.tiles,world),world);
      const bake=api=>paintLamps(lamps,world.bounds,(x,z)=>world.altitude(x,z),api);
      let bands=0;
      const probe={...wasm,lamp_band(...a){bands++;return wasm.lamp_band(...a)}};
      equal(bake(null).pixels,bake(probe).pixels,'night lamps');
      if(!bands)throw Error('No lamp kernel');
      run('lamps',()=>bake(null),()=>bake(wasm),{lamps:lamps.length,bands})
    }
    if(include('lighting')){
      const {loadLighting}=await import('/src/irradiance.js');
      const {reflectionGrid,facadeGrid}=await import('/src/landmark-reflections.js');
      const world=await readCampus();
      const light=await unpack('light');
      const bake=api=>loadLighting(world,light.slice(0),api).field.value;
      let calls=0;
      const probe={...wasm};
      for(const fn of ['reflect_output','light_expand'])probe[fn]=(...args)=>{calls++;return wasm[fn](...args)};
      for(const [name,create] of [['lighting',bake],['tree-grid',a=>reflectionGrid(world,a)],['wall-grid',a=>facadeGrid(world,a)]]){
        calls=0;
        const a=create(null).image.data,b=create(probe).image.data;
        if(!calls)throw Error(name+' fallback');
        equal(a,b,name);
        run(name,()=>create(null),()=>create(wasm),{bytes:a.byteLength})
      }
    }
    if(include('district')){
      const {WorldStream}=await import('/src/stream.js');
      const {DistrictView}=await import('/src/district-view.js');
      const {arrivalBlocks}=await import('/src/arrival-blocks.js');
      const world=await readCampus(),scene=new T.Scene();
      const stream=new WorldStream(scene,world,{u:{},solid:new T.MeshBasicMaterial()},2);
      const view=new DistrictView(),cam=new T.PerspectiveCamera(68,1.7,.1,1400);
      let calls=0;
      const check={...wasm,district_hidden(){calls++;return wasm.district_hidden()}};
      for(const [name,x,z] of [['terrace',53,63],['state',640,260],['bascom',-240,203]]){
        stream.clear();
        const blocks=arrivalBlocks(world,{x,z});
        for(const job of blocks)stream.build(job);
        const poses=192,renderer={render(){}};
        const turn=(api,items)=>{
          for(let i=0;i<poses;i++){
            cam.position.set(x+Math.sin(i*.1)*60,6,z+Math.cos(i*.1)*60);
            cam.rotation.set(.4*Math.cos(i*.12),i*6.28/poses,0);
            cam.updateMatrixWorld();
            view.draw(renderer,scene,cam,stream,api);
            if(items)items[i]=view.rejected
          }
        };
        const a=new Uint32Array(poses),b=new Uint32Array(poses);
        calls=0;turn(null,a);turn(check,b);equal(a,b,'district culling');
        if(calls!==poses)throw Error('District fallback '+name);
        run('district-'+name,()=>turn(null),()=>turn(wasm),{poses,blocks:blocks.length,meshes:view.state.meshes.length})
      }
      stream.clear()
    }
    if(include('curbs')){
      const {buildRoadside,Roadside}=await import('/src/roadside.js');
      const light={solid:new T.MeshBasicMaterial(),u:{}},world=await readCampus();
      const roads=new Roadside(new T.Scene(),world,light);
      const cells=[[-1056,-128],[-1024,-96],[-320,512],[192,192],[0,448]];
      for(const z of [224,256,480,512,544]){
        for(let x=-192;x<=128;x+=32)cells.push([x,z]);
        for(let x=512;x<=768;x+=32)cells.push([x,z]);
      }
      for(const fine of [false,true]){
        const build=(x,z,api)=>buildRoadside(world,light,x,z,fine,roads.bars,roads.street,api);
        let traces=0,vertices=0;
        const path={...wasm,panel_input:null};
        const check={...wasm,curb_trace(...args){traces++;return wasm.curb_trace(...args)}};
        for(const [x,z] of cells){
          const a=build(x,z,null),b=build(x,z,check);
          if(!a&&!b)continue;
          if(!a||!b||a.children.length!==b.children.length)throw Error('Curb mesh count mismatch');
          for(const [i,m] of [a,...a.children].entries()){
            const g=m.geometry,h=[b,...b.children][i].geometry;
            vertices+=g.attributes.position.count;
            equal(g.index.array,h.index.array,'curb index');
            for(const [name,attr] of Object.entries(g.attributes))equal(attr.array,h.attributes[name].array,'curb '+name);
          }
          release(a);release(b)
        }
        if(!traces)throw Error('Curb kernel unavailable');
        const batch=api=>{for(const [x,z] of cells){const mesh=build(x,z,api);if(mesh)release(mesh)}};
        if(only&&include('trace-only'))run(fine?'trace-near':'trace-far',()=>batch(null),()=>batch(path),{cells:cells.length,traces,vertices});
        run(fine?'curbs-near':'curbs-far',()=>batch(null),()=>batch(wasm),{cells:cells.length,traces,vertices})
      }
    }
    if(include('indoor')){
      const {indoorBatch}=await import('/src/indoor-kernel.js');
      const {Workshop}=await import('/src/rathskeller-frame.js');
      const {Armory}=await import('/src/redgym-kit.js');
      const {Library}=await import('/src/college-frame.js');
      const {UpperLibrary,parts:upper}=await import('/src/college-upper.js');
      const {parts:union}=await import('/src/rathskeller-room.js');
      const {parts:gym}=await import('/src/redgym-room.js');
      const {parts:college}=await import('/src/college-model.js');
      const {packVertices}=await import('/src/native-mesh.js');
      for(const [name,Type,parts] of [['union',Workshop,union],['gym',Armory,gym],
        ['college',Library,college],['upper',UpperLibrary,upper]]){
        const build=api=>{
          const room=indoorBatch(new Type(),api);
          for(const part of parts)part(room);
          return room.finish?room.finish():room.end()
        };
        let pages=0;
        const check={...wasm,indoor_page(...args){pages++;return wasm.indoor_page(...args)}};
        const a=build(null),b=build(check);
        if(!pages||a.pages.length!==b.pages.length)throw Error('Indoor fallback');
        const geometry=[],vertices=a.pages.reduce((n,p)=>n+p.vertices,0);
        for(const [i,p] of a.pages.entries()){
          for(const key of ['xyz','norm','tex','light','finish','idx'])
            equal(p[key],b.pages[i][key],name+' '+key);
          const g=new T.BufferGeometry();
          for(const [attr,key,size,norm] of [['position','xyz',3],['normal','norm',3,true],['uv','tex',2],
            ['coat','finish',4,true],['sampleAt','light',2]])g.setAttribute(attr,new T.BufferAttribute(p[key],size,norm));
          equal(packVertices(g,false,null),packVertices(g,false,wasm),'room vertex pack');
          geometry.push(g)
        }
        const pack=api=>{for(const g of geometry)packVertices(g,false,api)};
        run('indoor-'+name,()=>build(null),()=>build(wasm),{vertices,pages});
        run('upload-'+name,()=>pack(null),()=>pack(wasm),{vertices,pages:geometry.length})
      }
    }
    if(include('sparks')){
      const {FireworksShow}=await import('/src/fireworks.js');
      const eye={x:42,y:4,z:31};
      const make=(sparks,finale)=>{
        const show=new FireworksShow({seed:689,sparks});
        show.wasActive=true;show.nextLaunch=Infinity;
        for(let i=0;i<(finale?15:3);i++){
          const shell=show.spawnShell({type:i%5});
          shell.age=shell.fuse+(i%3)*.19+.24
        }
        return show
      };
      for(const finale of [false,true]){
        const js=make(null,finale),native=make(wasm,finale);
        const frames=90;
        for(let i=0;i<frames;i++){
          const n=js.step(1/60,1,eye);
          if(native.step(1/60,1,eye)!==n)throw Error('Missing stars');
          equal(js.instances,native.instances,'spark particles')
        }
        const fly=show=>{
          for(let i=0;i<show.shells.length;i++){
            const s=show.shells[i];
            if(s.active)s.age=s.fuse+(i%3)*.19+.24
          }
          show.simTime=0;
          for(let i=0;i<frames;i++)show.step(1/60,1,eye)
        };
        run('sparks-'+(finale?'finale':'normal'),()=>fly(js),()=>fly(native),{frames,shells:finale?15:3})
      }
    }
    if(include('motion')){
      const {decodeVisitors}=await import('/src/visitor-library.js');
      const {motionRows,refitPeople,rigidModel}=await import('/src/ray-people.js');
      const {motionKernel}=await import('/src/motion-kernel.js');
      const {textureWidth}=await import('/src/ray-bvh.js');
      const {coachGeometry}=await import('/src/bus-coach.js');
      const {plainBody}=await import('/src/bus-paint.js');
      const cast=decodeVisitors(await unpack('visitors'));
      const actors=[...cast.values()].slice(0,5).map((asset,i)=>{
        const mesh=new T.Object3D();mesh.position.set(-709+2*i,4.2,-83.2);mesh.rotation.y=i*.454;
        return {mesh,visitor:{asset,pose:Array.from({length:15},()=>new T.Matrix4())}}
      });
      const geo=coachGeometry('long',false);
      const extras=[0,1].map(i=>{
        const {position,color,ids}=plainBody(geo,'long',i>0);
        return {matrix:new T.Matrix4().makeTranslation(i,2,-45),model:rigidModel(position,color,ids)}
      });
      const height=3+motionRows(7),data=new Float32Array(textureWidth*height*4);
      const texture=new T.DataTexture(data,textureWidth,height,T.RGBAFormat,T.FloatType),range=new T.Vector2();
      const kernel=motionKernel(wasm);
      const fit=fn=>{
        for(let i=0;i<8;i++){
          actors[0].mesh.rotation.y=.1*i;
          actors[1].visitor.pose[3].makeRotationZ(.15*i);
          extras[0].matrix.makeRotationY(.05*i);
          refitPeople(texture,range,3*textureWidth,actors,5,extras,null,fn)
        }
      };
      fit(null);
      const ref=data.slice();
      data.fill(0);
      fit((...args)=>{if(!kernel(...args))throw Error('Pose fallback');return true});
      equal(data,ref,'motion');
      run('motion',()=>fit(null),()=>fit(kernel),{frames:8,actors:actors.length,rigid:extras.length})
    }
    if(include('bus-drive')){
      const {readPlan,drive}=await import('/src/bus-plan.js');
      const json=async n=>JSON.parse(new TextDecoder().decode(await unpack(n)));
      const net=network(await json('bus-lines'),await json('bus-times'));
      const {duties}=readPlan(await unpack('bus-class'),net);
      const inputs=[];
      let moving=0,used=0;
      for(const duty of duties)for(const {line,from,to,t,s,v} of duty.legs){
        for(let i=from;i<to-1;i++){
          if(s[i]===s[i+1]||++moving%181)continue;
          inputs.push([line,s[i],v[i],s[i+1],v[i+1],t[i+1]-t[i]])
        }
      }
      for(const [line] of inputs)line.open(null);
      const solve=api=>inputs.map(args=>drive(...args,api));
      const a=solve(null),b=solve({...wasm,drive_profile(...args){used++;return wasm.drive_profile(...args)}});
      if(!used||used!==inputs.length)throw Error('Missing bus drive profiles');
      for(const [i,profile] of a.entries()){
        for(const name of ['T','V'])equal(profile[name],b[i][name],'bus '+name);
        if(profile.f!==b[i].f)throw Error('Bus segment timing')
      }
      run('bus-drive',()=>solve(null),()=>solve(wasm),{profiles:a.length,points:a.reduce((n,d)=>n+d.n+1,0)})
    }
    if(include('bus')){
      const lines=JSON.parse(new TextDecoder().decode(await unpack('bus-lines')));
      const build=api=>network(lines).lines.map(l=>l.open(api));
      const a=build(null),b=build(probe);
      if(calls.bus_limits!==a.length)throw Error('Bus fallback');
      for(const line of a)for(const k of ['x','z','cap'])equal(line[k],b[line.i][k],line.key+' '+k);
      run('bus-lines',()=>build(null),()=>build(wasm),{lines:a.length,points:a.reduce((n,l)=>n+l.count,0)})
    }
    for(const compact of [true,false]){
      const size=compact?'compact':'full';
      if(include('lake')){
        const build=api=>{
          const maps=lakeMaps(compact,api);
          if(api&&!maps)throw Error('Lake fallback');
          return lakePacket({}, {compact},[],maps)
        };
        const a=build(null),b=build(district);
        for(const key of Object.keys(a))equal(a[key],b[key],key);
        run('lake-'+size,()=>build(null),()=>build(district))
      }
      if(include('textures')){
        const image=await getImage('woodland',compact);
        equal(original(image),woodlandTexture(image,null).image.data,'woodland stacking');
        const {atlasKernel}=await import('/src/atlas-kernel.js');
        const simd=atlasKernel();
        if(!simd)throw Error('Woodland SIMD unavailable');
        const wood=(api,transpose=false)=>woodlandTexture(image,api,transpose).image.data;
        if(only&&include('transpose')){
          equal(wood(null),wood(simd,true),'woodland transpose');
          run('woodland-transpose-'+size,()=>wood(null),()=>wood(simd,true),{pixels:image.width*image.height})
        }
        equal(wood(null),wood(simd),'woodland SIMD');
        run('woodland-simd-'+size,()=>wood(null),()=>wood(simd),{pixels:image.width*image.height});
        const palette={image:{width:compact?256:512,data:(await loadSheets(compact,null,'colors')).pixels}};
        for(const [name,key,expected,build] of [
          ['woodland','leaf_alpha',8,api=>woodlandTexture(image,api)],
          ['tissue','leaf_relief',13,api=>leafOptics(palette,api)],
          ['shoots','shoot_project',9,api=>shootField(palette,api)]
        ]){
          calls[key]=0;
          const a=build(null).image.data,b=build(probe).image.data;
          if(calls[key]!==expected)throw Error(name+' fallback');
          equal(a,b,name);
          run(name+'-'+size,()=>build(null),()=>build(wasm),{bytes:a.length})
        }
      }
    }
    if(include('ground')||include('grass')||include('sprays')||include('panels')||include('mesh')||include('terrain')||include('near')||include('shadows')){
      const world=await readCampus();
      world.texturedShore=true;
      const light={u:{},plants:new T.MeshBasicMaterial(),solid:new T.MeshBasicMaterial()};
      const spots=['lakeshore','bascom','terrace','state','avenue','mendota'];
      if(include('terrain')){
        const {terrainGeo}=await import('/src/ground.js');
        const {terrainGeometry,steps,scales}=await import('/src/terrain-geometry.js');
        const {terrainMorph}=await import('/src/terrain-lod.js');
        const {localTerrain}=await import('/src/terrain-sample.js');
        const cells=[[256,256],[384,256],[512,384],[128,128],[-128,128],[-512,128],[-768,256],[-2048,256]];
        const pairs=[];
        for(const [lod,step] of steps.entries()){
          const make=api=>cells.map(([x,z])=>{
            if(!api)return terrainGeo(world,x,z,step,scales[lod]);
            const packet=localTerrain(api,world,x,z,lod);
            if(packet===undefined)throw Error('Terrain fallback '+[x,z,lod]);
            return terrainGeometry(packet)
          });
          const a=make(null),b=make(wasm);
          for(const [i,g] of a.entries()){
            if(!g&&!b[i])continue;
            for(const name of ['position','normal','uv'])equal(g.attributes[name].array,b[i].attributes[name].array,name);
            equal(g.index.array,b[i].index.array,'triangles')
          }
          pairs.push(a);
          run('terrain-'+lod,()=>make(null),()=>make(wasm),{tiles:cells.length})
        }
        const morph=api=>{
          for(let k=0;k<3;k++)for(const [i,fine] of pairs[k].entries()){
            const coarse=pairs[k+1][i];
            if(fine&&coarse)terrainMorph(fine,coarse,true,api)
          }
        };
        run('terrain-morph',()=>morph(null),()=>morph(wasm),{tiles:cells.length*3})
      }
      if(include('panels')||include('mesh')||include('shadows')){
        const {blocksFor}=await import('/src/arrival-blocks.js');
        const {blocks}=blocksFor(world);
        // Include a hand-edited block as well as dense and ordinary blocks.
        // Keep subdivision on the same path on both sides of this comparison.
        const sample=[[0,0],[384,256],[640,384],[128,128],[-128,0],[-256,128],[-512,128],[128,384]];
        const groups=sample.map(([x,z])=>blocks.get(x,z)).filter(items=>items.length);
        if(include('shadows')){
          const {blockBatch}=await import('/src/architecture.js');
          const {compactBlock}=await import('/src/district-packets.js');
          const {subdivide}=await import('/src/partitions.js');
          const {bindShadowProxies}=await import('/src/shadow-proxy.js');
          const blocks=[];
          for(const group of groups){
            const batch=blockBatch(group,world,0,null);
            if(!batch.idx.length)continue;
            const parts=subdivide(batch.mesh(light.solid),26);
            compactBlock(parts);blocks.push(parts.isMesh?[parts]:parts.children)
          }
          const build=api=>{
            const output=[];
            for(const parts of blocks){
              const root=new T.Group();
              for(const {geometry} of parts){
                const g=new T.BufferGeometry();g.attributes=geometry.attributes;g.index=geometry.index.clone();
                const obj=new T.Mesh(g,light.solid);root.add(obj)
              }
              bindShadowProxies(root,api);
              for(const o of root.children)output.push(o.geometry.index.array,o.userData.shadowProxy?.index.array||[])
            }
            return output
          };
          const a=build(null),b=build(wasm);
          for(const [i,x] of a.entries())if(x.length||b[i].length)equal(x,b[i],'casters');
          run('shadows',()=>build(null),()=>build(wasm),{blocks:blocks.length,cells:a.length/2})
        }
        if(include('mesh')){
          const {blockBatch}=await import('/src/architecture.js');
          const {registerGlazing}=await import('/src/building-glazing.js');
          const {compactBlock}=await import('/src/district-packets.js');
          const {packVertices}=await import('/src/native-mesh.js');
          const geometries=[];
          for(const group of groups){
            const batch=blockBatch(group,world,0,null);
            if(!batch.idx.length)continue;
            const obj=batch.mesh(light.solid);
            registerGlazing(obj);compactBlock(obj);geometries.push(obj.geometry)
          }
          const vertices=geometries.reduce((n,g)=>n+g.attributes.position.count,0);
          for(const cut of [false,true]){
            for(const g of geometries){
              const packed=packVertices(g,cut,wasm);
              if(packed.buffer!==wasm.memory.buffer)throw Error('Mesh fallback');
              equal(packVertices(g,cut,null),packed,'mesh')
            }
            const pack=api=>{for(const g of geometries)packVertices(g,cut,api)};
            run(cut?'mesh-cutout':'mesh-eye',()=>pack(null),()=>pack(wasm),{vertices})
          }
        }
        if(include('panels'))for(const lod of [0,1,2]){
          const api=lod===2?wasm:district;
          let pages=0;
          const instrument={...api,panel_expand(n){pages++;return api.panel_expand(n)}};
          const batch=(use,kernels=api)=>{
            const buffers=[];
            for(const items of groups)districtPacket({kind:'b',lod,items},world,buffers,kernels,use);
            return buffers
          };
          const a=batch(false),b=batch(true,instrument);
          if(!pages||a.length!==b.length)throw Error('Facade fallback or transfer mismatch');
          for(const [i,bytes] of a.entries())equal(new Uint8Array(bytes),new Uint8Array(b[i]),'panel '+i);
          run('panels-'+lod,()=>batch(false),()=>batch(true),{blocks:groups.length,pages})
        }
      }
      if(include('sprays')||include('near')){
        const grid=new Grid(48);
        for(const t of world.trees)grid.insert(t,t[0],t[1]);
        const groups=[...grid.cells.values()];
        // Keep the standalone and worker construction order identical.
        const mixed=groups.filter(trees=>trees.length>=6&&trees.some(t=>t[3])&&trees.some(t=>!t[3]));
        const shores=groups.filter(trees=>trees.some(t=>t.shore));
        const typical=groups.filter(trees=>trees.length>=3&&trees.length<=8&&!trees.some(t=>t[3]));
        for(const [name,pool] of [['broadleaf',typical],['mixed',mixed],['shore',shores]]){
          if(!pool.length)throw Error('No tree stands for '+name);
          const size=Math.min(pool.length,6);
          const sample=Array.from({length:size},(_,i)=>pool[Math.floor(i*pool.length/size)]);
          if(include('near')){
            const batch=api=>{
              const buffers=[];
              for(const items of sample)districtPacket({kind:'t',lod:0,quality:1,items},world,buffers,api);
              return buffers
            };
            let calls=0;
            const api={...wasm,spray_near(slope){calls++;return wasm.spray_near(slope)}};
            const a=batch(null),b=batch(api);
            if(!calls||a.length!==b.length)throw Error('Close stand fallback');
            for(const [i,x] of a.entries())equal(new Uint8Array(x),new Uint8Array(b[i]),'close trees');
            if(only&&include('buds')){
              const jsBuds={...wasm,bud_grow:null};
              run('buds-close-'+name,()=>batch(jsBuds),()=>batch(wasm),{cells:sample.length,trees:sample.flat().length})
            }
            run('near-'+name,()=>batch(null),()=>batch(wasm),{trees:sample.flat().length,cells:sample.length})
          }
          if(!include('sprays'))continue;
          const build=(trees,api)=>stand(trees,world,light,1,null,api);
          calls.spray_mesh=0;
          for(const trees of sample){
            const a=build(trees,null),b=build(trees,probe);
            if(a.children.length!==b.children.length)throw Error('Missing tree mesh');
            a.children.forEach(({geometry:g},i)=>{
              const ref=b.children[i].geometry;
              if(!g.boundingSphere.equals(ref.boundingSphere))throw Error('Bounding sphere mismatch');
              equal(g.index.array,ref.index.array,'spray index');
              for(const [key,attr] of Object.entries(g.attributes))equal(attr.array,ref.attributes[key].array,key)
            });
            release(a);release(b)
          }
          if(calls.spray_mesh!==sample.length)throw Error('Stand fallback');
          const batch=api=>{for(const trees of sample)release(build(trees,api))};
          if(only&&include('buds')){
            const jsBuds={...wasm,bud_grow:null};
            run('buds-'+name,()=>batch(jsBuds),()=>batch(wasm),{cells:sample.length,trees:sample.flat().length})
          }
          run('sprays-'+name,()=>batch(null),()=>batch(wasm),{cells:sample.length,trees:sample.flat().length})
        }
      }
      if(include('ground')||include('grass')){
        const landscape=new Landscape(new T.Scene(),world,light);
        const tint=[];
        for(const q of [1,2])for(const id of spots){
          const {x,z}=id==='state'?{x:640,z:260}:PLACES.find(p=>p.id===id);
          landscape.update(x,z,q,true);
          const build=()=>{
            const cells=new Map(),view=new GroundView(),draws=[];
            let origins=0;
            for(const [key,node] of landscape.cells){
              const patch=node?.userData.patch;
              if(!patch)continue;
              const {kind,count,source}=patch;
              origins+=count;
              const lawn=kind===2;
              const Layout=lawn?T.InstancedBufferAttribute:T.InstancedInterleavedBuffer;
              const data=new Layout(source.slice(),16);
              const m=lawn?{count,instanceMatrix:data,instanceColor:node.instanceColor.clone()}:
                {children:[{geometry:{instanceCount:count,attributes:{leafOrigin:{data}}}}]};
              cells.set(key,{userData:{patch:patchView(m,kind,q)}});
              draws.push({data,color:m.instanceColor,count:()=>lawn?m.count:m.children[0].geometry.instanceCount})
            }
            return {cells,view,origins,draws}
          };
          if(include('grass')){
            for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
              const u=(Math.floor(x/4)+i)*4,v=(Math.floor(z/4)+j)*4;
              const mesh=meadow(world,landscape.turf,u,v,4,q,random(6719*u+15373*v+1544));
              if(mesh)tint.push({mesh,original:mesh.instanceColor.array.slice()})
            }
          }
          if(!include('ground'))continue;
          const a=build(),b=build(),y=world.floor(x,z)+1.67,mirror=y<15&&z<135;
          if(!a.origins)continue;
          const cameras=Array.from({length:48},(_,i)=>{
            const cam=new T.PerspectiveCamera(70,16/9,.064,10000);
            cam.position.set(x+.9*Math.sin(i*.14),y,z+.9*Math.cos(i*.14));
            cam.rotation.set(-.35+.3*Math.cos(.24*i),i*Math.PI/24,0,'YXZ');
            cam.updateMatrixWorld(true);
            return cam
          });
          const rotate=({cells,view},api)=>{for(const cam of cameras)view.render(cells,cam,mirror,api)};
          calls.ground_select=0;
          for(const cam of cameras){
            a.view.render(a.cells,cam,mirror,null);
            b.view.render(b.cells,cam,mirror,probe);
            for(let i=0;i<a.draws.length;i++){
              const p=a.draws[i],r=b.draws[i];
              if(p.count()!==r.count())throw Error(id+' instance count');
              equal(p.data.array,r.data.array,id);
              if(p.color)equal(p.color.array,r.color.array,id)
            }
          }
          if(!calls.ground_select)throw Error(id+' ground fallback');
          run('ground-'+q+'-'+id,()=>rotate(a,null),()=>rotate(b,wasm),{origins:a.origins,mirror,cameras:cameras.length})
        }
        if(tint.length){
          const paint=api=>{
            for(const {mesh,original} of tint){
              mesh.instanceColor.array.set(original);
              colorGrass(mesh,api)
            }
          };
          paint(null);
          const colors=tint.map(({mesh})=>mesh.instanceColor.array.slice());
          paint(probe);
          if(calls.lawn_tint!==tint.length)throw Error('Grass fallback');
          tint.forEach(({mesh},i)=>equal(colors[i],mesh.instanceColor.array,'grass'));
          run('grass',()=>paint(null),()=>paint(wasm),{patches:tint.length,roots:tint.reduce((n,t)=>n+t.mesh.count,0)})
        }
      }
    }
    if(!scenarios.length)throw Error('No matching scenarios');
    return {rounds,scenarios,linearMemoryBytes:{client:wasm.memory.buffer.byteLength,district:district.memory.buffer.byteLength}}
  },{rounds,only:process.env.ONLY});
  report.head=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();
  report.chromium=browser.version();
  addCpuTimes(report,JSON.parse((await browser.stopTracing()).toString()));
  console.log('Chromium',report.chromium,'rounds',rounds,'median CPU ms per batch (JS, WASM)');
  for(const s of report.scenarios){
    const {js,wasm}=s.threadCpu.stats;
    console.log(s.id,js?.p50.toFixed(3)??'—',wasm.p50.toFixed(3))
  }
  if(process.env.OUT)writeFileSync(process.env.OUT,JSON.stringify(report,null,2))
}finally{await browser?.close();await server.close()}
