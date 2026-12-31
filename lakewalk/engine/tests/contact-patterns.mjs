// Run on WebGL 2 without streaming the campus. Use the actual compact
// gather and output kernels with an analytical planar depth field.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {Optics} from '../src/optics.js';

const optics=new Optics(null,null,false,true,{u:{}});
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',
  args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
try{
  const page=await browser.newPage();
  const result=await page.evaluate(({gather,finish})=>{
    const canvas=document.createElement('canvas');
    const w=canvas.width=192,h=canvas.height=256;
    const gl=canvas.getContext('webgl2',{antialias:false});
    const shader=(type,text)=>{
      const s=gl.createShader(type);gl.shaderSource(s,text);gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
      return s
    };
    const run=(source)=>{
      const program=gl.createProgram();
      gl.attachShader(program,shader(gl.VERTEX_SHADER,`#version 300 es
        out vec2 st;
        void main(){
          st=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);
          gl_Position=vec4(st*2.-1.,0.,1.);
        }`));
      gl.attachShader(program,shader(gl.FRAGMENT_SHADER,`#version 300 es
        precision highp float;
        precision highp int;
        #define varying in
        #define texture2D texture
        out vec4 result;
        ${source}`));
      gl.linkProgram(program);
      if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
      gl.useProgram(program);
      const u=k=>gl.getUniformLocation(program,k);
      gl.uniform2f(u('pixel'),.5/w,.5/h);
      gl.uniform2f(u('plane'),.5,.6667);
      gl.uniform2f(u('clip'),.065,11200);
      gl.uniform1f(u('quality'),2);
      gl.uniform1i(u('bins'),1);gl.uniform1i(u('shaftDepth'),2);
      gl.drawArrays(gl.TRIANGLES,0,3);
      const samples=new Uint8Array(w*h*4);
      gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,samples);
      if(gl.getError())throw Error('WebGL error');
      return samples
    };
    const z=new Float32Array(w*h*4);
    const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
    // Oblique plane, then a step close enough to cast a contact shadow.
    const render=step=>{
      for(let y=0;y<h*2;y++)for(let x=0;x<w*2;x++){
        const inv=.17+.08*(x/w-1)+.02*(y/h-1)+(step&&x>=w?.01:0);
        z[y*2*w+x]=(1-.065*inv)/(1-.065/11200)
      }
      gl.texImage2D(gl.TEXTURE_2D,0,gl.R32F,2*w,2*h,0,gl.RED,gl.FLOAT,z);
      const ao=gather.slice(0,gather.indexOf('uniform sampler2D bloomStrip;'));
      return run(ao+`
        void main(){
          vec3 spill;
          float noise=randomN(gl_FragCoord.xy);
          result=vec4(noise,contact(noise,P(st),spill),floor(noise*4.)/3.,1.);
        }`)
    };
    const plane=render(false),step=render(true);
    let maxFlat=0,maxContact=0,laneErrors=0;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const k=4*(x+y*w);
      maxFlat=Math.max(maxFlat,plane[k+1]);maxContact=Math.max(maxContact,step[k+1]);
      if(!(x%2||y%2)){
        let coverage=0;
        for(const offset of [0,4,4*w,4*w+4])coverage|=1<<(Math.round(plane[k+offset+2]/85));
        if(coverage!==15)laneErrors++
      }
    }
    // Correlation of the AO rotation at short offsets reveals repeated
    // diagonals even when the scalar noise values straddle 0 and 1.
    let peak=0;
    for(let dy=0;dy<=8;dy++)for(let dx=-8;dx<=8;dx++){
      if(Math.max(Math.abs(dx),dy)<2)continue;
      let sum=0;
      for(let y=8;y<h-8;y++)for(let x=8;x<w-8;x++){
        const k=4*(x+y*w);
        sum+=Math.cos((plane[k]-plane[k+4*(dx+dy*w)])*2*Math.PI/255)
      }
      peak=Math.max(peak,Math.abs(sum)/((w-16)*(h-16)))
    }
    const shade=finish.slice(finish.indexOf('color=tone('),finish.indexOf('color=resolve('));
    const field=run('in vec2 st;\n'+gather.slice(gather.indexOf('float randomN('),gather.indexOf('// Integrate short light'))+
      `vec3 tone(vec3 x){return x;}
       vec3 lensGlare(){return vec3(0.);}
       void main(){vec3 color=vec3(.4);${shade}result=vec4(color,1.);}`);
    let low=255,high=0;
    for(let k=0;k<field.length;k+=4){low=Math.min(low,field[k]);high=Math.max(high,field[k])}
    return {peak,laneErrors,maxFlat,maxContact,fieldRange:high-low}
  },{gather:optics.filter.fragmentShader,finish:optics.final.fragmentShader});
  console.log(result);
  assert(result.peak<.05);
  assert.equal(result.laneErrors,0);
  assert(result.maxFlat<=1);
  assert(result.maxContact>10);
  assert(result.fieldRange<=1)
}finally{await browser.close()}
