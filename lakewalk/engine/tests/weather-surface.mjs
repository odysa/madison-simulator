// Exercise the actual GLSL material independently of sky and exposure.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {rippleMap} from '../src/rain-ripples.js';
import {weatherSurface} from '../src/weather-surface.js';
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',
  args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
try{
  const page=await browser.newPage();
  const values=await page.evaluate(([source,ripples])=>{
    const gl=document.createElement('canvas').getContext('webgl2');
    const shader=(type,text)=>{
      const s=gl.createShader(type);gl.shaderSource(s,text);gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
      return s
    };
    const program=gl.createProgram();
    gl.attachShader(program,shader(gl.VERTEX_SHADER,`#version 300 es
      void main(){
        gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);
      }`));
    gl.attachShader(program,shader(gl.FRAGMENT_SHADER,`#version 300 es
      precision highp float;
      uniform vec2 precipitation;
      uniform vec3 surface;
      const float highQuality=2.;
      uniform float time;
      vec4 tex(float id,vec2 p){return vec4(0.);}
      float hash12(vec2 p){return fract(p.x+p.y);}
      ${source}
      out vec4 result;
      void main(){
        vec3 color=vec3(.4),n=vec3(0.,surface.z,1.-surface.z);
        float rough=.8,gloss=.36;
        surfaceWeather(vec3(0.),gl_FragCoord.xy*.01,n,surface.x,surface.y,0.,.31,color,n,rough,gloss);
        result=vec4(color.r,rough,gloss,.5+n.x);
      }`));
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const materials=[[0,0],[1,0],[0,1],[0,1,1,1],[1,0,0],[0,1,1,0,0]].map(([rain,snow,paved=1,wheel=0,up=1])=>{
      gl.uniform2f(gl.getUniformLocation(program,'precipitation'),rain,snow);
      gl.uniform3f(gl.getUniformLocation(program,'surface'),paved,wheel,up);
      gl.drawArrays(gl.TRIANGLES,0,3);
      const pixel=new Uint8Array(4);
      gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
      return Array.from(pixel.slice(0,3))
    });
    function bind(unit,name,data,width,height,format,type){
      gl.activeTexture(gl.TEXTURE0+unit);
      gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
      gl.texImage2D(gl.TEXTURE_2D,0,format,width,height,0,type===gl.FLOAT?gl.RED:gl.RGBA,type,data);
      gl.uniform1i(gl.getUniformLocation(program,name),unit)
    }
    bind(0,'rippleMap',new Uint8Array(ripples),256,256,gl.RGBA8,gl.UNSIGNED_BYTE);
    bind(1,'rainCeiling',new Float32Array([5]),1,1,gl.R32F,gl.FLOAT);
    gl.uniform3f(gl.getUniformLocation(program,'surface'),1,0,1);
    const render=(t,rain,cover)=>{
      gl.uniform1f(gl.getUniformLocation(program,'time'),t);
      gl.uniform2f(gl.getUniformLocation(program,'precipitation'),rain,0);
      gl.uniform3f(gl.getUniformLocation(program,'rainBounds'),0,0,cover);
      gl.drawArrays(gl.TRIANGLES,0,3);
      const pixels=new Uint8Array(128*128*4);
      gl.readPixels(0,0,128,128,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
      return pixels
    };
    const a=render(.2,1,0),b=render(.4,1,0),dry=render(.2,0,0),roof=render(.2,1,1);
    let changing=0;
    for(let i=3;i<a.length;i+=4)if(Math.abs(a[i]-b[i])>3)changing++;
    if(changing<500||!dry.every((v,i)=>v===roof[i])||gl.getError())throw Error('Ripple or overhead cover regression '+changing);
    return materials;
  },[weatherSurface,Array.from(rippleMap().image.data)]);
  const [dry,rain,snow,track,grass,wall]=values;
  assert.deepEqual(dry,[102,204,92]);
  assert.deepEqual(wall,dry);
  assert(rain[0]<dry[0]&&rain[1]<dry[1]&&rain[2]>dry[2]);
  assert(grass[0]<dry[0]&&grass[2]===dry[2]);
  assert(snow[0]>track[0]&&track[0]>dry[0]&&snow[1]>dry[1]);
  console.log({dry,rain,snow,track,grass,wall});
}finally{await browser.close()}
