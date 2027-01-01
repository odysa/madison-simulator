// One pixel per neighborhood, using the actual outdoor finish shader.
// This probe needs WebGL 2 but no Vite server, world assets or GPU timers.
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {Matrix4,PerspectiveCamera,Vector3} from 'three';
import {Optics} from '../src/optics.js';

// Exercise the real history and target changes without uploading a campus.
const renderer={domElement:{width:320,height:180},setRenderTarget(){},render(){}};
const camera=new PerspectiveCamera(65,16/9,.1,500);
const optics=new Optics(renderer,new Vector3(0,1,0),false,false,{u:{keyLight:{value:{x:0,z:0}},sunVP:{value:new Matrix4()}}});
optics.reflections.render=optics.rays.render=()=>{};
const frame=(q,still)=>{
  optics.render(null,camera,0,q,still);
  return optics.u.spatialWeight.value
};
const full=frame(0),seed=frame(1),resolved=frame(1);
assert.equal(full,1);assert.equal(resolved,0);assert(seed>0&&seed<1);
camera.position.x+=40;camera.updateMatrixWorld();
assert.equal(frame(1),seed);
assert.equal(frame(1),resolved);
assert.equal(frame(2),resolved,'4x MSAA has its own sample coverage');
optics.compact=true;
assert.equal(frame(2),seed,'High on a compact device without MSAA');
assert.equal(frame(1,0),resolved,'First of four still exposures');
assert.equal(frame(1,1),resolved);
optics.autoAA=true;
assert.equal(frame(0),seed);assert.equal(frame(0),resolved);
optics.autoAA=false;
assert.equal(frame(0),full);assert.equal(frame(0),full);
optics.capturing=true;
assert.equal(frame(0),resolved);

// Both renderbuffers need the same sample count. Only interactive HDR
// frames can opt into 2x, independent of how the photo was requested.
function makeOptics(color,depth,ext=true){
  const gl={
    RENDERBUFFER:0x8D41,RGBA16F:0x881A,DEPTH_COMPONENT24:0x81A6,SAMPLES:0x80A9,
    getExtension:()=>ext,
    getInternalformatParameter:(_,format)=>Int32Array.from(format===gl.RGBA16F?color:depth)
  };
  return new Optics({...renderer,getContext:()=>gl},new Vector3(0,1,0),false,false,{u:{keyLight:{value:{x:0,z:0}},sunVP:{value:new Matrix4()}}})
}
const opt2x=makeOptics([4,2],[4,2]);
opt2x.reflections.render=opt2x.rays.render=()=>{};
opt2x.render(null,camera,0,2);
assert.equal(opt2x.samples,2,'High interactive mode selects 2x MSAA when supported');
assert.deepEqual([opt2x.low.width,opt2x.low.height],[240,135],'High retains the 3/4 lighting gather');
assert.equal(opt2x.u.spatialWeight.value,0,'2x MSAA retains sample coverage alongside TAA');
opt2x.photograph(null,camera,0);
assert.equal(opt2x.samples,4,'Direct photo capture keeps 4x MSAA');
assert.deepEqual([opt2x.low.width,opt2x.low.height],[240,135],'Photos retain the 3/4 lighting gather');
opt2x.render(null,camera,0,2);
assert.equal(opt2x.samples,2,'Interactive mode resumes after capture');
opt2x.capturing=true;
opt2x.renderInterior(null,camera,2);
assert.equal(opt2x.samples,4,'Indoor photo capture keeps 4x MSAA');
opt2x.capturing=false;
opt2x.targets(2940,1660,2);
assert(opt2x.wide,'Retina High interactive keeps HDR at 2x MSAA');
assert.equal(opt2x.samples,2,'Retina High interactive selects 2x MSAA');
opt2x.targets(2940,1660,2,0);
assert(!opt2x.wide,'Retina High still exposure keeps 4.45M 4x guard');
assert.equal(opt2x.samples,4,'Retina High still exposure keeps 4x MSAA');
opt2x.targets(2650,2000,2);
assert(!opt2x.wide);
assert.equal(opt2x.samples,4,'Large 8-bit targets keep 4x');
for(const o of [makeOptics([4,2],[4]),makeOptics([4],[4,2]),makeOptics([2],[4,2]),makeOptics([4,2],[4,2],false)]){
  o.targets(320,180,2);
  assert.equal(o.samples,4,'Require 2x on both attachments of an HDR target')
}
for(const q of [0,1]){
  opt2x.targets(320,180,q);
  assert.equal(opt2x.samples,0)
}
opt2x.software=true;
opt2x.targets(320,180,2);
assert.equal(opt2x.samples,0);

// A 4x-only device keeps its lighting target when entering and leaving
// photo mode. Live High and the four exposures use the same 3/4 gather.
const opt4Only=makeOptics([4],[4]);
for(const still of [-1,0,1,2,3,-1]){
  opt4Only.targets(1708,960,2,still);
  assert.equal(opt4Only.samples,4);
  assert.deepEqual([opt4Only.low.width,opt4Only.low.height],[1281,720])
}

const src=optics.final.fragmentShader;
const luma=src.match(/float luma\([^}]*\}/)[0];
const neighbors=src.match(/struct Neighbors[\s\S]*?\n\}/)[0];
const filter=src.slice(src.indexOf('vec3 lowpass('),src.lastIndexOf('void main(){'));
assert(optics.localFinish.fragmentShader.includes(filter));
for(const pass of [optics.final,optics.localFinish,optics.roomFinish])
  assert.equal(pass.fragmentShader.match(/texture2D\(colorBuffer,/g).length,5,'Reuse the five color samples');

// Each sample is center, west, east, north, south. The last pair of colors
// have almost identical luminance despite the hue change.
const red=[.785,.166,.126],green=[.174,.378,.272];
const samples={
  flat:[.45,.45,.45,.45,.45],detail:[.46,.45,.45,.45,.45],
  ramp:[.5,.32,.68,.5,.5],sun:[1.42,1.42,1.42,1.42,1.42],
  bright:[.92,.13,.13,.13,.13],dark:[.13,.92,.92,.92,.92],
  wire:[.1,.8,.8,.1,.1],line:[.1,.1,.1,.8,.8],
  edge:[.1,.1,.8,.1,.1],corner:[.1,.8,.1,.8,.1],
  tint:[red,green,green,green,green]
};
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',
  args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist']});
try{
  const page=await browser.newPage();
  const rows=await page.evaluate(({samples,neighbors,filter,luma,weights})=>{
    const cells=Object.values(samples),n=cells.length,canvas=document.createElement('canvas');
    canvas.width=n;canvas.height=1;
    const gl=canvas.getContext('webgl2',{antialias:false,alpha:false});
    const program=gl.createProgram();
    function attach(type,code){
      const shader=gl.createShader(type);gl.shaderSource(shader,code);gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program,shader)
    }
    attach(gl.VERTEX_SHADER,`#version 300 es
      void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}`);
    attach(gl.FRAGMENT_SHADER,`#version 300 es
      precision highp float;
      #define texture2D texture
      uniform highp sampler2D colorBuffer;
      uniform vec2 pixel;
      uniform float spatialWeight;
      out vec4 answer;
      ${luma}
      ${neighbors}
      ${filter}
      void main(){
        vec2 p=vec2(gl_FragCoord.x*3.*pixel.x,.5);
        vec3 center=texture2D(colorBuffer,p).rgb;
        float scale=center.r>1.?.25:1.;
        answer=vec4(scale*lowpass(center,neighbors(p)),1.);
      }`);
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);gl.disable(gl.DITHER);
    const width=3*n,data=new Float32Array(width*3*4);
    cells.forEach((values,j)=>{
      const center=width+j*3+1;
      const at=[center,center-1,center+1,center+width,center-width];
      values.forEach((v,k)=>data.set(Array.isArray(v)?v:[v,v,v],at[k]*4))
    });
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    for(const kind of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,kind,gl.NEAREST);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,width,3,0,gl.RGBA,gl.FLOAT,data);
    const loc=k=>gl.getUniformLocation(program,k);
    gl.uniform2f(loc('pixel'),1/width,1/3);
    function run(weight){
      gl.uniform1f(loc('spatialWeight'),weight);
      gl.drawArrays(gl.TRIANGLES,0,3);
      const out=new Uint8Array(n*4);
      gl.readPixels(0,0,n,1,gl.RGBA,gl.UNSIGNED_BYTE,out);
      if(gl.getError())throw Error('Failed to sample outdoor reconstruction');
      return Object.fromEntries(Object.keys(samples).map((name,i)=>[name,
        name==='tint'?Array.from(out.slice(i*4,i*4+3)):out[i*4]]))
    }
    return weights.map(run)
  },{samples,neighbors,filter,luma,weights:[full,seed,resolved]});
  const [single,arrival,accumulated]=rows;
  const near=(v,expected)=>assert(Math.abs(v-expected)<=1.5,v+' vs '+expected);
  for(const r of rows){
    near(r.flat,.45*255);near(r.sun,1.42*255/4);near(r.ramp,.5*255);
    assert(r.detail>r.flat&&r.detail-r.flat<=4);
    near(r.line,r.wire)
  }
  // The two endpoints of a narrow post may agree, while both differ
  // sharply from its center. Sharpening this case exaggerates glitter.
  assert(single.dark>110&&single.bright<195&&single.dark<=single.bright+1);
  assert(single.edge<single.corner&&single.edge<single.wire&&single.edge<49);
  assert(single.tint[0]>single.tint[1]&&single.tint[0]<184&&single.tint[1]>47);
  assert(arrival.bright>single.bright&&arrival.bright<accumulated.bright);
  assert(arrival.dark<single.dark&&arrival.dark>accumulated.dark);
  assert(accumulated.bright>single.bright+26&&accumulated.dark<single.dark-26);
  assert(accumulated.wire<single.wire-12);
  assert(accumulated.bright<=236&&accumulated.dark>=32,'A subpixel point should never be sharpened');
  console.log('Checked',Object.keys(samples).length,'neighborhoods at three reconstruction settings.');

  // Level ground in the sun, through the real passes. The contact pass is
  // smaller than the depth buffer it reads, so use sizes that do and do not
  // divide evenly. Neighboring rows must match and a box must keep its shade.
  const root=new URL('..',import.meta.url),field=await browser.newPage();
  await field.route('**',route=>{
    const {pathname}=new URL(route.request().url());
    return route.fulfill(pathname==='/'?{contentType:'text/html',
      body:`<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js",
        "three/addons/libs/fflate.module.js":"/node_modules/three/examples/jsm/libs/fflate.module.js"}}</script>`}:
      {path:fileURLToPath(new URL('.'+pathname,root))})
  });
  await field.goto('http://localhost/');
  const {views,room}=await field.evaluate(async()=>{
    const T=await import('three'),{Optics}=await import('/src/optics.js');
    const renderer=new T.WebGLRenderer(),gl=renderer.getContext();
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(64,1,.065,11200);
    const paint=new T.MeshBasicMaterial({color:0x808080});
    const box=new T.Mesh(new T.BoxGeometry(.5,.5,.5).translate(0,.25,-4),paint);
    scene.add(new T.Mesh(new T.PlaneGeometry(400,400).rotateX(-Math.PI/2),paint),box);
    camera.position.y=1.7;camera.rotation.x=-.1;
    // The shadow map lies elsewhere, which leaves everything here in the sun.
    const light={u:{keyLight:{value:{x:0,z:0}},shadows:{value:null},sunVP:{value:new T.Matrix4().makeTranslation(9,9,9)}}};
    const views=[];
    for(const [name,q,software,compact] of [['High',2],['Balanced',1],['Performance',0],['Software',1,true],['Phone',2,false,true]]){
      const optics=new Optics(renderer,new T.Vector3(.654,.602,.458),software,compact,light);
      optics.reflections.render=optics.rays.render=()=>{};
      for(const [w,h] of [[800,600],[641,359],[375,812]]){
        renderer.setSize(w,h,false);
        camera.aspect=w/h;camera.updateProjectionMatrix();camera.updateMatrixWorld();
        const draw=on=>{
          box.visible=on;
          optics.temporal.reset();optics.render(scene,camera,0,q);
          const p=new Uint8Array(w*h*4);
          gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,p);
          return p
        };
        const flat=draw(false);
        let step=0,last;
        for(let y=0;y<h*.3;y++){
          let mean=0;
          for(let x=0;x<w;x++)mean+=flat[(y*w+x)*4+1]/w;
          if(y)step=Math.max(step,Math.abs(mean-last));
          last=mean
        }
        // On the ground, 3 cm in front of the box.
        const foot=new T.Vector3(0,0,-3.72).project(camera);
        const at=(Math.floor((foot.y+1)*h/2)*w+(w>>1))*4+1;
        views.push({name:name+' '+w+'x'+h,step,shade:flat[at]-draw(true)[at]})
      }
    }
    if(gl.getError())throw Error('Failed to draw level ground');
    // The room pass fetches neighbors only for valid reprojection. A
    // four-exposure photo must use the previous energy without clipping.
    renderer.setSize(16,16,false);
    const interior=new T.Scene(),optics=new Optics(renderer,new T.Vector3(),false,false,light);
    interior.background=new T.Color();
    const drawRoom=(...levels)=>{
      interior.onBeforeRender=()=>interior.background.setScalar(levels.shift());
      optics.capturing=levels.length>1;
      optics.renderInterior(interior,camera,1);
      const p=new Uint8Array(4);
      gl.readPixels(8,8,1,1,gl.RGBA,gl.UNSIGNED_BYTE,p);
      if(gl.getError()||levels.length)throw Error('Failed to draw room exposures');
      return p[0]
    };
    const room=[drawRoom(.8),drawRoom(.2),drawRoom(.8,.2,.2,.2)];
    return {views,room}
  });
  near(room[0],.8*255);
  // All neighbors are .2. Clip the bright history to .2 + .014.
  near(room[1],Math.sqrt((.2**2+.214**2)/2)*255);
  near(room[2],Math.sqrt((.8**2+3*.2**2)/4)*255);
  for(const {name,step,shade} of views){
    assert(step<.25,name+' has stripes on level ground, '+step.toFixed(2)+' of 255 from row to row');
    assert(shade>8,name+' lost the shade beside a box')
  }
  console.log('Level ground stays even in',views.length,'views, with at most',Math.max(...views.map(v=>v.step)).toFixed(2),'of 255 from row to row.')
}finally{await browser.close()}
