// Validate the packed CC0 scan and the normal, roughness and cavity channels
// on an actual WebGPU render target. Procedural test textures isolate each
// material input from unrelated changes to the rest of the campus.
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {chromium} from 'playwright';

const data=readFileSync('src/webgpu/pbr-concrete.ktx2');
assert.equal(data.readUInt32LE(20),512);
assert.equal(data.readUInt32LE(24),512);
assert.equal(data.readUInt32LE(40),10);
const browser=await chromium.launch({
  executablePath:process.env.CHROME||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
  args:['--enable-unsafe-webgpu','--use-angle=swiftshader','--enable-unsafe-swiftshader']
});
try{
  const page=await browser.newPage();
  page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,900))});
  await page.route('http://localhost/**',r=>{
    const path=new URL(r.request().url()).pathname;
    if(path==='/src/webgpu/pbr.js'||/^\/node_modules\/three\/build\/three\.(webgpu|tsl|nodes|core)\.js$/.test(path))
      return r.fulfill({path:'.'+path,contentType:'text/javascript'});
    return r.fulfill({body:`<script type="importmap">{"imports":{"three/tsl":"/node_modules/three/build/three.tsl.js"}}</script>`,
      contentType:'text/html'})
  });
  await page.goto('http://localhost/');
  const values=await page.evaluate(async()=>{
    const T=await import('/node_modules/three/build/three.webgpu.js');
    const {vec3,positionWorld}=await import('three/tsl');
    const {terraceSurfaces,gardenSurface}=await import('/src/webgpu/pbr.js');
    const adapter=await navigator.gpu.requestAdapter();
    const device=await adapter.requestDevice();
    device.pushErrorScope('validation');
    // Count emitted texture reads, not GPU time. Three can duplicate a
    // conditional sample across node outputs despite common JS references.
    const reads=[],create=device.createShaderModule.bind(device);
    device.createShaderModule=opts=>{
      if(opts.code.includes('@fragment'))reads.push((opts.code.match(/textureLoad\(/g)||[]).length);
      return create(opts)
    };
    const renderer=new T.WebGPURenderer({device});
    await renderer.init();
    const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,10);
    camera.position.set(0,2,0);camera.up.set(0,0,-1);camera.lookAt(0,0,0);
    const sun=new T.DirectionalLight(0xffffff,2);
    sun.position.set(1,2,0);
    scene.add(new T.AmbientLight(0xffffff,1),sun);
    const color=new T.DataTexture(new Uint8Array([168,168,168,255]),1,1);
    const detail=new T.DataTexture(new Uint8Array(4),1,1);
    const palette=new T.DataArrayTexture(new Uint8Array(4*76).fill(138),1,1,76);
    color.needsUpdate=palette.needsUpdate=true;
    const stone=new T.MeshStandardNodeMaterial(),paint=stone.clone(),solid=stone.clone();
    terraceSurfaces({stone,paint,solid,map:color,detail,palette,grid:positionWorld.xz.div(1.817),pigment:vec3(1)});
    const geometry=new T.PlaneGeometry(2,2).rotateX(-Math.PI/2);
    geometry.setAttribute('tile',new T.Float32BufferAttribute([3,3,3,3],1));
    geometry.setAttribute('tint',new T.Float32BufferAttribute(new Array(12).fill(.8),3));
    const garden=gardenSurface(new T.MeshStandardNodeMaterial(),palette,palette);
    const mesh=new T.Mesh(geometry,stone);
    scene.add(mesh);
    const rt=new T.RenderTarget(64,64);
    renderer.setRenderTarget(rt);
    async function render(r=128,b=128,a=255){
      detail.image.data.set([r,128,b,a]);detail.needsUpdate=true;
      renderer.render(scene,camera);
      return (await renderer.readRenderTargetPixelsAsync(rt,12,12,1,1))[0]
    }
    const base=await render(),tilt=await render(193),rough=await render(128,255),cavity=await render(128,128,40);
    const samples=[];
    for(const [material,tags] of [[stone,[1,4]],[paint,[1,48]],[solid,[-9,-11,0]],[garden,[0,41,72,73]]]){
      mesh.material=material;
      for(const tag of tags){
        geometry.attributes.tile.array.fill(tag);
        geometry.attributes.tile.needsUpdate=true;
        samples.push(await render())
      }
    }
    const error=await device.popErrorScope();
    if(error)throw Error(error.message);
    renderer.dispose();device.destroy();
    return {base,tilt,rough,cavity,samples,reads}
  });
  assert(values.base>0&&values.cavity<values.base);
  assert.notEqual(values.tilt,values.base);
  assert.notEqual(values.rough,values.base);
  assert.equal(values.samples.length,11);
  assert(values.samples.every(value=>value>0));
  assert.deepEqual(values.reads,[6,2,1,2]);
  console.log('PBR red-channel samples',values)
}finally{await browser.close()}
