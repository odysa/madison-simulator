// Offline WebGL 2 test. Capture the posed vertices from the actual visitor
// shader with transform feedback. The contact solver in visitor-skin.mjs
// must still describe the hand after a geometry swap or a camera zoom.
// Requires Playwright and Chromium. No server, network or screenshot.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {decodeVisitors} from '../src/visitor-library.js';
import {People} from '../src/people.js';
import {position,parts} from './visitor-skin.mjs';

const bytes=gunzipSync(readFileSync(new URL('../public/world/visitors.gz',import.meta.url)));
const visitors=decodeVisitors(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
// Include the seated guest with the other held cup. Other tables have
// a cup on the tabletop and are checked in visitor-accessories.mjs.
const terraceSeats=[{x:45,z:5.2,seats:[[45,4.408,0]]}];
const world={walls:[],street:{near:()=>[]},collide:()=>false,floor:()=>0,terraceSeats};
const light={solid:new T.ShaderMaterial(),u:{},sun:new T.Vector3(.654,.602,.458),visitors};
const people=new People(new T.Scene(),world,light),camera=new T.PerspectiveCamera(62,1.627,.073,300);
const coffee=people.terrace.agents.filter(g=>g.coffee);
assert.equal(coffee.length,2);
let time=0,vertex;
const cases=[];
for(const guest of coffee){
  const {x,z}=guest;
  people.routes=[{agents:[guest]}];
  for(const [distance,lens] of [[2,1],[9,1],[15,1],[25,1],[25,2.65],[25,4],[11,1],[2,1]]){
    people.lastX=x;people.lastZ=z+distance;
    camera.position.set(x,1.54,z+distance);
    camera.lookAt(x,1.13,z);camera.zoom=lens;camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
    people.update(camera,time+=.27,1/30,2);
    const a=people.active.get(guest),v=a.visitor;
    const mesh=a.mesh,shader=v.shader,ids=parts(a,13);
    vertex=shader.vertexShader;
    mesh.updateMatrixWorld(true);
    shader.onBeforeRender({getRenderTarget:()=>null},null,camera,mesh.geometry,mesh);
    // Read only the active hand vertices, respecting normalized attributes.
    const props={};
    for(const name of ['position','normal','uv','weights','mimic','jointIds','region']){
      const source=mesh.geometry.attributes[name],size=source.itemSize;
      const arr=ids.flatMap(i=>Array.from({length:size},(_,k)=>source.getComponent(i,k)));
      props[name]=[size,arr]
    }
    const posed=ids.flatMap(i=>position(a,i,true).toArray());
    const uniform={modelMatrix:mesh.matrixWorld.toArray(),viewMatrix:camera.matrixWorldInverse.toArray(),projectionMatrix:camera.projectionMatrix.toArray()};
    const names=['skin','expression','focus','motion','eye','knuckle','cup','sun','gear','grasp','hipY','seatedScale','seatHeight','cuff','range'];
    for(const key of names){
      const val=shader.uniforms[key]?.value;
      uniform[key]=Array.isArray(val)?val.flatMap(v=>v.toArray()):typeof val==='number'?[val]:val?.toArray?.()
    }
    const far=!!shader.defines.FAR_VISITOR;
    cases.push({id:v.asset.id,count:ids.length,posed,props,uniform,distance,lens,detail:a.detail,far});
  }
}
const browser=await chromium.launch({
  executablePath:process.env.CHROME||'/usr/bin/chromium',
  args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']
});
try{
  const page=await browser.newPage();
  const result=await page.evaluate(({source,cases})=>{
    const gl=document.createElement('canvas').getContext('webgl2');
    if(!gl)throw Error('WebGL 2 is required for visitor grip checks');
    const compile=(type,src)=>{
      const shader=gl.createShader(type);
      gl.shaderSource(shader,src);gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
      return shader
    }
    function program(far){
      const body='#version 300 es\nprecision highp float;precision highp int;\n#define attribute in\n#define varying out\n'+
        'in vec3 position,normal; in vec2 uv; uniform mat4 modelMatrix,viewMatrix,projectionMatrix;\n'+
        (far?'#define FAR_VISITOR 1\n':'')+source;
      const vert=compile(gl.VERTEX_SHADER,body);
      const frag=compile(gl.FRAGMENT_SHADER,'#version 300 es\nprecision mediump float;out vec4 outColor;void main(){outColor=vec4(1.);}');
      const p=gl.createProgram();
      gl.attachShader(p,vert);gl.attachShader(p,frag);
      gl.transformFeedbackVaryings(p,['world'],gl.INTERLEAVED_ATTRIBS);
      gl.linkProgram(p);
      if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
      return p
    }
    // The fragment shader never runs. Capture the world position just
    // before projection, including the radial constraint on the fingers.
    const programs=[program(false),program(true)];
    gl.enable(gl.RASTERIZER_DISCARD);
    return cases.map(({id,count,posed,props,uniform,distance,lens,detail,far})=>{
      const p=programs[far?1:0];gl.useProgram(p);
      const buffers=[];
      const vao=gl.createVertexArray();gl.bindVertexArray(vao);
      for(const [name,[size,values]] of Object.entries(props)){
        const i=gl.getAttribLocation(p,name);if(i<0)continue;
        const buffer=gl.createBuffer();buffers.push(buffer);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
        gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(values),gl.STATIC_DRAW);
        gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,size,gl.FLOAT,false,0,0);
      }
      for(const [key,arr] of Object.entries(uniform)){
        if(arr==null)continue;
        const i=gl.getUniformLocation(p,key);if(i===null)continue;
        if(arr.length>=16)gl.uniformMatrix4fv(i,false,arr);else gl['uniform'+arr.length+'fv'](i,arr);
      }
      const feedback=gl.createTransformFeedback();gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK,feedback);
      const tf=gl.createBuffer(),out=new Float32Array(count*3);
      gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER,tf);
      gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER,out.byteLength,gl.STREAM_READ);
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,tf);
      gl.beginTransformFeedback(gl.POINTS);gl.drawArrays(gl.POINTS,0,count);gl.endTransformFeedback();
      gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK,null);gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER,tf);
      gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER,0,out);
      const err=gl.getError();
      let worst=0;
      for(let i=0;i<count;i++)worst=Math.max(worst,Math.hypot(...[0,1,2].map(j=>out[i*3+j]-posed[i*3+j])));
      gl.deleteTransformFeedback(feedback);
      for(const b of buffers)gl.deleteBuffer(b);
      gl.deleteBuffer(tf);gl.deleteVertexArray(vao);
      return {id,distance,lens,detail,far,count,range:Math.round(uniform.range[0]*100)/100,err,microns:Math.round(worst*1e6)}
    })
  },{source:vertex,cases});
  console.table(result);
  assert.deepEqual(new Set(result.map(r=>r.detail)),new Set([0,1,2]));
  assert(result.some(r=>r.far)&&result.some(r=>r.detail===0&&!r.far));
  for(const row of result.filter(r=>r.distance===25&&r.lens>1)){
    assert.equal(row.far,false);
    assert.equal(row.detail,row.lens===4?1:0)
  }
  for(const {microns,err,id} of result){
    assert.equal(err,0);
    assert(microns<16,id+' hand differed from pose by '+microns+' micrometres')
  }
  console.log(result.reduce((n,m)=>n+m.count,0),'vertices. Max error in micrometres',Math.max(...result.map(m=>m.microns)))
}finally{
  await browser.close()
}
