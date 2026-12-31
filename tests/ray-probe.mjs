// Off-camera control for the exact GLSL used by the campus renderer.
// With a camera at the origin looking north (-Z), both targets are behind
// it. A mirror at -3 m reflects its ray south. We read the result back,
// then remove the nearer target. No primary colour or depth texture exists.
import assert from 'node:assert/strict';
import {buildField} from '../src/ray-bvh.js';
import {rayKernel} from '../src/ray-shader.js';
import {chromium} from 'playwright';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {decodeVisitors} from '../src/visitor-library.js';
import {motionRows,refitPeople} from '../src/ray-people.js';
function target(z,half,color,mask=0,reverse=false){
  return {position:new Float32Array([-half,-half,z,half,-half,z,half,half,z,-half,half,z]),
    index:new Uint16Array(reverse?[2,1,0,3,2,0]:[0,1,2,2,3,0]),
    kind:mask?'leaves':'solid',tint:new Float32Array(Array(4).fill(color).flat()),
    tile:new Float32Array(4).fill(mask),uv:new Float32Array([0,0,1,0,1,1,0,1])}
}
const red=target(2,1.8,[1,0,0]),blue=target(5,10,[0,0,1],0,true),green=target(1,1,[0,1,0],61);
// Place other geometry off to the sides to force internal nodes and skips.
const edges=[];
for(let i=0;i<47;i++){
  const item=target(-2+.13*i,.091,[1,1,1]);
  for(let j=0;j<12;j+=3)item.position[j]+=(i%2===1?-8:9);
  edges.push(item)
}
const fields=[[red,blue],[blue],[blue,red,green],[]].map(objects=>{
  const {data,end,rows}=buildField([...edges,...objects],[0,0,0]);
  return {data:Array.from(data),end,rows}
});
// Walk a real skinned visitor across the same off-camera area. Here the
// opaque blue target supplies the background in reflection. The two test
// poses differ only by an X translation and an arm rotation.
const bytes=gunzipSync(readFileSync(new URL('../public/world/visitors.gz',import.meta.url)));
const cast=decodeVisitors(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
const actor={mesh:new T.Object3D(),visitor:{asset:cast.get('m06'),pose:Array.from({length:15},()=>new T.Matrix4())}};
const extra=motionRows(1);
for(const x of [-.717,.717]){
  const {data,width,rows,end}=buildField([blue],[0,0,0],128,32,extra);
  actor.mesh.position.set(x,-.93,1.94);
  actor.visitor.pose[7].makeRotationZ(.225*x);
  const range=new T.Vector2();
  refitPeople(new T.DataTexture(data,width,rows,T.RGBAFormat,T.FloatType),range,(rows-extra)*width,[actor],1);
  fields.push({data:Array.from(data),end,rows,range:range.toArray()})
}
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',
  args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
try{
  const page=await browser.newPage();
  const samples=await page.evaluate(({fields,rayKernel})=>{
    const canvas=document.createElement('canvas');
    canvas.width=64;canvas.height=64;
    const gl=canvas.getContext('webgl2',{antialias:false,premultipliedAlpha:false});
    const program=gl.createProgram();
    function compile(type,str){
      const shader=gl.createShader(type);gl.shaderSource(shader,str);gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program,shader)
    }
    compile(gl.VERTEX_SHADER,`#version 300 es
      void main(){
        gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);
      }`);
    compile(gl.FRAGMENT_SHADER,`#version 300 es
      precision highp float;
      precision highp int;
      uniform highp sampler2DArray palette;
      uniform bool mirror;
      out vec4 pixel;
      ${rayKernel}
      void main(){
        vec2 slope=gl_FragCoord.xy/64.-.5;
        vec3 view=normalize(vec3(slope,-1.));
        vec3 dir=mirror?reflect(view,vec3(0.,0.,1.)):view;
        vec3 start=mirror?vec3(slope*3.,-3.):vec3(0.);
        RayHit h=rayTrace(start,dir,.001,20.,false);
        RayHit blocker=rayTrace(start,dir,.001,20.,true);
        // Sunlight uses distance and layer at the nearest covered point.
        bool same=abs(h.range-blocker.range)<.00001&&h.layer==blocker.layer;
        pixel=vec4(h.diffuse,same?1.:0.);
      }`);
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const loc=k=>gl.getUniformLocation(program,k);
    function sampler(i,key,type){
      gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(type,gl.createTexture());
      gl.texParameteri(type,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
      gl.texParameteri(type,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.uniform1i(loc(key),i)
    }
    sampler(1,'palette',gl.TEXTURE_2D_ARRAY);
    const leaves=new Uint8Array(2*4*76);
    leaves.fill(255,61*8+4,61*8+8);
    gl.texImage3D(gl.TEXTURE_2D_ARRAY,0,gl.RGBA8,2,1,76,0,gl.RGBA,gl.UNSIGNED_BYTE,leaves);
    sampler(0,'rayAtlas',gl.TEXTURE_2D);
    const results=[];
    for(const {data,end,rows,range} of fields){
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,1024,rows,0,gl.RGBA,gl.FLOAT,new Float32Array(data));
      gl.uniform4f(loc('rayHeader'),end,0,0,0);
      gl.uniform2fv(loc('rayMoving'),range||[0,0]);
      for(const mirror of [0,1]){
        gl.uniform1i(loc('mirror'),mirror);
        gl.drawArrays(gl.TRIANGLES,0,3);
        const p=new Uint8Array(4*64*64);gl.readPixels(0,0,64,64,gl.RGBA,gl.UNSIGNED_BYTE,p);
        if(gl.getError()!==gl.NO_ERROR)throw new Error('WebGL error');
        for(let i=3;i<p.length;i+=4)if(p[i]!==255)throw new Error('Shadow hit differs at pixel '+(i>>2));
        if(range){
          let count=0,sum=0;
          for(let i=0;i<64*64;i++)if(p[4*i]>90&&p[4*i+2]<100){count++;sum+=i%64}
          results.push({count,center:sum/Math.max(1,count)})
        }else results.push([24,40,63].map(x=>Array.from(p.slice(4*(32*64+x),4*(32*64+x)+3))))
      }
    }
    return results
  },{rayKernel,fields});
  const off=[0,0,0],r=[255,0,0],g=[0,255,0],b=[0,0,255],empty=[off,off,off];
  console.log(JSON.stringify(samples));
  assert.equal(samples[8].count,0);
  assert.equal(samples[10].count,0);
  assert.ok(samples[9].count>12&&samples[11].count>12);
  assert.ok(samples[11].center-samples[9].center>8,'moving silhouette did not cross the mirror');
  assert.deepEqual(samples.slice(0,8),[empty,[r,r,b],empty,[b,b,b],empty,[r,g,b],empty,empty]);
  console.log('Pass: off-camera reflection, nearest hit, back faces, alpha holes, empty rays and a moving skinned visitor.')
}finally{await browser.close()}
