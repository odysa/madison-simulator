// Paired render of the same surveyed profiles, including all packed
// registration attributes, in main's GLSL and native WebGPU.
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {chromium} from 'playwright';

const browser=await chromium.launch({
  executablePath:process.env.CHROME||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
  args:['--enable-features=Vulkan','--use-vulkan=swiftshader','--disable-vulkan-surface','--enable-unsafe-webgpu','--use-angle=swiftshader','--enable-unsafe-swiftshader']
});
try{
  const page=await browser.newPage();
  const errors=[];
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,900))});
  page.on('pageerror',err=>errors.push(err.message));
  await page.route('http://localhost/**',r=>{
    const path=new URL(r.request().url()).pathname;
    if(path==='/')return r.fulfill({body:`<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/webgpu":"/node_modules/three/build/three.webgpu.js","three/tsl":"/node_modules/three/build/three.tsl.js"}}</script>`,
      contentType:'text/html'});
    if(/^\/art\/compact\/[a-z-]+\.webp$/.test(path))return r.fulfill({path:'public'+path,contentType:'image/webp'});
    if(/^\/(treeline|treeline-late|woods|daylight)\.webp$/.test(path))return r.fulfill({path:'public/art/compact'+path,contentType:'image/webp'});
    if(/^\/src\/[\w/-]+\.(js|json)$/.test(path)||/^\/node_modules\/three\/build\/three\.(webgpu|tsl|nodes|core|module)\.js$/.test(path))
      return r.fulfill({path:'.'+path,contentType:path.endsWith('.js')?'text/javascript':'application/json'});
    return r.fulfill({status:404,body:''})
  });
  await page.goto('http://localhost/');
  const values=await page.evaluate(async()=>{
    const T=await import('/node_modules/three/build/three.webgpu.js');
    const GL=await import('three');
    const {Light,loadPalette}=await import('/src/light.js');
    const {Drift,identity,plantDetails,plantMaterials}=await import('/src/foliage.js');
    const {loadCrowns,distantStand}=await import('/src/treeline.js');
    const {crownMaterial}=await import('/src/webgpu/game-crowns.js');
    const {leafSurface}=await import('/src/webgpu/campus-vegetation.js');
    const {shadowMaterials}=await import('/src/webgpu/campus-shadow.js');
    const {gameMaterials}=await import('/src/webgpu/game-materials.js');
    const {attribute}=await import('three/tsl');
    const profiles=await fetch('/src/tree-far.json').then(r=>r.json());
    const adapter=await navigator.gpu.requestAdapter();
    const device=await adapter.requestDevice();
    device.pushErrorScope('validation');
    async function load(file){
      const image=new Image();
      image.src='/'+file+'.webp';
      await image.decode();
      return image
    }
    const [atlas,afternoon,woods]=await Promise.all(['treeline','treeline-late','woods'].map(load));
    const width=512,height=128;
    const trees=profiles.map((p,i)=>{
      const t=[(i%8-3.5)*22,0,15,Number(p.species===3)];
      t.id=p.id;
      return t
    });
    const world={altitude:()=>0};
    async function render(gpu){
      const r=gpu?new T.WebGPURenderer({device}):new GL.WebGLRenderer();
      if(gpu)await r.init();
      const palette=await loadPalette(true,false,null,true);
      const light=new Light(r,palette,1);
      const u=light.u;
      u.shadeOn.value=0;
      const probes=new T.DataTexture(new Uint8Array([96,91,110,0,180,179,183,0]),1,2);
      probes.minFilter=probes.magFilter=T.LinearFilter;probes.needsUpdate=true;
      u.skyField.value=probes;u.probeRect.value.set(-512,-512,.001,.001);
      r.setRenderTarget(light.target);r.clear();r.setRenderTarget(null);
      u.outsideMap.value=light.target.depthTexture;
      const scene=new T.Scene(),cam=new T.OrthographicCamera(-90,90,22.5,-22.5,.1,700);
      scene.add(new T.DirectionalLight());
      const rt=gpu?new T.RenderTarget(width,height,{type:T.HalfFloatType}):new GL.WebGLRenderTarget(width,height);
      async function frame(shadow=false,eye=cam){
        r.setRenderTarget(rt);r.setClearColor(0,0);
        r.render(scene,eye);
        const pixels=gpu?await r.readRenderTargetPixelsAsync(rt,0,0,width,height):new Uint8Array(width*height*4);
        if(!gpu)r.readRenderTargetPixels(rt,0,0,width,height,pixels);
        let pixelsOn=0,sum=0;
        const luma=new Float32Array(width*height);
        for(let y=0;y<height;y++)for(let x=0;x<width;x++){
          const k=(x+(gpu?y:height-y-1)*width)*4;
          // The WebGL target is UNORM8. Clip both at display white,
          // including the warm transmitted highlights of airborne leaves.
          const channel=i=>gpu?255*Math.min(1,Math.max(0,T.DataUtils.fromHalfFloat(pixels[k+i])))**(1/2.2):pixels[k+i];
          const v=shadow?(gpu?255*T.DataUtils.fromHalfFloat(pixels[k]):pixels[k]):
            .213*channel(0)+.715*channel(1)+.072*channel(2);
          luma[x+width*y]=v;
          if(v>.5){sum+=v;pixelsOn++}
        }
        return {luma,pixelsOn,mean:sum/pixelsOn}
      }
      const frames=[];
      for(const [i,img] of [atlas,afternoon].entries()){
        light.crowns=loadCrowns(light,img);
        const models=[];
        for(let j=0;j<2;j++){
          const mesh=distantStand(trees.slice(j*8,j*8+8),world,light,identity).children[0];
          const root=mesh.geometry.attributes.position;
          for(let k=0;k<root.count;k++)root.setY(k,root.getY(k)+j*20);
          mesh.geometry.computeBoundingSphere();
          if(gpu){
            const g=mesh.geometry;
            g.setAttribute('uv',new T.Float32BufferAttribute(g.attributes.uv.array,2));
            mesh.material=crownMaterial(mesh,mesh.material)
          }
          models.push(mesh);scene.add(mesh)
        }
        u.sun.value.set(.5,i?.16:.77,-.47).normalize();
        cam.position.set(i?-29:8,20,i?264:108);cam.lookAt(0,20,0);
        u.time.value=12.4+i;
        u.foliageYear.value.set(0,i?.55:0,.22,0);
        frames.push(await frame());
        u.foliageYear.value.set(1,0,0,1);
        frames.push(await frame());
        scene.remove(...models)
      }
      // Original twig, needle, forest, shrub and leaf optics. Hinged
      // instances on the lower row exercise the transition to a folded
      // projection, vertex color and the moving terminal of each blade.
      plantMaterials(light);plantDetails(light,woods);
      const source=light.plants;
      const ids=[30,35,35.25,41,48.125,53,61.0625,62.25,64.09375,67,75,0];
      const cards=new T.Group();
      const near=new T.Group();
      const glCard=(tile,i,instanced)=>{
        const g=new T.PlaneGeometry(.79,.79,2,2),count=g.attributes.position.count;
        const tint=new Float32Array(count*3);
        for(let k=0;k<count;k++)tint.set([.83,.77,.62],k*3);
        g.setAttribute('tint',new T.Float32BufferAttribute(tint,3));
        g.setAttribute('tile',new T.Float32BufferAttribute(new Float32Array(count).fill(tile),1));
        if(tile===30){
          const st=g.attributes.uv;
          for(let k=0;k<count;k++)st.setX(k,.25*st.getX(k))
        }
        let card;
        if(instanced){
          g.translate(0,.395,0);
          g.setAttribute('hinge',new T.Float32BufferAttribute(new Float32Array(count*3),3));
          card=new T.InstancedMesh(g,source,1);
          card.setMatrixAt(0,new T.Matrix4().makeRotationY(.27).setPosition(i*.86-2.15,-.88,.2));
          card.setColorAt(0,new T.Color(.74,.82,.89));
          near.add(card)
        }else{
          g.translate(i*.86-4.73,.53,0);
          card=new T.Mesh(g,source);cards.add(card)
        }
        if(gpu){
          const m=new T.MeshStandardNodeMaterial({side:T.DoubleSide});
          m.colorNode=leafSurface(m,source.uniforms,attribute('tint','vec3'),instanced).pow(2.2);
          card.material=m
        }
      };
      ids.forEach((tile,i)=>glCard(tile,i,false));
      [48,49.25,50.375,54.125,58,60].forEach((tile,i)=>glCard(tile,i,true));
      scene.add(cards,near);
      Object.assign(cam,{left:-5.4,right:5.4,bottom:-1.35,top:1.35});
      cam.updateProjectionMatrix();
      u.sun.value.set(.73,.69,.54).normalize();
      for(const [dist,t,year] of [[3,12,0],[6,12.3,0],[21,13.1,0],[50,14,0],[14,14,1]]){
        cam.position.set(0,0,dist);cam.lookAt(0,0,0);
        u.time.value=t;u.foliageYear.value.set(year,0,0,1);
        frames.push(await frame())
      }
      // Compare packed caster depth and the moving-vegetation flag,
      // including cutout and dormant foliage, before filtering.
      const shadows=shadowMaterials(mesh=>mesh.material);
      scene.traverse(mesh=>{
        if(!mesh.isMesh)return;
        mesh.userData.depth=light.plantDepth;
        mesh.material=gpu?shadows(mesh,source):light.plantDepth
      });
      cam.far=12;cam.updateProjectionMatrix();
      cam.position.set(0,0,4);cam.lookAt(0,0,0);
      for(const bare of [0,1]){
        u.foliageYear.value.set(bare,0,0,bare);
        frames.push(await frame(true))
      }
      // A pine shoot crossing the perspective cutoff must not create a
      // long streak towards the world origin when only its tip clips.
      scene.remove(cards,near);
      const eye=new T.PerspectiveCamera(16,width/height,.075,320);
      eye.position.set(9,1,8);
      const points=[],tint=[],st=[];
      function vertex(x,y,depth,s,t){
        points.push(eye.position.x+x,eye.position.y+y,eye.position.z-depth);
        tint.push(.69,.77,.60);st.push(s,t)
      }
      for(let x=-5;x<=1;x++)for(let y=-3;y<=3;y++){
        const z=Math.sqrt(32.5**2-x*x-y*y);
        vertex(x-.013,y,z-.075,0,0);vertex(x+.013,y,z-.075,1,0);vertex(x,y+.044,z+.078,.5,1)
      }
      // Nearby control needles face the sky and retain their snow cover.
      for(const [s,t] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]])vertex(3+s*5,4*t-2,23,s,t);
      const count=points.length/3,normals=new Float32Array(count*3);
      for(let i=0;i<count;i++)normals.set([0,.8,.6],i*3);
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(points,3));
      g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
      g.setAttribute('uv',new T.Float32BufferAttribute(st,2));
      g.setAttribute('tint',new T.Float32BufferAttribute(tint,3));
      g.setAttribute('tile',new T.Float32BufferAttribute(new Float32Array(count).fill(35.25),1));
      const pine=new T.Mesh(g,source);
      if(gpu){
        const m=new T.MeshStandardNodeMaterial({side:T.DoubleSide});
        m.colorNode=leafSurface(m,source.uniforms,attribute('tint','vec3')).pow(2.2);
        pine.material=m
      }
      scene.add(pine);
      for(const cover of [0,1]){
        u.climate.value.set(.1,0,cover,0);
        u.foliageYear.value.set(cover,0,0,cover);
        frames.push(await frame(false,eye))
      }
      scene.remove(pine);
      // Actual falling-leaf emitters have coincident rest positions. A
      // generic palette material makes every triangle disappear. Exercise
      // the same material selection as gameplay with the live gust clock.
      const grove=Array.from({length:256},(_,i)=>Object.assign([(i%32)*.28-5,Math.floor(i/32)-3,4,0],{id:i}));
      const drift=new Drift(scene,{treesGrid:{near:()=>grove},floor:()=>0},light);
      drift.update(0,0,false);
      if(gpu)drift.node.material=gameMaterials()(drift.node,drift.mat,false);
      cam.far=60;cam.updateProjectionMatrix();
      cam.position.set(0,1.42,11);cam.lookAt(0,1.42,0);
      u.foliageYear.value.set(0,0,0,0);
      for(const [t,night] of [[12.4,0],[13.1,0],[13.1,.87]]){
        u.time.value=t;
        u.climate.value.set(.08,night,0,0);
        u.keyLight.value.set(.84*night,0,night,0);
        frames.push(await frame())
      }
      r.setRenderTarget(null);rt.dispose();light.target.dispose();r.dispose();
      return frames
    }
    const gl=await render(false),gpu=await render(true);
    const compare=gl.map((frame,i)=>{
      const b=gpu[i];
      let d=0;
      for(let j=0;j<frame.luma.length;j++)d+=(frame.luma[j]-b.luma[j])**2;
      return {rms:Math.sqrt(d/frame.luma.length),cover:[frame.pixelsOn,b.pixelsOn],luma:[frame.mean,b.mean]}
    });
    return {compare,error:(await device.popErrorScope())?.message}
  });
  console.dir(values,{depth:4});
  assert.deepEqual(errors,[]);
  assert.equal(values.error,undefined);
  const frames=values.compare;
  for(const [index,{rms,luma,cover}] of frames.entries()){
    assert.ok(cover[0]>2500&&Math.abs(cover[1]/cover[0]-1)<.025,'branch coverage '+index);
    assert.ok(Math.abs(luma[1]-luma[0])<2,'branch light '+index);
    assert.ok(rms<(index<4?2:5),'branch RMS '+index)
  }
  assert.notEqual(frames[13].cover[1],frames[14].cover[1],'airborne leaves move');
  assert.ok(frames[15].luma[1]<frames[14].luma[1]*.75,'airborne leaves darken at night');
  for(const [summer,winter] of [[0,1],[2,3],[4,8],[9,10]]){
    assert.ok(frames[winter].cover[1]<frames[summer].cover[1]*.8,'winter thinning')
  }
}finally{await browser.close()}
