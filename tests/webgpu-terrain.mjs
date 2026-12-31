// Compare WebGPU terrain, streetwork, grass, leaf litter, Terrace flowers
// and enamel to their WebGL shaders. Use --scans for photographic maps.
// Use --display to exercise live material translation and output encoding.
// Use --headlights-only for terrain, road overlays and railroad crossings at night.
// Use --props-only for night light sprites, lawn ornaments and contacts.
// Use --infrastructure-only for landmark sculpture, bridges and menus.
// Use --quay-only for Terrace tree grates, wet steps, coping and rails.
// Use --masonry-only for both architecture LODs and solid palette blocks.
// Use --windows-only for glazed bays, glyphs, counters and shop windows.
// All samples come from the HDR scene buffer, before temporal processing.
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {chromium} from 'playwright';

import {NightGlow} from '../src/night-glow.js';
import {FlamingoFlock} from '../src/flamingo-flock.js';
import {ParkBridge} from '../src/park-bridge.js';
import {terraceMenus} from '../src/terrace-menus.js';
import {teminMaterial} from '../src/temin-bridge.js';
import {sculptureMaterial} from '../src/terrace-bronze.js';
import {terraceWells} from '../src/terrace-wells.js';
import {dressStone} from '../src/terrace-botany-stone.js';
import {shorePaving} from '../src/quay.js';
import {Batch} from '../src/mesh.js';
import {Light} from '../src/light.js';
import {facadeMaterial} from '../src/landmark-surfaces.js';
import {reflectionMap} from '../src/landmark-reflections.js';
import {distantFacade} from '../src/landmark-distance.js';
import {grassField} from '../src/grass-field.js';
import {buildGround} from '../src/ground.js';
import {meadowMaterial} from '../src/meadow.js';
import {fallMaterial} from '../src/leaf-fall.js';
import {Planting} from '../src/terrace-botany.js';
import {furniture} from '../src/enamel.js';
import {streetMaterial} from '../src/roadside-material.js';
import {railMaterial} from '../src/railroad.js';

// Only the GLSL programs are needed. Stand in for the CPU-side canvas
// painting the empty tile, then supply the same synthetic textures to both.
global.document={createElement:()=>({getContext:()=>new Proxy({}, {get:()=>()=>{}})})};
const grid={get:()=>[],near:()=>[]};
const world={altitude:()=>4,roadsGrid:grid,areasGrid:grid,buildingsGrid:grid,treesGrid:grid,solid:grid};
function shaders({vertexShader,fragmentShader}){return {vertexShader,fragmentShader}}
const programs={terrain:shaders(buildGround(world,{u:{}},512,512,3).material),street:shaders(streetMaterial({u:{}}))};
const fall=fallMaterial({u:{}},{uniforms:{}});
programs.blade=shaders(fall.blade);programs.contact=shaders(fall.shadow);
programs.grass=shaders(meadowMaterial({u:{}},{uniforms:{}}));
const chairs=furniture({u:{}});
programs.chair=shaders(chairs.paint);programs.chairShadow=shaders(chairs.depth);
const garden=new Planting();
garden.boughs.quad([-1,0,1],[1,0,1],[1,0,-1],[-1,0,-1],0xffffff);
garden.grow({add:mesh=>{
  programs.garden=shaders(mesh.material);
  programs.gardenShadow=shaders(mesh.userData.depth)
}},{u:{}}).next();
programs.display=process.argv.includes('--display');
programs.headlights=process.argv.includes('--headlights-only');
if(programs.headlights)programs.rail=shaders(railMaterial({u:{}}));
programs.terraceOnly=process.argv.includes('--terrace-only');
programs.propsOnly=process.argv.includes('--props-only');
if(programs.propsOnly){
  const scene={add(){}},light={u:{}},world={onLawn:()=>false};
  const birds=new FlamingoFlock({scene,light,world},[]);
  programs.flock=shaders(birds.shader);
  programs.footing=shaders(birds.footing);
  programs.glow=shaders(new NightGlow(scene,light).mesh.material)
}
programs.features=process.argv.includes('--infrastructure-only');
if(programs.features){
  const light=new Light({}, {userData:{}},1);
  const root={add(mesh){programs[mesh.name]=shaders(mesh.material)}};
  terraceMenus(root,light);
  new ParkBridge(root,{},light).update(-53,251);
  programs['Lakeshore Path at Willow Creek']=shaders(teminMaterial(light.solid).main);
  programs['Alumni Park sculpture']=shaders(sculptureMaterial(light))
}
programs.quayOnly=process.argv.includes('--quay-only');
if(programs.quayOnly){
  const scene={add(mesh){
    if(mesh.name.startsWith('Terrace tree wells'))programs.treeWell=shaders(mesh.material);
    if(mesh.name.startsWith('Limestone coping'))programs.planter=shaders(mesh.material);
    if(mesh.name.startsWith('Granite seating'))programs.granite=shaders(mesh.material)
  }};
  const light=new Light({}, {userData:{}},1);
  const masonry=new Batch();
  masonry.box(0,0,0,1,1,1,0xffffff);
  const w={treesGrid:{near:()=>[[47.8,41]]},altitude:()=>4,circle(){}};
  terraceWells(scene,w,light,masonry);dressStone(scene,masonry,light);shorePaving(scene,w,light)
}
programs.masonryOnly=process.argv.includes('--masonry-only');
programs.windowsOnly=process.argv.includes('--windows-only');
programs.windowFilter=process.argv.find(arg=>arg.startsWith('--window-filter='))?.slice('--window-filter='.length);
if(programs.masonryOnly||programs.windowsOnly){
  programs.reflectionMap=reflectionMap;
  global.Path2D=class {};
  global.document.createElement=()=>({getContext:()=>new Proxy({}, {get:()=>()=>({
    actualBoundingBoxLeft:1,actualBoundingBoxRight:1,actualBoundingBoxAscent:1,actualBoundingBoxDescent:1,addColorStop:()=>{}
  })})});
  const light=new Light({}, {userData:{}},1);
  light.plants={uniforms:{trees:{}}};
  programs.solid=shaders(light.solid);
  programs.near=shaders(facadeMaterial(light,{trees:[],buildings:[]}));
  programs.distant=shaders(distantFacade(light,true));
  programs.plain=shaders(distantFacade(light,false))
}
// --scans also exercises the shipped photographic textures and mip chains.
if(process.argv.includes('--scans'))programs.grassMap=[...grassField().image.data];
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
    if(/^\/art\/compact\/[a-z-]+\.webp$/.test(path))
      return r.fulfill({path:'public'+path,contentType:'image/webp'});
    if(/^\/src\/[\w/-]+\.(js|json)$/.test(path)||/^\/node_modules\/three\/build\/three\.(webgpu|tsl|nodes|core|module)\.js$/.test(path))
      return r.fulfill({path:'.'+path,contentType:path.endsWith('.js')?'text/javascript':'application/json'});
    return r.fulfill({status:404,body:''})
  });
  await page.goto('http://localhost/');
  const values=await page.evaluate(async programs=>{
    const T=await import('three/webgpu');
    const {attribute,vec3}=await import('three/tsl');
    const {terrain,street}=await import('/src/webgpu/game-terrain.js');
    const {turf,litter}=await import('/src/webgpu/game-meadow.js');
    const {terraceMaterial}=await import('/src/webgpu/game-terrace.js');
    const GL=await import('three');
    const translate=programs.display?(await import('/src/webgpu/game-materials.js')).gameMaterials():null;
    function display(mesh,shader,inputs,defines={},name=''){
      // Isolate fixtures exactly as live mesh producers do. Sharing the
      // test atlas with every input would route roads through the lawn.
      const uniforms={...inputs};
      if(shader!==programs.terrain)delete uniforms.groundMap;
      if(shader!==programs.grass)delete uniforms.tufts;
      const source=new GL.ShaderMaterial({...shader,defines,uniforms,name,side:GL.DoubleSide});
      const material=translate(mesh,source,true);
      if(!material.campusDisplay)throw Error('Display shader inactive for '+(mesh.name||name||'surface'));
      return material
    }
    const gl=new GL.WebGLRenderer({alpha:true});
    const webglTarget=new GL.WebGLRenderTarget(16,16,{type:GL.HalfFloatType});
    gl.setRenderTarget(webglTarget);
    const adapter=await navigator.gpu.requestAdapter();
    const device=await adapter.requestDevice();
    device.pushErrorScope('validation');
    const compile=device.createShaderModule.bind(device);
    const repeats=[];
    device.createShaderModule=opts=>{
      const count=(opts.code.match(/(campusGround|campusStreet|foldLeaf|meadowPoint|meadowFiber|botany|nearWall|distantWall|solidWall|treeGrate|gardenStone|shorePaving|teminBridge|bronze)\s*\(/g)||[]).length;
      if(count>2)repeats.push([count,opts.code.match(/campusGround|campusStreet|foldLeaf|meadowPoint|meadowFiber|botany|nearWall|distantWall|solidWall|treeGrate|gardenStone|shorePaving|teminBridge|bronze/)[0]]);
      return compile(opts)
    };
    const renderer=new T.WebGPURenderer({device});
    await renderer.init();
    const target=new T.RenderTarget(16,16,{type:T.HalfFloatType});
    renderer.setRenderTarget(target);
    const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,200);
    camera.up.set(0,0,-1);
    function tex(r=128,g=r,b=g,a=255,layers=0){
      const pixels=new Uint8Array(4*(layers||1));
      for(let i=0;i<pixels.length;i+=4)pixels.set([r,g,b,a],i);
      const t=layers?new T.DataArrayTexture(pixels,1,1,layers):new T.DataTexture(pixels,1,1);
      t.magFilter=t.minFilter=T.LinearFilter;
      t.wrapS=t.wrapT=T.RepeatWrapping;
      t.needsUpdate=true;
      return t
    }
    const inputs={sun:new T.Vector3(.6,.7,.2).normalize(),keyLight:new T.Vector4(0,0,0,0),
      climate:new T.Vector4(0,0,0,0),foliageYear:new T.Vector4(0,0,0,0),highQuality:0,microContrast:1,
      palette:tex(128,128,128,255,76),grassMap:tex(128,128,128,128),closeTex:tex(128,128,128,128,8),
      reliefMap:tex(128,128,220,255,24),groundMap:tex(0),shoulders:tex(128),tileOrigin:new T.Vector2(),
      tufts:tex(95,134,61),sodCorner:new T.Vector2(141,44),time:1,
      sodHeights:new T.DataTexture(new Float32Array(24*24*4).fill(4),24,24,T.RGBAFormat,T.FloatType),
      leafWake:Array.from({length:6},()=>new T.Vector4(0,0,-999,0)),leafVel:new T.Vector2(0,0),
      walkField:tex(128),walkCorner:new T.Vector2(),walkMix:1};
    inputs.sodHeights.needsUpdate=true;
    const u=Object.fromEntries(Object.entries(inputs).map(([key,value])=>[key,{value}]));
    const depthTexture=new GL.DepthTexture(16,16);
    depthTexture.compareFunction=GL.LessEqualCompare;
    gl.setRenderTarget(new GL.WebGLRenderTarget(16,16,{depthTexture}));
    gl.clear();
    gl.setRenderTarget(webglTarget);
    const reference={...u};
    const neutral={rayHeader:new T.Vector4(0,0,0,0),rayViewport:new T.Vector4(0,0,0,0),rayReflection:tex(0),florets:tex(154,188,63,255,4),outsideMap:depthTexture,shadows:depthTexture,sunVP:new T.Matrix4(),outsideVP:new T.Matrix4(),
      skyTurn:new T.Vector2(0,1),skyField:tex(),lampMap:tex(0),skyDome:tex(),blockers:tex(),
      farPixel:0,texel:0,coverageOn:0,shadeOn:0,haze:0,dusk:new T.Vector4(0,0,0,0),lampRect:new T.Vector4(0,0,0,0),probeRect:new T.Vector4(0,0,0,0),
      beamAt:Array.from({length:6},()=>new T.Vector4(0,0,0,0)),beamTo:Array.from({length:6},()=>new T.Vector3())};
    for(const [key,value] of Object.entries(neutral))reference[key]={value};
    const light=new T.DirectionalLight();
    light.position.copy(inputs.sun);
    scene.add(light);
    const out={};
    async function compare(name,mesh,x,z,program,defines,shadow=false,height=2){
      scene.add(mesh);
      camera.position.set(x,4+height,z);
      camera.lookAt(x,4,z);
      renderer.render(scene,camera);
      const pixel=await renderer.readRenderTargetPixelsAsync(target,8,8,1,1);
      const gpu=Array.from(pixel).slice(0,4).map((n,i)=>Math.round(255*Math.pow(T.DataUtils.fromHalfFloat(n),i===3||mesh.material.campusDisplay?1:1/2.2)));
      mesh.material.dispose();
      mesh.material=new GL.ShaderMaterial({...program,
        uniforms:reference,defines,side:GL.DoubleSide});
      gl.render(scene,camera);
      const rgba=new Uint16Array(4);
      gl.readRenderTargetPixels(webglTarget,8,7,1,1,rgba);
      out[name]={gpu,gl:Array.from(rgba,n=>Math.round(255*T.DataUtils.fromHalfFloat(n)))};
      // Depth encodings vary with backend. Compare coverage before packing.
      if(shadow){
        const sample=out[name];
        out[name]={gpu:sample.gpu.slice(3),gl:sample.gl.slice(3)}
      }
      scene.remove(mesh);
      mesh.geometry.dispose();
      mesh.material.dispose()
    }
    async function probe(name,x,z,mask,defs,height){
      inputs.groundMap.image.data.set(mask);
      inputs.groundMap.needsUpdate=true;
      const isStreet=typeof defs==='number';
      const m=new T.MeshStandardNodeMaterial({side:T.DoubleSide});
      m.colorNode=(isStreet?street(m,u,attribute('tile','float').round(),attribute('tint','vec3')):terrain(m,u,defs)).max(0).pow(2.2);
      const mesh=new T.Mesh(new T.PlaneGeometry(2,2).rotateX(-Math.PI/2).translate(x,4,z),m);
      if(isStreet){
        mesh.geometry.setAttribute('tile',new T.Float32BufferAttribute(Array(4).fill(defs),1));
        mesh.geometry.setAttribute('tint',new T.Float32BufferAttribute(Array(12).fill(.7),3));
        const uv=mesh.geometry.attributes.uv;
        for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)-.5,uv.getY(i)-.5)
      }
      const shader=isStreet?programs.street:programs.terrain,defines=isStreet?{}:defs;
      if(translate){
        if(isStreet)mesh.name='Madison curbs and streetwork';
        mesh.material=display(mesh,shader,u,defines)
      }
      await compare(name,mesh,x,z,shader,defines,false,height)
    }
    if(programs.headlights){
      const {tracks}=await import('/src/webgpu/actor-roadside.js');
      for(const key of ['haze','lampMap','lampRect','beamAt','beamTo'])u[key]=reference[key];
      inputs.climate.set(.14,1,0,.1);
      inputs.keyLight.set(.85,0,1,0);
      const [x,z]=[165,68];
      // Roads and ground share the same headlight cones. Only the overlay
      // uses the final normal to weight beam incidence.
      for(const phase of ['dark','beams','lamps']){
        if(phase==='beams'){
          reference.beamAt.value[0].set(x,5.7,z+4,.92);
          reference.beamTo.value[0].set(0,-1.7,-4).normalize();
          reference.beamAt.value[1].set(x+1,5.4,z+2,.65);
          reference.beamTo.value[1].set(-1,-1.4,-2).normalize()
        }
        if(phase==='lamps'){
          reference.beamAt.value[0].w=0;
          reference.lampMap.value=tex(136,139,128)
        }
        await probe(phase+'Ground',x,z,[0,255,0,255],{});
        await probe(phase+'Overlay',x,z,[0,255,0,255],3);
        const g=new T.PlaneGeometry(2,2).rotateX(-Math.PI/2).translate(x,4,z);
        g.setAttribute('tile',new T.Float32BufferAttribute(Array(4).fill(4),1));
        g.setAttribute('tint',new T.Float32BufferAttribute(Array(12).fill(.79),3));
        const mesh=new T.Mesh(g,tracks({uniforms:u,side:T.DoubleSide}));
        await compare(phase+'Rail',mesh,x,z,programs.rail,{})
      }
      const error=await device.popErrorScope();
      return {out,repeats,error:error?.message}
    }
    async function vegetation(name,id=0,height=.085){
      const grass=name==='grass',contact=name==='contact';
      const m=new T.MeshStandardNodeMaterial({side:T.DoubleSide});
      m.colorNode=(grass?turf(m,u):litter(m,u,contact)).max(0).pow(2.2);
      const g=new T.PlaneGeometry(1,1,4,4);
      let mesh;
      if(grass){
        g.rotateX(-Math.PI/2).translate(0,height,0);
        g.setAttribute('tile',new T.Float32BufferAttribute(Array(25).fill(id),1));
        g.setAttribute('tint',new T.Float32BufferAttribute(Array(75).fill(.68),3));
        mesh=new T.InstancedMesh(g,m,1);
        const transform=new T.Matrix4().set(1,0,0,165,.085,.8,-.065,4,0,0,1,68,0,0,0,1);
        mesh.setMatrixAt(0,transform);
        mesh.setColorAt(0,new T.Color(.91,.87,1.08));
      }else{
        g.scale(2,2,1);
        const attributes={leafOrigin:[165,4,68,1.1],form:[1,0,48,.93],axis:[0,0,.453,.047],leafColor:[.7,.65,.45,.27]};
        for(const [k,v] of Object.entries(attributes))g.setAttribute(k,new T.Float32BufferAttribute(Array(25).fill(v).flat(),4));
        mesh=new T.Mesh(g,m)
      }
      mesh.frustumCulled=false;
      const defines=contact?{LEAF_CONTACT:1}:{};
      if(translate)mesh.material=display(mesh,programs[name],u,defines);
      await compare(name+id,mesh,165,68,programs[name],defines)
    }
    async function terrace(name,tag,id,kind,offset=0,shadow=false){
      const g=new T.PlaneGeometry(1,1,4,4).rotateX(-Math.PI/2).translate(0,.085,0);
      g.setAttribute('tile',new T.Float32BufferAttribute(Array(25).fill(id),1));
      g.setAttribute('tint',new T.Float32BufferAttribute(Array(25).fill([.72,.45,.29]).flat(),3));
      const st=g.attributes.uv;
      for(let i=0;i<st.count;i++)st.setXY(i,st.getX(i)+offset,st.getY(i)+.0625);
      const garden=tag==='garden';
      const mesh=kind?new T.InstancedMesh(g,null,1):new T.Mesh(g);
      if(kind){
        mesh.setMatrixAt(0,new T.Matrix4().makeScale(1,.7,.8).setPosition(165,4,68));
        if(kind===2)mesh.setColorAt(0,new T.Color(.77,1.12,.79));
      }else mesh.position.set(165,4,68);
      const source={...programs[tag],uniforms:{...u,skyDome:reference.skyDome,skyTurn:reference.skyTurn,
        dusk:reference.dusk,coverageOn:reference.coverageOn,rayHeader:reference.rayHeader,rayReflection:reference.rayReflection,
        rayViewport:reference.rayViewport},side:T.DoubleSide};
      if(garden)source.uniforms.florets=reference.florets;
      const mat=terraceMaterial(mesh,source);
      if(shadow){
        mesh.material=new T.MeshBasicNodeMaterial({side:T.DoubleSide});
        mesh.material.positionNode=mat.positionNode;
        mesh.material.maskNode=mat.maskShadowNode;
        mesh.material.colorNode=vec3(1)
      }else mesh.material=mat;
      mesh.frustumCulled=false;
      await compare(name,mesh,165,68,programs[shadow?tag+'Shadow':tag],{},shadow)
    }
    if(programs.propsOnly){
      const {infrastructureMaterial}=await import('/src/webgpu/game-infrastructure.js');
      const {output,vec4}=await import('three/tsl');
      const common={...u,wirePixel:{value:.0041},haze:{value:.0014}};
      reference.wirePixel=common.wirePixel;
      reference.haze=common.haze;
      const parent=new T.Group();
      parent.name='Bascom Hill · flamingos';scene.add(parent);
      async function compareProp(name,kind,x,y,z,d,motion=0){
        const contact=kind==='footing',halo=kind==='glow';
        const tag=contact?'footing':halo?'glow':'flock';
        let geometry;
        if(halo){
          const plane=new T.PlaneGeometry(1,1);
          geometry=new T.InstancedBufferGeometry();
          geometry.setAttribute('position',plane.attributes.position);geometry.setIndex(plane.index);
          geometry.setAttribute('source',new T.InstancedBufferAttribute(new Float32Array([x+.03,y-.12,z,.659]),4));
          geometry.setAttribute('tint',new T.InstancedBufferAttribute(new Float32Array([.74,.485,.227]),3));
          geometry.instanceCount=1
        }else{
          geometry=new T.PlaneGeometry(1.73,1.717);
          if(contact)geometry.rotateX(-Math.PI/2);
          else{
            geometry.setAttribute('tile',new T.Float32BufferAttribute(Array(4).fill(kind),1));
            geometry.setAttribute('tint',new T.Float32BufferAttribute(Array(4).fill([.87,.207,.359]).flat(),3))
          }
        }
        const extras=halo?{transparent:true,depthWrite:false,blending:T.CustomBlending,
          blendSrc:T.OneFactor,blendDst:T.OneFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor}:
          contact?{transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}:{};
        const shader=new GL.ShaderMaterial({...programs[tag],side:contact?T.FrontSide:T.DoubleSide,uniforms:reference,...extras});
        const mesh=halo?new T.Mesh(geometry):new T.InstancedMesh(geometry,shader,1);
        if(halo)mesh.name='Lights at night';
        else mesh.setMatrixAt(0,new T.Matrix4().makeRotationY(motion).setPosition(x,y,z));
        mesh.frustumCulled=false;
        parent.add(mesh);
        const source={...programs[tag],side:shader.side,uniforms:contact?{}:common,...extras};
        const m=infrastructureMaterial(mesh,source);
        const value=m.outputNode??output;
        m.outputNode=vec4(value.rgb.max(0).pow(1/2.2),value.a);
        const side=contact?.32:1;
        const cam=new T.OrthographicCamera(-side,side,side,-side,.1,100);
        if(contact)cam.up.set(0,0,-1);
        cam.position.set(x,y+(contact?d:0),z+(contact?0:d));cam.lookAt(x,y,z);
        mesh.material=m;renderer.render(scene,cam);
        const pixels=await renderer.readRenderTargetPixelsAsync(target,0,0,16,16);
        const checked=await device.popErrorScope();
        if(checked)throw new Error(checked.message);
        device.pushErrorScope('validation');
        mesh.material=shader;gl.render(scene,cam);
        const rgba=new Uint16Array(4*16*16);
        gl.readRenderTargetPixels(webglTarget,0,0,16,16,rgba);
        for(const [i,[row,col]] of [[8,8],[8,9],[7,6],[4,7],[1,12]].entries()){
          const read=(buffer,r)=>{
            const offset=(r*16+col)*4;
            return Array.from(buffer.slice(offset,offset+4),v=>Math.round(255*T.DataUtils.fromHalfFloat(v)))
          };
          out[name+'_'+i]={gpu:read(pixels,15-row),gl:read(rgba,row)}
        }
        parent.remove(mesh);geometry.dispose();shader.dispose();m.dispose()
      }
      for(const kind of [0,1,2,3]){
        await compareProp('bird'+kind,kind,-235.83,21.24,194,3.14);
        await compareProp('farBird'+kind,kind,-235.83,21.24,194,18.42,.251)
      }
      await compareProp('feet','footing',-235.83,21.24,194,2.1);
      await compareProp('day','glow',60,4,66,3.6);
      inputs.climate.set(.21,.87,0,0);
      inputs.keyLight.set(.12,0,.23,.0021);
      await compareProp('lamp','glow',60,4,66,3.6);
      await compareProp('mirror','glow',60,-3,66,3.6);
      await compareProp('haze','glow',60,4,66,44);
      const error=await device.popErrorScope();
      return {out,repeats,error:error?.message}
    }
    if(programs.quayOnly||programs.features){
      const {infrastructureMaterial}=await import('/src/webgpu/game-infrastructure.js');
      const {treeWell,planter,granite}=await import('/src/webgpu/game-quay.js');
      const maps={...u,skyTurn:reference.skyTurn,skyDome:reference.skyDome,dusk:reference.dusk};
      const materials=new Map();
      u.highQuality.value=2;
      u.palette.value=pattern(76,false);
      u.reliefMap.value=pattern(24,true);
      u.closeTex.value=pattern(8,false);
      async function shoreline(tag,mode,tiles,{half=.5,distance=2,x=24.073,z=38.72,y=2.14,side=false}={}){
        const count=tiles.length;
        const g=new T.BufferGeometry();
        const pos=[],tint=[],normals=[],tile=[],st=[];
        for(let i=0;i<count;i++)for(const [a,b] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
          const [id,s,t,dx=.23,dy=.18]=tiles[i];
          const left=(i%4+a)/2-1,up=(Math.floor(i/4)+b)/2-1;
          pos.push(x+left*half,y+(side?up*half:0),z-(side?0:up*half));
          normals.push(...(side?[0,0,1]:[0,1,0]));
          const [r,h,v]=mode==='treeWell'?[.602,.907,.67]:[.921,.856,.8];
          tint.push(r,h,v);tile.push(id);
          st.push(s+(a-.375)*dx,t+(b-.375)*dy)
        }
        for(const [key,values,size] of [['position',pos,3],['normal',normals,3],['tile',tile,1],['tint',tint,3],['uv',st,2]])
          g.setAttribute(key,new T.Float32BufferAttribute(values,size));
        if(!materials.has(mode)){
          let gpu;
          if(programs.features){
            gpu=infrastructureMaterial({name:mode,geometry:g},{...programs[mode],side:T.DoubleSide,uniforms:maps})
          }else if(translate){
            const mesh=new T.Mesh(g);
            mesh.name={treeWell:'Terrace tree wells and cast iron grates',planter:'Limestone coping and mulched beds',
              granite:'Granite seating steps and level promenades'}[mode];
            gpu=display(mesh,programs[mode],maps)
          }else{
            gpu=new T.MeshStandardNodeMaterial({side:T.DoubleSide});
            const id=attribute('tile','float').round(),base=attribute('tint','vec3');
            const color=mode==='treeWell'?treeWell(gpu,maps,base):mode==='planter'?
              planter(gpu,maps,id,base):granite(gpu,maps,id,base);
            gpu.colorNode=color.max(0).pow(2.2);
          }
          const ref=new GL.ShaderMaterial({...programs[mode],uniforms:reference,side:GL.DoubleSide});
          materials.set(mode,{gpu,ref})
        }
        const {gpu,ref}=materials.get(mode),mesh=new T.Mesh(g,gpu);
        const cam=new T.OrthographicCamera(-half,half,half,-half,.1,120);
        cam.position.set(x,y+(side?0:distance),z+(side?distance:0));
        if(!side)cam.up.set(0,0,-1);
        cam.lookAt(x,y,z);
        scene.add(mesh);renderer.render(scene,cam);
        const pixels=await renderer.readRenderTargetPixelsAsync(target,0,0,16,16);
        const checked=await device.popErrorScope();
        if(checked)throw new Error(checked.message);
        device.pushErrorScope('validation');
        mesh.material=ref;ref.uniformsNeedUpdate=true;
        gl.render(scene,cam);
        const rgba=new Uint16Array(4*16*16);
        gl.readRenderTargetPixels(webglTarget,0,0,16,16,rgba);
        for(let i=0;i<count;i++){
          const col=4*(i%4)+1,row=4*Math.floor(i/4)+1;
          const read=(buffer,r,gamma)=>{
            const offset=(r*16+col)*4;
            return Array.from(buffer.slice(offset,offset+4),(v,k)=>Math.round(255*Math.pow(T.DataUtils.fromHalfFloat(v),k===3?1:gamma)))
          };
          out[tag+i]={gpu:read(pixels,15-row,gpu.campusDisplay?1:1/2.2),gl:read(rgba,row,1)}
        }
        scene.remove(mesh);g.dispose()
      }
      if(programs.features){
        maps.board=reference.board={value:tex(175,86,52)};
        maps.inscription=reference.inscription={value:tex(106,176,228,153)};
        const park='North Park Street pedestrian bridge',willow='Lakeshore Path at Willow Creek';
        const art='Alumni Park sculpture',menu='Concession menus';
        const bronze=[0,1,2,3,4,5,6,7].map(id=>[id,.742,.283]);
        const bridge=[0,1,2,3,4,5,6,7,8,9,40,48,60,61].map(id=>[id,.457,.317]);
        const lettering=[[0,.28,.21],[1,.56,.32],[2,.48,.78],[3,.25,.06],[4,.35,.52],[5,.5,.5],[2,-.18,.013]];
        await shoreline('park',park,lettering,{x:-53.6,y:9,z:251,side:true});
        await shoreline('bronze',art,bronze);
        await shoreline('cast',art,bronze,{distance:19,side:true});
        await shoreline('chalk',menu,[[0,.43,.28]],{side:true});
        await shoreline('creek',willow,bridge,{x:-1736.4,y:1.92,z:-101.8});
        await shoreline('pilaster',willow,bridge,{x:-1732.2,y:1.74,z:-105.16,side:true});
        // A cut-out just above and just below 36% coverage.
        const palette=u.palette.value;
        for(const layer of [48,60])for(let i=0;i<64;i++){
          palette.image.data[(layer*64+i)*4+3]=layer===48?91:93
        }
        palette.needsUpdate=true;
        await shoreline('vine',willow,[[48,.2,.42],[60,.2,.56]],{side:true});
        inputs.climate.set(.83,.53,.9,1);
        inputs.keyLight.set(.23,0,.24,0);
        await shoreline('rain',art,bronze,{side:true});
        await shoreline('rainBridge',park,lettering,{side:true});
        await shoreline('rainMenu',menu,[[0,.43,.28]],{side:true});
        const error=await device.popErrorScope();
        return {out,repeats,error:error?.message}
      }
      const root=[[0,0,0],[0,.471,.052],[0,.6,.01],[0,.612,.014],[0,.678,.006],[0,.832,.832],[0,.824,.832],[0,.813,.501]];
      const wells=root.map(([id,s,t])=>[id,s,t,.039,.031]);
      // Probe both sides of the bed joint. Exactly zero is the border
      // between courses, and the interpolation ulp can select either row.
      const coping=[[0,.12,.1],[1,.7,.3],[2,.463,-.104],[3,.704,.713],[4,.2,.4],[5,.5,.4],[2,.281,.828],[2,.42,-.001],[2,.42,.001],[2,.42,0]];
      const steps=[[0,.36,.5],[1,.16,.128],[2,.54,.83],[3,.12,.61],[4,.14,.71],[1,.009,0],[2,.266,.96],[3,.832,.38]];
      await shoreline('grate','treeWell',wells);
      await shoreline('deep','treeWell',root,{distance:41});
      await shoreline('coping','planter',coping);
      await shoreline('wall','planter',coping,{side:true});
      await shoreline('stair','granite',steps);
      await shoreline('shore','granite',steps,{side:true,y:.131,half:.074});
      await shoreline('wet','granite',steps,{y:.014});
      await shoreline('curb','granite',steps,{side:true,distance:34});
      inputs.sun.set(.042,.012,.994).normalize();
      inputs.keyLight.set(.314,0,.167,0);
      await shoreline('steel','planter',coping,{side:true});
      inputs.climate.set(.95,.2,1,0);
      await shoreline('snowSteps','granite',steps);
      await shoreline('snowGrate','treeWell',wells);
      const error=await device.popErrorScope();
      return {out,repeats,error:error?.message}
    }
    if(programs.masonryOnly||programs.windowsOnly){
      const {distantLight,wallFinish}=await import('/src/webgpu/game-masonry.js');
      const {litAt,surfaceLight,SurfaceLighting}=await import('/src/webgpu/campus-daylight.js');
      const {fogged}=await import('/src/webgpu/campus-climate.js');
      const {normalWorldGeometry,output,vec4}=await import('three/tsl');
      for(const key of ['rayAtlas','letterMask','canopyAtlas','wallGrid','treeGrid','sideMap','bayMap'])reference[key]={value:tex()};
      u.highQuality.value=2;
      u.palette.value=pattern(76,false);
      u.reliefMap.value=pattern(24,true);
      u.closeTex.value=pattern(8,false);
      const {architecture}=programs.windowsOnly?await import('/src/webgpu/game-facades.js'):{};
      const materials=new Map();
      const {skybox}=await import('/src/webgpu/game-lake.js');
      async function wallGrid(tag,mode,ids,roof=false,options={}){
        if(programs.windowFilter&&!new RegExp(programs.windowFilter,'i').test(tag))return;
        const distant=mode==='distant'||mode==='plain';
        const uniforms={...u};
        if(mode==='near'||mode==='distant')uniforms.letterMask=reference.letterMask;
        const pair=materials.get(mode);
        let mat=pair?.gpu??new T.MeshStandardNodeMaterial({side:T.DoubleSide});
        const n=normalWorldGeometry,id=attribute('tile','float').add(.5).floor(),base=attribute('tint','vec3');
        const pos=[],tile=[],tint=[],st=[],normal=[],opening=[];
        const half=programs.windowsOnly?.913:.115;
        const {x=7.235,y=5.632,z=8.77,frame=false,outside=false}=options;
        const corners=[[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]];
        for(let i=0;i<ids.length;i++)for(const [a,b] of corners){
          const left=(i%4+a)/2-1,up=(Math.floor(i/4)+b)/2-1;
          pos.push(x+left*half,y+(roof?0:up*half),z-(roof?up*half:0));
          normal.push(...(roof?[0,1,0]:[0,0,1]));
          if(programs.windowsOnly){
            const at=outside?.018:frame?(ids[i]>0?.207:-.027):.374;
            st.push(at+.109*a,.383+.104*b);
            if(options.unregistered)opening.push(0,0,0,0);
            else opening.push(.317+.218*a,.426+.14*b,.763,.311)
          }else{
            st.push(.393+.161*a,.312+.163*b);
            opening.push(0,0,0,0)
          }
          tint.push(.42,.58,.77);
          tile.push(ids[i])
        }
        const geom=new T.BufferGeometry();
        for(const [k,values,size] of [['position',pos,3],['tile',tile,1],['tint',tint,3],['uv',st,2],['normal',normal,3],
          ['opening',opening,4]])geom.setAttribute(k,new T.Float32BufferAttribute(values,size));
        const mesh=new T.Mesh(geom,mat);
        if(!pair){
          if(programs.windowsOnly||translate){
            // WebGL owns its own empty comparison target. Let the TSL
            // lighting path use no shadow, matching shadeOn=0 in GLSL.
            for(const key of ['skyDome','skyTurn','dusk','rayReflection','rayHeader','rayViewport','haze',
              'beamAt','beamTo','lampMap','lampRect','shadeOn'])uniforms[key]=reference[key];
            if(mode==='near'){
              for(const key of ['wallGrid','treeGrid','canopyAtlas','sideMap','bayMap','bakery','bayPlate',
                'tavernReady','cookiesReady','creamReady','outfitterReady','kitchenReady','galleyReady','libraryReady'])
                if(programs.windowsOnly||['wallGrid','treeGrid','canopyAtlas'].includes(key))uniforms[key]=reference[key]
            }
            const source={...programs[mode],uniforms,name:mode==='plain'?'Distant masonry':mode==='distant'?'Distant landmarks':''};
            if(translate){
              mesh.material=mat=display(mesh,programs[mode],uniforms,{},source.name)
            }else{
              mat.colorNode=architecture(mesh,source,mat,uniforms,id,base,skybox).max(0).pow(2.2);
              // Alpha-covered glyphs use display-space blending.
              const value=mat.outputNode??output;
              mat.outputNode=vec4(value.rgb.max(0).pow(1/2.2),value.a)
            }
          }else{
            const wall=wallFinish(uniforms,id,n,base,distant?'distant':mode);
            mat.colorNode=wall.color.max(0).pow(2.2);
            mat.maskNode=wall.mask;
            mat.setupLightingModel=()=>new SurfaceLighting(u,n,(color,shade)=>{
              const physical=distant?distantLight(u,color,n,shade):
                surfaceLight(u,color,wall.normal,shade,wall.roughness,wall.cavity,wall.gloss)
                  .add(wall.shadedGlow(shade).mul(shade.mul(.33).add(.482)));
              const result=wall.litAt.select(litAt(u,color,wall.normal,shade),physical);
              return fogged(u,result,wall.normal).mul(wall.postTint)
            });
          }
          const glMat=new GL.ShaderMaterial({...programs[mode],uniforms:reference,side:GL.DoubleSide});
          if((programs.windowsOnly||translate)&&uniforms.letterMask){
            glMat.blending=GL.CustomBlending;
            glMat.blendSrcAlpha=GL.OneFactor
          }
          materials.set(mode,{gl:glMat,gpu:mat})
        }
        const cam=new T.OrthographicCamera(-half,half,half,-half,.1,20);
        cam.position.set(x,y+(roof?2:0),z+(roof?0:2));
        if(roof)cam.up.set(0,0,-1);
        cam.lookAt(x,y,z);
        scene.add(mesh);
        renderer.render(scene,cam);
        const gpu=await renderer.readRenderTargetPixelsAsync(target,0,0,16,16);
        const checked=await device.popErrorScope();
        if(checked)throw new Error(checked.message);
        device.pushErrorScope('validation');
        mesh.material=materials.get(mode).gl;
        mesh.material.uniformsNeedUpdate=true;
        gl.render(scene,cam);
        const glPixels=new Uint16Array(4*16*16);
        gl.readRenderTargetPixels(webglTarget,0,0,16,16,glPixels);
        for(let i=0;i<ids.length;i++){
          const col=4*(i%4)+1,row=4*Math.floor(i/4)+1;
          const read=(pixels,r,gamma)=>{
            const j=(r*16+col)*4;
            return Array.from(pixels.slice(j,j+4),(v,k)=>Math.round(255*Math.pow(T.DataUtils.fromHalfFloat(v),k===3?1:gamma)))
          };
          out[tag+ids[i]]={gpu:read(gpu,15-row,programs.windowsOnly||translate?1:1/2.2),gl:read(glPixels,row,1)}
        }
        geom.dispose();scene.remove(mesh)
      }
      async function windows(){
        const {counters,displays,plates}=await import('/src/shop-windows.js');
        const {W,H}=programs.reflectionMap;
        function emptyGrid(){
          const grid=new T.DataTexture(new Uint8Array(4*W*H),W,H);
          grid.needsUpdate=true;
          return grid
        }
        reference.wallGrid.value=emptyGrid();
        reference.treeGrid.value=emptyGrid();
        function ink(alpha){
          const mask=reference.letterMask.value;
          mask.image.data.set([189,98,34,alpha]);
          mask.needsUpdate=true
        }
        ink(245);
        reference.sideMap.value=tex(203,137,42);
        reference.bayMap.value=tex(66,123,147);
        Object.assign(reference,{bakery:{value:0},bayPlate:{value:0}});
        for(const name of ['tavern','cookies',...Object.keys(plates)])reference[name+'Ready']={value:1};
        const bays=[-1,-13,-14,-15,-26,-56,16,17,18,19,128,129,134,139,136.25,140.25];
        const marks=[-12,-16,-17,-18,-19,-20,-21,-22,-23,-24,-25,-27,-28,-29,-54,-50];
        const styles=[128,129,130,131,132,133,134,135,136,137,138,139,140,141,142,143];
        // Separate transparent glass, opaque muntins, sills and exposed
        // masonry. A screen full of the same opaque bar is a weak control.
        for(const mode of ['near','distant']){
          await wallGrid(mode+'Bay',mode,bays);
          await wallGrid(mode+'Frame',mode,bays,false,{frame:true});
          await wallGrid(mode+'Unregistered',mode,[-1,-13,-14,-15,-26],false,{unregistered:true});
          await wallGrid(mode+'Marks',mode,marks);
          await wallGrid(mode+'Edge',mode,styles,false,{outside:true});
          ink(2);
          await wallGrid(mode+'Cut',mode,[-12,-16,-17,-29]);
          ink(245)
        }
        ink(93);
        await wallGrid('halfInk','near',[-12]);
        ink(245);
        await wallGrid('plainBay','plain',styles);
        await wallGrid('solidBay','solid',styles);
        await wallGrid('distantStrip','distant',[-51,-52,-53,-54]);
        for(const [side,rows] of [[1,counters],[-1,displays],[0,[[0,'library',-104.405,39.47,9.47]]]]){
          for(const [i,[,name,x,z,floor]] of rows.entries()){
            reference.bakery.value=Number(name==='cookies');
            reference.bayPlate.value=plates[name]??0;
            const id=side*(i+1)/16;
            const at={x,z,y:floor+1.562};
            const shop=side?[-1+id,-14+id,-13+id,-1]:[-1,-14,-13];
            await wallGrid('shop'+name+i,'near',shop,false,at)
          }
        }
        inputs.sun.set(.232,.168,.957).normalize();
        inputs.keyLight.set(.24,0,.17,0);
        reference.dusk.value.set(.42,.78,.44,0);
        for(const mode of ['near','distant'])await wallGrid(mode+'Sunset',mode,bays);
        inputs.climate.set(1,0,1,.37);
        for(const mode of ['near','distant'])await wallGrid(mode+'Snow',mode,bays);
        inputs.climate.set(.23,1,0,0);
        for(const mode of ['near','distant'])await wallGrid(mode+'Night',mode,bays);
      }
      if(programs.windowsOnly){
        await windows();
        const error=await device.popErrorScope();
        return {out,repeats,error:error?.message}
      }
      const stones=[7,8,9,9.0625,9.125,10,-31,-33,-34,-35,-36,-40,-41,-39,-9,-54];
      const trim=[-2,-3,-4,-5,-6,-7,-8,-10,-11,-30,-32,-48,-49,-50,-55,0];
      const roofs=[-37,-38,13,-9,-31,8,9,10,12,15];
      const solid=[0,3,7,8,9,10,11,11.1,11.2,12,13,15,27,30,48,59];
      await wallGrid('stone','near',stones);
      await wallGrid('trim','near',trim);
      await wallGrid('roof','near',roofs,true);
      await wallGrid('solid','solid',solid);
      await wallGrid('far','distant',stones);
      await wallGrid('farTrim','distant',trim);
      await wallGrid('farRoof','distant',roofs,true);
      await wallGrid('plain','plain',stones);
      inputs.sun.set(.232,.168,.957).normalize();
      inputs.keyLight.set(.24,0,.17,0);
      await wallGrid('late','near',trim);
      const error=await device.popErrorScope();
      return {out,repeats,error:error?.message}
    }
    for(const [id,kind] of [[1,0],[2,0],[3,1],[4,0],[5,2],[6,2],[41,0],[52,2],[72.125,2],[73.0625,2]]){
      await terrace('plant'+id,'garden',id,kind)
    }
    for(const id of [0,30,31,32,48])await terrace('enamel'+id,'chair',id,0);
    await terrace('discaperture','garden',73,2,.49);
    await terrace('seataperture','chair',30,0,-.0625);
    await terrace('seatRim','chair',30,0,.42,true);
    await terrace('seatHole','chair',30,0,-.0625,true);
    await terrace('flowerCut','garden',73,2,.49,true);
    await terrace('flowerCore','garden',72,2,0,true);
    reference.florets.value=tex(76,67,42,100,4);
    await terrace('flowerFaint','garden',72,2,0);
    await terrace('flowerFaintCut','garden',72,2,0,true);
    inputs.palette.image.data[48*4+3]=110;
    inputs.palette.needsUpdate=true;
    await terrace('enamelLeaf','chair',48,0,0);
    await terrace('enamelLeafCut','chair',48,0,0,true);
    inputs.palette.image.data[48*4+3]=255;
    inputs.palette.needsUpdate=true;
    reference.rayReflection.value=tex(214,92,126,76);
    reference.rayViewport.value.set(1,1,16,16);
    reference.rayHeader.value.set(1,165,4,68);
    await terrace('metalReflection','chair',0,0);
    inputs.foliageYear.x=1;
    await terrace('brownGrass','garden',3,1);
    inputs.foliageYear.x=0;
    reference.rayHeader.value.x=0;
    const firstError=await device.popErrorScope();
    if(programs.terraceOnly||firstError)return {out,repeats,error:firstError?.message};
    device.pushErrorScope('validation');
    await vegetation('grass',0);
    await vegetation('grass',2);
    await vegetation('grass',4,-.01);
    inputs.tufts.image.data[3]=140;inputs.tufts.needsUpdate=true;
    await vegetation('grass',3);
    inputs.tufts.image.data[3]=152;inputs.tufts.needsUpdate=true;
    await vegetation('grass',1);
    await vegetation('blade');
    await vegetation('contact');
    inputs.leafWake[0].set(165.1,68,.8,1.3);
    inputs.leafVel.set(0,1);
    await vegetation('blade',1);
    await probe('lawn',165,68,[0,0,0,255],{});
    await probe('concrete',165,68,[255,0,0,255],{});
    await probe('trail',165,68,[0,0,255,255],{});
    await probe('woodland',165,68,[0,255,255,176],{});
    await probe('brick',165,68,[255,0,255,255],{});
    await probe('asphalt',165,68,[0,255,0,255],{});
    await probe('state',322,234,[255,0,0,255],{STATE_MALL:1,WALK_FIELD:1,TEMIN:1});
    await probe('lakeshore',-1910,-66,[0,0,0,255],{LAKESHORE_FIELDS:1});
    await probe('east',-1157,26,[0,255,0,255],{REC_COURTS:1});
    await probe('nielsen',-2457,-367,[0,255,0,255],{NIELSEN_COURTS:1});
    await probe('street',165,68,[0,255,0,255],3);
    for(const id of [0,48,-1,-2,-3,-4,-5,-6,-7,-8,-9,-10,-11,-12,-13]){
      await probe('finish'+id,165,68,[0,0,0,255],id)
    }
    inputs.climate.w=1;
    await probe('puddles',165,68,[0,255,0,255],{});
    inputs.climate.set(1,0,1,0);
    await probe('snow',165,68,[0,0,0,255],{});
    inputs.climate.set(0,0,0,0);
    await probe('clip',42,24,[255,0,0,255],{GROUND_CLIP:1});
    // Distinct layers and non-flat tangent-space normals expose swapped
    // texture IDs, hand orientation, loss of AO or derivative errors.
    function pattern(layers,normal){
      const width=8,pixels=new Uint8Array(4*layers*width*width);
      for(let z=0;z<layers;z++)for(let y=0;y<width;y++)for(let x=0;x<width;x++){
        const o=4*((z*width+y)*width+x);
        const a=5*Math.sin(.785*x),b=6*Math.cos(.785*y);
        const t=z*11%41;
        pixels.set(normal?[112+t*.8+a,148-t+b,123+t,207+t]:[109+t+a,147-t+b,85+t+a+b,134+t],o)
      }
      const map=new T.DataArrayTexture(pixels,width,width,layers);
      map.magFilter=map.minFilter=T.LinearFilter;
      map.wrapS=map.wrapT=T.RepeatWrapping;
      map.needsUpdate=true;
      return map
    }
    u.highQuality.value=2;
    u.palette.value=pattern(76,false);
    u.reliefMap.value=pattern(24,true);
    u.closeTex.value=pattern(8,false);
    await probe('texturedGrass',165,68,[0,0,0,255],{});
    await probe('texturedConcrete',165,68,[255,0,0,255],{});
    await probe('texturedPavement',165,68,[0,255,0,255],{});
    await probe('texturedTrail',165,68,[0,0,255,255],{});
    await probe('texturedWoods',165,68,[0,255,255,182],{});
    await probe('texturedBrick',165,68,[255,0,255,255],{});
    // A sub-centimetre footprint reaches the broom finish. Walkway UV,
    // cross cuts, wet grit and smoothed borders own different masks.
    inputs.walkField.image.data.set([151,128,255,163]);
    inputs.walkField.needsUpdate=true;
    camera.zoom=16;camera.updateProjectionMatrix();
    await probe('walkEdge',165,68,[128,0,0,255],{WALK_FIELD:1});
    await probe('walkJoint',165,68,[255,0,0,255],{WALK_FIELD:1});
    await probe('walkAsphalt',165,68,[0,255,0,255],{WALK_FIELD:1});
    await probe('walkFade',165,68,[128,0,0,255],{WALK_FIELD:1},17);
    await probe('walkGone',165,68,[128,0,0,255],{WALK_FIELD:1},23);
    await probe('walkAbsent',165,68,[128,0,0,255],{},23);
    camera.zoom=1;camera.updateProjectionMatrix();
    await probe('autumnPiles',165,68,[0,0,0,173],{});
    inputs.foliageYear.w=1;
    await probe('summerPiles',165,68,[0,0,0,173],{});
    inputs.foliageYear.w=0;
    await probe('distantWoods',165,68,[0,255,255,182],{},32);
    for(const field of [0,1,126,255]){
      inputs.shoulders.image.data[0]=field;inputs.shoulders.needsUpdate=true;
      await probe('shoulder'+field,165,68,[0,0,0,255],{TEMIN:1})
    }
    await probe('university',100,414,[0,255,0,255],{});
    await probe('park',-51,275,[0,255,0,255],{});
    await probe('langdon',120,129,[0,255,0,255],{});
    await probe('johnson',232,552,[0,255,0,255],{});
    await probe('texturedRoadMask',100,414,[0,255,0,255],3);
    await probe('texturedCurb',165,68,[0,255,0,255],-3);
    if(programs.grassMap){
      const {loadSheets}=await import('/src/texture-loader.js');
      const {pixels,relief,close}=await loadSheets(true);
      const photo=(bytes,side,layers)=>{
        const t=layers?new T.DataArrayTexture(bytes,side,side,layers):new T.DataTexture(bytes,side,side);
        t.wrapS=t.wrapT=T.RepeatWrapping;
        t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;
        t.anisotropy=4;t.generateMipmaps=true;t.needsUpdate=true;
        return t
      };
      u.palette.value=photo(pixels,256,76);
      u.reliefMap.value=photo(relief,256,24);
      u.closeTex.value=photo(close,512,8);
      u.grassMap.value=photo(new Uint8Array(programs.grassMap),128);
      await probe('scanGrass',165,68,[0,0,0,255],{});
      await probe('scanConcrete',165,68,[255,0,0,255],{});
      await probe('scanAsphalt',100,414,[0,255,0,255],{});
      await probe('scanTrail',165,68,[0,0,255,255],{});
      await probe('scanWoods',165,68,[0,255,255,182],{});
      await probe('scanBrick',165,68,[255,0,255,255],{});
      await probe('scanRoadMask',100,414,[0,255,0,255],3);
      await probe('scanCurb',165,68,[0,255,0,255],-3);
      await terrace('scanEnamel','chair',31,0);
      await terrace('scanLeaf','garden',41,0)
    }
    const error=await device.popErrorScope();
    return {out,repeats,error:error?.message}
  },programs);
  if(process.argv.includes('--verbose'))console.log(values.out,values.repeats);
  assert.deepEqual(errors,[]);
  assert.equal(values.error,undefined);
  assert.deepEqual(values.repeats,[],'Material calculation repeated for an output channel');
  let delta=0;
  const mismatches=[];
  for(const [name,{gpu,gl}] of Object.entries(values.out)){
    const error=Math.max(...gpu.map((n,i)=>Math.abs(n-gl[i])));
    // The last coping, wall and steel probes land exactly on the UV.y=0
    // mortar boundary. Raster interpolation may put them one ulp into
    // either adjacent course. Keep both immediate neighbours at ±2.
    const seam=programs.quayOnly&&/^(coping|wall|steel)9$/.test(name);
    if(error>(seam?5:2))mismatches.push(`${name} GPU ${gpu} compared to GL ${gl}`);
    delta=Math.max(delta,error)
  }
  assert.deepEqual(mismatches,[]);
  if(programs.headlights){
    for(const key of ['Ground','Overlay','Rail']){
      const on=values.out['beams'+key].gpu[0],off=values.out['dark'+key].gpu[0];
      assert.ok(on>off+25,key+' beam');
      assert.ok(values.out['lamps'+key].gpu[0]>off+5,key+' lamp')
    }
    // Road overlays use the final material normal for both light types.
    // Ground and track use a constant incidence for the beams alone.
    const ratio=key=>values.out['beams'+key].gpu[0]/values.out['lamps'+key].gpu[0];
    assert.ok(ratio('Overlay')>ratio('Ground')+.1);
    assert.ok(Math.abs(ratio('Rail')-ratio('Ground'))<.05)
  }else if(programs.propsOnly){
    for(const key of ['day','mirror'])assert.deepEqual(values.out[key+'_0'].gpu,[0,0,0,0]);
    assert.ok(values.out.lamp_0.gpu[0]>0);
    assert.equal(values.out.lamp_0.gpu[3],0);
    assert.ok(values.out.feet_0.gpu[3]>0);
    assert.notDeepEqual(values.out.bird0_0.gpu,values.out.farBird0_0.gpu)
  }else if(programs.features){
    assert.deepEqual(values.out.vine0.gpu,[0,0,0,0]);
    assert.equal(values.out.vine1.gpu[3],255);
    assert.notDeepEqual(values.out.park2.gpu,values.out.park6.gpu);
    assert.notDeepEqual(values.out.chalk0.gpu,values.out.rainMenu0.gpu);
    assert.notDeepEqual(values.out.bronze0.gpu,values.out.bronze2.gpu)
  }else if(programs.quayOnly){
    assert.notDeepEqual(values.out.grate0.gpu,values.out.grate5.gpu);
    assert.notDeepEqual(values.out.stair1.gpu,values.out.wet1.gpu);
    assert.notDeepEqual(values.out.wall5.gpu,values.out.steel5.gpu)
  }else if(programs.windowsOnly){
    assert.ok(Object.keys(values.out).length,'No window probes selected');
    if(!programs.windowFilter){
      for(const mode of ['near','distant']){
        assert.deepEqual(values.out[mode+'Cut-12'].gpu,[0,0,0,0]);
        assert.deepEqual(values.out[mode+'Cut-16'].gpu,[0,0,0,0]);
        assert.equal(values.out[mode+'Marks-12'].gpu[3],255);
        assert.notDeepEqual(values.out[mode+'Bay-13'].gpu,values.out[mode+'Frame-13'].gpu);
        assert.notDeepEqual(values.out[mode+'Bay-1'].gpu,values.out[mode+'Night-1'].gpu)
      }
    }
  }else if(programs.masonryOnly){
    assert.notDeepEqual(values.out['stone-35'].gpu,values.out['stone-33'].gpu);
    assert.notDeepEqual(values.out['roof-37'].gpu,values.out['roof-38'].gpu);
    assert.notDeepEqual(values.out['trim-5'].gpu,values.out['late-5'].gpu);
  }else{
    assert.notDeepEqual(values.out.metalReflection.gpu,values.out.enamel0.gpu);
    assert.notDeepEqual(values.out.brownGrass.gpu,values.out.plant3.gpu);
    assert.deepEqual(values.out.seatRim.gpu,[255]);
    assert.deepEqual(values.out.flowerCore.gpu,[255]);
    for(const tag of ['seatHole','flowerCut','flowerFaintCut','enamelLeafCut'])assert.deepEqual(values.out[tag].gpu,[0],tag);
    for(const tag of ['flowerFaint','enamelLeaf'])assert.equal(values.out[tag].gpu[3],255,tag);
    if(!programs.terraceOnly){
      assert.equal(values.out.lawn.gpu[3],59);
      assert.equal(values.out.grass0.gpu[3],53);
      assert.equal(values.out.grass1.gpu[3],53);
      assert.deepEqual(values.out.shoulder0.gpu,values.out.texturedGrass.gpu);
      assert.deepEqual(values.out.shoulder1.gpu,values.out.texturedGrass.gpu);
      assert.notDeepEqual(values.out.shoulder255.gpu,values.out.texturedGrass.gpu);
      assert.deepEqual(values.out.grass3.gpu,[0,0,0,0]);
      assert.deepEqual(values.out.grass4.gpu,[0,0,0,0]);
      assert.deepEqual(values.out.walkGone.gpu,values.out.walkAbsent.gpu);
      assert.notDeepEqual(values.out.walkFade.gpu,values.out.walkGone.gpu);
      assert.notDeepEqual(values.out.autumnPiles.gpu,values.out.summerPiles.gpu);
      assert.notDeepEqual(values.out.blade0.gpu,values.out.blade1.gpu);
      assert.notDeepEqual(values.out.grass0.gpu,values.out.grass2.gpu);
      assert.ok(values.out.contact0.gpu[0]>0&&values.out.contact0.gpu[0]<255);
      assert.deepEqual(values.out.clip.gpu,[0,0,0,0]);
      assert.deepEqual(values.out.street.gpu,values.out.asphalt.gpu);
      assert.notDeepEqual(values.out.snow.gpu,values.out.lawn.gpu);
      assert.notDeepEqual(values.out.puddles.gpu,values.out.asphalt.gpu);
    }
  }
  console.log('WebGL and WebGPU',Object.keys(values.out).length,'surface samples, max channel difference',delta)
}finally{await browser.close()}
