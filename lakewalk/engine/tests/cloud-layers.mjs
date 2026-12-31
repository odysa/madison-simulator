// CPU checks need no browser. CHROME optionally exercises all three quality
// settings, sun angles and the lake shader in a small WebGL2 framebuffer.
import assert from 'node:assert/strict';
import {RGFormat,RepeatWrapping} from 'three';
import {cloudLayers,skyUniforms} from '../src/cloud-layers.js';

const {cloudField:{value:volume},scatterLUT:{value:lut}}=skyUniforms();
const {width:n,data}=volume.image;
assert.equal(volume.format,RGFormat);
assert.equal(volume.generateMipmaps,true);
for(const wrap of [volume.wrapS,volume.wrapT,volume.wrapR])assert.equal(wrap,RepeatWrapping);
assert.equal(data.length,2*n**3);
assert(data.byteLength<=1024000);
assert.deepEqual(data,skyUniforms().cloudField.value.image.data,'Deterministic cloud volume');
for(const c of [0,1]){
  // A seam in any dimension would travel across the sky as the wind moves.
  for(const stride of [1,n,n*n]){
    let seam=0,inside=0;
    for(let v=0;v<n**3;v++){
      const end=Math.floor(v/stride)%n===n-1;
      const d=Math.abs(data[2*v+c]-data[2*(v+(end?1-n:1)*stride)+c]);
      if(end)seam+=d;else inside+=d
    }
    assert(inside>0&&seam*(n-1)<inside*1.6,'Periodic field discontinuity')
  }
}
console.log('Deterministic, periodic RG8 volume',data.byteLength,'bytes before mipmaps');

if(process.env.CHROME){
  const {chromium}=await import('playwright');
  const browser=await chromium.launch({executablePath:process.env.CHROME,args:['--no-sandbox','--enable-unsafe-swiftshader']});
  try{
    const page=await browser.newPage();
    const result=await page.evaluate(({source,n,field,table})=>{
      const canvas=document.createElement('canvas'),w=192,h=112;
      canvas.width=w;canvas.height=h;
      const gl=canvas.getContext('webgl2'),program=gl.createProgram();
      function shader(type,code){
        const s=gl.createShader(type);
        gl.shaderSource(s,'#version 300 es\nprecision highp float;\n'+code);
        gl.compileShader(s);
        if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
        gl.attachShader(program,s)
      }
      shader(gl.VERTEX_SHADER,`
        void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}`);
      shader(gl.FRAGMENT_SHADER,`
        #define texture2D texture
        uniform float highQuality,weatherTime,cloudCover,dusk,twilight;
        uniform bool lake;
        uniform vec3 celestialDir;
        const vec2 precipitation=vec2(0.);
        const float clearSky=0.,time=12.;
        float sat(float x){return clamp(x,0.,1.);}
        float hash12(vec2 p){return 0.;}
        out vec4 color;
        ${source}
        void main(){
          vec3 ray=normalize(vec3((gl_FragCoord.x-96.)*.011,gl_FragCoord.y*.011,-1.));
          color=vec4(cloudSky(ray,vec3(54.,5.,31.),lake),1.);
        }`);
      gl.linkProgram(program);
      if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
      gl.useProgram(program);
      const bytes=b64=>Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
      const uniform=name=>gl.getUniformLocation(program,name);
      gl.bindTexture(gl.TEXTURE_3D,gl.createTexture());
      gl.texImage3D(gl.TEXTURE_3D,0,gl.RG8,n,n,n,0,gl.RG,gl.UNSIGNED_BYTE,bytes(field));
      gl.generateMipmap(gl.TEXTURE_3D);
      gl.uniform1i(uniform('scatterLUT'),1);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,80,72,0,gl.RGBA,gl.UNSIGNED_BYTE,bytes(table));
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      function draw(quality,lake=false,t=12,dusk=0,cover=0){
        gl.uniform1f(uniform('highQuality'),quality);
        gl.uniform1i(uniform('lake'),lake);
        gl.uniform1f(uniform('weatherTime'),t);
        gl.uniform1f(uniform('dusk'),dusk);
        gl.uniform1f(uniform('cloudCover'),cover);
        gl.uniform3f(uniform('celestialDir'),0,dusk?.1:.8,dusk?-.995:.6);
        gl.drawArrays(gl.TRIANGLES,0,3);
        const pixels=new Uint8Array(w*h*4);
        gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
        if(gl.getError())throw Error('Cloud render failed');
        return pixels
      }
      const difference=(a,b)=>a.reduce((sum,v,i)=>sum+Math.abs(v-b[i]),0)/a.length;
      const day=draw(2);
      return {repeat:difference(day,draw(2)),frame:difference(day,draw(2,false,12+1/60)),
        drift:difference(day,draw(2,false,52)),overcast:difference(day,draw(2,false,12,0,1)),
        dusk:difference(day,draw(2,false,12,1)),lake:difference(draw(2,true),draw(0,true)),
        low:difference(day,draw(0)),balanced:difference(day,draw(1))}
    },{source:cloudLayers,n,field:Buffer.from(data).toString('base64'),table:Buffer.from(lut.image.data).toString('base64')});
    console.log(result);
    assert.equal(result.repeat,0);
    assert.equal(result.lake,0);
    assert(result.frame<.25&&result.drift>1);
    assert(result.dusk>1&&result.overcast>1&&result.balanced>1&&result.low>1)
  }finally{await browser.close()}
}
