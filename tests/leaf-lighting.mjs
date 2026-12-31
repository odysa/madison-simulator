// Exercise the actual thin-leaf shader over a controlled angular sweep.
// No map, service, network or texture requests are needed.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {leafModel} from '../src/leaf-optics.js';
import {physicallyBased} from '../src/surface.js';

const vertex=`#version 300 es
void main(){
  vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
  gl_Position=vec4(p,0.,1.);
}`;
const fragment=`#version 300 es
precision highp float;
precision highp sampler2DArray;
out vec4 pixel;
uniform vec3 sun;
uniform float late;
const vec3 cameraPosition=vec3(0.);
float lowSun(){return late;}
float sat(float x){return clamp(x,0.,1.);}
vec3 indirectLight(vec3 p,vec3 n){return vec3(1.);}
// The leaves are lit on a dry day without snow.
vec3 lampSide=vec3(0.);
float dampness(vec3 n){return 0.;}
vec3 snowed(vec3 base,vec3 n,vec3 p){return base;}
${physicallyBased}
${leafModel}
void main(){
  // Each pair of rows renders the same blade with opposite windings.
  int y=int(gl_FragCoord.y),row=y/2;
  float a=(gl_FragCoord.x-512.5)*.001;
  float phi=.163*float(row%19-9);
  vec3 tangent=normalize(cross(sun,row<19?vec3(0.,1.,0.):vec3(1.,0.,0.)));
  vec3 view=tangent*cos(phi)+sun*sin(phi);
  vec3 n=sun*cos(phi+a)-tangent*sin(phi+a);
  if(row>=38){
    // Cross the solar terminator, including exactly opposite the sun.
    n=tangent*cos(a)+sun*sin(a);
    view=normalize(tangent*a-sun);
  }
  if(y%2==1)n=-n;
  vec3 pigment=row<19?vec3(.931,.61,.041):vec3(.678,.143,.082);
  float sh=row<19?1.:.71;
  vec3 c=row==39?.5+.5*leafReceiver(n):
    .625*leafLight(pigment,n,vec3(0.),view,sh,.675,.811,.451,.739,.378);
  bool bad=any(isnan(c))||any(isinf(c));
  pixel=vec4(c,bad?0.:1.);
}`;

const browser=await chromium.launch({
  executablePath:process.env.CHROME||'/usr/bin/chromium',
  args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist']
});
try{
  const page=await browser.newPage();
  const results=await page.evaluate(({vertex,fragment})=>{
    const canvas=document.createElement('canvas');
    const w=canvas.width=1025,h=canvas.height=80;
    const gl=canvas.getContext('webgl2',{antialias:false});
    const program=gl.createProgram();
    function compile(type,source){
      const shader=gl.createShader(type);
      gl.shaderSource(shader,source);
      gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program,shader)
    }
    compile(gl.VERTEX_SHADER,vertex);compile(gl.FRAGMENT_SHADER,fragment);
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);gl.disable(gl.DITHER);
    const data=new Uint8Array(w*h*4);
    return [[.654203,.601815,.458079],[-.86397629,.27563736,.42138939]].map((dir,i)=>{
      gl.uniform3fv(gl.getUniformLocation(program,'sun'),dir.map(v=>v/Math.hypot(...dir)));
      gl.uniform1f(gl.getUniformLocation(program,'late'),i);
      gl.drawArrays(gl.TRIANGLES,0,3);
      gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,data);
      if(gl.getError())throw Error('WebGL leaf readback failed');
      let jump=0,bias=0,flip=0,min=255,max=0;
      for(let y=0;y<h;y+=2)for(let x=0;x<w;x++){
        const index=(w*y+x)*4;
        if(!data[index+3]||!data[index+4*w+3])throw Error('Non-finite leaf lighting');
        for(let c=0;c<3;c++){
          const j=index+c;
          flip=Math.max(flip,Math.abs(data[j]-data[j+4*w]));
          if(!x)continue;
          const delta=Math.abs(data[j]-data[j-4]);
          if(y===h-2)bias=Math.max(bias,delta);
          else jump=Math.max(jump,delta)
        }
        if(y===16){
          min=Math.min(min,data[index]);
          max=Math.max(max,data[index])
        }
      }
      return {late:!!i,jump,bias,flip,min,max}
    })
  },{vertex,fragment});
  for(const result of results){
    console.log(result);
    assert(result.jump<=3,'No abrupt change in light for 0.001 radians of rotation');
    assert(result.bias<=1,'The shadow receiver must not jump across the leaf');
    assert(result.flip<=1,'Both windings describe the same tissue');
    assert(result.max>90&&result.max-result.min>12,'Preserve colour and directional contrast')
  }
}finally{await browser.close()}
