// Render the real lawn shader on a flat, evenly lit patch. No map downloads
// or game server. CHROME=/path/to/chromium node tests/grass-handoff.mjs
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {grassField,grassBase,grassFinish} from '../src/grass-field.js';

const {data,width}=grassField().image;
const vertex=`#version 300 es
void main(){
  gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);
}`;
const fragment=`#version 300 es
precision highp float;
#define texture2D texture
uniform sampler2D grassMap;
uniform vec2 dir,offset;
uniform vec3 surface;
out vec4 pixel;
// Neutral scans isolate the turf in the map from camera post-processing.
vec4 gtex(float id,vec2 uv,vec2 dx,vec2 dy){
  return vec4(id==36.?vec3(.322,.379,.100):vec3(.514,.529,.238),1.);
}
void main(){
  // A grazing view from 1.68 m above the lawn. Keep the same world
  // points across captures, including when the camera walks sideways.
  mat2 axes=mat2(dir.x,dir.y,-dir.y,dir.x);
  vec2 p=vec2(-226.,198.)+axes*vec2(gl_FragCoord.x-192.,480.)*
    (1.68/(gl_FragCoord.y+6.));
  vec3 vP=vec3(p.x,8.,p.y),vN=vec3(0.,1.,0.);
  vec3 cameraPosition=vec3(-226.+offset.x,9.68,198.+offset.y);
  vec4 m=vec4(surface,1.);
  float d=distance(cameraPosition,vP);
  vec3 detail=vec3(0.);
  vec2 dpx=dFdx(p),dpy=dFdy(p);
  bool needLawn=true;
  ${grassBase}
  ${grassFinish}
  pixel=vec4(lawn,any(isnan(lawn))||any(isinf(lawn))?0.:1.);
}`;

const browser=await chromium.launch({
  executablePath:process.env.CHROME||'/usr/bin/chromium',
  args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader']
});
try{
  const page=await browser.newPage();
  const stats=await page.evaluate(({vertex,fragment,width,values})=>{
    const canvas=document.createElement('canvas');
    const w=canvas.width=384,h=canvas.height=232;
    const gl=canvas.getContext('webgl2',{antialias:false});
    const program=gl.createProgram();
    for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const shader=gl.createShader(type);
      gl.shaderSource(shader,source);gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program,shader)
    }
    gl.linkProgram(program);gl.useProgram(program);gl.disable(gl.DITHER);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,width,width,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(values));
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
    const filter=gl.getExtension('EXT_texture_filter_anisotropic');
    if(filter)gl.texParameterf(gl.TEXTURE_2D,filter.TEXTURE_MAX_ANISOTROPY_EXT,
      Math.min(4,gl.getParameter(filter.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    const location=name=>gl.getUniformLocation(program,name);
    function render(angle,step=0,m=[0,0,0]){
      const c=Math.cos(angle),s=Math.sin(angle);
      gl.uniform2f(location('dir'),c,s);
      gl.uniform2f(location('offset'),c*step,s*step);
      gl.uniform3fv(location('surface'),m);
      gl.drawArrays(gl.TRIANGLES,0,3);
      const pixels=new Uint8Array(w*h*4);
      gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
      if(gl.getError())throw Error('Grass shader readback failed');
      for(let k=3;k<pixels.length;k+=4)if(!pixels[k])throw Error('Non-finite turf');
      return pixels
    }
    let leak=0;
    const results=[];
    for(const angle of [0,.34,.91,1.47,2.61,3.65,5.67]){
      const grass=render(angle),moved=render(angle,.032),cycled=render(angle,.14);
      const baseline=render(angle,0,[1,0,0]);
      for(const mask of [[0,1,0],[0,0,1],[.35,0,0]]){
        const hard=render(angle,0,mask);
        for(let i=0;i<hard.length;i++)leak=Math.max(leak,Math.abs(hard[i]-baseline[i]));
      }
      // Horizons, 12–20 m, 8–12 m, 5–8 m and the near swatches.
      const bands=[[0,11],[35,59],[62,96],[100,145],[174,212]];
      results.push(bands.map(([lo,hi])=>{
        let n=0,sum=0,energy=0,motion=0,tangent=0,depth=0,ride=0;
        const delta=i=>grass[i]-baseline[i];
        for(let j=lo;j<hi;j++)for(let i=0;i<w-1;i++){
          const index=4*(j*w+i)+1,a=delta(index);
          n++;sum+=a;energy+=a*a;
          motion+=(grass[index]-moved[index])**2;
          ride+=(grass[index]-cycled[index])**2;
          tangent+=(a-delta(index+4))**2;
          depth+=(a-delta(index+4*w))**2
        }
        const rms=v=>+Math.sqrt(v/n).toFixed(2);
        return {mean:+(sum/n).toFixed(2),detail:rms(energy),walk:rms(motion),bike:rms(ride),
          across:rms(tangent),along:rms(depth)}
      }))
    }
    return {leak,results}
  },{vertex,fragment,width,values:[...data]});
  assert.equal(stats.leak,0,'Exclude all paved and woodland surface masks');
  for(const [far,outer,mid,inner,near] of stats.results){
    assert.equal(far.detail,0,'No grain on the horizon');
    assert(outer.detail>1&&outer.detail<mid.detail,'Short grass resolves beyond 12 m');
    assert(near.detail<inner.detail,'Blend back into the real tuft geometry');
    for(const band of [outer,mid,inner,near]){
      assert(Math.abs(band.mean)<1,'Do not brighten or darken the field');
      assert(band.walk<1.4&&band.bike<3.9,'Shoots must stay anchored as the camera moves');
    }
    for(const band of [inner,mid]){
      assert(band.detail>3&&band.detail<9,'Preserve fine, low contrast texture');
      assert(band.across>band.along&&band.across<band.along*2.8,'Avoid vertical streaks')
    }
  }
  const max=key=>Math.max(...stats.results.flat().map(b=>Math.abs(b[key])));
  console.log({angles:stats.results.length,leak:stats.leak,peakBias:max('mean'),
    peakWalkRMS:max('walk'),peakBikeRMS:max('bike')});
}finally{await browser.close()}
